// Sala de teste pronta, só pelo console do servidor: /scriptevent org:demo <x> <y> <z>
// (y = altura dos pés, em cima do chão). Monta um Baú Organizador, 12 condutores, 12 baús com
// regras e cheios de itens, e um baú de kit com Mapeadores. Rodar de novo refaz tudo do zero.
//
// Testes pelo console (x y z = o Baú Organizador):
//   /scriptevent org:teste sem_regra x y z  -> estende o tubo com 6 baús sem regra (misturados) e 2 vazios
//   /scriptevent org:teste mapear x y z     -> roda o "mapear baús sem regra" e mostra o resumo
//   /scriptevent org:teste ver x y z        -> mostra a regra e o conteúdo de cada baú da rede
//   /scriptevent org:teste rede30 x y z     -> outra sala: Baú Organizador com 30 baús sem regra e tudo misturado
//   /scriptevent org:teste sala x y z       -> a rede30 com placas, luz, baús de "chegada" para jogar no Baú Organizador e kit
//   /scriptevent org:teste conta x y z      -> soma cada item da rede (para comparar antes e depois de arrumar)
//   /scriptevent org:teste dividir x y z    -> "Dividir a rede" com a sugestão, e arruma
//   /scriptevent org:teste desfazer x y z   -> volta as regras de antes
//   /scriptevent org:icones                 -> abre (para quem digitou, ou para todos se for o console) uma tela com os jeitos de apontar uma imagem
import { system, world, BlockPermutation, ItemStack, ScriptEventSource } from "@minecraft/server";
import { CustomForm } from "@minecraft/server-ui";
import { chave } from "./lib/chave.js";
import { mapaVazio } from "./lib/regras.js";
import { BAU_ID, CONDUTOR_ID, MAPEADOR_ID } from "./lib/config.js";
import { addPrincipal, poeSelo, salvarMapa, mapaDe } from "./mundo.js";
import { lerParaMapear, mapearTodos } from "./mapear_todos.js";
import { lerRede } from "./buscar.js";
import { resumo } from "./lib/busca.js";
import { carga, novoEstado, sugerir } from "./lib/dividir.js";
import { imagemDe, texturaDe } from "./lib/icones.js";
import { ICONES_SERVIDOR, PACOTES } from "./lib/servidor_icones.js";
import { aplicar, desfazer, tiposDe } from "./dividir.js";
import { atualizar } from "./condutor.js";
import { esqueceRedes } from "./separador.js";
import { warn } from "./log.js";

// [id sem "minecraft:", quantidade por pilha, pilhas]
const SALA = [
  { mapa: { c: ["minerios"] }, itens: [["iron_ingot", 64, 4], ["gold_ingot", 64, 2], ["diamond", 40, 1], ["coal", 64, 3], ["copper_ingot", 64, 2], ["raw_iron", 64, 1]] },
  { mapa: { c: ["minerios"] }, itens: [["iron_ingot", 64, 3], ["iron_ingot", 20, 1], ["emerald", 30, 1], ["lapis_lazuli", 64, 1]] },
  { mapa: { c: ["pedra"] }, itens: [["cobblestone", 64, 10], ["stone", 64, 5], ["cobbled_deepslate", 64, 4], ["dirt", 64, 3]] },
  { mapa: { c: ["madeira"] }, itens: [["oak_log", 64, 4], ["spruce_log", 64, 2], ["oak_planks", 64, 5], ["stick", 64, 1]] },
  { mapa: { c: ["comida"] }, itens: [["bread", 64, 1], ["cooked_beef", 32, 1], ["apple", 20, 1], ["golden_carrot", 64, 1], ["baked_potato", 40, 1]] },
  { mapa: { c: ["ferramentas"] }, itens: [["diamond_pickaxe", 1, 3], ["iron_sword", 1, 2], ["bow", 1, 1], ["shears", 1, 1]] },
  { mapa: { c: ["armaduras"] }, itens: [["iron_helmet", 1, 1], ["iron_chestplate", 1, 1], ["diamond_boots", 1, 2]] },
  { mapa: { c: ["redstone"] }, itens: [["redstone", 64, 3], ["repeater", 32, 1], ["piston", 20, 1], ["hopper", 10, 1], ["redstone_torch", 64, 1]] },
  { mapa: { c: ["plantas", "drops"] }, itens: [["wheat_seeds", 64, 1], ["bone", 40, 1], ["string", 50, 1], ["gunpowder", 30, 1], ["ender_pearl", 16, 2]] },
  { mapa: { i: ["minecraft:torch"] }, itens: [["torch", 64, 6]] },
  { mapa: { s: true }, itens: [["iron_ingot", 30, 1], ["glass", 64, 5], ["white_wool", 64, 3], ["book", 20, 1], ["name_tag", 3, 1], ["saddle", 1, 1]] },
  { mapa: { c: ["pocoes"] }, itens: [] },
];
const N_CONDUTORES = 12;

