import { test } from "node:test";
import assert from "node:assert/strict";
import { descobrirRede, ladosLigados, caminhoAte } from "../packs/organizador_bp/scripts/lib/rede.js";
import { nivelDe, ordemDestinos, lerMapa, mapaVazio, vazio, nomeLimpo } from "../packs/organizador_bp/scripts/lib/regras.js";
import { categoriasDe, modDe } from "../packs/organizador_bp/scripts/lib/categorias.js";
import { canonica, chave, lerChave } from "../packs/organizador_bp/scripts/lib/chave.js";
import { DUPLAVEIS } from "../packs/organizador_bp/scripts/lib/config.js";

// Mundo de mentira: mapa "x,y,z" -> typeId
function mundo(blocos) {
  const m = new Map(Object.entries(blocos));
  return (p) => m.get(`${p.x},${p.y},${p.z}`);
}
const C = "org:condutor", B = "minecraft:chest", R = "minecraft:barrel";

test("rede do vídeo: tronco de 8 condutores, 3 ramais, 3 baús e um barril", () => {
  const b = { "0,0,0": B };
  for (let x = 1; x <= 8; x++) b[`${x},0,0`] = C;
  for (const x of [2, 5, 8]) { b[`${x},0,-1`] = C; b[`${x},0,-2`] = B; }
  b["9,0,0"] = R;
  const r = descobrirRede([{ x: 0, y: 0, z: 0 }], mundo(b), () => false);
  assert.equal(r.condutores.length, 11);
  assert.deepEqual(r.destinos.map((p) => `${p.x},${p.z}`), ["2,-2", "5,-2", "9,0", "8,-2"], "mais perto do principal primeiro");
  assert.equal(r.cheia, false);
});

test("baú encostado só no principal não entra; outro Baú Organizador também não", () => {
  const b = { "0,0,0": B, "-1,0,0": B, "1,0,0": C, "2,0,0": B, "1,0,1": B };
  const outro = (p) => p.x === 2 && p.z === 0;
  const r = descobrirRede([{ x: 0, y: 0, z: 0 }], mundo(b), outro);
  assert.deepEqual(r.destinos.map((p) => `${p.x},${p.z}`), ["1,1"]);
});

test("limites de condutores e destinos", () => {
  const b = { "0,0,0": B };
  for (let x = 1; x <= 100; x++) { b[`${x},0,0`] = C; b[`${x},0,1`] = B; }
  const r = descobrirRede([{ x: 0, y: 0, z: 0 }], mundo(b), () => false, undefined, { condutores: 64, destinos: 16 });
  assert.equal(r.condutores.length, 64);
  assert.equal(r.destinos.length, 16);
  assert.equal(r.cheia, true);
});

test("baú duplo encostado no tubo pelas duas metades conta uma vez no limite", () => {
  const b = { "0,0,0": B };
  for (let x = 1; x <= 8; x++) { b[`${x},0,0`] = C; b[`${x},0,1`] = B; }
  const metades = (p) => (p.z === 1 ? [p, { ...p, x: p.x % 2 ? p.x + 1 : p.x - 1 }] : [p]);
  const r = descobrirRede([{ x: 0, y: 0, z: 0 }], mundo(b), () => false, metades, { condutores: 64, destinos: 4 });
  assert.deepEqual([r.destinos.map((p) => p.x), r.cheia], [[1, 3, 5, 7], false]);
});

test("rede parcial: só quando o tubo chega numa área não carregada, não no fundo do mundo", () => {
  const b = { "0,0,0": B, "1,0,0": C, "2,0,0": C };
  const anda = (fora) => descobrirRede([{ x: 0, y: 0, z: 0 }], (p) => (fora(p) ? undefined : mundo(b)(p) ?? "minecraft:air"), () => false).parcial;
  assert.equal(anda(() => false), false);
  assert.equal(anda((p) => p.x > 2), true);
  assert.equal(anda((p) => p.y < 0), false);
});

test("área não carregada (undefined) para a busca sem erro", () => {
  const r = descobrirRede([{ x: 0, y: 0, z: 0 }], () => undefined, () => false);
  assert.deepEqual([r.condutores, r.destinos, r.cheia, r.pai.size], [[], [], false, 0]);
});

