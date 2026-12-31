// "Dividir a rede" e arrumar, com um mundo e uma tela de mentira: nada pode sumir nem duplicar.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { acoes, modais, blocos, casas, chaveEm, conta, dim, disparaTimers, eventos, intervalos, ItemStack, limpaMundo, props, telas, xyz } from "./mundo_falso.js";

const { esqueceRedes, redeEmCache } = await import("../packs/organizador_bp/scripts/separador.js");
const { iniciarArrumacao, arrumar, arrumacaoDe, pararDeArrumar } = await import("../packs/organizador_bp/scripts/arrumar.js");
const { aplicar, desfazer, temDesfazer, menuDividir, tiposDe } = await import("../packs/organizador_bp/scripts/dividir.js");
const { abreModal, abreBotoes } = await import("./json_ui.js");
const { lerRede, menuBuscar, puxar } = await import("../packs/organizador_bp/scripts/buscar.js");
const { pesquisar, listaDeItens } = await import("../packs/organizador_bp/scripts/pesquisar.js");
const { resumo } = await import("../packs/organizador_bp/scripts/lib/busca.js");
const { FLAG_BUSCA, FLAG_DIVIDIR, IDX, LINHAS_BUSCA_TELA, MAIS_BAUS } = await import("../packs/organizador_bp/scripts/lib/config.js");
const D = await import("../packs/organizador_bp/scripts/lib/dividir.js");
const { mapaDe, salvarMapa, removePrincipal, guardados } = await import("../packs/organizador_bp/scripts/mundo.js");
const { numero3D } = await import("../packs/organizador_bp/scripts/lib/icones.js");
const { mapaVazio } = await import("../packs/organizador_bp/scripts/lib/regras.js");
const { iniciarBau } = await import("../packs/organizador_bp/scripts/bau.js");
iniciarArrumacao();
const passada = intervalos.at(-1);
iniciarBau();

const P = { x: 0, y: 0, z: 0 }, KP = chaveEm(0, 0, 0);
const chaveBau = (i) => chaveEm(2 + i * 2, 0, 1);
const it = (id, n = 64) => new ItemStack(id.includes(":") ? id : "minecraft:" + id, n);
/** Um principal e um baú para cada lista de pilhas, ligados por um tubo. */
function monta(conteudos, tam = 27) {
  limpaMundo(); esqueceRedes(); pararDeArrumar(KP); telas.length = 0;
  blocos.set("0,0,0", "minecraft:chest");
  for (let x = 1; x <= conteudos.length * 2 + 1; x++) blocos.set(`${x},0,0`, "org:condutor");
  const cs = conteudos.map((l, i) => {
    const c = casas(tam);
    l.forEach((x, k) => { c.s[k] = x; });
    blocos.set(`${2 + i * 2},0,1`, { t: "minecraft:barrel", c });
    return c;
  });
  props.set("org:principais", JSON.stringify([KP]));
  return cs;
}
const regra = (i, o) => salvarMapa(chaveBau(i), { ...mapaVazio(), ...o });
const soma = (cs) => { const r = {}; for (const c of cs) for (const x of c.s) if (x) r[x.typeId] = (r[x.typeId] ?? 0) + x.amount; return Object.fromEntries(Object.entries(r).sort()); };
const roda = (n = 400) => { let i = 0; while (arrumacaoDe(KP) && i < n) { passada(); i++; } return i; };
const ids = (c) => [...new Set(c.s.filter(Boolean).map((x) => x.typeId.replace("minecraft:", "")))].sort();
const vezes = (n, f) => Array.from({ length: n }, (_, k) => f(k));
beforeEach(() => limpaMundo());

test("arrumar leva cada pilha para o baú dela, no ritmo do separador, sem perder nem duplicar", () => {
  const cs = monta([vezes(20, (k) => it(["stone", "diamond", "oak_log"][k % 3])), vezes(20, (k) => it(["diamond", "bread_x", "stone"][k % 3])), [], []]);
  regra(0, { c: ["pedra"] }); regra(1, { c: ["minerios"] }); regra(2, { c: ["madeira"] }); regra(3, { s: true });
  const antes = soma(cs);
  arrumar(dim, P, 1);
  passada();
  assert.equal(arrumacaoDe(KP).feitas, 8, "8 pilhas por passada");
  roda();
  assert.equal(arrumacaoDe(KP), undefined, "acabou sozinho");
  assert.deepEqual(cs.map(ids), [["stone"], ["diamond"], ["oak_log"], ["bread_x"]]);
  assert.deepEqual(soma(cs), antes);
});

