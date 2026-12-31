import { test } from "node:test";
import assert from "node:assert/strict";
import { planoMapear } from "../packs/organizador_bp/scripts/lib/mapear.js";
import { mapaVazio } from "../packs/organizador_bp/scripts/lib/regras.js";

const m = (o = {}) => ({ ...mapaVazio(), ...o });
const bau = (chave, mapa, ids) => ({ chave, mapa, ids });

test("só baús sem regra e com algo dentro ganham regra; com regra, Sobras e vazios ficam como estão", () => {
  const p = planoMapear([
    bau("A", m(), ["minecraft:torch", "minecraft:glass", "minecraft:torch"]),
    bau("B", m({ c: ["pedra"] }), ["minecraft:dirt"]),
    bau("C", m({ s: true }), ["minecraft:saddle"]),
    bau("D", m(), []),
    bau("E", m({ i: ["minecraft:bone"] }), ["minecraft:string"]),
    bau("F", m(), ["minecraft:bread"]),
  ]);
  assert.deepEqual(p.mapear, [
    { chave: "A", ids: ["minecraft:torch", "minecraft:glass"] },
    { chave: "F", ids: ["minecraft:bread"] },
  ]);
  assert.deepEqual(p.vazios, ["D"]);
  assert.equal(p.comRegra, 3);
});

test("rodar de novo não muda nada (quem foi mapeado já tem regra)", () => {
  const p = planoMapear([bau("A", m({ i: ["minecraft:torch"] }), ["minecraft:torch"]), bau("D", m(), [])]);
  assert.deepEqual(p.mapear, []);
  assert.deepEqual(p.vazios, ["D"]);
});

test("o Mapeador e o Baú Organizador guardados num baú não viram regra", () => {
  const p = planoMapear([bau("A", m(), ["org:mapeador", "minecraft:apple", "org:bau"])]);
  assert.deepEqual(p.mapear, [{ chave: "A", ids: ["minecraft:apple"] }]);
});