test("lados do condutor: cano (outro condutor), bau (baú/barril) ou nada", () => {
  const b = { "0,0,0": C, "1,0,0": C, "0,0,-1": B, "0,1,0": "minecraft:stone" };
  const l = ladosLigados({ x: 0, y: 0, z: 0 }, mundo(b));
  assert.deepEqual(l, { n: "bau", s: "nada", e: "cano", w: "nada", u: "nada", d: "nada" });
});

test("categorias dos itens do vídeo", () => {
  const cat = (id, extra = {}) => categoriasDe({ id, ...extra });
  for (const id of ["minecraft:diamond", "minecraft:raw_iron", "minecraft:coal", "minecraft:gold_ingot", "minecraft:raw_gold", "minecraft:iron_ingot", "minecraft:emerald"]) {
    assert.ok(cat(id).includes("minerios"), id);
  }
  assert.ok(cat("minecraft:bread", { comida: true }).includes("comida"));
  assert.ok(!cat("minecraft:bread", { comida: true }).includes("plantas"));
  assert.ok(cat("minecraft:oak_log").includes("madeira"));
  assert.ok(cat("minecraft:oak_planks").includes("madeira"));
  assert.ok(cat("minecraft:redstone").includes("redstone"));
  assert.ok(!cat("minecraft:redstone").includes("minerios"));
  assert.ok(!cat("minecraft:redstone_block").includes("minerios"));
  assert.deepEqual(cat("minecraft:paper"), []);
  assert.ok(cat("minecraft:diamond_pickaxe", { durabilidade: true }).includes("ferramentas"));
  assert.ok(cat("minecraft:diamond_chestplate", { durabilidade: true }).includes("armaduras"));
  assert.ok(!cat("minecraft:diamond_chestplate", { durabilidade: true }).includes("ferramentas"));
  assert.ok(cat("sword:echo_shard_pike", { durabilidade: true }).includes("ferramentas"));
  assert.ok(cat("minecraft:wheat_seeds").includes("plantas"));
});

test("blocos com musgo, vaso e estandarte não são plantas; caule de cogumelo não é madeira", () => {
  const cat = (n) => categoriasDe({ id: "minecraft:" + n });
  assert.deepEqual(cat("mossy_cobblestone"), ["pedra"]);
  for (const n of ["mossy_stone_bricks", "infested_mossy_stone_bricks", "mossy_cobblestone_wall"]) assert.deepEqual(cat(n), ["construcao"], n);
  for (const n of ["flower_pot", "flower_banner_pattern"]) assert.deepEqual(cat(n), ["decoracao"], n);
  assert.deepEqual(cat("mushroom_stem"), ["plantas"]);
  assert.deepEqual(cat("crimson_stem"), ["madeira"]);
  for (const n of ["moss_block", "pale_moss_carpet", "pale_hanging_moss", "red_mushroom", "sunflower", "wildflowers"]) assert.deepEqual(cat(n), ["plantas"], n);
});

test("construção e decoração só entram quando nenhuma outra categoria serve; no mod, o grupo do criativo ajuda", () => {
  const cat = (id, extra = {}) => categoriasDe({ id, ...extra });
  assert.deepEqual(cat("minecraft:glass"), ["construcao"]);
  assert.deepEqual(cat("minecraft:white_wool"), ["construcao"]);
  assert.deepEqual(cat("minecraft:lantern"), ["decoracao"]);
  assert.deepEqual(cat("minecraft:name_tag"), []);
  assert.deepEqual(cat("minecraft:sandstone"), ["pedra"], "as antigas ganham");
});

test("mod pelo prefixo do id", () => {
  assert.equal(modDe("minecraft:stone"), "minecraft");
  assert.equal(modDe("moch:couro"), "moch");
});

