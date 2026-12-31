import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORIAS, MODS } from "../packs/organizador_bp/scripts/lib/categorias.js";
import { COR_CARGA } from "../packs/organizador_bp/scripts/lib/config.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BP = path.join(ROOT, "packs/organizador_bp");
const RP = path.join(ROOT, "packs/organizador_rp");
const json = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const lang = (f) => Object.fromEntries(
  fs.readFileSync(path.join(RP, "texts", f), "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);

test("manifests: BP depende do RP na mesma versão e só usa módulos estáveis já do servidor", () => {
  const bp = json(path.join(BP, "manifest.json"));
  const rp = json(path.join(RP, "manifest.json"));
  const dep = bp.dependencies.find((d) => d.uuid === rp.header.uuid);
  assert.ok(dep);
  assert.deepEqual(dep.version, rp.header.version);
  assert.equal(bp.dependencies.find((d) => d.module_name === "@minecraft/server").version, "2.11.0");
  assert.equal(bp.dependencies.find((d) => d.module_name === "@minecraft/server-ui").version, "2.4.0"); // CustomForm.multiButtonRow: pede o jogo 26.70
  assert.deepEqual(bp.header.min_engine_version, [1, 26, 70]);
  const uuids = [bp.header.uuid, rp.header.uuid, ...bp.modules.map((m) => m.uuid), ...rp.modules.map((m) => m.uuid)];
  assert.equal(new Set(uuids).size, uuids.length);
});

test("Mapeador: item com ícone 32x32 que existe", () => {
  const tex = json(path.join(RP, "textures/item_texture.json")).texture_data;
  const it = json(path.join(BP, "items/mapeador.json"))["minecraft:item"];
  assert.equal(it.description.identifier, "org:mapeador");
  const icon = it.components["minecraft:icon"];
  assert.ok(fs.existsSync(path.join(RP, tex[icon].textures + ".png")));
  assert.ok(!fs.existsSync(path.join(BP, "blocks/mapeador.json")), "não pode ter item e bloco com o mesmo id");
});

test("Baú Organizador: bloco com o modelo do baú do jogo e selo de cobre (ícone 3D)", () => {
  const b = json(path.join(BP, "blocks/bau.json"))["minecraft:block"];
  assert.equal(b.description.identifier, "org:bau");
  assert.ok(b.description.traits["minecraft:placement_direction"].enabled_states.includes("minecraft:cardinal_direction"));
  const geo = json(path.join(RP, "models/blocks/org_bau.geo.json"))["minecraft:geometry"][0];
  assert.equal(geo.description.identifier, b.components["minecraft:geometry"]);
  const mats = b.components["minecraft:material_instances"];
  const terr = json(path.join(RP, "textures/terrain_texture.json")).texture_data;
  assert.equal(terr[mats["*"].texture].textures, "textures/entity/chest/normal", "textura do baú vem do próprio jogo");
  assert.ok(fs.existsSync(path.join(RP, terr[mats.cobre.texture].textures + ".png")));
  const usados = new Set(geo.bones.flatMap((o) => o.cubes.flatMap((c) => (typeof c.uv === "object" && !Array.isArray(c.uv) ? Object.values(c.uv).map((f) => f.material_instance) : []))));
  for (const m of usados) assert.ok(mats[m], `material ${m}`);
  assert.ok(lang("pt_BR.lang")["tile.org:bau.name"]);
});

test("condutor: cada estado liga um osso do modelo", () => {
  const b = json(path.join(BP, "blocks/condutor.json"))["minecraft:block"];
  const geoId = b.components["minecraft:geometry"].identifier;
  const vis = b.components["minecraft:geometry"].bone_visibility;
  const geo = json(path.join(RP, "models/blocks/org_condutor.geo.json"))["minecraft:geometry"][0];
  assert.equal(geo.description.identifier, geoId);
  const ossos = geo.bones.map((o) => o.name);
  for (const l of ["n", "s", "e", "w", "u", "d"]) {
        assert.deepEqual(b.description.states[`org:${l}`].slice().sort(), ["bau", "cano", "nada"]);
    for (const o of [l, `${l}_anel`, `${l}_flange`]) assert.ok(ossos.includes(o), `osso ${o}`);
    assert.equal(vis[l], `q.block_state('org:${l}') != 'nada'`);
    assert.equal(vis[`${l}_anel`], `q.block_state('org:${l}') == 'cano'`, "friso fino entre condutores");
    assert.equal(vis[`${l}_flange`], `q.block_state('org:${l}') == 'bau'`, "flange só no baú");
  }
  // No modelo de bloco do Bedrock o X cresce do leste para o oeste (o Z, do norte para o sul):
  // o braço "e" (leste) fica no X negativo e o "w" (oeste) no positivo.
  const osso = (n) => geo.bones.find((o) => o.name === n);
  assert.ok(osso("e").cubes.every((c) => c.origin[0] + c.size[0] <= 0), "leste no X negativo");
  assert.ok(osso("w").cubes.every((c) => c.origin[0] >= 0), "oeste no X positivo");
  assert.ok(osso("n").cubes.every((c) => c.origin[2] + c.size[2] <= 0), "norte no Z negativo");
  assert.ok(osso("s").cubes.every((c) => c.origin[2] >= 0), "sul no Z positivo");
  // fio de redstone contínuo e no centro do tubo: cada pedaço encosta no do miolo (sem tracejado)
  const fio = (o) => o.cubes.find((c) => c.uv.north.uv[1] === 16);
  const centro = fio(osso("centro"));
  assert.deepEqual([centro.origin[1] + centro.size[1] / 2], [8], "fio no meio da altura do tubo");
  for (const l of ["n", "s", "e", "w", "u", "d"]) {
    const c = fio(osso(l));
    const enc = (i) => c.origin[i] + c.size[i] === centro.origin[i] || c.origin[i] === centro.origin[i] + centro.size[i];
    assert.ok([0, 1, 2].some(enc), `fio do braço ${l} encosta no miolo`);
  }
  const terr = json(path.join(RP, "textures/terrain_texture.json")).texture_data;
  const t = b.components["minecraft:material_instances"]["*"].texture;
  assert.ok(fs.existsSync(path.join(RP, terr[t].textures + ".png")));
  // todos os cubos dentro do bloco (16 px)
  for (const o of geo.bones) for (const c of o.cubes) {
    for (let i = 0; i < 3; i++) {
      const lo = i === 1 ? 0 : -8, hi = i === 1 ? 16 : 8;
      assert.ok(c.origin[i] >= lo && c.origin[i] + c.size[i] <= hi, `${o.name} fora do bloco`);
    }
  }
});

test("receitas do design", () => {
  const r = (f) => json(path.join(BP, `recipes/${f}.json`))["minecraft:recipe_shaped"];
  assert.deepEqual(r("bau").pattern, ["CRC", "RBR", "CRC"]);
  assert.equal(r("bau").result.item, "org:bau");
  assert.equal(r("condutor").result.count, 8);
  assert.equal(r("condutor").key.V.item, "minecraft:glass");
  assert.equal(r("mapeador").key.P.item, "minecraft:paper");
});

test("selo: entidade sem dano, sem empurrar, que não some", () => {
  const e = json(path.join(BP, "entities/selo.json"))["minecraft:entity"];
  assert.equal(e.description.identifier, "org:selo");
  assert.ok(e.components["minecraft:persistent"]);
  assert.equal(e.components["minecraft:damage_sensor"].triggers[0].deals_damage, false);
  const ce = json(path.join(RP, "entity/selo.entity.json"))["minecraft:client_entity"].description;
  assert.equal(ce.identifier, "org:selo");
  assert.ok(fs.existsSync(path.join(RP, ce.textures.default + ".png")));
});

test("textos: pt_BR e en_US com as mesmas chaves, e todas as usadas nos scripts existem", () => {
  const pt = lang("pt_BR.lang");
  const en = lang("en_US.lang");
  assert.deepEqual(Object.keys(pt).sort(), Object.keys(en).sort());
  const dir = path.join(BP, "scripts");
  const usadas = new Set();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".js"))) {
    for (const m of fs.readFileSync(path.join(dir, f), "utf8").matchAll(/"(org\.[a-z_]+\.[a-z_]+)"/g)) usadas.add(m[1]);
  }
  for (const c of CATEGORIAS) usadas.add("org.cat." + c.id);
  for (const x of MODS) usadas.add("org.mod." + x.id);
  for (const k of usadas) assert.ok(pt[k], `falta ${k}`);
  for (const k of ["org.item.bau", "org.item.mapeador", "tile.org:condutor.name", "entity.org:selo.name"]) assert.ok(pt[k]);
});

