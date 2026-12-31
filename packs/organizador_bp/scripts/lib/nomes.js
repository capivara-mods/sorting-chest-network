// Nomes dos itens em português e inglês, para a busca (o script só recebe a chave de texto do jogo). Lógica pura.
import { NOMES } from "./nomes_tabela.js";
import { NOMES_SERVIDOR } from "./servidor_icones.js";

/** Nomes de uma chave de texto. Fora das tabelas: o próprio texto, se já for um nome escrito no item. */
export function nomesDe(chaveTexto) {
  const k = chaveTexto.replace(/\.name$/, "");
  const t = Object.hasOwn(NOMES, k) ? NOMES[k] : Object.hasOwn(NOMES_SERVIDOR, k) ? NOMES_SERVIDOR[k] : undefined;
  if (t) return t.split("|");
  return /^%|^(item|tile)\./.test(chaveTexto) ? [] : [chaveTexto];
}