const bau = (dim, p, face) =>
  dim.getBlock(p).setPermutation(BlockPermutation.resolve("minecraft:chest", { "minecraft:cardinal_direction": face }));

function pilha(id, qtd) {
  const st = new ItemStack(id.includes(":") ? id : "minecraft:" + id, 1);
  st.amount = Math.min(qtd, st.maxAmount);
  return st;
}

function encher(dim, p, itens) {
  const c = dim.getBlock(p)?.getComponent("minecraft:inventory")?.container;
  if (!c) { warn("demo", `baú sem inventário em ${p.x} ${p.y} ${p.z}`); return; }
  let s = 0;
  for (const [id, qtd, n] of itens) {
    for (let k = 0; k < n && s < c.size; k++) {
      try { c.setItem(s++, pilha(id, qtd)); } catch (e) { warn("demo item " + id, e); }
    }
  }
}

function montar(dim, o) {
  const { x, y, z } = o;
  const run = (cmd) => dim.runCommand(cmd);
  run(`fill ${x - 3} ${y} ${z - 4} ${x + N_CONDUTORES + 2} ${y + 4} ${z + 4} air`);
  run(`fill ${x - 3} ${y - 1} ${z - 4} ${x + N_CONDUTORES + 2} ${y - 1} ${z + 4} polished_andesite`);
  run(`kill @e[type=item,x=${x - 3},y=${y},z=${z - 4},dx=${N_CONDUTORES + 5},dy=4,dz=8]`);

  bau(dim, o, "west");
  addPrincipal(chave(dim.id, o));
  poeSelo(dim, o);

  const conds = [];
  for (let i = 1; i <= N_CONDUTORES; i++) {
    const p = { x: x + i, y, z };
    dim.getBlock(p).setPermutation(BlockPermutation.resolve(CONDUTOR_ID));
    conds.push(p);
  }
  // baús dos dois lados do tubo, com um bloco de folga entre eles (nenhum vira baú duplo)
  const baus = SALA.map((d, i) => {
    const lado = i % 2 === 0 ? -1 : 1;
    const p = { x: x + 1 + Math.floor(i / 2) * 2, y, z: z + lado };
    bau(dim, p, lado < 0 ? "north" : "south");
    salvarMapa(chave(dim.id, p), { ...mapaVazio(), ...d.mapa });
    return p;
  });
  const kit = { x: x - 2, y, z: z + 2 };
  bau(dim, kit, "east");

  // um tick depois: os baús já têm inventário
  system.runTimeout(() => {
    try {
      for (const p of conds) atualizar(dim, p);
      SALA.forEach((d, i) => encher(dim, baus[i], d.itens));
      encher(dim, kit, [[MAPEADOR_ID, 1, 2], [BAU_ID, 1, 1]]);
      console.warn(`[org] demo pronta em ${x} ${y} ${z}`);
    } catch (e) { warn("demo encher", e); }
  }, 2);
}

// 6 baús sem regra com itens misturados e 2 vazios, no fim do tubo da sala
const SEM_REGRA = [
  [["torch", 64, 1], ["glass", 32, 1], ["white_wool", 16, 1]],
  [["cobblestone", 64, 1], ["oak_log", 20, 1], ["bread", 10, 1]],
  [["diamond_sword", 1, 1], ["arrow", 64, 1]],
  [["ladder", 32, 1], ["lantern", 8, 1]],
  [["pumpkin", 16, 1], ["melon_slice", 30, 1]],
  [["flower_pot", 5, 1], ["painting", 3, 1], ["org:mapeador", 1, 1]],
  [],
  [],
];

