// A cada 2 s, cada Baú Organizador com a área carregada manda até 8 pilhas para os baús da rede.
import { world, system } from "@minecraft/server";
import { descobrirRede, caminhoAte } from "./lib/rede.js";
import { categoriasDe, modDe } from "./lib/categorias.js";
import { animaCarga } from "./carga.js";
import { atualizar } from "./condutor.js";
import { nivelDe, ordemDestinos, vazio, SOBRAS } from "./lib/regras.js";
import { chave, lerChave, menor } from "./lib/chave.js";
import { BAU_ID, CONDUTOR_ID, CONTEINERES, DUPLAVEIS, INTERVALO_TICKS, PILHAS_POR_VEZ, COR_CARGA, VER_CARGA_RAIO } from "./lib/config.js";
import { tipoEm, infoBau, metades, chaveDe, principais, chavesPrincipais, removePrincipal, mapaDe, poeSelo, tiraSelo } from "./mundo.js";
import { warn } from "./log.js";

const infos = new Map(); // typeId -> info: comida, durabilidade e tags não mudam de uma pilha para outra
/** O que decide para onde o item vai: { id, comida, durabilidade, tags, cats, mod }. */
export function infoDe(item) {
  const id = item.typeId;
  let info = infos.get(id);
  if (info) return info;
  let comida = false, durabilidade = false, tags = [];
  try { comida = !!item.getComponent("minecraft:food"); } catch { /* sem componente */ }
  try { durabilidade = !!item.getComponent("minecraft:durability"); } catch { /* sem componente */ }
  try { tags = item.getTags(); } catch { /* sem tags */ }
  info = { id, comida, durabilidade, tags };
  info.cats = categoriasDe(info);
  info.mod = modDe(id);
  infos.set(id, info);
  return info;
}

/** O inventário de um baú da rede, ou undefined se a área não está carregada. */
export function contDe(dim, pos) {
  try { return dim.getBlock(pos)?.getComponent("minecraft:inventory")?.container; } catch { return undefined; }
}

/** A rede do principal em `pos`: destinos (baú duplo uma vez só), cada um com seu mapa. */
function redeDe(dim, pos) {
  const donos = chavesPrincipais(dim);
  const lidos = new Map(); // cada baú é lido uma vez só, mesmo numa parede de duplos encostados
  const info = (p) => {
    const k = chave(dim.id, p);
    if (!lidos.has(k)) lidos.set(k, infoBau(dim, p));
    return lidos.get(k);
  };
  const metadesDe = (p) => metades(dim, p, info);
  const chaveDele = (p) => chave(dim.id, metadesDe(p).reduce(menor));
  const r = descobrirRede(metades(dim, pos), (p) => tipoEm(dim, p), (p) => donos.has(chaveDele(p)), metadesDe);
  const destinos = r.destinos.map((p) => ({ chave: chaveDele(p), pos: p, mapa: mapaDe(chaveDele(p)) }));
  return { condutores: r.condutores, destinos, cheia: r.cheia, parcial: r.parcial, busca: r };
}

/** Separa até `limite` pilhas do principal em `pos`. Devolve quantas moveu. */
function separar(dim, pos, limite, rede) {
  const bloco = dim.getBlock(pos);
  const src = bloco?.getComponent("minecraft:inventory")?.container;
  if (!src || src.emptySlotsCount === src.size) return 0;
  const comRegra = rede.destinos.filter((d) => !vazio(d.mapa));
  if (!comRegra.length) return 0;
  const conts = new Map();
  const cont = (d) => {
    if (!conts.has(d.chave)) conts.set(d.chave, contDe(dim, d.pos));
    return conts.get(d.chave);
  };
  // Pilhas incompletas de um baú sem casa vazia: lidas uma vez por passada, até ele receber algo.
  const incompletas = new Map();
  const cabe = (d, dst, item) => {
    if (dst.emptySlotsCount) return true;
    if (!incompletas.has(d.chave)) incompletas.set(d.chave, pilhasIncompletas(dst));
    return incompletas.get(d.chave).some((x) => x.isStackableWith(item));
  };
  // shortcut: com parte da rede fora da área carregada, Sobras não recebe nada: o item pode ter baú lá.
  // Rede que nunca carrega inteira fica sem Sobras; se incomodar, guardar as regras dos baús distantes.
  let parcial = rede.parcial;
  let alguemPerto = false;
  try { alguemPerto = dim.getPlayers({ location: pos, maxDistance: VER_CARGA_RAIO }).length > 0; } catch { /* sem jogadores */ }
  let movidas = 0;
  for (let s = 0; s < src.size && movidas < limite; s++) {
    const item = src.getItem(s);
    if (!item) continue;
    const info = infoDe(item);
    const ordem = ordemDestinos(info, comRegra);
    if (!ordem.length) continue;
    let recebeu;
    for (const k of ordem) {
      const d = comRegra.find((x) => x.chave === k);
      if (parcial && nivelDe(info, d.mapa) === SOBRAS) break;
      const dst = cont(d);
      if (!dst && tipoEm(dim, d.pos) === undefined) parcial = true;
      if (!dst || !cabe(d, dst, item)) continue;
      const antes = src.getItem(s)?.amount ?? 0;
      let resto;
      try { resto = src.transferItem(s, dst); } catch (e) { warn("transferItem", e); continue; }
      if ((src.getItem(s)?.amount ?? 0) < antes) { recebeu ??= d; incompletas.delete(k); }
      if (resto === undefined) break;
    }
    if (!recebeu) continue;
    if (alguemPerto && movidas < 16) { // "Separar agora" pode mover muito: anima só as primeiras
      const cat = info.cats[0];
      const cor = COR_CARGA[cat] ?? (recebeu.mapa.s ? COR_CARGA.sobras : COR_CARGA.outro);
      animaCarga(dim, caminhoAte(rede.busca, recebeu.pos), cor, movidas * 3);
    }
    movidas++;
  }
  return movidas;
}

