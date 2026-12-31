// A separação de verdade (a passada de 2 em 2 s), num mundo de mentira: quem recebe cada pilha.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ItemStack, blocos, cai, casas, chaveEm, conta, dim, disparaTimers, drops, duplo, eventos, limpaMundo, passada, props } from "./mundo_falso.js";

const { iniciarSeparador, redeEmCache, esqueceRedes } = await import("../packs/organizador_bp/scripts/separador.js");
const { iniciarBau } = await import("../packs/organizador_bp/scripts/bau.js");
const { salvarMapa, mapaDe, chaveDe, principais } = await import("../packs/organizador_bp/scripts/mundo.js");
const { mapaVazio } = await import("../packs/organizador_bp/scripts/lib/regras.js");
iniciarSeparador();
iniciarBau();

const P = { x: 0, y: 0, z: 0 };
const regra = (o) => ({ ...mapaVazio(), ...o });
const mc = (n) => "minecraft:" + n;
const cheio = (n, id) => { const c = casas(n); for (let i = 0; i < n; i++) c.s[i] = new ItemStack(mc(id), 64); return c; };
const total = (c, id) => c.s.reduce((s, x) => s + (x?.typeId === mc(id) ? x.amount : 0), 0);
/** Principal em 0,0,0 e tubo de `n` para leste. Devolve o inventário do principal. */
function monta(n) {
  limpaMundo(); esqueceRedes();
  const c = casas();
  blocos.set("0,0,0", { t: mc("chest"), f: "north", c });
  for (let x = 1; x <= n; x++) blocos.set(`${x},0,0`, "org:condutor");
  props.set("org:principais", JSON.stringify([chaveEm(0, 0, 0)]));
  return c;
}
/** Baú simples ao sul do tubo, com a regra. */
function destino(x, r, c = casas()) {
  blocos.set(`${x},0,1`, { t: mc("chest"), f: "north", c });
  salvarMapa(chaveEm(x, 0, 1), regra(r));
  return c;
}

test("cada item no seu baú; o que ninguém quer vai para Sobras", () => {
  const src = monta(8);
  const diamante = destino(2, { i: [mc("diamond")] }), minerios = destino(4, { c: ["minerios"] }), sobras = destino(6, { s: true });
  src.s[0] = new ItemStack(mc("diamond"), 5); src.s[3] = new ItemStack(mc("coal"), 7); src.s[9] = new ItemStack(mc("paper"), 9);
  passada();
  assert.deepEqual([total(diamante, "diamond"), total(minerios, "coal"), total(sobras, "paper")], [5, 7, 9]);
  assert.equal(src.emptySlotsCount, 27);
});

test("pilha dividida: completa o baú quase cheio e o resto vai para o próximo; nada some", () => {
  const src = monta(8);
  const a = destino(2, { i: [mc("coal")] }, cheio(27, "coal")), b = destino(4, { i: [mc("coal")] });
  a.s[5].amount = 40;
  src.s[0] = new ItemStack(mc("coal"), 64); src.s[1] = new ItemStack(mc("coal"), 64);
  passada();
  assert.deepEqual([total(a, "coal"), total(b, "coal"), total(src, "coal")], [27 * 64, 40 + 64, 0]);
});

test("tudo cheio: a pilha fica no principal, e cada baú é lido uma vez por passada", () => {
  const src = monta(60);
  src.s.splice(0, 27, ...cheio(27, "cobblestone").s);
  for (let i = 0; i < 20; i++) { blocos.set(`${1 + i * 3},0,1`, { t: mc("chest"), f: "north", c: undefined }); }
  for (let i = 0; i < 20; i++) { const c = duplo(1 + i * 3, 0, 1); c.s.splice(0, 54, ...cheio(54, "cobblestone").s); salvarMapa(chaveEm(1 + i * 3, 0, 1), regra({ i: [mc("cobblestone")] })); }
  passada();
  conta.casas = 0;
  passada();
  assert.equal(total(src, "cobblestone"), 27 * 64);
  assert.ok(conta.casas < 20 * 54 + 200, `${conta.casas} leituras de casa`);
});

