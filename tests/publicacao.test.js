// Publicação no CurseForge como "Sorting Chest Network": idiomas, direitos, manifests e a parte que é só do servidor.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TABELA } from "../packs/organizador_bp/scripts/lib/icones_tabela.js";
import { texturaDe } from "../packs/organizador_bp/scripts/lib/icones.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BP = path.join(ROOT, "packs/organizador_bp");
const RP = path.join(ROOT, "packs/organizador_rp");
const NOME = "Sorting Chest Network";
const json = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const chaves = (p) => Object.fromEntries(fs.readFileSync(p, "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#"))
  .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));

test("inglês e português com as mesmas chaves, nos dois packs", () => {
  for (const pack of [BP, RP]) {
    const pt = chaves(path.join(pack, "texts/pt_BR.lang")), en = chaves(path.join(pack, "texts/en_US.lang"));
    assert.deepEqual(Object.keys(en).sort(), Object.keys(pt).sort(), pack);
    assert.deepEqual(json(path.join(pack, "texts/languages.json")).sort(), ["en_US", "pt_BR"]);
    for (const l of [pt, en]) {
      assert.equal(l["pack.name"], NOME);
      assert.ok(l["pack.description"]);
    }
  }
});

test("o inglês não ficou com texto em português (acentos de pt-BR)", () => {
  for (const pack of [BP, RP]) {
    for (const [k, v] of Object.entries(chaves(path.join(pack, "texts/en_US.lang")))) assert.ok(!/[ãõçáéíóúâêô]/i.test(v), `${k}=${v}`);
  }
});

test("manifests: mesmos UUIDs do servidor, nome por chave, autor, licença e versão nova", () => {
  const bp = json(path.join(BP, "manifest.json")), rp = json(path.join(RP, "manifest.json"));
  assert.equal(bp.header.uuid, "40a2fb2f-05e5-4fa2-b061-c2c43e6e513b");
  assert.equal(rp.header.uuid, "2ab7fe79-ca0b-4187-bab6-d1ee602a7366");
  assert.deepEqual(bp.modules.map((m) => m.uuid), ["4ee237c4-40ef-4c7f-8fcb-aa2de5ee8c37", "a00f8bb2-4de4-467f-b110-a99acd457552"]);
  assert.deepEqual(rp.modules.map((m) => m.uuid), ["1ea2710d-9ad4-48ed-9896-7f5468051b9a"]);
  for (const j of [bp, rp]) {
    assert.deepEqual(j.header.version, [1, 3, 1]);
    for (const m of j.modules) assert.deepEqual(m.version, [1, 3, 1]);
    assert.equal(j.header.name, "pack.name");
    assert.equal(j.header.description, "pack.description");
    assert.deepEqual(j.metadata.authors, ["Adriano Rodrigues"]);
    assert.equal(j.metadata.license, "All Rights Reserved");
  }
  assert.deepEqual(bp.dependencies.find((d) => d.uuid === rp.header.uuid).version, [1, 3, 1], "BP puxa o RP junto");
});

test("LICENSE: todos os direitos reservados, com o crédito do Chest-UI (CC BY 4.0), também dentro dos packs", () => {
  const lic = fs.readFileSync(path.join(ROOT, "LICENSE"), "utf8");
  assert.match(lic, new RegExp(`^${NOME} — Minecraft Bedrock add-on`));
  assert.match(lic, /Copyright \(c\) 2026 Adriano Rodrigues\. All rights reserved\./);
  assert.match(lic, /Todos os direitos reservados/);
  for (const x of ["Chest-UI", "https://github.com/Herobrine643928/Chest-UI", "LeGend077", "Herobrine643928", "CC BY 4.0",
    "https://creativecommons.org/licenses/by/4.0/", "ui/server_form.json"]) assert.ok(lic.includes(x), x);
  for (const pack of [BP, RP]) assert.equal(fs.readFileSync(path.join(pack, "LICENSE.txt"), "utf8"), lic, pack);
});

test("ícones: a tabela base só tem o Minecraft e o próprio add-on; o resto fica sem ícone", () => {
  const ns = new Set(Object.keys(TABELA).map((k) => k.split(":")[0]));
  assert.deepEqual([...ns].sort(), ["minecraft", "org"]);
  assert.equal(texturaDe("minecraft:glow_ink_sac"), "textures/items/dye_powder_glow");
  for (const id of ["mod:desconhecido", "constructor"]) assert.equal(texturaDe(id), "textures/ui/org_sem_icone");
  assert.ok(fs.existsSync(path.join(RP, "textures/ui/org_sem_icone.png")));
});

test("build: pastas com o nome público, versão no arquivo", () => {
  const sh = fs.readFileSync(path.join(ROOT, "tools/build.sh"), "utf8");
  for (const x of [`${NOME} BP`, `${NOME} RP`, "sorting-chest-network-$VER.mcaddon", "COPYFILE_DISABLE=1", "._*", ".DS_Store"]) {
    assert.ok(sh.includes(x), x);
  }
});