test("todos cheios: troca as pilhas de lugar, sem precisar de casa vazia", () => {
  const cs = monta([vezes(27, () => it("diamond")), vezes(27, () => it("stone"))]);
  regra(0, { c: ["pedra"] }); regra(1, { c: ["minerios"] });
  const antes = soma(cs);
  arrumar(dim, P, 54);
  roda();
  assert.deepEqual(cs.map(ids), [["stone"], ["diamond"]]);
  assert.deepEqual(soma(cs), antes);
});

test("o que não cabe no baú certo vai para Sobras, e sem lugar nenhum fica onde está", () => {
  const cs = monta([vezes(5, () => it("stone")), vezes(5, () => it("stone")), []], 5);
  regra(0, { c: ["pedra"] }); regra(1, { c: ["madeira"] }); regra(2, { s: true });
  arrumar(dim, P, 5);
  roda();
  assert.deepEqual(cs.map((c) => c.s.filter(Boolean).length), [5, 0, 5]);
  const cs2 = monta([vezes(5, () => it("stone")), vezes(5, () => it("stone"))], 5);
  regra(0, { c: ["pedra"] }); regra(1, { c: ["madeira"] });
  arrumar(dim, P, 5);
  assert.ok(roda() < 400, "para, em vez de tentar para sempre");
  assert.deepEqual(cs2.map((c) => c.s.filter(Boolean).length), [5, 5]);
});

test("rede grande e toda cheia termina logo e lê pouco por passada", () => {
  const tipos = ["diamond", "stone", "oak_log", "redstone", "name_tag", "glass"];
  const cs = monta(vezes(60, (i) => vezes(54, (k) => it(tipos[(i * 7 + k * 5) % 6]))), 54);
  for (let i = 0; i < 60; i++) regra(i, i % 10 ? { c: [["minerios", "pedra", "madeira", "redstone"][i % 4]] } : { s: true });
  const antes = soma(cs);
  arrumar(dim, P, 1);
  let maior = 0, n = 0;
  for (; arrumacaoDe(KP) && n < 1000; n++) { const c0 = conta.casas; passada(); maior = Math.max(maior, conta.casas - c0); }
  assert.ok(n < 700, `${n} passadas para 3240 pilhas`);
  assert.ok(maior < 700, `${maior} casas lidas numa passada`);
  assert.deepEqual(soma(cs), antes);
});

test("um baú só para carvão tira o carvão do baú de minérios, que também aceita", () => {
  const cs = monta([[it("coal"), it("diamond")], []]);
  regra(0, { c: ["minerios"] }); regra(1, { i: ["minecraft:coal"] });
  arrumar(dim, P, 1);
  roda();
  assert.deepEqual(cs.map(ids), [["diamond"], ["coal"]]);
});

test("rede que muda no meio e baú descarregado: conserva tudo, espera e termina quando ele volta", () => {
  const cs = monta([vezes(27, (k) => it(k % 2 ? "stone" : "diamond")), [], [], vezes(20, () => it("stone"))]);
  regra(0, { c: ["pedra"] }); regra(1, { c: ["minerios"] }); regra(2, { s: true }); regra(3, { c: ["madeira"] });
  const antes = soma(cs);
  arrumar(dim, P, 1);
  passada();
  const guardado = blocos.get("4,0,1");
  blocos.set("4,0,1", "descarregado"); esqueceRedes();
  for (let i = 0; i < 20; i++) passada();
  assert.ok(arrumacaoDe(KP), "não dá por terminado com parte da rede longe");
  assert.ok(!ids(cs[2]).includes("diamond"), "diamante não vai para Sobras: o baú dele só está longe");
  blocos.set("4,0,1", guardado); esqueceRedes();
  regra(2, { c: ["madeira"] }); // alguém trocou uma regra no meio
  arrumacaoDe(KP).espera = 0;
  roda();
  assert.deepEqual(ids(cs[1]), ["diamond"]);
  assert.deepEqual(soma(cs), antes);
});

test("quebrar o Baú Organizador para a arrumação e apaga o que estava guardado para desfazer", () => {
  monta([[it("diamond")], []]);
  const { itens, baus } = lerRede(dim, P);
  const e = D.novoEstado(baus, tiposDe(itens));
  D.mais(e, "c:pedra"); D.mais(e, "c:minerios");
  aplicar(dim, P, e);
  assert.ok(temDesfazer(dim, P));
  removePrincipal(KP);
  passada();
  assert.equal(arrumacaoDe(KP), undefined);
  assert.deepEqual([...props.keys()].filter((k) => /desfazer|antes/.test(k)), []);
});