test("ordem dos destinos: item exato, mod, categoria, Minecraft normal, sobras", () => {
  const m = (o) => ({ ...mapaVazio(), ...o });
  const dest = [
    { chave: "sobras", mapa: m({ s: true }) },
    { chave: "mod", mapa: m({ m: ["minecraft"] }) },
    { chave: "minerios", mapa: m({ c: ["minerios"] }) },
    { chave: "diamante", mapa: m({ i: ["minecraft:diamond"] }) },
    { chave: "nada", mapa: m({}) },
  ];
  assert.deepEqual(ordemDestinos({ id: "minecraft:diamond" }, dest), ["diamante", "minerios", "mod", "sobras"]);
  assert.deepEqual(ordemDestinos({ id: "minecraft:paper" }, dest), ["mod", "sobras"]);
  assert.deepEqual(ordemDestinos({ id: "eth:artemis_bow", durabilidade: true }, dest), ["sobras"]);
  assert.deepEqual(ordemDestinos({ id: "minecraft:paper" }, [{ chave: "x", mapa: m({}) }]), []);
  assert.equal(nivelDe({ id: "minecraft:x" }, m({ m: ["ethercraft"] })), 9);
});

test("mapa salvo: lê com segurança e limpa o nome", () => {
  assert.deepEqual(lerMapa(""), mapaVazio());
  assert.deepEqual(lerMapa("{lixo"), mapaVazio());
  const m = lerMapa(JSON.stringify({ n: "x".repeat(40), i: ["minecraft:diamond", "minecraft:diamond", 3], c: ["minerios"], m: [], s: true }));
  assert.equal(m.n.length, 24);
  assert.deepEqual(m.i, ["minecraft:diamond"]);
  assert.equal(m.s, true);
  assert.equal(vazio(mapaVazio()), true);
  assert.equal(vazio(m), false);
  assert.equal(nomeLimpo("§aMin\nérios  "), "Min érios");
});

// Mundo de baús: "x,y,z" -> [typeId, para onde olha, tamanho do baú (27 simples, 54 duplo)]
function baus(blocos) {
  const m = new Map(Object.entries(blocos));
  return (p) => { const v = m.get(`${p.x},${p.y},${p.z}`); return v ? { tipo: v[0], face: v[1], tam: v[2] } : { tipo: "minecraft:air" }; };
}
const O = { x: 0, y: 0, z: 0 }, L = { x: 1, y: 0, z: 0 };

test("baú duplo: as duas metades têm a mesma chave", () => {
  const t = baus({ "0,0,0": [B, "south", 54], "1,0,0": [B, "south", 54], "5,0,0": [R, "south", 27], "6,0,0": [R, "south", 27] });
  assert.deepEqual(canonica(O, t, DUPLAVEIS), canonica(L, t, DUPLAVEIS));
  assert.deepEqual(canonica({ x: 6, y: 0, z: 0 }, t, DUPLAVEIS), { x: 6, y: 0, z: 0 }, "barril não é duplo");
  const k = chave("minecraft:overworld", { x: -3, y: 64, z: 10 });
  assert.deepEqual(lerChave(k), { dim: "minecraft:overworld", pos: { x: -3, y: 64, z: 10 } });
});

test("dois baús simples lado a lado não são um baú duplo", () => {
  // o caso da foto: um olhando para a frente e o outro para o lado
  let t = baus({ "0,0,0": [B, "south", 27], "1,0,0": [B, "east", 27] });
  assert.deepEqual(canonica(L, t, DUPLAVEIS), L, "olhando para lados diferentes");
  // mesmo olhando para o mesmo lado: o jogo diz que cada um tem 27 casas
  t = baus({ "0,0,0": [B, "south", 27], "1,0,0": [B, "south", 27] });
  assert.deepEqual(canonica(L, t, DUPLAVEIS), L, "27 casas = simples");
  // um atrás do outro nunca forma duplo (o par fica de lado, não na frente)
  t = baus({ "0,0,0": [B, "south", 54], "0,0,1": [B, "south", 54] });
  assert.deepEqual(canonica({ x: 0, y: 0, z: 1 }, t, DUPLAVEIS), { x: 0, y: 0, z: 1 }, "na frente não é par");
  // baú comum ao lado de baú com armadilha também não
  t = baus({ "0,0,0": [B, "south", 54], "1,0,0": ["minecraft:trapped_chest", "south", 54] });
  assert.deepEqual(canonica(L, t, DUPLAVEIS), L);
  // de leste/oeste, o par fica no eixo z
  t = baus({ "0,0,0": [B, "east", 54], "0,0,1": [B, "east", 54] });
  assert.deepEqual(canonica({ x: 0, y: 0, z: 1 }, t, DUPLAVEIS), O);
});