test("baú de destino fora da área carregada: o item espera, não cai em Sobras", () => {
  const src = monta(40);
  const sobras = destino(2, { s: true }), longe = destino(39, { i: [mc("diamond")] });
  const guarda = new Map();
  const descarrega = () => { for (let x = 32; x <= 41; x++) for (const z of [-1, 0, 1, 2]) { const k = `${x},0,${z}`; guarda.set(k, blocos.get(k)); blocos.set(k, "descarregado"); } };
  const carrega = () => { for (const [k, v] of guarda) v ? blocos.set(k, v) : blocos.delete(k); };
  src.s[0] = new ItemStack(mc("diamond"), 3);
  descarrega(); passada();
  assert.deepEqual([total(sobras, "diamond"), total(src, "diamond")], [0, 3], "rede montada pela metade");
  carrega(); esqueceRedes(); redeEmCache(dim, P); descarrega(); passada();
  assert.deepEqual([total(sobras, "diamond"), total(src, "diamond")], [0, 3], "rede inteira em cache, baú descarregado depois");
  carrega(); passada();
  assert.equal(total(longe, "diamond"), 3);
});

test("duplos encostados: a regra não muda de lugar quando o baú vazio recebe o primeiro item", () => {
  monta(8);
  const a = duplo(2, 0, 1); duplo(4, 0, 1);
  const na = (x) => mapaDe(chaveDe(dim, { x, y: 0, z: 1 })).i;
  salvarMapa(chaveDe(dim, { x: 3, y: 0, z: 1 }), regra({ i: [mc("diamond")] }));
  a.s[0] = new ItemStack(mc("diamond"));
  assert.deepEqual([na(2), na(3), na(4), na(5)], [[mc("diamond")], [mc("diamond")], [], []]);
  assert.equal(redeEmCache(dim, P).destinos.length, 2);
});

test("100 baús duplos com as duas metades no tubo cabem no limite de 128", () => {
  monta(200);
  for (let x = 1; x <= 199; x += 2) duplo(x, 0, 1);
  const r = redeEmCache(dim, P);
  assert.deepEqual([r.destinos.length, r.cheia], [100, false]);
});

/** Explode as posições: antes (ainda inteiras), depois uma a uma já como ar. */
function explode(...ps) {
  const era = ps.map((p) => dim.getBlock(p));
  eventos.antes.explosion.dispara({ dimension: dim, getImpactedBlocks: () => era });
  for (const p of ps) blocos.delete(`${p.x},${p.y},${p.z}`);
  for (const b of era) eventos.depois.blockExplode.dispara({ dimension: dim, block: { location: b.location, typeId: "minecraft:air" }, explodedBlockPermutation: { type: { id: b.typeId } } });
  disparaTimers();
}

test("explosão: o Baú Organizador devolve o item dele e sai do registro", () => {
  monta(2);
  cai(new ItemStack(mc("chest"), 1), P);
  explode(P);
  assert.deepEqual(drops.map((e) => e.getComponent().itemStack.typeId), ["org:bau"]);
  assert.deepEqual(principais(), []);
});

test("explosão em metade de baú duplo: a metade que fica guarda a regra; nas duas, a regra some", () => {
  monta(8);
  duplo(2, 0, 1);
  salvarMapa(chaveEm(2, 0, 1), regra({ i: [mc("coal")] }));
  explode({ x: 2, y: 0, z: 1 });
  assert.deepEqual([mapaDe(chaveEm(2, 0, 1)).i, mapaDe(chaveEm(3, 0, 1)).i], [[], [mc("coal")]]);
  for (const ordem of [[2, 3], [3, 2]]) {
    monta(8);
    duplo(2, 0, 1);
    salvarMapa(chaveEm(2, 0, 1), regra({ i: [mc("coal")] }));
    explode(...ordem.map((x) => ({ x, y: 0, z: 1 })));
    assert.deepEqual([...props.keys()].filter((k) => k.startsWith("org:mapa:")), [], ordem.join());
  }
});