test("aplicar grava as regras e desfazer volta as de antes, menos em baú que já não está na rede", () => {
  monta([[it("stone")], [it("diamond")], [it("oak_log")]]);
  regra(0, { i: ["minecraft:x", "minecraft:y"], n: "meu" }); regra(1, { c: ["comida"] });
  const antes = [0, 1, 2].map((i) => mapaDe(chaveBau(i)));
  const { itens, baus } = lerRede(dim, P);
  const e = D.novoEstado(baus, tiposDe(itens));
  D.zerar(e); D.mais(e, "c:minerios"); D.mais(e, "c:pedra");
  assert.equal(aplicar(dim, P, e), 2, "a pedra e o diamante trocam de baú");
  assert.equal(arrumacaoDe(KP).total, 2);
  assert.equal(mapaDe(chaveBau(0)).n, "meu", "o nome do baú fica");
  assert.ok([0, 1, 2].every((i) => { const m = mapaDe(chaveBau(i)); return m.s || m.c.length === 1; }));
  assert.equal(guardados(KP).size, 3);
  blocos.set("6,0,1", "minecraft:air"); esqueceRedes();
  salvarMapa(chaveBau(2), mapaVazio());
  assert.equal(desfazer(dim, P), 2);
  assert.deepEqual([0, 1].map((i) => mapaDe(chaveBau(i))), antes.slice(0, 2));
  assert.deepEqual(mapaDe(chaveBau(2)), mapaVazio());
  assert.equal(temDesfazer(dim, P), false);
  assert.equal(arrumacaoDe(KP), undefined, "desfazer também para de arrumar");
});

test("desfazer com parte da rede longe guarda a regra dos baús que faltam; aplicar sem mudar nada não apaga o desfazer", () => {
  monta([[it("stone")], [it("diamond")]]);
  regra(0, { c: ["comida"] }); regra(1, { c: ["drops"] });
  const { itens, baus } = lerRede(dim, P);
  const e = D.novoEstado(baus, tiposDe(itens));
  D.zerar(e); D.mais(e, "c:minerios"); D.mais(e, "c:pedra");
  aplicar(dim, P, e);
  aplicar(dim, P, e);
  assert.equal(guardados(KP).size, 2);
  const guardado = blocos.get("4,0,1");
  blocos.set("4,0,1", "descarregado"); esqueceRedes();
  assert.equal(desfazer(dim, P), 1);
  assert.ok(temDesfazer(dim, P));
  blocos.set("4,0,1", guardado); esqueceRedes();
  assert.equal(desfazer(dim, P), 1);
  assert.deepEqual([0, 1].map((i) => mapaDe(chaveBau(i)).c), [["comida"], ["drops"]]);
  assert.ok(!temDesfazer(dim, P));
});

test("baú que descarrega com a rede ainda em cache: espera, em vez de mandar para Sobras", () => {
  const cs = monta([[it("diamond"), it("diamond")], [], []]);
  regra(0, { c: ["pedra"] }); regra(1, { c: ["minerios"] }); regra(2, { s: true });
  redeEmCache(dim, P);
  const guardado = blocos.get("4,0,1");
  blocos.set("4,0,1", "descarregado");
  arrumar(dim, P, 2);
  for (let i = 0; i < 5; i++) passada();
  assert.deepEqual(ids(cs[2]), []);
  blocos.set("4,0,1", guardado);
  roda();
  assert.deepEqual(cs.map(ids), [[], ["diamond"], []]);
});

