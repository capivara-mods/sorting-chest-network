// "Dividir a rede": no Baú Organizador, uma barra por categoria com quantos baús ela tem.
// "Mapear e arrumar" grava as regras e manda as pilhas de hoje para o baú novo delas (arrumar.js).
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { MODS } from "./lib/categorias.js";
import { resumo, normaliza } from "./lib/busca.js";
import * as D from "./lib/dividir.js";
import { lerChave } from "./lib/chave.js";
import { avisa, chaveDe, guardaDesfazer, guardados, mapaDe, mostra, nomeItem, salvarMapa, tipoEm, T } from "./mundo.js";
import { lerRede } from "./buscar.js";
import { pesquisar, listaDeItens } from "./pesquisar.js";
import { redeEmCache } from "./separador.js";
import { arrumacaoDe, arrumar, pararDeArrumar } from "./arrumar.js";
import { texturaDe, ITEM_ABA } from "./lib/icones.js";
import { DIVIDIR_DESENHADO, FLAG_DIVIDIR, MAIS_BAUS } from "./lib/config.js";

const nomeLinha = (l) => (l === D.FEITA ? T("org.rede.feita") : l[0] === "i" ? nomeItem(l.slice(2)) : T((l[0] === "c" ? "org.cat." : "org.mod.") + l.slice(2)));

/** Junta as pilhas da rede por tipo de item. */
export function tiposDe(itens) {
  const m = new Map();
  for (const it of itens) { const t = m.get(it.id); if (t) t.pilhas++; else m.set(it.id, { info: it.info, pilhas: 1 }); }
  return [...m.values()];
}

/** Lê a rede, pergunta de onde começar e abre as barras. `nova`: linha de item ou mod que já entra com um baú. */
export async function menuDividir(player, block, nova) {
  if (!block.isValid) return;
  const { rede, itens, baus } = lerRede(block.dimension, block.location);
  if (!baus.length) { avisa(player, "org.principal.vazia"); return; }
  const e = D.novoEstado(baus, tiposDe(itens));
  const partida = ([t, icone]) => [{ rawtext: [T(t), { text: "\n" }, T(t + "_ex")] }, icone];
  const f = new ActionFormData().title(T("org.rede.titulo"));
  for (const x of [["org.rede.sugerir", "textures/blocks/chest_front"], ["org.rede.zerar", "textures/ui/org_menos_off"], ["org.rede.como_esta", "textures/items/book_writable"]]) f.button(...partida(x));
  const r = await mostra(f, player);
  const comeca = [D.sugerir, D.zerar, D.comoEsta][r?.selection];
  if (!comeca) return;
  comeca(e, nova);
  if (nova && comeca !== D.sugerir && !D.acrescenta(e, nova) && !e.extras.includes(nova)) e.extras.push(nova);
  return telaBarras(player, block, e, rede.parcial || baus.length < rede.destinos.length);
}

const iconeLinha = (l) => texturaDe(l === D.FEITA ? "org:mapeador" : l[0] === "i" ? l.slice(2) : l[0] === "c" ? ITEM_ABA[l.slice(2)] : ITEM_ABA.outros);

/** As barras mudam no jogo do jogador; o servidor só recebe os números em "Mapear e arrumar". Se a soma passa da rede, abre de novo com os números dele. */
async function telaBarras(player, block, e, faltam) {
  const xs = D.linhas(e), total = e.baus.length;
  const espaco = Math.max(MAIS_BAUS, Math.ceil(D.livres(e) / 2)); // Zerar numa rede grande: 12 por vez não dava para dividir
  const max = xs.map((x) => (x.linha === D.FEITA ? x.n : Math.min(total, x.n + espaco))); // regra feita à mão não se cria por aqui
  const trocam = D.feitasQueMudam(e);
  let quer = xs.map((x) => x.n), aviso = trocam ? T("org.rede.trocam", [total, trocam]) : faltam ? T("org.rede.longe") : T("org.rede.topo", [total]);
  for (;;) {
    const f = new ModalFormData()
      .title({ rawtext: [...(DIVIDIR_DESENHADO ? [{ text: FLAG_DIVIDIR }] : []), T("org.rede.titulo")] })
      .header(aviso);
    xs.forEach((x, k) => {
      if (DIVIDIR_DESENHADO) f.label(iconeLinha(x.linha)); // o formulário não manda imagem: a janela do RP lê o ícone deste texto
      f.slider({ rawtext: [nomeLinha(x.linha)] }, 0, max[k], { valueStep: 1, defaultValue: quer[k], tooltip: x.pilhas ? T("org.rede.hoje", [x.pilhas]) : T("org.rede.nada") });
    });
    f.submitButton(T("org.rede.aplicar"));
    const r = await mostra(f, player);
    if (!r?.formValues || !block.isValid) return;
    const valores = r.formValues.filter((v) => typeof v === "number"); // os textos voltam como null
    quer = xs.map((_, k) => Math.max(0, Math.min(max[k], Math.round(valores[k] ?? 0))));
    const passou = quer.reduce((s, n) => s + n, 0) - total;
    if (passou <= 0) break;
    aviso = { rawtext: [{ text: "§e" }, T("org.rede.passou", [passou, total])] };
  }
  D.ajusta(e, xs.map((x, k) => [x.linha, quer[k]]));
  terminou(player, block, e);
}

