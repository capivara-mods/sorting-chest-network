// A rede em cache, com um mundo de mentira no lugar de @minecraft/server: conta as leituras de bloco.
import { test } from "node:test";
import assert from "node:assert/strict";
import { blocos, chaveEm, conta as lidas, dim, disparaTimers, duplo, eventos, limpaMundo, props, xyz as k } from "./mundo_falso.js";

const { redeEmCache, esqueceRedes, iniciarSeparador } = await import("../packs/organizador_bp/scripts/separador.js");
const { iniciarBau } = await import("../packs/organizador_bp/scripts/bau.js");
const { salvarMapa, mapaDe } = await import("../packs/organizador_bp/scripts/mundo.js");
const { mapaVazio } = await import("../packs/organizador_bp/scripts/lib/regras.js");
iniciarSeparador();
iniciarBau();

const P = { x: 0, y: 0, z: 0 };
/** Principal em 0,0,0, tubo de 20 para leste e 10 baús ao sul; mais `outros` principais longe. */
function monta(outros = 0) {
  limpaMundo(); esqueceRedes();
  blocos.set("0,0,0", "minecraft:chest");
  for (let x = 1; x <= 20; x++) blocos.set(`${x},0,0`, "org:condutor");
  for (let x = 2; x <= 20; x += 2) blocos.set(`${x},0,1`, "minecraft:chest");
  const ps = [P, ...Array.from({ length: outros }, (_, i) => ({ x: 100 + i * 5, y: 0, z: 0 }))];
  for (const p of ps) blocos.set(k(p), "minecraft:chest");
  props.set("org:principais", JSON.stringify(ps.map((p) => `${dim.id}|${k(p)}`)));
}
const conta = (f) => { const antes = lidas.blocos; f(); return lidas.blocos - antes; };

test("cada principal a mais custa poucas leituras, não uma rodada por baú", () => {
  monta(0);
  const um = conta(() => redeEmCache(dim, P));
  monta(20);
  const muitos = conta(() => redeEmCache(dim, P));
  assert.equal(redeEmCache(dim, P).destinos.length, 10);
  assert.ok(muitos - um <= 20 * 10, `20 principais a mais custaram ${muitos - um} leituras`);
});

test("abrir de novo não anda pela rede, mas relê as regras", () => {
  monta();
  const cheia = conta(() => redeEmCache(dim, P));
  salvarMapa(`${dim.id}|2,0,1`, { ...mapaVazio(), i: ["minecraft:diamond"] });
  let rede;
  const segunda = conta(() => { rede = redeEmCache(dim, P); });
  assert.ok(segunda < 10 && segunda < cheia / 10, `${cheia} -> ${segunda} leituras`);
  assert.deepEqual(rede.destinos.find((d) => d.pos.x === 2).mapa.i, ["minecraft:diamond"]);
});

test("baú ou condutor posto ou quebrado por jogador aparece na hora; outro bloco não refaz a rede", () => {
  monta();
  redeEmCache(dim, P);
  const { playerPlaceBlock, playerBreakBlock } = eventos.depois;
  blocos.set("5,0,-1", "minecraft:barrel");
  playerPlaceBlock.dispara({ dimension: dim, block: { typeId: "minecraft:stone", location: { x: 5, y: 1, z: 0 } } });
  disparaTimers();
  assert.equal(redeEmCache(dim, P).destinos.length, 10, "pedra não mexe na rede");
  playerPlaceBlock.dispara({ dimension: dim, block: { typeId: "minecraft:barrel", location: { x: 5, y: 0, z: -1 } } });
  disparaTimers();
  assert.equal(redeEmCache(dim, P).destinos.length, 11);
  blocos.delete("10,0,0");
  playerBreakBlock.dispara({ dimension: dim, block: { location: { x: 10, y: 0, z: 0 } }, brokenBlockPermutation: { type: { id: "org:condutor" } } });
  disparaTimers();
  assert.equal(redeEmCache(dim, P).destinos.length, 5, "tubo cortado: só 2, 4, 6, 8 e o barril");
});

test("outro Baú Organizador encostado no tubo não vira destino", () => {
  monta();
  props.set("org:principais", JSON.stringify([`${dim.id}|0,0,0`, `${dim.id}|4,0,1`]));
  assert.equal(redeEmCache(dim, P).destinos.length, 9);
});

test("baú novo não herda a regra de um baú que sumiu daquele lugar sem jogador", () => {
  monta();
  const regra = (id) => ({ ...mapaVazio(), i: [id] });
  const [novo, vizinho] = [chaveEm(7, 0, -1), chaveEm(8, 0, -1)];
  salvarMapa(novo, regra("minecraft:iron_helmet")); // sobrou de um baú que explodiu
  salvarMapa(vizinho, regra("minecraft:coal"));
  duplo(7, 0, -1);
  eventos.depois.playerPlaceBlock.dispara({ dimension: dim, block: { typeId: "minecraft:chest", location: { x: 7, y: 0, z: -1 } } });
  disparaTimers();
  assert.deepEqual(mapaDe(novo).i, ["minecraft:coal"], "o duplo fica com a regra do vizinho");
  assert.deepEqual(mapaDe(vizinho).i, []);
});
