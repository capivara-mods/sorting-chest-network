import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ITEM_ABA, numero3D } from "../packs/organizador_bp/scripts/lib/icones.js";
import { TABELA } from "../packs/organizador_bp/scripts/lib/icones_tabela.js";
import { FLAG_BUSCA, FLAG_DIVIDIR, IDX, ABAS, BYTES_BUSCA, CASAS_MAX, LETRAS_ABA, LINHAS_BUSCA_TELA } from "../packs/organizador_bp/scripts/lib/config.js";

const RAIZ = new URL("..", import.meta.url).pathname;
const ui = JSON.parse(readFileSync(join(RAIZ, "packs/organizador_rp/ui/server_form.json"), "utf8"));
const conteudo = ui.org_busca_5.controls[0].conteudo;
const nosso = (k) => /^org_/.test(k);

test("a busca só troca long_form; a porta de entrada é a dos guias (guias/gerar.py) e chama long_form", () => {
  assert.equal(ui.namespace, "server_form");
  assert.equal(ui.main_screen_content.controls[0].server_form_factory.control_ids.long_form, "@server_form.elev_long_form_router");
  assert.equal(ui.long_form_panel, undefined, "o formulário normal fica o do vanilla");
  const r = ui.long_form.controls.map((c) => Object.keys(c)[0]);
  assert.deepEqual(r, ["long_form@common_dialogs.main_panel_no_buttons", ...LINHAS_BUSCA_TELA.map((n) => `org_porta_${n}`)]);
  assert.equal(ui.long_form.controls[0]["long_form@common_dialogs.main_panel_no_buttons"].$child_control, "server_form.long_form_panel");
});

test("o formulário normal escondido atrás do baú não monta botões (era 0,6 s da travada)", () => {
  const normal = ui.long_form.controls[0]["long_form@common_dialogs.main_panel_no_buttons"], lista = ui.long_form_dynamic_buttons_panel;
  assert.equal(normal.visible, false, "sem nascer escondido, os botões são montados na primeira vez");
  assert.ok(normal.bindings.every((b) => b.binding_condition === "always"), "e aparece logo nos formulários dos outros");
  assert.deepEqual(lista.bindings, [{ binding_name: "#form_button_contents", binding_name_override: "#collection_length", binding_condition: "visible" }]);
  assert.deepEqual(Object.keys(lista.factory.control_ids), ["button", "label", "header", "divider"]);
});

const partes = Object.fromEntries(conteudo.controls.flatMap((c) => Object.entries(c)));
const casa = 24;

test("abas e botões parados: filhos diretos de um stack_panel da coleção, na ordem de IDX", () => {
  for (const [nome, primeira, n] of [["abas", IDX.abas, 9], ["botoes", IDX.mapear, 6]]) {
    const l = partes[nome];
    assert.equal(l.type, "stack_panel", "num panel o jogo ignora collection_index e todas as casas mostram o botão 0");
    assert.equal(l.collection_name, "form_buttons");
    assert.deepEqual(l.controls.map((c) => Object.values(c)[0].collection_index).filter((i) => i !== undefined), Array.from({ length: n }, (_, i) => primeira + i));
  }
  assert.equal(ABAS.length, 9);
  assert.deepEqual([IDX.mapear, IDX.pesquisar, IDX.dividir, IDX.voltar, IDX.resumo, IDX.casas], [9, 10, 11, 13, 14, 15]);
});

test("itens: 9 colunas de stack_panel com uma casa por botão, na ordem das linhas", () => {
  for (const linhas of LINHAS_BUSCA_TELA) {
    const cols = ui[`org_itens_${linhas}`].controls.map((c) => Object.values(c)[0]);
    assert.equal(cols.length, 9);
    const idx = cols.map((c) => {
      assert.deepEqual([c.type, c.orientation, c.collection_name, c.size], ["stack_panel", "vertical", "form_buttons", ["100%cm", "100%c"]], "coluna vazia some");
      return c.controls.map((x) => Object.values(x)[0].collection_index);
    });
    const emLinhas = idx[0].flatMap((_, r) => idx.map((c) => c[r]));
    assert.deepEqual(emLinhas, Array.from({ length: linhas * 9 }, (_, i) => IDX.casas + i));
    assert.ok(JSON.stringify(ui[`org_busca_${linhas}`]).includes(`"server_form.org_itens_${linhas}"`));
  }
  assert.equal(LINHAS_BUSCA_TELA.at(-1) * 9, CASAS_MAX);
  const rolagem = partes["rolagem@common.scrolling_panel"];
  assert.deepEqual([rolagem.offset, rolagem.size[1]], [partes.grade.offset, partes.grade.size[1]], "as casas vazias do fundo ficam atrás dos itens");
  assert.ok(rolagem.size[0] >= 9 * casa + 7, "sobra lugar para a barra");
});