// ---------- telas ----------
const jogador = { isValid: true, onScreenDisplay: { setActionBar(x) { this.ultimo = x; } } };
const bloco = { isValid: true, dimension: dim, location: P };
const txt = (t) => (t?.getData ? txt(t.getData()) : typeof t === "string" ? t : (t.rawtext ?? [t]).map((x) => x.text ?? [x.translate, ...(x.with ?? [])].join(" ")).join("|"));
const calma = async () => { for (let i = 0; i < 6; i++) { await Promise.resolve(); disparaTimers(); } };
const acha = (f, t) => f.c.flatMap((x) => (x.tipo === "linha" ? x.b.map((b) => ({ ...b, clica: b.onClick, texto: b.label })) : [x])).find((x) => txt(x.texto).startsWith(t));
test("busca: filtra a cada letra, sem acento, em português e inglês, e o clique leva o item certo", async () => {
  const lista = listaDeItens([["minecraft:iron_ingot", 900], ["minecraft:raw_iron", 50], ["minecraft:apple", 10]].map(([id, total]) => ({ id, total })));
  lista[0].textos = ["barra de ferro", "iron ingot"]; lista[1].textos = ["ferro bruto", "raw iron"]; lista[2].textos = ["maca", "apple"];
  const clicados = [];
  pesquisar(jogador, { titulo: "x", lista, grade: false, ao: (x, termo) => clicados.push([x.id, termo]), voltar() {} });
  const f = telas.at(-1);
  const campo = f.c.find((x) => x.tipo === "campo").obs;
  const vistos = () => f.c.filter((x) => x.tipo === "botao" && x.o?.visible?.getData()).map((x) => txt(x.texto));
  assert.equal(vistos().length, 3);
  campo.digita("Maç"); campo.digita("MAÇÃ"); disparaTimers();
  assert.equal(vistos().length, 1);
  campo.digita("ferro"); disparaTimers();
  assert.match(vistos()[0], /x50$/, "quem começa com o termo vem antes");
  campo.digita("iron"); disparaTimers();
  assert.match(vistos()[0], /x900$/);
  campo.digita("zzz"); disparaTimers();
  assert.equal(vistos().length, 0);
  assert.equal(f.c.find((x) => txt(x.texto) === "org.busca.nenhum").o.visible.getData(), true);
  campo.digita("raw"); disparaTimers();
  f.c.filter((x) => x.tipo === "botao")[0].clica();
  await calma();
  assert.deepEqual(clicados, [["minecraft:raw_iron", "raw"]]);
});

test("busca com mais de 24 itens avisa que tem mais", () => {
  const lista = vezes(40, (k) => ({ id: "a:" + k, total: 1, nome: { text: "n" + k }, img: { imageSrc: "", imagePackId: "" }, textos: ["n" + k] }));
  pesquisar(jogador, { titulo: "x", lista, grade: false, ao() {}, voltar() {} });
  const mais = telas.at(-1).c.find((x) => txt(x.texto).startsWith("org.busca.mais"));
  assert.equal(txt(mais.texto), "org.busca.mais 24 40");
  assert.equal(mais.o.visible.getData(), true);
});

test("busca em grade: 2 por linha, ícone + quantidade, nome na dica; mod aparece escrito; a letra digitada troca as casas", async () => {
  const img = (k) => ({ imagePackId: "org", imageSrc: k + ".png" });
  const lista = [{ linha: "m:x", nome: { text: "Mod X" }, textos: ["mod x"] },
    ...[["maca", 471], ["pedra", 1], ["pao", 1250]].map(([n, total]) => ({ id: n, total, nome: { text: n }, img: img(n), textos: [n] }))];
  const clicados = [];
  pesquisar(jogador, { titulo: "x", lista, grade: true, ao: (x) => clicados.push(x.id), voltar() {} });
  const f = telas.at(-1);
  const linhas = f.c.filter((x) => x.tipo === "linha");
  assert.deepEqual(linhas.map((l) => l.b.length), [2, 1]);
  const vistos = () => linhas.flatMap((l) => l.b).filter((b) => b.options.visible.getData())
    .map((b) => `${txt(b.label)} ${txt(b.options.tooltip)} ${b.options.imageDetails.imageSrc.getData()}`);
  assert.deepEqual(vistos(), ["471 maca|  x471 maca.png", "1 pedra|  x1 pedra.png", "1.2k pao|  x1250 pao.png"]);
  assert.equal(txt(f.c.find((x) => x.tipo === "botao").texto), "Mod X|  (mod)");
  f.c.find((x) => x.tipo === "campo").obs.digita("p"); disparaTimers();
  assert.deepEqual(vistos().map((x) => x.split(/[ |]/)[1]).sort(), ["pao", "pedra"]);
  assert.equal(f.c.find((x) => x.tipo === "botao").o.visible.getData(), false);
  const alvo = vistos()[0].split(/[ |]/)[1];
  linhas[0].b[0].onClick();
  await calma();
  assert.deepEqual(clicados, [alvo]);
});

