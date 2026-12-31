// "Dividir a rede": quantos baús para cada linha, sem mundo.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as D from "../packs/organizador_bp/scripts/lib/dividir.js";
import { mapaVazio } from "../packs/organizador_bp/scripts/lib/regras.js";

const m = (o) => ({ ...mapaVazio(), ...o });
/** n baús em fila, com 27 casas; `regras`: índice -> mapa. */
const baus = (n, regras = {}) => Array.from({ length: n }, (_, i) => ({ chave: "b" + i, pos: { x: i * 2, y: 0, z: 0 }, tam: 27, mapa: m(regras[i] ?? {}) }));
const tipo = (id, cat, pilhas, mod = "minecraft") => ({ info: { id, cats: cat ? [cat] : [], mod }, pilhas });
const CATS = ["minerios", "pedra", "madeira", "plantas", "comida", "drops", "ferramentas", "armaduras", "redstone", "pocoes"];
const soma = (e) => { const r = {}; for (const d of e.dono) r[d ?? "sobras"] = (r[d ?? "sobras"] ?? 0) + 1; return r; };

test("30 baús e 10 categorias iguais: 27 divididos, 3 para Sobras", () => {
  const e = D.novoEstado(baus(30), CATS.map((c) => tipo("minecraft:" + c, c, 40)));
  D.sugerir(e);
  const s = soma(e);
  assert.equal(s.sobras, 3);
  const n = CATS.map((c) => s["c:" + c]);
  assert.ok(n.every((x) => x === 2 || x === 3), String(n));
});

test("quem tem mais pilhas ganha mais baús, e toda categoria com item ganha pelo menos um", () => {
  const e = D.novoEstado(baus(10), [tipo("a:p", "pedra", 200), tipo("a:c", "comida", 3), tipo("a:m", "madeira", 60)]);
  D.sugerir(e);
  assert.deepEqual(soma(e), { "c:pedra": 6, "c:madeira": 2, "c:comida": 1, sobras: 1 });
});

test("menos baús que categorias: as maiores primeiro; 1 baú só vira Sobras; rede vazia de itens não quebra", () => {
  const tipos = CATS.map((c, i) => tipo("minecraft:" + c, c, 10 + i));
  const e = D.novoEstado(baus(4), tipos);
  D.sugerir(e);
  assert.deepEqual(soma(e), { "c:pocoes": 1, "c:redstone": 1, "c:armaduras": 1, sobras: 1 });
  const um = D.novoEstado(baus(1), tipos);
  D.sugerir(um);
  assert.deepEqual(um.dono, [null]);
  const nada = D.novoEstado(baus(5), []);
  D.sugerir(nada);
  assert.equal(D.livres(nada), 5);
});

test("baú com regra fica onde está; o de regra feita à mão fica na categoria que mais tem nele", () => {
  const e = D.novoEstado(baus(6, { 5: { c: ["pedra"] }, 4: { i: ["a:m", "a:m2", "a:c"] } }),
    [tipo("a:p", "pedra", 30), tipo("a:m", "madeira", 30), tipo("a:m2", "madeira", 1), tipo("a:c", "comida", 2)]);
  assert.equal(e.dono[4], D.FEITA);
  D.sugerir(e);
  assert.equal(e.dono[5], "c:pedra");
  assert.equal(e.dono[4], "c:madeira");
  D.comoEsta(e);
  assert.deepEqual(e.dono, [null, null, null, null, D.FEITA, "c:pedra"]);
  assert.deepEqual(D.regraDaLinha(D.FEITA, e.baus[4].mapa), e.baus[4].mapa, "feita à mão não muda");
});

test("carvão + Sobras no mesmo baú conta como regra feita à mão: Como está não perde o carvão", () => {
  const mapa = m({ i: ["minecraft:coal"], s: true });
  assert.equal(D.linhaDaRegra(mapa), D.FEITA);
  assert.deepEqual(D.regraDaLinha(D.FEITA, mapa), mapa);
  assert.equal(D.linhaDaRegra(m({ s: true })), null);
});