test("campo de busca: a casa lê o texto do rótulo do campo e o corte tem o tamanho que o script escreve", () => {
  const campo = partes["campo@common.text_edit_box"];
  const lido = ui["org_item@common.button"].bindings.find((b) => b.source_property_name === "#item_name");
  assert.equal(lido.source_control_name, campo.$text_edit_text_control);
  assert.equal(campo.$text_edit_box_content_binding_type, "none");
  const qtd = JSON.stringify(ui["org_item@common.button"]);
  assert.ok(qtd.includes(`%.${BYTES_BUSCA}s`) && qtd.includes(`%.${BYTES_BUSCA + 7}s`), "nomes, e nomes + §z + 4 letras");
  assert.ok(qtd.includes(`%.${BYTES_BUSCA + 7 + LETRAS_ABA.length}s`), "e as letras das abas");
  const nome = (k) => Object.values(partes.abas.controls[k])[0].controls[1][`aba${k}@common.toggle`].controls[1].checked.controls.at(-1).nome;
  for (let k = 0; k < 9; k++) {
    assert.equal(nome(k).offset[0] + k * casa, 0, "o nome da aba aberta fica sempre no canto da janela");
    assert.ok(nome(k).size[0] <= campo.offset[0], "o título não entra no campo");
  }
});

test("nada da tela fica em cima de outra coisa", () => {
  const y = (c) => [c.offset[1], c.offset[1] + c.size[1]];
  const linhas = [partes.abas, partes["rolagem@common.scrolling_panel"], partes.botoes].map(y);
  linhas.slice(1).forEach(([ini], i) => assert.ok(ini >= linhas[i][1]));
  assert.ok(linhas.at(-1)[1] <= conteudo.size[1]);
  assert.ok(partes.botoes.controls.reduce((s, c) => s + Object.values(c)[0].size[0], 0) <= 9 * casa, "botões e resumo cabem na linha");
});

test("o roteador usa a mesma marca de título do script", () => {
  const txt = JSON.stringify(ui.long_form);
  assert.ok(txt.includes(`'${FLAG_BUSCA}'`));
  LINHAS_BUSCA_TELA.forEach((n, i) => assert.ok(txt.includes(`'${FLAG_BUSCA}§${i}§r'`), n));
  const py = readFileSync(join(RAIZ, "tools/make_ui.py"), "utf8");
  assert.ok(py.includes(`FLAG = "${FLAG_BUSCA}"`));
  assert.ok(py.includes(`LETRAS = "${LETRAS_ABA}"`));
});

test("toda chave de texto usada nos scripts existe em pt_BR e en_US", () => {
  const scripts = join(RAIZ, "packs/organizador_bp/scripts");
  const arqs = readdirSync(scripts).filter((f) => f.endsWith(".js")).map((f) => readFileSync(join(scripts, f), "utf8")).join("\n");
  const usadas = new Set([...arqs.matchAll(/"(org\.(?:rede|busca|btn|msg|principal|form|inv|tirar|cats)\.[a-z_]+)"/g)].map((m) => m[1]));
  for (const lang of ["pt_BR", "en_US"]) {
    const chaves = new Set(readFileSync(join(RAIZ, `packs/organizador_rp/texts/${lang}.lang`), "utf8").split("\n").map((l) => l.split("=")[0]));
    for (const k of usadas) assert.ok(chaves.has(k), `${lang}: falta ${k}`);
  }
});