function semRegra(dim, o) {
  const { x, y, z } = o;
  const x0 = x + N_CONDUTORES + 1;
  const n = SEM_REGRA.length / 2;
  dim.runCommand(`fill ${x0} ${y} ${z - 4} ${x0 + 2 * n} ${y + 4} ${z + 4} air`);
  dim.runCommand(`fill ${x0} ${y - 1} ${z - 4} ${x0 + 2 * n} ${y - 1} ${z + 4} polished_andesite`);
  const conds = [];
  for (let i = 0; i < 2 * n; i++) {
    const p = { x: x0 + i, y, z };
    dim.getBlock(p).setPermutation(BlockPermutation.resolve(CONDUTOR_ID));
    conds.push(p);
  }
  const baus = SEM_REGRA.map((_, i) => {
    const lado = i % 2 === 0 ? -1 : 1;
    const p = { x: x0 + Math.floor(i / 2) * 2, y, z: z + lado };
    bau(dim, p, lado < 0 ? "north" : "south");
    salvarMapa(chave(dim.id, p), mapaVazio());
    return p;
  });
  system.runTimeout(() => {
    try {
      for (const p of conds) atualizar(dim, p);
      atualizar(dim, { x: x0 - 1, y, z });
      SEM_REGRA.forEach((itens, i) => encher(dim, baus[i], itens));
      console.warn(`[org] teste: ${SEM_REGRA.length} baús sem regra de x=${x0} a ${x0 + 2 * n - 1}`);
    } catch (e) { warn("teste sem_regra", e); }
  }, 2);
}

const MISTURA = ("coal iron_ingot gold_ingot diamond emerald raw_copper redstone lapis_lazuli stone cobblestone dirt sand gravel deepslate granite " +
  "oak_log spruce_log birch_planks stick wheat_seeds oak_sapling sugar_cane bone_meal bread apple cooked_beef carrot bone string gunpowder glow_ink_sac " +
  "ender_pearl diamond_pickaxe iron_sword bow iron_helmet diamond_chestplate leather_boots repeater piston hopper torch lantern painting white_carpet bed " +
  "glass white_wool brick_block stone_brick_stairs wooden_door enchanted_book potion white_dye bucket name_tag saddle moch:couro " +
  "sols_space:polished_moon_stone aviao:bagageiro").split(" ");

// pilhas em cada baú da rede30: uns lotados, uns pela metade, uns quase vazios
const CHEIOS = [27, 14, 20, 27, 6, 18, 27, 10, 22, 3];

/** 30 baús, 15 de cada lado do tubo, com 522 pilhas espalhadas (sempre as mesmas). */
function rede30(dim, o) {
  const { x, y, z } = o, n = 30;
  dim.runCommand(`fill ${x - 3} ${y} ${z - 4} ${x + n + 2} ${y + 4} ${z + 4} air`);
  dim.runCommand(`fill ${x - 3} ${y - 1} ${z - 4} ${x + n + 2} ${y - 1} ${z + 4} polished_andesite`);
  bau(dim, o, "west");
  addPrincipal(chave(dim.id, o));
  poeSelo(dim, o);
  const conds = Array.from({ length: n }, (_, i) => ({ x: x + 1 + i, y, z }));
  for (const p of conds) dim.getBlock(p).setPermutation(BlockPermutation.resolve(CONDUTOR_ID));
  const baus = Array.from({ length: n }, (_, i) => {
    const lado = i % 2 === 0 ? -1 : 1;
    const p = { x: x + 1 + Math.floor(i / 2) * 2, y, z: z + lado };
    bau(dim, p, lado < 0 ? "north" : "south");
    salvarMapa(chave(dim.id, p), mapaVazio());
    return p;
  });
  system.runTimeout(() => {
    try {
      for (const p of conds) atualizar(dim, p);
      baus.forEach((p, i) => encher(dim, p, Array.from({ length: CHEIOS[i % CHEIOS.length] }, (_, k) => [MISTURA[(i * 17 + k * 13) % MISTURA.length], 10 + ((i * 7 + k * 5) % 55), 1])));
      console.warn(`[org] teste: rede de ${n} baús pronta`);
    } catch (e) { warn("teste rede30", e); }
  }, 2);
}

