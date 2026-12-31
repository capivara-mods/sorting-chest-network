import { test } from "node:test";
import assert from "node:assert/strict";
import { chavesBusca, espalha, lerQuanto, letrasAba, resumo, planoPuxar, qtdCurta, opcoesQuanto } from "../packs/organizador_bp/scripts/lib/busca.js";
import { texturaDe, ICONE_FALTA, ITEM_ABA } from "../packs/organizador_bp/scripts/lib/icones.js";
import { ABAS, LETRAS_ABA } from "../packs/organizador_bp/scripts/lib/config.js";
import { CATEGORIAS } from "../packs/organizador_bp/scripts/lib/categorias.js";

// Pilhas espalhadas pela rede: baú A (perto), B, C (longe)
const A = { chave: "A", pos: { x: 1, y: 0, z: 0 } };
const B = { chave: "B", pos: { x: 3, y: 0, z: 0 } };
const C = { chave: "C", pos: { x: 5, y: 0, z: 0 } };
const p = (bau, slot, id, qtd, cats = []) => ({ ...bau, slot, id, qtd, cats });
const ITENS = [
  p(A, 0, "minecraft:iron_ingot", 64, ["minerios"]),
  p(A, 1, "minecraft:iron_ingot", 20, ["minerios"]),
  p(A, 2, "minecraft:coal", 64, ["minerios"]),
  p(B, 0, "minecraft:iron_ingot", 64, ["minerios"]),
  p(B, 5, "minecraft:cobblestone", 64, ["pedra"]),
  p(C, 3, "minecraft:iron_ingot", 30, ["minerios"]),
  p(C, 4, "minecraft:name_tag", 2, []),
];

test("resumo junta o mesmo item de vários baús, do maior total para o menor", () => {
  const r = resumo(ITENS);
  assert.deepEqual(r.map((x) => [x.id, x.total, x.pilhas, x.baus]), [
    ["minecraft:iron_ingot", 178, 4, 3],
    ["minecraft:coal", 64, 1, 1],
    ["minecraft:cobblestone", 64, 1, 1],
    ["minecraft:name_tag", 2, 1, 1],
  ]);
  assert.deepEqual(r[0].cats, ["minerios"]);
});

test("letrasAba: uma letra por aba do item; quem não é de nenhuma vai para outros", () => {
  const abas = ABAS.slice(1, -1);
  assert.equal(LETRAS_ABA.length, ABAS.length - 1);
  assert.equal(letrasAba(["minerios", "redstone"], abas, LETRAS_ABA), "A_____G_");
  assert.equal(letrasAba(["pocoes"], abas, LETRAS_ABA), "_______H");
});

const leva = (n, max = 27) => planoPuxar(ITENS, "minecraft:iron_ingot", n, max).map((x) => `${x.chave}${x.slot}:${x.leva}`);
test("planoPuxar: qualquer quantidade, com pilhas inteiras primeiro e o pedaço da menor pilha", () => {
  assert.deepEqual(leva(5), ["A1:5"], "5 saem da pilha de 20, sem quebrar uma cheia");
  assert.deepEqual(leva(64), ["A0:64"], "no empate, o baú mais perto");
  assert.deepEqual(leva(70), ["A0:64", "A1:6"]);
  assert.deepEqual(leva(25), ["A1:20", "C3:5"]);
});

test("planoPuxar tira exatamente o pedido, nunca passa do que existe nem do teto de pilhas", () => {
  for (let n = 1; n <= 178; n++) {
    const plano = planoPuxar(ITENS, "minecraft:iron_ingot", n, 27);
    assert.equal(plano.reduce((s, x) => s + x.leva, 0), n);
    assert.ok(plano.every((x) => x.leva > 0 && x.leva <= x.qtd));
  }
  assert.deepEqual(leva(999), ["A0:64", "B0:64", "C3:30", "A1:20"]);
  assert.deepEqual(leva(999, 2), ["A0:64", "B0:64"]);
  assert.deepEqual(leva(0), []);
  assert.deepEqual(planoPuxar(ITENS, "minecraft:diamond", 5, 27), []);
});

test("planoPuxar: muitas pilhas pequenas não gastam o teto; tudo o que a tela oferece sai", () => {
  for (const qtds of [[64, 64, ...Array(30).fill(1)], [...Array(30).fill(64), ...Array(100).fill(1)], [50, 40, 3, 3, 3]]) {
    const itens = qtds.map((qtd, slot) => ({ chave: "A", slot, id: "x", qtd, cats: [] }));
    for (const max of [2, 27]) for (let n = 1; n <= opcoesQuanto(qtds, max).at(-1).n; n++) {
      const plano = planoPuxar(itens, "x", n, max);
      assert.equal(plano.reduce((s, x) => s + x.leva, 0), n, `${n} em ${max} pilhas`);
      assert.ok(plano.length <= max && plano.every((x) => x.leva > 0 && x.leva <= x.qtd) && new Set(plano.map((x) => x.slot)).size === plano.length);
    }
  }
});

test("lerQuanto: aceita ponto e espaço, limita ao máximo e recusa o que não é número", () => {
  assert.deepEqual(["5", " 1.250 ", "9999", "0", "-3", "abc", "", undefined].map((t) => lerQuanto(t, 2000)), [5, 1250, 2000, undefined, undefined, undefined, undefined, undefined]);
});