export function pilhasIncompletas(c) {
  const r = [];
  for (let i = 0; i < c.size; i++) { const x = c.getItem(i); if (x && x.amount < x.maxAmount) r.push(x); }
  return r;
}

const REDE_TTL = 300; // ticks (15 s)
const redes = new Map(); // chave do principal -> { rede, ate }

/**
 * A rede do principal em `pos`, guardada por REDE_TTL. As regras são relidas toda vez.
 * shortcut: baú ou condutor que muda sem jogador (pistão, comando) entra em até 15 s.
 */
export function redeEmCache(dim, pos) {
  const kc = chaveDe(dim, pos);
  let c = redes.get(kc);
  if (!c || system.currentTick >= c.ate) {
    const primeira = !c;
    c = { rede: redeDe(dim, pos), ate: system.currentTick + REDE_TTL };
    redes.set(kc, c);
    // conserta encaixe velho (de antes do addon ou de bloco movido sem jogador) só na 1ª montagem: custa 7 leituras por condutor
    if (primeira) for (const cd of c.rede.condutores) atualizar(dim, cd);
  } else {
    for (const d of c.rede.destinos) d.mapa = mapaDe(d.chave);
  }
  return c.rede;
}

/** Vence todas as redes guardadas: a próxima leitura de cada uma anda pelos condutores de novo. */
export function esqueceRedes() {
  for (const c of redes.values()) c.ate = 0;
}

function passada() {
  const vistos = new Set();
  for (const k of principais()) {
    const { dim: dimId, pos } = lerChave(k);
    let dim;
    try { dim = world.getDimension(dimId); } catch { continue; }
    const t = tipoEm(dim, pos);
    if (t === undefined) continue; // área não carregada: espera alguém chegar perto
    if (!DUPLAVEIS.includes(t)) { // sumiu sem quebra nem explosão (pistão, comando)
      removePrincipal(k);
      tiraSelo(dim, pos);
      continue;
    }
    const kc = chaveDe(dim, pos);
    if (vistos.has(kc)) continue;
    vistos.add(kc);
    poeSelo(dim, pos);
    // Principal vazio: nada a separar. Pular evita refazer a busca da rede a cada 2 s (pesava ~40% da CPU).
    let src;
    try { src = dim.getBlock(pos)?.getComponent("minecraft:inventory")?.container; } catch { /* sem inventário */ }
    if (!src || src.emptySlotsCount === src.size) continue;
    try {
      separar(dim, pos, PILHAS_POR_VEZ, redeEmCache(dim, pos));
    } catch (e) { warn("separar", e); }
  }
}

// 2 ticks: antes disso o jogo ainda não juntou (ou separou) as metades de um baú duplo.
function mexeuNaRede(tipo) {
  if (tipo === CONDUTOR_ID || tipo === BAU_ID || CONTEINERES.includes(tipo)) system.runTimeout(esqueceRedes, 2);
}

export function iniciarSeparador() {
  world.afterEvents.playerPlaceBlock.subscribe((ev) => mexeuNaRede(ev.block.typeId));
  world.afterEvents.playerBreakBlock.subscribe((ev) => mexeuNaRede(ev.brokenBlockPermutation.type.id));
  world.afterEvents.blockExplode.subscribe((ev) => mexeuNaRede(ev.explodedBlockPermutation.type.id));
  system.runInterval(() => {
    try { passada(); } catch (e) { warn("passada", e); }
  }, INTERVALO_TICKS);
}
