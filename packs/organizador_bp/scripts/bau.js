// Baú Organizador: vira um baú comum ao ser colocado (tela de baú, baú duplo e funil de graça) e fica
// registrado como principal, com o selo de cobre em cima. Quebrar devolve o Baú Organizador.
import { world, system, BlockPermutation, ItemStack } from "@minecraft/server";
import { chave, menor } from "./lib/chave.js";
import { vazio, mapaVazio, mapaQueMuda } from "./lib/regras.js";
import { BAU_ID, CONTEINERES, DUPLAVEIS } from "./lib/config.js";
import { addPrincipal, removePrincipal, principais, poeSelo, tiraSelo, avisa, mapaDe, salvarMapa, metades, esqueceGuardada } from "./mundo.js";
import { atualizarEmVolta } from "./condutor.js";
import { warn } from "./log.js";

const criativo = (p) => String(p?.getGameMode?.() ?? "").toLowerCase() === "creative";

/**
 * O Baú Organizador é um bloco próprio só para ter ícone 3D (o modelo do baú com o selo de cobre).
 * Assim que alguém coloca, ele vira um baú comum virado para a mesma direção e entra no registro.
 */
function virarBau(block, player) {
  const dim = block.dimension;
  const pos = { x: block.location.x, y: block.location.y, z: block.location.z };
  let frente = "south";
  try { frente = block.permutation.getState("minecraft:cardinal_direction") ?? frente; } catch { /* sem estado */ }
  let perm;
  try {
    perm = BlockPermutation.resolve("minecraft:chest", { "minecraft:cardinal_direction": frente });
  } catch {
    perm = BlockPermutation.resolve("minecraft:chest");
  }
  block.setPermutation(perm);
  addPrincipal(chave(dim.id, pos));
  poeSelo(dim, pos);
  atualizarEmVolta(dim, pos);
  if (player) avisa(player, "org.msg.colocado");
}

/** Troca um baú comum que caiu no chão pelo item Baú Organizador. */
function trocaDrop(dim, pos) {
  const centro = { x: pos.x + 0.5, y: pos.y + 0.5, z: pos.z + 0.5 };
  let itens = [];
  try { itens = dim.getEntities({ type: "minecraft:item", location: centro, maxDistance: 1.5 }); } catch { return; }
  for (const e of itens) {
    const st = e.getComponent("minecraft:item")?.itemStack;
    if (st?.typeId !== "minecraft:chest") continue;
    const resto = st.amount - 1;
    const onde = e.location;
    e.remove();
    if (resto > 0) dim.spawnItem(new ItemStack("minecraft:chest", resto), onde);
    dim.spawnItem(new ItemStack(BAU_ID, 1), onde);
    return;
  }
}

/** Leva a regra da chave velha para a nova (baú duplo formado ou desfeito). */
function moverMapa(de, para) {
  if (de === para) return;
  const m = mapaQueMuda(mapaDe(de), mapaDe(para));
  if (!m) return;
  salvarMapa(para, m);
  salvarMapa(de, mapaVazio());
}

/** Baú novo virou duplo com um vizinho: se a metade nova é a de menor posição, a regra do vizinho vem para ela. */
function juntouBau(dim, pos) {
  const [, par] = metades(dim, pos);
  if (par) moverMapa(chave(dim.id, par), chave(dim.id, menor(pos, par)));
}

// Metade de menor posição de um baú duplo sendo quebrada: chave -> chave da metade que fica.
const regraVaiPara = new Map();

/** Antes de o baú sumir, enquanto ainda dá para ver o par. `somem`: chaves que somem junto (explosão). */
function vaiQuebrar(dim, pos, somem = new Set()) {
  const k = chave(dim.id, pos);
  regraVaiPara.delete(k); // uma quebra cancelada por outro addon pode ter deixado um par velho
  const [, par] = metades(dim, pos);
  if (!par || menor(pos, par) !== pos) return;
  const kp = chave(dim.id, par);
  if (!somem.has(kp)) regraVaiPara.set(k, kp);
}

/** Depois de quebrado ou explodido: sai do registro, devolve o item e cuida da regra. */
function quebrou(dim, pos, tipo, devolve) {
  const k = chave(dim.id, pos);
  if (DUPLAVEIS.includes(tipo) && principais().includes(k)) {
    removePrincipal(k);
    tiraSelo(dim, pos);
    if (devolve) system.run(() => { try { trocaDrop(dim, pos); } catch (e) { warn("trocaDrop", e); } });
  }
  // baú destino quebrado: o mapa dele some junto
  if (!CONTEINERES.includes(tipo)) return;
  const para = regraVaiPara.get(k);
  regraVaiPara.delete(k);
  try {
    if (para) moverMapa(k, para); // a metade que fica continua com a regra
    const m = mapaDe(k);
    if (!vazio(m) || m.n) salvarMapa(k, mapaVazio());
  } catch (e) { warn("mapa quebrado", e); }
}

export function iniciarBau() {
  world.afterEvents.playerPlaceBlock.subscribe((ev) => {
    // Um baú que sumiu daqui sem quebra nem explosão (comando) deixou a regra gravada na posição: baú novo começa sem regra.
    if (CONTEINERES.includes(ev.block.typeId)) {
      const k = chave(ev.dimension.id, ev.block.location);
      salvarMapa(k, mapaVazio());
      try { esqueceGuardada(k); } catch (e) { warn("esqueceGuardada", e); }
    }
    if (DUPLAVEIS.includes(ev.block.typeId)) {
      const dim = ev.dimension, pos = { ...ev.block.location };
      // 2 ticks: o jogo ainda não juntou as metades (o inventário só passa a 54 casas depois)
      system.runTimeout(() => { try { juntouBau(dim, pos); } catch (e) { warn("juntouBau", e); } }, 2);
    }
    if (ev.block.typeId !== BAU_ID) return;
    try { virarBau(ev.block, ev.player); } catch (e) { warn("virarBau", e); }
  });
  world.beforeEvents.playerBreakBlock.subscribe((ev) => {
    if (!DUPLAVEIS.includes(ev.block.typeId)) return;
    try { vaiQuebrar(ev.dimension, ev.block.location); } catch (e) { warn("antes de quebrar", e); }
  });
  world.afterEvents.playerBreakBlock.subscribe((ev) =>
    quebrou(ev.dimension, ev.block.location, ev.brokenBlockPermutation?.type?.id, !criativo(ev.player)));
  world.beforeEvents.explosion.subscribe((ev) => {
    try {
      const baus = ev.getImpactedBlocks().filter((b) => DUPLAVEIS.includes(b.typeId)).map((b) => b.location);
      const somem = new Set(baus.map((p) => chave(ev.dimension.id, p)));
      for (const p of baus) vaiQuebrar(ev.dimension, p, somem);
    } catch (e) { warn("antes de explodir", e); }
  });
  world.afterEvents.blockExplode.subscribe((ev) =>
    quebrou(ev.dimension, ev.block.location, ev.explodedBlockPermutation.type.id, true));
}