// coisas para jogar no Baú Organizador depois de dividir a rede
const CHEGADA = [
  [["raw_iron", 64, 2], ["diamond", 12, 1], ["oak_log", 64, 2], ["cobblestone", 64, 3], ["bread", 30, 1], ["torch", 64, 1], ["string", 20, 1], ["white_wool", 32, 1]],
  [["iron_pickaxe", 1, 2], ["golden_helmet", 1, 1], ["potion", 1, 2], ["redstone", 64, 1], ["oak_sapling", 10, 1], ["painting", 8, 1], ["name_tag", 4, 1], ["glow_ink_sac", 16, 1], ["moch:couro", 1, 1]],
];

function placa(dim, p, texto) {
  const b = dim.getBlock(p);
  b.setPermutation(BlockPermutation.resolve("minecraft:standing_sign", { ground_sign_direction: 4 })); // de frente para quem chega pelo oeste
  b.getComponent("minecraft:sign")?.setText(texto);
}

function sala(dim, o) {
  const { x, y, z } = o;
  rede30(dim, o);
  dim.runCommand(`fill ${x - 6} ${y} ${z - 4} ${x - 4} ${y + 4} ${z + 4} air`);
  dim.runCommand(`fill ${x - 6} ${y - 1} ${z - 4} ${x - 4} ${y - 1} ${z + 4} polished_andesite`);
  for (let i = -5; i <= 31; i += 6) for (const lado of [-3, 3]) dim.setBlockType({ x: x + i, y: y - 1, z: z + lado }, "minecraft:sea_lantern");
  const a = { x: x - 1, y, z: z - 4 }, b = { x: x - 1, y, z: z - 2 }, kit = { x: x - 1, y, z: z + 3 };
  for (const p of [a, b, kit]) bau(dim, p, "west");
  system.runTimeout(() => {
    try {
      encher(dim, a, CHEGADA[0]);
      encher(dim, b, CHEGADA[1]);
      encher(dim, kit, [[MAPEADOR_ID, 1, 2], [CONDUTOR_ID, 64, 1], ["chest", 64, 1], ["barrel", 16, 1]]);
      placa(dim, { x: x - 1, y, z: z + 1 }, "BAÚ ORGANIZADOR\nclique nele com\no Mapeador");
      placa(dim, { x: x - 1, y, z: z - 3 }, "CHEGADA\npegue e jogue no\nBaú Organizador");
      placa(dim, { x: x - 1, y, z: z + 4 }, "KIT\nMapeador, tubos\ne baús");
    } catch (e) { warn("teste sala", e); }
  }, 4);
}

function ver(dim, o) {
  const linhas = lerParaMapear(dim, o).map((d) => {
    const m = mapaDe(d.chave);
    const regra = m.s ? "SOBRAS" : [...m.i.map((i) => i.replace("minecraft:", "")), ...m.c.map((c) => "cat:" + c), ...m.m.map((x) => "mod:" + x)].join(",") || "-";
    const cont = {};
    let c;
    try { c = dim.getBlock(d.pos)?.getComponent("minecraft:inventory")?.container; } catch { /* descarregado */ }
    if (c) for (let s = 0; s < c.size; s++) { const it = c.getItem(s); if (it) cont[it.typeId.replace("minecraft:", "")] = (cont[it.typeId.replace("minecraft:", "")] ?? 0) + it.amount; }
    return `${d.pos.x},${d.pos.z} regra=[${regra}] itens=[${Object.entries(cont).map(([k, v]) => k + "x" + v).join(",")}]`;
  });
  console.warn(`[org] ver: ${linhas.length} baús\n` + linhas.join("\n"));
}