test("Mapeador sem renomear baú e sem pegar o item da outra mão (o usuário achou inúteis)", () => {
  const js = fs.readFileSync(path.join(BP, "scripts/mapeador.js"), "utf8");
  for (const x of ['"renomear"', '"mao"', "Offhand", "org.btn.renomear", "org.btn.mao", "org.nome."]) assert.ok(!js.includes(x), `sobrou ${x}`);
  const pt = lang("pt_BR.lang");
  for (const k of ["org.btn.mao", "org.btn.renomear", "org.msg.sem_mao", "org.msg.nome", "org.nome.titulo", "org.nome.campo", "org.form.titulo"]) assert.ok(!pt[k], `texto velho ${k}`);
});

test("caixinha de carga: partícula com textura e cor para cada categoria", () => {
  const p = json(path.join(RP, "particles/org_carga.json")).particle_effect;
  assert.equal(p.description.identifier, "org:carga");
  assert.ok(fs.existsSync(path.join(RP, p.description.basic_render_parameters.texture + ".png")));
  const js = fs.readFileSync(path.join(BP, "scripts/carga.js"), "utf8");
  for (const v of ["variable.cor", "variable.dir", "variable.speed", "variable.vida"]) {
    assert.ok(js.includes(`"${v}"`), `script define ${v}`);
    assert.ok(JSON.stringify(p).includes(v), `partícula usa ${v}`);
  }
  for (const c of CATEGORIAS) assert.match(COR_CARGA[c.id], /^#[0-9a-f]{6}$/i, c.id);
});
