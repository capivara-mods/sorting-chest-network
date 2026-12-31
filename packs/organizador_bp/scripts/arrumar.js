// "Arrumar": depois de dividir a rede, leva cada pilha para o baú melhor para ela, aos poucos e direto de baú
// para baú. Uma pilha só anda para um baú de nível melhor (lib/regras.js), então isso sempre termina.
import { world, system } from "@minecraft/server";
import { nivelDe, vazio, SOBRAS } from "./lib/regras.js";
import { lerChave } from "./lib/chave.js";
import { INTERVALO_TICKS, LEITURAS_POR_VEZ, PILHAS_POR_VEZ, VER_CARGA_RAIO } from "./lib/config.js";
import { chavesPrincipais, chaveDe, tipoEm, avisa } from "./mundo.js";
import { contDe, infoDe, pilhasIncompletas, redeEmCache } from "./separador.js";
import { warn } from "./log.js";

// chave do principal -> { total, feitas, i: baú, s: casa, voltas: baús vistos desde a última mudança, presas, regras, memoria }
// shortcut: só na memória. Reiniciar o servidor para a arrumação; "Mapear e arrumar" de novo continua.
const ativas = new Map();

export const arrumacaoDe = (kp) => ativas.get(kp);
export const pararDeArrumar = (kp) => ativas.delete(kp);
export function arrumar(dim, pos, total) {
  if (total) ativas.set(chaveDe(dim, pos), { total, feitas: 0, espera: 0, ...inicio() });
}
/** Começo de uma volta pelos baús, sem nada lembrado. */
const inicio = () => ({ i: 0, s: 0, voltas: 0, presas: 0, mexeu: false, memoria: { ordem: new Map(), incompletas: new Map(), erradas: new Map() } });

/**
 * Leva a pilha da casa `s` de `d` para um baú melhor. Devolve "foi", "presa" (há baú melhor, mas sem lugar),
 * "depois" (já leu demais nesta passada: tentar de novo na próxima) ou undefined (já está no lugar).
 * O que foi lido dos outros baús fica em `memoria` entre as passadas e é conferido na hora de mexer: sem isso,
 * uma rede grande e toda cheia seria relida inteira para cada pilha.
 */
function levar(rede, d, c, s, item, p, memoria) {
  const info = infoDe(item);
  const agora = nivelDe(info, d.mapa);
  if (!memoria.ordem.has(info.id)) {
    memoria.ordem.set(info.id, rede.destinos.map((x) => ({ x, n: nivelDe(info, x.mapa) })).filter((y) => y.n <= SOBRAS).sort((a, b) => a.n - b.n));
  }
  const ordem = memoria.ordem.get(info.id);
  if (!ordem.length || ordem[0].n >= agora) return undefined;
  const melhores = ordem.filter((y) => y.n < agora && !(rede.parcial && y.n === SOBRAS)); // baú longe pode ser o certo: Sobras espera
  const lembra = (oque, x, dst, le) => {
    if (!memoria[oque].has(x.chave)) { memoria[oque].set(x.chave, le(dst, x)); p.lidas += dst.size; }
    return memoria[oque].get(x.chave);
  };
  const cansou = (oque, x) => p.lidas >= LEITURAS_POR_VEZ && !memoria[oque].has(x.chave);

  for (const { x } of melhores) {
    const dst = p.cont(x);
    if (!dst) return "depois"; // a área descarregou agora: espera a rede ser lida de novo, em até 15 s
    if (!dst.emptySlotsCount) {
      if (cansou("incompletas", x)) return "depois";
      if (!lembra("incompletas", x, dst, pilhasIncompletas).some((y) => y.typeId === info.id && y.isStackableWith(item))) continue;
    }
    const antes = item.amount;
    c.transferItem(s, dst);
    esquece(memoria, x);
    if ((c.getItem(s)?.amount ?? 0) < antes) return "foi";
  }
  // Todos cheios: troca com uma pilha que também esteja no lugar errado lá e não fique pior aqui.
  for (const { x } of melhores) {
    const dst = p.cont(x);
    if (!dst) return "depois";
    if (cansou("erradas", x)) return "depois";
    const t = lembra("erradas", x, dst, pilhasErradas).find((y) => nivelDe(y.info, d.mapa) <= y.n);
    if (!t) continue;
    esquece(memoria, x);
    if (dst.getItem(t.slot)?.typeId !== t.info.id) return "depois"; // alguém mexeu nesse baú: ler de novo
    c.swapItems(s, t.slot, dst);
    return "foi";
  }
  return melhores.length ? "presa" : undefined;
}