function teste(dim, cmd, o) {
  esqueceRedes(); // a sala é montada por comando, sem jogador
  if (cmd === "sem_regra") return semRegra(dim, o);
  if (cmd === "rede30") return rede30(dim, o);
  if (cmd === "sala") return sala(dim, o);
  if (cmd === "ver") return ver(dim, o);
  if (cmd === "conta") {
    const r = resumo(lerRede(dim, o).itens).map((x) => x.id.replace("minecraft:", "") + "=" + x.total).sort();
    return console.warn(`[org] conta: ${r.length} tipos | ${r.join(" ")}`);
  }
  if (cmd === "dividir") {
    const { itens, baus } = lerRede(dim, o);
    const e = novoEstado(baus, tiposDe(itens));
    sugerir(e);
    const c = [...carga(e)].map(([l, p]) => `${l ?? "sobras"}:${e.dono.filter((d) => d === l).length} baús/${p} pilhas`);
    return console.warn(`[org] dividir: ${baus.length} baús, ${aplicar(dim, o, e)} pilhas fora do lugar | ${c.join(" ")}`);
  }
  if (cmd === "desfazer") return console.warn(`[org] desfazer: ${desfazer(dim, o)} baús voltaram`);
  if (cmd === "mapear") {
    const p = mapearTodos(dim, o);
    return console.warn(`[org] mapear: ${p.mapear.length} mapeados, ${p.vazios.length} vazios, ${p.comRegra} já tinham regra | ` +
      p.mapear.map((x) => x.chave.split("|")[1] + "=" + x.ids.map((i) => i.replace("minecraft:", "")).join("+")).join(" "));
  }
  warn("teste", "use: sem_regra | rede30 | sala | mapear | ver | conta | dividir | desfazer <x> <y> <z>");
}

/** A imagem de cada letra vem de um lugar: a que aparecer diz o que o jogo aceita. (Textura do Minecraft pelo uuid dele: não aparece.) */
function telaIcones(player) {
  const f = new CustomForm(player, "Teste de ícones");
  const poe = (l, imageDetails) => f.button(l, () => {}, { imageDetails });
  poe("A: nossa", imagemDe("org:mapeador"));
  poe("B: cópia do jogo", imagemDe("minecraft:diamond"));
  poe("C: cópia de mod", imagemDe("moch:couro"));
  // se esta aparecer, os mods não precisam de cópia: só as texturas do jogo
  poe("D: direto do pack do mod", { imagePackId: PACOTES[Number(ICONES_SERVIDOR["moch:couro"]?.split("|")[1])] ?? "", imageSrc: texturaDe("moch:couro") + ".png" });
  f.closeButton();
  f.show().catch((e) => warn("telaIcones", e));
}

export function iniciarDemo() {
  system.afterEvents.scriptEventReceive.subscribe((ev) => {
    if (ev.id !== "org:icones") return;
    if (ev.sourceType === ScriptEventSource.Server) for (const p of world.getAllPlayers()) telaIcones(p);
    else if (ev.sourceEntity?.typeId === "minecraft:player") telaIcones(ev.sourceEntity); // o /scriptevent já pede operador
  });
  system.afterEvents.scriptEventReceive.subscribe((ev) => {
    if (ev.id !== "org:demo") return;
    if (ev.sourceType !== ScriptEventSource.Server) return; // só o console do servidor
    const [x, y, z] = String(ev.message ?? "").trim().split(/\s+/).map(Number);
    if (![x, y, z].every(Number.isFinite)) { warn("demo", "use /scriptevent org:demo <x> <y> <z>"); return; }
    try { montar(world.getDimension("overworld"), { x, y, z }); } catch (e) { warn("demo", e); }
  });
  system.afterEvents.scriptEventReceive.subscribe((ev) => {
    if (ev.id !== "org:teste" || ev.sourceType !== ScriptEventSource.Server) return;
    const [cmd, ...xyz] = String(ev.message ?? "").trim().split(/\s+/);
    const [x, y, z] = xyz.map(Number);
    if (![x, y, z].every(Number.isFinite)) { warn("teste", "use: sem_regra | rede30 | sala | mapear | ver | conta | dividir | desfazer <x> <y> <z>"); return; }
    try { teste(world.getDimension("overworld"), cmd, { x, y, z }); } catch (e) { warn("teste " + cmd, e); }
  });
}