function terminou(player, block, e) {
  const n = aplicar(block.dimension, block.location, e);
  avisa(player, n ? "org.rede.feito" : "org.rede.feito_nada", [n]);
}

/** O botão "Parar de arrumar" ou "Desfazer", quando há o que parar ou desfazer. */
export const botaoVoltar = (dim, pos) => (arrumacaoDe(chaveDe(dim, pos)) ? "org.rede.parar" : temDesfazer(dim, pos) ? "org.rede.desfazer" : undefined);

export function voltarAtras(player, block) {
  const dim = block.dimension, pos = block.location;
  if (arrumacaoDe(chaveDe(dim, pos))) { pararDeArrumar(chaveDe(dim, pos)); avisa(player, "org.rede.parou"); } else avisa(player, "org.rede.desfeito", [desfazer(dim, pos)]);
}

/** Botão da busca: escolhe o item ou mod e abre a divisão com um baú só para ele. */
export const escolheItemOuMod = (player, block, itens, volta) => listaItemOuMod(player, itens, (l) => menuDividir(player, block, l), volta);

function listaItemOuMod(player, itens, ao, voltar) {
  const noBau = new Set(itens.map((x) => x.info.mod));
  const mods = MODS.filter((m) => m.id !== "minecraft" && noBau.has(m.id)).map((m) => (
    { linha: "m:" + m.id, nome: T("org.mod." + m.id), textos: [normaliza("mod " + m.id)] }));
  return pesquisar(player, {
    titulo: T("org.rede.item_ou_mod"),
    dica: "org.rede.dica_item",
    lista: [...mods, ...listaDeItens(resumo(itens))],
    ao: (x) => ao(x.linha ?? "i:" + x.id),
    voltar,
  });
}

// ---------- gravar e desfazer ----------
/** Grava as regras, guarda as de antes para "Desfazer" e começa a arrumar. Devolve quantas pilhas vão mudar de baú. */
export function aplicar(dim, pos, e) {
  const kp = chaveDe(dim, pos);
  const naRede = new Set(redeEmCache(dim, pos).destinos.map((d) => d.chave)); // baú quebrado com a tela aberta: sem regra
  const antigas = new Map();
  e.baus.forEach((b, i) => {
    if (!naRede.has(b.chave)) return;
    const antes = mapaDe(b.chave), depois = D.regraDaLinha(e.dono[i], antes);
    if (JSON.stringify(antes) === JSON.stringify(depois)) return;
    antigas.set(b.chave, antes);
    salvarMapa(b.chave, depois);
  });
  if (antigas.size) guardaDesfazer(kp, antigas); // aplicar sem mudar nada só continua a arrumação: o "desfazer" de antes fica
  const total = D.foraDoLugar(lerRede(dim, pos).itens, redeEmCache(dim, pos).destinos);
  arrumar(dim, pos, total);
  return total;
}

export const temDesfazer = (dim, pos) => guardados(chaveDe(dim, pos)).size > 0;

/** Volta as regras de antes do último mapeamento (os itens ficam onde estão). Devolve quantos baús mudaram. */
export function desfazer(dim, pos) {
  const kp = chaveDe(dim, pos);
  pararDeArrumar(kp);
  const naRede = new Set(redeEmCache(dim, pos).destinos.map((d) => d.chave)); // baú quebrado depois: a regra dele não volta
  let n = 0;
  const longe = new Map(); // baú em área não carregada: fica guardado para desfazer de novo quando ela carregar
  for (const [k, antes] of guardados(kp)) {
    if (naRede.has(k)) { salvarMapa(k, antes); n++; } else if (tipoEm(dim, lerChave(k).pos) === undefined) longe.set(k, antes);
  }
  guardaDesfazer(kp, longe);
  return n;
}
