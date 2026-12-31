// "Buscar item" do Mapeador no Baú Organizador: o que tem na rede e de onde puxar. Lógica pura.
// Cada pilha da rede é { chave, pos, slot, id, qtd, cats }, na ordem dos baús da rede
// (o mais perto do principal primeiro) e, dentro do baú, na ordem das casas.

/** Um item por linha: total, quantas pilhas e em quantos baús. Do maior total para o menor. */
export function resumo(itens) {
  const m = new Map();
  for (const it of itens) {
    let r = m.get(it.id);
    if (!r) { r = { id: it.id, total: 0, pilhas: 0, baus: new Set(), cats: it.cats ?? [] }; m.set(it.id, r); }
    r.total += it.qtd;
    r.pilhas++;
    r.baus.add(it.chave);
  }
  return [...m.values()]
    .map((r) => ({ ...r, baus: r.baus.size }))
    .sort((a, b) => b.total - a.total || (a.id < b.id ? -1 : 1));
}

/**
 * De onde tirar `n` itens de `id`, em até `max` pilhas: a maior pilha que cabe inteira no que falta e, se nenhuma cabe, um
 * pedaço da menor. No empate, o baú mais perto do principal. Cada item do plano leva `leva`, quanto tirar daquela pilha.
 * Se as pequenas gastarem o teto antes de completar, tira das maiores.
 */
export function planoPuxar(itens, id, n, max) {
  const pilhas = itens.filter((x) => x.id === id).sort((a, b) => b.qtd - a.qtd); // sort estável: mantém a ordem da rede
  const maiores = pilhas.slice(0, max);
  let plano = [], falta = n;
  while (falta > 0 && pilhas.length && plano.length < max) {
    const i = pilhas.findIndex((x) => x.qtd <= falta);
    const it = i < 0 ? pilhas.pop() : pilhas.splice(i, 1)[0];
    const leva = Math.min(it.qtd, falta);
    plano.push({ ...it, leva });
    falta -= leva;
  }
  if (falta > 0 && pilhas.length) {
    falta = n;
    plano = maiores.map((it) => { const leva = Math.min(it.qtd, falta); falta -= leva; return { ...it, leva }; }).filter((x) => x.leva > 0);
  }
  return plano;
}

/**
 * Quantidade para o canto do ícone, curta como no inventário e sempre com 4 letras: a tela corta
 * as 4 primeiras letras do texto do botão para a quantidade e usa o resto como nome. 1 não aparece.
 */
export function qtdCurta(n) {
  let t = "";
  if (n > 1 && n < 1000) t = String(n);
  else if (n >= 1000 && n < 10000) t = Math.floor(n / 100) / 10 + "k";
  else if (n >= 10000 && n < 1000000) t = Math.floor(n / 1000) + "k";
  else if (n >= 1000000) t = (Math.floor(n / 100000) / 10).toFixed(n < 10000000 ? 1 : 0) + "M";
  return t.slice(0, 4).padStart(4, " ");
}

/** Atalhos da tela "quanto puxar", em itens: 1 pilha, metade e tudo (o que couber em `max` pilhas), sem repetir. */
export function opcoesQuanto(qtds, max) {
  const total = qtds.reduce((s, q) => s + q, 0), ordem = [...qtds].sort((a, b) => b - a);
  const tudo = ordem.slice(0, max).reduce((s, q) => s + q, 0);
  const r = [];
  if (ordem[0] < tudo) r.push({ tipo: "uma", n: ordem[0] });
  const metade = Math.ceil(total / 2);
  if (metade < tudo && metade !== ordem[0]) r.push({ tipo: "metade", n: metade });
  r.push({ tipo: "tudo", n: tudo });
  return r;
}

/** A quantidade digitada: de 1 a `max`. Sem número devolve undefined. */
export function lerQuanto(texto, max) {
  const n = parseInt(String(texto).replace(/[.\s]/g, ""), 10);
  return n > 0 ? Math.min(n, max) : undefined;
}

/**
 * Troca itens de lugar só dentro da própria linha da grade, para os de cada grupo (aba) se repartirem por igual entre as
 * colunas: a tela filtra escondendo casas, e os que sobram sobem na coluna deles. A última linha não deixa buraco.
 */
export function espalha(lista, colunas, grupoDe) {
  const altura = new Map(), r = [];
  for (let ini = 0; ini < lista.length; ini += colunas) {
    const linha = lista.slice(ini, ini + colunas), livres = linha.map((_, c) => c);
    for (const x of linha) {
      const g = grupoDe(x);
      if (!altura.has(g)) altura.set(g, Array(colunas).fill(0));
      const h = altura.get(g), c = livres.reduce((m, k) => (h[k] < h[m] ? k : m));
      livres.splice(livres.indexOf(c), 1);
      h[c]++;
      r[ini + c] = x;
    }
  }
  return r;
}

/** Em que abas o item aparece, uma letra por aba (LETRAS_ABA), "_" onde não. A última é "outros". */
export function letrasAba(cats, principais, letras) {
  const em = principais.map((p) => cats.includes(p));
  return [...em, !em.includes(true)].map((x, i) => (x ? letras[i] : "_")).join("");
}

const ACENTOS = { a: /[áàâãäå]/g, e: /[éèêë]/g, i: /[íìîï]/g, o: /[óòôõö]/g, u: /[úùûü]/g, c: /ç/g, n: /ñ/g };
/** Sem maiúscula, sem acento e com espaço no lugar de "_" e ":". */
export function normaliza(t) {
  let s = String(t).toLowerCase();
  for (const [l, re] of Object.entries(ACENTOS)) s = s.replace(re, l);
  return s.replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Filtra enquanto digita. lista: [{ total, textos: [normalizados] }]. Cada palavra digitada tem de aparecer
 * no mesmo texto. Ordem: nome que começa com o termo, palavra que começa com ele, no meio; no empate, a
 * ordem da lista (maior quantidade primeiro). Termo vazio devolve a lista.
 */
export function achar(lista, termo) {
  const t = normaliza(termo);
  if (!t) return lista;
  const palavras = t.split(" ");
  const nota = (x) => {
    if (!palavras.every((p) => x.includes(p))) return 9;
    return x.startsWith(t) ? 0 : (" " + x).includes(" " + t) ? 1 : 2;
  };
  return lista
    .map((x) => ({ x, n: Math.min(9, ...x.textos.map(nota)) }))
    .filter((y) => y.n < 9)
    .sort((a, b) => a.n - b.n)
    .map((y) => y.x);
}

/** Os nomes de um item para o filtro da tela, em `n` bytes exatos: sem acento e, quando tem, também com. O "~" impede a tela de ler número. */
export function chavesBusca(textos, n) {
  const partes = textos.flatMap((t) => { const s = String(t).toLowerCase(); return /[^\x00-\x7f]/.test(s) ? [normaliza(s), s] : [normaliza(s)]; });
  let r = "~", bytes = 1;
  for (const l of [...new Set(partes)].join(" ")) {
    const c = l.codePointAt(0), b = c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
    if (bytes + b > n) break;
    r += l; bytes += b;
  }
  return r + " ".repeat(n - bytes);
}