test("qtdCurta: sempre 4 letras, curta como no inventário, e esconde o 1", () => {
  assert.equal(qtdCurta(1), "    ");
  assert.equal(qtdCurta(64), "  64");
  assert.equal(qtdCurta(640), " 640");
  assert.equal(qtdCurta(1000), "  1k");
  assert.equal(qtdCurta(1920), "1.9k");
  assert.equal(qtdCurta(9999), "9.9k");
  assert.equal(qtdCurta(12345), " 12k");
  assert.equal(qtdCurta(2500000), "2.5M");
  for (const n of [1, 7, 64, 999, 1000, 54321, 999999, 1234567, 99999999]) assert.equal(qtdCurta(n).length, 4, String(n));
});

test("opcoesQuanto: 1 pilha, metade e tudo em itens, sem repetir e com teto de pilhas", () => {
  const cheias = (n) => Array(n).fill(64);
  assert.deepEqual(opcoesQuanto([12], 27), [{ tipo: "metade", n: 6 }, { tipo: "tudo", n: 12 }]);
  assert.deepEqual(opcoesQuanto([1], 27), [{ tipo: "tudo", n: 1 }]);
  assert.deepEqual(opcoesQuanto(cheias(2), 27), [{ tipo: "uma", n: 64 }, { tipo: "tudo", n: 128 }]);
  assert.deepEqual(opcoesQuanto([20, 64, 30], 27), [{ tipo: "uma", n: 64 }, { tipo: "metade", n: 57 }, { tipo: "tudo", n: 114 }]);
  // metade passaria do teto: some
  assert.deepEqual(opcoesQuanto(cheias(100), 27), [{ tipo: "uma", n: 64 }, { tipo: "tudo", n: 27 * 64 }]);
});

test("ícones: tudo pela textura, e o que não tem vira barreira", () => {
  assert.equal(texturaDe("minecraft:cobblestone"), "textures/blocks/cobblestone");
  assert.equal(texturaDe("minecraft:iron_ingot"), "textures/items/iron_ingot");
  assert.equal(texturaDe("minecraft:cooked_beef"), "textures/items/beef_cooked");
  assert.equal(texturaDe("minecraft:lapis_lazuli"), "textures/items/dye_powder_blue");
  assert.equal(texturaDe("mod:nao_existe"), ICONE_FALTA);
  const sala = ["iron_ingot", "gold_ingot", "diamond", "coal", "copper_ingot", "raw_iron", "emerald", "lapis_lazuli", "cobblestone", "stone",
    "cobbled_deepslate", "dirt", "oak_log", "spruce_log", "oak_planks", "stick", "bread", "cooked_beef", "apple", "golden_carrot", "baked_potato",
    "diamond_pickaxe", "iron_sword", "bow", "shears", "iron_helmet", "iron_chestplate", "diamond_boots", "redstone", "repeater", "piston", "hopper",
    "redstone_torch", "wheat_seeds", "bone", "string", "gunpowder", "ender_pearl", "torch", "glass", "white_wool", "book", "name_tag", "saddle"];
  for (const id of sala) {
    assert.notEqual(texturaDe("minecraft:" + id), ICONE_FALTA, id);
    assert.match(texturaDe("minecraft:" + id), /^textures\//, id);
  }
  for (const id of Object.values(ITEM_ABA)) assert.notEqual(texturaDe(id), ICONE_FALTA, id);
});

test("abas: Tudo, as categorias principais e Outros (9, uma linha da grade)", () => {
  assert.deepEqual(ABAS, ["tudo", "minerios", "pedra", "madeira", "comida", "ferramentas", "armaduras", "redstone", "outros"]);
  const ids = CATEGORIAS.map((c) => c.id);
  for (const a of ABAS.slice(1, -1)) assert.ok(ids.includes(a), a);
});

test("chavesBusca: bytes exatos, com e sem acento, e texto comprido é cortado sem partir letra", () => {
  const bytes = (t) => Buffer.byteLength(t);
  const maca = chavesBusca(["Maçã", "Apple", "apple"], 140);
  assert.equal(bytes(maca), 140);
  assert.ok(maca.startsWith("~maca maçã apple "));
  for (let n = 5; n < 12; n++) assert.equal(bytes(chavesBusca(["ããããããããã"], n)), n);
});

test("espalha: cada item fica na linha dele, sem buraco, e cada grupo se reparte por igual entre as colunas", () => {
  const lista = Array.from({ length: 230 }, (_, i) => ({ i, g: "abcdefgh"[(i * i + 3 * i) % 8] }));
  const r = espalha(lista, 9, (x) => x.g);
  assert.equal(r.filter(Boolean).length, 230);
  assert.ok(r.every((x, k) => Math.floor(x.i / 9) === Math.floor(k / 9)));
  for (const g of "abcdefgh") {
    const h = Array(9).fill(0);
    r.forEach((x, k) => { if (x.g === g) h[k % 9]++; });
    assert.ok(Math.max(...h) - Math.min(...h) <= 2, g + ": " + h);
  }
  assert.deepEqual(espalha([], 9, (x) => x.g), []);
});