test("as texturas próprias da tela existem no RP", () => {
  for (const m of JSON.stringify(ui).matchAll(/"textures\/ui\/(org_[a-z_0-9]+)"/g)) {
    assert.ok(readFileSync(join(RAIZ, `packs/organizador_rp/textures/ui/${m[1]}.png`)).length > 0, m[1]);
  }
});

test("Dividir a rede: barras do jogo, formulário normal intacto, tudo dentro da janela e nada em cima de nada", () => {
  assert.equal(ui.custom_form.controls[0]["custom_form@common_dialogs.main_panel_no_buttons"].$child_control, "server_form.custom_form_panel");
  assert.equal(ui.custom_form_panel, undefined);
  const [w, h] = ui.org_dividir.size, c = ui.org_dividir.controls[0].conteudo;
  assert.ok(w <= 320 && h <= 210, "cabe na tela mínima do celular");
  const caixas = (l) => l.map((x) => Object.values(x)[0]).filter((x) => x.offset).map((x) => [...x.offset, ...x.size]);
  const confere = (l, [W, H]) => l.forEach(([x, y, lw, lh], i) => {
    assert.ok(x >= 0 && y >= 0 && x + lw <= W && y + lh <= H, `peça ${i} sai da janela`);
    for (const [x2, y2, w2, h2] of l.slice(i + 1)) assert.ok(x + lw <= x2 || x2 + w2 <= x || y + lh <= y2 || y2 + h2 <= y, `peça ${i} em cima de outra`);
  });
  confere(caixas(c.controls), c.size);
  confere([[3, 3, 16, 16], ...caixas(ui.org_barra.controls)], ui.org_barra.size); // o ícone vem da linha de cima (org_icone)
  const t = ui["third_party_server_screen@common.base_screen"];
  assert.deepEqual([t.$screen_content, t.$screen_animations, t.$background_animations], ["server_form.main_screen_content", [], []]);
  assert.equal(t.button_mappings[0].to_button_id, "button.menu_exit", "Esc continua fechando");
});

test("nenhuma lista do formulário é desenhada com botões nossos (travou e fechou o Minecraft na 1.2.4)", () => {
  assert.ok(!JSON.stringify(ui).includes("custom_dropdown"));
});

const ligacoes = (x, f, onde = "") => {
  if (!x || typeof x !== "object") return;
  for (const b of x.bindings ?? []) f(b, onde);
  for (const [k, v] of Object.entries(x)) if (k !== "bindings") ligacoes(v, f, `${onde}/${k}`);
};

test("abas em 3D: o número fixo na tela é o do bloco que o script usa na aba", () => {
  ABAS.forEach((a, k) => {
    const p = Object.values(partes.abas.controls[k])[0].controls.find((c) => c["bloco@beacon.item_renderer"]), n = numero3D(ITEM_ABA[a]);
    assert.equal(p?.["bloco@beacon.item_renderer"].property_bag["#item_id_aux"], n > 10000 ? (n - 50000) * 65536 : undefined, a);
  });
  for (const id of Object.keys(TABELA)) assert.equal(String(numero3D(id)).length, 5, id);
});

test("dentro das portas toda ligação é 'always', menos o filtro, e o que aparece ao abrir não depende de conta (1.2.5 a 1.2.7)", () => {
  const soltas = [], contas = new Set();
  for (const k of Object.keys(ui).filter(nosso)) ligacoes(ui[k], (b, onde) => {
    if (b.binding_condition !== "always" && !(b.binding_type === "view" && (onde === "org_item@common.button" || b.target_property_name === "#hover_text"))) soltas.push(`${onde}: ${b.binding_name}`);
    if (b.binding_type === "view") contas.add(b.target_property_name);
    if (b.binding_type === "view" && /^org_(dividir|lista|barra|icone)/.test(k)) soltas.push(`conta em ${k}${onde}`);
  }, k);
  assert.deepEqual(soltas, []);
  assert.ok(!contas.has("#texture"), "a figura vem direto do botão");
  assert.equal(ui["third_party_server_screen@common.base_screen"].cache_screen, true);
  const c = Object.values(ui.org_barra.controls.find((x) => x.barra).barra.controls[0])[0];
  assert.deepEqual([c.$slider_binding_condition, c.$slider_timeout_binding_condition], ["always", "always"]);
});