test("Buscar item: os botões saem na ordem da tela, com todos os itens, e o clique abre o item certo", async () => {
  const tipos = vezes(60, (k) => "a:item_" + k);
  monta([tipos.slice(0, 27).map((id, k) => it(id, 60 - k)), tipos.slice(27, 54).map((id, k) => it(id, 30 - k)), tipos.slice(54).map((id) => it(id, 1))]);
  const n0 = acoes.length;
  menuBuscar(jogador, bloco);
  const f = acoes[n0];
  assert.equal(f.botoes.length, IDX.casas + 90, "60 itens na tela de 10 linhas");
  assert.equal(f.titulo, FLAG_BUSCA + "§1§rorg.busca.titulo");
  assert.equal(f.botoes[IDX.resumo], "org.busca.tipos 60");
  assert.ok(f.icones.every((x, i) => i === IDX.resumo || /^textures\//.test(x)), "toda casa leva figura, até a vazia: sem ela o jogo mostra xadrez rosa");
  assert.equal(f.botoes[IDX.pesquisar], "", "coube tudo: o campo da tela basta");
  assert.ok(f.botoes[IDX.dividir].includes("org.rede.titulo"));
  assert.match(f.botoes[IDX.casas], /^~ item 0 {2,}§z {2}60_______H/);
  f.responde(IDX.casas);
  await calma(); await calma();
  assert.equal(acoes.length, n0 + 2);
});

// ---------- as telas que não reabrem, executadas (json_ui.js) ----------
/** Abre "Dividir a rede" no ponto de partida `i` (0 Sugerir, 1 Zerar, 2 Como está) e devolve as barras à vista. */
async function barras(i, nova) {
  menuDividir(jogador, bloco, nova);
  assert.equal(acoes.at(-1).botoes.length, 3);
  acoes.at(-1).responde(i);
  await calma(); await calma();
  return lidas();
}
function lidas() {
  const f = modais.at(-1), tela = abreModal("custom_form", f);
  const linhas = () => tela.dentro(tela.raiz, (x) => /^op\d+$/.test(x.nome) && x.pai.d.collection_name === "custom_form" && tela.acha("nome", x));
  const acha = (t) => { const l = linhas().find((x) => tela.texto("nome", x).startsWith(t)); assert.ok(l, "sem a linha " + t); return l; };
  return {
    f, tela, linhas, acha,
    linha: (t) => [tela.texto("nome", acha(t)), tela.texto("hoje", acha(t))],
    arrasta(t, n) { const x = f.linhas[acha(t).idx.custom_form]; assert.ok(n >= x.min && n <= x.max, "fora da barra"); x.valor = n; tela.passa(); },
    max: (t) => f.linhas[acha(t).idx.custom_form].max,
    icone: (l) => tela.acha("img", l.pai.filhos[l.idx.custom_form - 1]).p["#texture"],
    soma: () => f.linhas.reduce((s, x) => s + (x.valor ?? 0), 0),
    async aplica() { f.envia(f.linhas.map((x) => x.valor ?? null)); await calma(); await calma(); },
  };
}
const regras = (n) => vezes(n, (i) => mapaDe(chaveBau(i))).flatMap((m) => [...m.c, ...m.i]).sort();

test("Dividir: a barra muda o número na própria tela, e só aplicar fala com o servidor", async () => {
  monta([[it("diamond")], [it("stone"), it("stone")], [], [], []]);
  const d = await barras(1), abertas = modais.length + acoes.length;
  assert.ok(d.f.titulo.startsWith(FLAG_DIVIDIR));
  assert.equal(d.linhas().length, 12, "todas as categorias, sem linha do aviso na lista");
  assert.equal(d.tela.texto("aviso"), "org.rede.topo 5");
  assert.equal(d.soma(), 0);
  assert.deepEqual(d.linha("org.cat.pedra"), ["org.cat.pedra: 0", "org.rede.hoje 2"]);
  assert.equal(d.linha("org.cat.comida")[1], "org.rede.nada");
  d.arrasta("org.cat.pedra", 3); d.arrasta("org.cat.comida", 1);
  assert.equal(d.linha("org.cat.pedra")[0], "org.cat.pedra: 3");
  assert.equal(modais.length + acoes.length, abertas, "nenhuma tela nova abriu");
  await d.aplica();
  assert.equal(modais.length + acoes.length, abertas);
  assert.deepEqual(regras(5), ["comida", "pedra", "pedra", "pedra"]);
  assert.ok(jogador.onScreenDisplay.ultimo);
});

test("Dividir: Sugerir e Como está abrem com os números deles; fechar não grava nada", async () => {
  monta([[it("diamond")], [it("stone")], [], []]);
  regra(0, { c: ["comida"] });
  const s = await barras(0);
  assert.equal(s.soma(), 3, "a sugestão guarda 1 para Sobras");
  const c = await barras(2);
  assert.deepEqual([c.soma(), c.linha("org.cat.comida")[0]], [1, "org.cat.comida: 1"]);
  assert.deepEqual(regras(4), ["comida"]);
  await c.aplica();
  assert.deepEqual(regras(4), ["comida"]);
});

test("Dividir: soma maior que a rede não grava, volta com o aviso e com os números do jogador", async () => {
  monta([[it("diamond")], [it("stone")], []]);
  let d = await barras(1);
  d.arrasta("org.cat.pedra", 3); d.arrasta("org.cat.comida", 2);
  await d.aplica();
  assert.deepEqual(regras(3), []);
  d = lidas();
  assert.equal(d.tela.texto("aviso"), "§eorg.rede.passou 2 3");
  assert.deepEqual([d.linha("org.cat.pedra")[0], d.linha("org.cat.comida")[0]], ["org.cat.pedra: 3", "org.cat.comida: 2"]);
  d.arrasta("org.cat.pedra", 1);
  await d.aplica();
  assert.deepEqual(regras(3), ["comida", "comida", "pedra"]);
});

test("Dividir: item escolhido entra com um baú e com o ícone dele; todo ícone é uma textura", async () => {
  monta([[it("diamond"), it("coal")], ...vezes(9, () => [])]);
  const d = await barras(1, "i:minecraft:coal");
  assert.equal(d.linhas().length, 13);
  const carvao = d.linhas().find((l) => /coal/.test(d.tela.texto("nome", l))), pedra = d.acha("org.cat.pedra");
  assert.match(d.tela.texto("nome", carvao), /: 1$/);
  assert.equal(d.tela.texto("hoje", carvao), "org.rede.hoje 1");
  assert.equal(d.icone(carvao), "textures/items/coal");
  assert.equal(d.icone(pedra), "textures/blocks/cobblestone");
  assert.ok(d.tela.dentro(d.tela.raiz, (x) => x.nome === "img").every((x) => /^textures\//.test(x.p["#texture"])), "nenhuma imagem sem textura (xadrez rosa)");
  await d.aplica();
  assert.deepEqual(regras(10), ["minecraft:coal"]);
});

test("Dividir: baú quebrado e regra feita à mão com a tela aberta não quebram o aplicar; rede grande tem barra curta", async () => {
  monta([[it("diamond")], [it("stone")], [], []]);
  regra(2, { i: ["minecraft:x", "minecraft:y"] });
  const d = await barras(2);
  assert.equal(d.max("org.rede.feita"), 1, "não dá para criar regra feita à mão por aqui");
  d.arrasta("org.cat.pedra", 1);
  blocos.set("6,0,1", "minecraft:air"); esqueceRedes();
  await d.aplica();
  assert.deepEqual(mapaDe(chaveBau(2)).i, ["minecraft:x", "minecraft:y"]);
  assert.equal(regras(4).filter((x) => x === "pedra").length, 1);
  monta(vezes(60, () => [])); vezes(50, (i) => regra(i, { c: ["comida"] }));
  assert.equal((await barras(2)).max("org.cat.pedra"), MAIS_BAUS);
  assert.equal((await barras(1)).max("org.cat.pedra"), 30, "Zerar solta tudo: metade da rede de uma vez");
});

test("Dividir: Sugerir e Zerar abrem com regra feita à mão na rede e avisam quantas vão mudar", async () => {
  monta([[it("stone")], [it("diamond")], [], []]);
  regra(0, { i: ["minecraft:stone", "minecraft:dirt"] }); regra(1, { c: ["comida"], s: true });
  for (const i of [0, 1]) {
    const d = await barras(i);
    assert.equal(d.linhas().length, 12, "sem a barra das regras feitas à mão");
    assert.equal(d.tela.texto("aviso"), "org.rede.trocam 4 2");
  }
  const c = await barras(2);
  assert.deepEqual([c.linhas().length, c.max("org.rede.feita"), c.tela.texto("aviso")], [13, 2, "org.rede.topo 4"]);
});

test("arrumar não tira nada de baú sem regra: ligado no meio, ou que estava longe na hora de dividir", () => {
  const cs = monta([[it("stone"), it("diamond")], [], [it("diamond", 10), it("stone", 5)]]);
  regra(0, { c: ["pedra"] }); regra(1, { c: ["minerios"] });
  const dst = redeEmCache(dim, P).destinos;
  assert.equal(D.foraDoLugar(lerRede(dim, P).itens, dst), 1, "a conta mostrada também não inclui o baú sem regra");
  arrumar(dim, P, 1);
  roda();
  assert.equal(arrumacaoDe(KP), undefined, "e termina");
  assert.deepEqual(cs.map(ids), [["stone"], ["diamond"], ["diamond", "stone"]]);
});

test("arrumar com parte da rede que nunca carrega: só avisa quando alguma pilha anda", () => {
  monta([[it("stone"), it("diamond")], [], []]);
  regra(0, { c: ["pedra"] }); regra(1, { c: ["minerios"] });
  blocos.set("6,0,1", "descarregado"); esqueceRedes();
  const avisos = [], { getPlayers } = dim, { system } = globalThis.__mc, t0 = system.currentTick;
  dim.getPlayers = () => [{ onScreenDisplay: { setActionBar: (x) => avisos.push(x.translate) } }];
  arrumar(dim, P, 1);
  for (let i = 0; i < 200; i++) { system.currentTick += 40; passada(); }
  system.currentTick = t0; dim.getPlayers = getPlayers;
  assert.deepEqual(avisos, ["org.rede.andando"]);
  assert.ok(arrumacaoDe(KP), "continua esperando a parte que falta");
});

test("baú novo no lugar de um quebrado não recebe a regra velha no desfazer, mesmo com o Baú Organizador duplo", () => {
  monta([[it("stone")], [it("diamond")]]);
  regra(0, { i: ["minecraft:coal"] }); regra(1, { c: ["comida"] });
  const { itens, baus } = lerRede(dim, P);
  const e = D.novoEstado(baus, tiposDe(itens));
  D.zerar(e); D.mais(e, "c:minerios"); D.mais(e, "c:pedra");
  aplicar(dim, P, e);
  // a metade registrada é a de maior posição: o "desfazer" fica guardado na outra
  props.set("org:principais", JSON.stringify([chaveEm(1, 0, 0)]));
  eventos.depois.playerPlaceBlock.dispara({ dimension: dim, block: { typeId: "minecraft:barrel", location: { x: 2, y: 0, z: 1 } }, player: {} });
  assert.deepEqual([...guardados(KP).keys()], [chaveBau(1)]);
  props.set("org:principais", JSON.stringify([KP]));
  assert.equal(desfazer(dim, P), 1);
  assert.deepEqual([mapaDe(chaveBau(0)), mapaDe(chaveBau(1)).c], [mapaVazio(), ["comida"]]);
});

test("outro ModalForm (Elevador, Mochila, quantidade): nada da nossa tela é montado", () => {
  const f = { titulo: "Outro", enviar: "", linhas: [{ tipo: "toggle", texto: "x" }] };
  const tela = abreModal("custom_form", f);
  assert.equal(tela.acha("org_porta").filhos.length, 0);
  assert.ok(tela.visivel(tela.acha("custom_form")));
  f.titulo = FLAG_DIVIDIR + "x"; f.linhas = [{ tipo: "label", texto: "x" }];
  const nossa = abreModal("custom_form", f);
  assert.equal(nossa.acha("org_porta").filhos.length, 1);
  assert.ok(!nossa.visivel(nossa.acha("custom_form")));
});

test("Buscar: a aba e o campo filtram na própria tela, juntos, e a casa clicada continua a do item", async () => {
  monta([[it("diamond", 5), it("stone"), it("coal", 9), it("oak_log", 3)]]);
  menuBuscar(jogador, bloco);
  const f = acoes.at(-1), digitado = { "#item_name": "" }, tela = abreBotoes("long_form", f, digitado);
  const vistos = () => tela.dentro(tela.raiz, (x) => /^i\d+$/.test(x.nome) && tela.visivel(x)).map((x) => f.botoes[x.idx.form_buttons].match(/^~ (\w+)/)[1]).sort();
  assert.deepEqual(vistos(), ["coal", "diamond", "oak", "stone"]);
  const titulos = () => tela.dentro(tela.raiz, (x) => x.nome === "nome" && tela.visivel(x)).map((x) => x.p[x.d.text]);
  assert.deepEqual(titulos(), [f.titulo]);
  assert.equal(tela.texto("resumo"), "org.busca.tipos 4");
  tela.clica(tela.acha("aba1"));
  assert.deepEqual(vistos(), ["coal", "diamond"]);
  assert.deepEqual(titulos(), ["org.cat.minerios"]);
  digitado["#item_name"] = "dia"; tela.passa();
  assert.deepEqual(vistos(), ["diamond"]);
  tela.clica(tela.acha("aba3"));
  assert.deepEqual(vistos(), []);
  digitado["#item_name"] = ""; tela.passa();
  assert.deepEqual(vistos(), ["oak"]);
  tela.clica(tela.acha("aba0"));
  assert.equal(vistos().length, 4);
  const casa = tela.dentro(tela.raiz, (x) => /^i\d+$/.test(x.nome) && /^~ coal/.test(f.botoes[x.idx.form_buttons]))[0];
  assert.equal(tela.texto("qtd", casa).replace("§z", "").trim(), "9");
  assert.equal(tela.acha("dica", casa).p["#hover_text"], f.botoes[casa.idx.form_buttons].split("________").at(-1).replace(/^.*§z.{17}/, ""));
});

test("Buscar: bloco do Minecraft em 3D, o resto pela imagem, e a busca não acha pela quantidade nem pelo número do bloco", () => {
  const ids = ["stone", "deepslate", "diamond", "stick"];
  monta([ids.map((x) => it(x, 7)), []]);
  conta.casas = 0;
  assert.equal(lerRede(dim, P).itens.length, 4);
  assert.equal(conta.casas, 4, "para na última pilha, e o baú vazio nem é lido");
  menuBuscar(jogador, bloco);
  const f = acoes.at(-1), digitado = { "#item_name": "" }, tela = abreBotoes("long_form", f, digitado);
  const casasDe = () => tela.dentro(tela.raiz, (x) => /^i\d+$/.test(x.nome));
  const doItem = (id) => casasDe().find((x) => new RegExp(`^~ ${id}\\b`).test(f.botoes[x.idx.form_buttons]));
  for (const id of ids) {
    const c = doItem(id), n = numero3D("minecraft:" + id), bloco3d = n > 10000;
    assert.equal(bloco3d, id === "stone" || id === "deepslate", id);
    assert.equal(tela.acha("bloco", c).p["#item_id_aux"] || 0, bloco3d ? (n - 50000) * 65536 : 0, id);
    assert.equal(tela.visivel(tela.acha("img", c)), !bloco3d, id);
  }
  for (const c of casasDe()) assert.equal(typeof tela.acha("bloco", c).p["#item_id_aux"], "number", "texto num campo de número pode fechar o jogo");
  for (const [t, n] of [["7", 0], ["10000", 0], ["5", 0], ["dia", 1], ["", 4]]) {
    digitado["#item_name"] = t; tela.passa();
    assert.equal(casasDe().filter((x) => tela.visivel(x)).length, n, `digitando "${t}"`);
  }
});

test("Buscar: o jogo monta só a tela do tamanho pedido, e nada nos formulários dos outros", () => {
  const form = (titulo, n) => ({ titulo, botoes: vezes(n, () => "x"), icones: vezes(n, () => "textures/ui/org_casa") });
  const abertas = (titulo, n) => { const t = abreBotoes("long_form", form(titulo, n)); return { t, casas: t.dentro(t.raiz, (x) => /^i\d+$/.test(x.nome)).length }; };
  for (const outro of ["Elevador", "", "§b§lMochila"]) {
    const { t, casas } = abertas(outro, 40);
    assert.equal(casas, 0);
    assert.ok(t.nos.length === 2 + LINHAS_BUSCA_TELA.length && t.visivel(t.acha("long_form")), "só o formulário normal e as portas fechadas");
  }
  LINHAS_BUSCA_TELA.forEach((linhas, i) => {
    const { t, casas } = abertas(`${FLAG_BUSCA}§${i}§rBuscar item`, IDX.casas + linhas * 9);
    assert.equal(casas, linhas * 9);
    assert.ok(!t.visivel(t.acha("long_form")));
  });
});

test("puxar tira a quantidade pedida, nem mais nem menos, e o que não cabe no inventário fica no baú", async () => {
  const cs = monta([[it("coal", 64), it("coal", 20)], [it("coal", 64)]]);
  const inv = casas(2);
  const quem = { ...jogador, getComponent: () => ({ container: inv }) };
  const total = () => (soma([...cs, inv])["minecraft:coal"]);
  puxar(quem, bloco, "minecraft:coal", 5);
  assert.deepEqual([soma([inv])["minecraft:coal"], cs[0].s[1].amount, total()], [5, 15, 148]);
  puxar(quem, bloco, "minecraft:coal", 1000);
  assert.deepEqual([soma([inv])["minecraft:coal"], total()], [128, 148], "2 casas cheias");
  puxar(quem, bloco, "minecraft:coal", 5);
  assert.equal(total(), 148);
});

test("quanto puxar: a primeira opção abre o campo, e o número digitado é o que sai", async () => {
  const cs = monta([[it("coal", 64), it("coal", 64)]]);
  const inv = casas(9), quem = { ...jogador, getComponent: () => ({ container: inv }) };
  menuBuscar(quem, bloco);
  acoes.at(-1).responde(IDX.casas);
  await calma(); await calma();
  const f = acoes.at(-1);
  assert.deepEqual(f.botoes, ["org.busca.digitar", "org.busca.uma 64", "org.busca.tudo_n 128", "org.btn.voltar"]);
  f.responde(0);
  await calma(); await calma();
  assert.equal(modais.at(-1).linhas[0].texto, "org.busca.quantos 128");
  modais.at(-1).envia(["5"]);
  await calma(); await calma();
  assert.deepEqual([soma([inv])["minecraft:coal"], soma(cs)["minecraft:coal"]], [5, 123]);
});
