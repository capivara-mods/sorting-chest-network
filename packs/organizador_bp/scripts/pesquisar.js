// Lista que filtra enquanto digita, como a busca do criativo. Usada pela lupa do "Buscar item" e para
// escolher o item ou mod de um baú em "dividir a rede".
import { system } from "@minecraft/server";
import { ObservableString } from "@minecraft/server-ui";
import { achar, normaliza, qtdCurta } from "./lib/busca.js";
import { imagemDe, TEM_IMAGEM } from "./lib/icones.js";
import { CASAS_BUSCA, LINHAS_BUSCA } from "./lib/config.js";
import { nomeItem, textosDoItem, T } from "./mundo.js";
import { chaveLiga, imagem, tela, texto } from "./formulario.js";
import { warn } from "./log.js";

/** Do `resumo` da rede para a lista da tela: nome, ícone e os textos onde procurar. */
export const listaDeItens = (res) => res.map((r) => ({
  id: r.id, total: r.total, nome: nomeItem(r.id), img: imagemDe(r.id), textos: textosDoItem(r.id).map(normaliza),
}));

const COLUNAS = 2; // da grade: com 3 por linha o jogo corta "471" em "4..."

/**
 * lista: [{ total (mod não tem), nome (rawtext), img, textos }] já na ordem de "campo vazio". `ao(escolhido, digitado)`.
 * Com `grade`, item aparece como ícone + quantidade (o nome fica na dica do botão); mod, e tudo sem `grade`, com o nome escrito.
 * Os botões são fixos (a tela não cria botão depois de aberta): o script troca o texto e esconde os que sobram.
 */
export function pesquisar(player, { titulo, lista, digitado = "", dica = "org.busca.dica", grade = TEM_IMAGEM, ao, voltar }) {
  const t = tela(player, titulo);
  const termo = new ObservableString(digitado, { clientWritable: true });
  const mais = texto([T("org.busca.mais", [0, 0])]), temMais = chaveLiga(), nenhum = chaveLiga();
  const naGrade = (x) => grade && !!x.total;
  const reserva = (max, usa, extra) => Array.from({ length: Math.min(max, lista.filter(usa).length) },
    () => ({ visivel: chaveLiga(), rotulo: texto(), x: undefined, ...extra?.() }));
  const nomes = reserva(LINHAS_BUSCA, (x) => !naGrade(x));
  const casas = reserva(CASAS_BUSCA, naGrade, () => ({ dica: texto(), img: imagem(imagemDe("")) }));

  function desenha() {
    const r = achar(lista, termo.getData());
    const poe = (botoes, xs, f) => botoes.forEach((l, k) => { l.x = xs[k]; if (l.x) f(l, l.x); l.visivel.poe(!!l.x); });
    const escritos = r.filter((x) => !naGrade(x)), desenhados = r.filter(naGrade);
    poe(nomes, escritos, (l, x) => l.rotulo.poe([x.nome, { text: x.total ? `  x${x.total}` : "  (mod)" }]));
    poe(casas, desenhados, (l, x) => {
      l.rotulo.poe([{ text: qtdCurta(x.total).trim() || "1" }]);
      l.dica.poe([x.nome, { text: `  x${x.total}` }]);
      l.img.poe(x.img);
    });
    const cabem = Math.min(escritos.length, nomes.length) + Math.min(desenhados.length, casas.length);
    mais.poe([T("org.busca.mais", [cabem, r.length])]);
    temMais.poe(r.length > cabem);
    nenhum.poe(!r.length);
  }
  // quem digita rápido manda várias mudanças seguidas: redesenha uma vez só, com a última
  let marcado = false;
  termo.subscribe(() => {
    if (marcado) return;
    marcado = true;
    system.runTimeout(() => { marcado = false; try { desenha(); } catch (e) { warn("pesquisar", e); } }, 2);
  });
  desenha();

  const clica = (l) => t.ao(() => { const x = l.x; if (x) t.vai(() => ao(x, termo.getData())); });
  t.form.textField(T("org.busca.campo"), termo, { description: T(dica) });
  t.form.label(T("org.busca.nenhum"), { visible: nenhum.obs });
  for (const l of nomes) t.form.button(l.rotulo.obs, clica(l), { visible: l.visivel.obs });
  for (let k = 0; k < casas.length; k += COLUNAS) {
    const linha = casas.slice(k, k + COLUNAS);
    t.form.multiButtonRow(linha.map((l) => (
      { label: l.rotulo.obs, onClick: clica(l), options: { visible: l.visivel.obs, imageDetails: l.img.obs, tooltip: l.dica.obs } })), { visible: linha[0].visivel.obs });
  }
  t.form.label(mais.obs, { visible: temMais.obs });
  t.form.button(T("org.btn.voltar"), t.ao(() => t.vai(voltar)));
  t.form.closeButton();
  return t.mostra();
}