test("+ pega o livre mais perto dos que já são da linha, deixa o de Sobras por último e para sem baú livre", () => {
  const e = D.novoEstado(baus(5, { 3: { c: ["pedra"] }, 2: { s: true } }), []);
  assert.ok(D.mais(e, "c:pedra"));
  assert.equal(e.dono[4], "c:pedra");
  D.mais(e, "c:pedra");
  assert.equal(e.dono[1], "c:pedra", "o 2 está mais perto, mas é o de Sobras de hoje");
  D.mais(e, "c:madeira"); D.mais(e, "c:madeira");
  assert.equal(D.mais(e, "c:madeira"), false);
  assert.equal(D.acrescenta(e, "i:a:x"), false);
  assert.deepEqual(e.extras, []);
});

test("- devolve primeiro o baú que ainda não era da linha", () => {
  const e = D.novoEstado(baus(4, { 1: { c: ["pedra"] }, 3: { c: ["pedra"] } }), []);
  D.mais(e, "c:pedra"); // 0 ou 2
  const novo = e.dono.findIndex((d, i) => d === "c:pedra" && ![1, 3].includes(i));
  D.menos(e, "c:pedra");
  assert.equal(e.dono[novo], null);
  D.menos(e, "c:pedra"); D.menos(e, "c:pedra");
  assert.equal(D.menos(e, "c:pedra"), false);
});

test("cada linha mostra os baús dela e as pilhas que existem hoje: categoria, item e mod", () => {
  const e = D.novoEstado(baus(5), [tipo("minecraft:coal", "minerios", 20), tipo("minecraft:iron_ingot", "minerios", 10), tipo("eth:x_ore", "minerios", 40, "ethercraft")]);
  D.mais(e, "c:minerios"); D.acrescenta(e, "i:minecraft:coal"); D.acrescenta(e, "m:ethercraft");
  const linha = (l) => { const x = D.linhas(e).find((y) => y.linha === l); return [x.n, x.pilhas]; };
  assert.deepEqual([linha("c:minerios"), linha("i:minecraft:coal"), linha("m:ethercraft"), linha("c:pedra")], [[1, 70], [1, 20], [1, 40], [0, 0]]);
  assert.equal(D.linhas(e).filter((x) => x.linha.startsWith("c:")).length, 12, "todas as categorias aparecem");
});

test("Sugerir respeita os baús dados a itens e mods", () => {
  const e = D.novoEstado(baus(10), [tipo("a:p", "pedra", 50), tipo("minecraft:coal", "minerios", 50)]);
  D.acrescenta(e, "i:minecraft:coal"); D.mais(e, "i:minecraft:coal");
  D.sugerir(e);
  assert.equal(soma(e)["i:minecraft:coal"], 2);
  assert.equal(soma(e).sobras, 1);
});

test("fora do lugar: conta só pilha que tem baú melhor", () => {
  const info = (id, cat) => ({ id, cats: cat ? [cat] : [], mod: "minecraft" });
  const dest = [{ chave: "a", mapa: m({ c: ["pedra"] }) }, { chave: "s", mapa: m({ s: true }) }];
  const itens = [{ chave: "a", info: info("stone", "pedra") }, { chave: "s", info: info("stone", "pedra") }, { chave: "a", info: info("name_tag") }, { chave: "s", info: info("name_tag") }];
  assert.equal(D.foraDoLugar(itens, dest), 2);
});

test("Sugerir não conta na categoria o que já tem baú de item ou de mod, nem o item escolhido agora", () => {
  const tipos = [tipo("minecraft:coal", "minerios", 100), tipo("eth:x_ore", "minerios", 60, "ethercraft"), tipo("a:d", "minerios", 2), tipo("a:p", "pedra", 40)];
  const e = D.novoEstado(baus(20, { 0: { i: ["minecraft:coal"] }, 1: { m: ["ethercraft"] } }), tipos);
  D.sugerir(e);
  assert.deepEqual(soma(e), { "i:minecraft:coal": 1, "m:ethercraft": 1, "c:minerios": 1, "c:pedra": 15, sobras: 2 });
  const novo = D.novoEstado(baus(10), [tipos[0], tipos[3]]);
  D.sugerir(novo, "i:minecraft:coal");
  assert.deepEqual(soma(novo), { "i:minecraft:coal": 1, "c:pedra": 8, sobras: 1 });
  const mc = D.novoEstado(baus(10, { 0: { m: ["minecraft"] } }), [tipos[3]]);
  D.sugerir(mc);
  assert.equal(soma(mc)["c:pedra"], 8, "a categoria vem antes do mod minecraft: continua contando");
});