test("três baús em fila: o simples não entra no par do duplo", () => {
  const t = baus({ "0,0,0": [B, "south", 54], "1,0,0": [B, "south", 54], "2,0,0": [B, "south", 27] });
  assert.deepEqual(canonica(L, t, DUPLAVEIS), O, "o do meio é par do primeiro");
  assert.deepEqual(canonica({ x: 2, y: 0, z: 0 }, t, DUPLAVEIS), { x: 2, y: 0, z: 0 }, "o da ponta é simples");
});

test("duplos encostados: os pares saem da posição na fila (1-2, 3-4, 5-6)", () => {
  const fila = Object.fromEntries([0, 1, 2, 3, 4, 5].map((x) => [`${x},0,0`, [B, "south", 54]]));
  const pares = (t) => [0, 1, 2, 3, 4, 5].map((x) => canonica({ x, y: 0, z: 0 }, t, DUPLAVEIS).x);
  assert.deepEqual(pares(baus({ ...fila, "6,0,0": [B, "south", 27] })), [0, 0, 2, 2, 4, 4]);
  // começo da fila em área não carregada (undefined): conta a partir do outro lado
  const t = (p) => (p.x < 1 ? undefined : baus(fila)(p));
  assert.deepEqual([1, 2, 3, 4, 5].map((x) => canonica({ x, y: 0, z: 0 }, t, DUPLAVEIS).x), [0, 2, 2, 4, 4]);
});

test("caminho da carga: do principal ao baú, pelos condutores, fazendo a curva do ramal", () => {
  const b = { "0,0,0": B };
  for (let x = 1; x <= 8; x++) b[`${x},0,0`] = C;
  for (const x of [2, 5, 8]) { b[`${x},0,-1`] = C; b[`${x},0,-2`] = B; }
  const r = descobrirRede([{ x: 0, y: 0, z: 0 }], mundo(b), () => false);
  const cam = caminhoAte(r, { x: 5, y: 0, z: -2 }).map((p) => `${p.x},${p.z}`);
  assert.deepEqual(cam, ["0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "5,-1", "5,-2"]);
});

test("limite padrão: 128 baús e 256 condutores por rede (sala grande)", () => {
  const b = { "0,0,0": B };
  for (let x = 1; x <= 300; x++) { b[`${x},0,0`] = C; b[`${x},0,1`] = B; }
  const r = descobrirRede([{ x: 0, y: 0, z: 0 }], mundo(b), () => false);
  assert.equal(r.condutores.length, 256);
  assert.equal(r.destinos.length, 128);
  assert.equal(r.cheia, true);
});

test("baú duplo formado ou desfeito: a regra muda de chave sem apagar regra que já existe", async () => {
  const { mapaQueMuda } = await import("../packs/organizador_bp/scripts/lib/regras.js");
  const diamante = { ...mapaVazio(), i: ["minecraft:diamond"] };
  assert.deepEqual(mapaQueMuda(diamante, mapaVazio()), diamante);
  assert.equal(mapaQueMuda(mapaVazio(), mapaVazio()), null, "nada para levar");
  assert.equal(mapaQueMuda(diamante, { ...mapaVazio(), s: true }), null, "a chave nova já tem regra");
  assert.deepEqual(mapaQueMuda({ ...mapaVazio(), n: "Baú" }, mapaVazio()).n, "Baú", "nome também vai");
  // baú em x=10 com regra; outro baú em x=9 forma o duplo: a chave passa a ser a de x=9
  const t = baus({ "9,0,0": [B, "north", 54], "10,0,0": [B, "north", 54] });
  assert.deepEqual(canonica({ x: 10, y: 0, z: 0 }, t, DUPLAVEIS), { x: 9, y: 0, z: 0 });
});