function esquece(memoria, d) { memoria.incompletas.delete(d.chave); memoria.erradas.delete(d.chave); }

/** As pilhas que só estão num baú por Sobras, ou que ele nem aceita. */
function pilhasErradas(c, d) {
  const l = [];
  for (let slot = 0; slot < c.size; slot++) {
    const it = c.getItem(slot);
    if (!it) continue;
    const info = infoDe(it), n = nivelDe(info, d.mapa);
    if (n >= SOBRAS) l.push({ slot, info, n });
  }
  return l;
}

/** Uma passada na rede do principal em `pos`. Devolve true quando acabou. */
function passo(dim, pos, a) {
  const rede = redeEmCache(dim, pos);
  const ds = rede.destinos;
  if (!ds.length) return true;
  const regras = ds.map((d) => d.chave + JSON.stringify(d.mapa)).join();
  if (regras !== a.regras) Object.assign(a, inicio(), { regras }); // rede ou regra mudou: recomeça a volta
  const conts = new Map();
  const p = { lidas: 0, cont(d) { if (!conts.has(d.chave)) conts.set(d.chave, contDe(dim, d.pos)); return conts.get(d.chave); } };
  let foram = 0;
  const pode = () => foram < PILHAS_POR_VEZ && p.lidas < LEITURAS_POR_VEZ;
  while (pode()) {
    // uma volta inteira sem mover nada: acabou (ou falta a parte da rede que está longe)
    if (a.voltas >= ds.length) {
      if (!rede.parcial) return true;
      Object.assign(a, inicio(), { espera: system.currentTick + 600 });
      return false;
    }
    const d = ds[a.i];
    const c = p.cont(d);
    if (!c) return false;
    const casas = vazio(d.mapa) ? 0 : c.size; // baú sem regra (ligado no meio, ou que estava longe): ninguém mandou arrumar
    for (; a.s < casas && pode(); a.s++) {
      p.lidas++;
      const item = c.getItem(a.s);
      if (!item) continue;
      let r;
      try { r = levar(rede, d, c, a.s, item, p, a.memoria); } catch (e) { warn("arrumar", e); continue; }
      if (r === "depois") return false; // esta casa de novo na próxima passada
      if (r === "foi") { foram++; a.feitas++; a.mexeu = true; esquece(a.memoria, d); } else if (r === "presa") a.presas++;
    }
    if (a.s < casas) return false; // continua desta casa na próxima passada
    a.s = 0;
    a.i = (a.i + 1) % ds.length;
    if (a.mexeu) Object.assign(a, { mexeu: false, voltas: 0, presas: 0 }); else a.voltas++;
  }
  return false;
}

function passada() {
  for (const [kp, a] of ativas) {
    const { dim: dimId, pos } = lerChave(kp);
    try {
      const dim = world.getDimension(dimId);
      if (system.currentTick < a.espera || tipoEm(dim, pos) === undefined) continue; // ninguém perto: espera
      if (!chavesPrincipais(dim).has(kp)) { ativas.delete(kp); continue; } // o Baú Organizador foi quebrado
      const antes = a.feitas, acabou = passo(dim, pos, a);
      if (acabou) ativas.delete(kp);
      else if (a.feitas === antes) continue; // nada andou (esperando a parte da rede que está longe): sem aviso
      for (const pl of dim.getPlayers({ location: pos, maxDistance: VER_CARGA_RAIO })) {
        if (!acabou) avisa(pl, "org.rede.andando", [a.feitas, Math.max(a.total, a.feitas)]);
        else if (a.presas) avisa(pl, "org.rede.pronto_presas", [a.feitas, a.presas]);
        else avisa(pl, "org.rede.pronto", [a.feitas]);
      }
    } catch (e) { warn("arrumar", e); }
  }
}

export function iniciarArrumacao() {
  system.runInterval(passada, INTERVALO_TICKS);
}
