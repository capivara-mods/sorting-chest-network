// "Dividir a rede": o jogador diz quantos baús quer em cada categoria, mod ou item. Lógica pura.
//
// Uma linha da tela é uma chave: "c:minerios", "m:ethercraft", "i:minecraft:coal" ou FEITA (baús com regra
// feita à mão, que ficam como estão). O estado diz de que linha é cada baú; null = livre, vira Sobras.
import { CATEGORIAS } from "./categorias.js";
import { mapaVazio, nivelDe, vazio, RECUSA } from "./regras.js";

export const FEITA = "x";
const PARTE_SOBRAS = 10; // 1 baú em cada 10, no mínimo 1

/** A linha que corresponde à regra de hoje de um baú. */
export function linhaDaRegra(mapa) {
  const regras = [...mapa.i.map((x) => "i:" + x), ...mapa.m.map((x) => "m:" + x), ...mapa.c.map((x) => "c:" + x)];
  if (!regras.length) return null;
  return regras.length === 1 && !mapa.s ? regras[0] : FEITA;
}

/** A regra que o baú passa a ter. */
export function regraDaLinha(linha, mapa) {
  if (linha === FEITA) return mapa;
  const m = { ...mapaVazio(), n: mapa.n };
  if (linha === null) m.s = true;
  else m[linha[0]] = [linha.slice(2)];
  return m;
}

/**
 * baus: [{ chave, pos, tam, mapa }] na ordem da rede. tipos: [{ info: { id, cats, mod }, pilhas }], um por item.
 * `extras`: linhas de item e de mod, além das categorias.
 */
export function novoEstado(baus, tipos) {
  const hoje = baus.map((b) => linhaDaRegra(b.mapa));
  const e = { baus, tipos, hoje, dono: hoje.slice(), extras: [...new Set(hoje.filter((l) => l && !l.startsWith("c:") && l !== FEITA))] };
  e.casa = baus.map((b, i) => (hoje[i] === FEITA ? categoriaDaFeita(b.mapa, tipos) : hoje[i]));
  return e;
}

/** Categoria principal de uma regra feita à mão: na sugestão o baú fica nela, se der. */
function categoriaDaFeita(mapa, tipos) {
  if (mapa.c.length) return "c:" + mapa.c[0];
  const n = new Map();
  for (const t of tipos) if (mapa.i.includes(t.info.id) && t.info.cats[0]) n.set(t.info.cats[0], (n.get(t.info.cats[0]) ?? 0) + t.pilhas);
  const maior = [...n].sort((a, b) => b[1] - a[1])[0];
  return maior ? "c:" + maior[0] : null;
}

export const quantos = (e, linha) => e.dono.filter((d) => d === linha).length;
export const livres = (e) => quantos(e, null);

/** Pilhas que cada linha recebe com a divisão de agora (a mesma regra do separador). Sobras fica em null. */
export function carga(e) {
  const regras = new Map(); // baús da mesma linha têm a mesma regra: basta um
  e.dono.forEach((l, i) => { if (l === FEITA) regras.set(FEITA + i, { l, m: e.baus[i].mapa }); else if (!regras.has(l)) regras.set(l, { l, m: regraDaLinha(l, e.baus[i].mapa) }); });
  const r = new Map();
  for (const t of e.tipos) {
    let linha = null, melhor = RECUSA;
    for (const x of regras.values()) { const n = nivelDe(t.info, x.m); if (n < melhor) { melhor = n; linha = x.l; } }
    r.set(linha, (r.get(linha) ?? 0) + t.pilhas);
  }
  return r;
}

/** Pilhas dos itens de uma categoria, mod ou item, sem olhar para a divisão. */
function pilhasDa(e, linha) {
  const de = { c: (i) => i.cats[0], m: (i) => i.mod, i: (i) => i.id }[linha[0]];
  return e.tipos.reduce((s, t) => s + (de(t.info) === linha.slice(2) ? t.pilhas : 0), 0);
}

/** As linhas da tela: as categorias com mais pilhas primeiro, depois mods e itens escolhidos. `n`: baús; `pilhas`: quantas há hoje. */
export function linhas(e) {
  const cats = CATEGORIAS.map((x) => "c:" + x.id).map((l) => ({ l, p: pilhasDa(e, l) })).sort((a, b) => b.p - a.p).map((x) => x.l);
  return [...cats, ...e.extras, ...(quantos(e, FEITA) ? [FEITA] : [])].map((l) => (
    { linha: l, n: quantos(e, l), pilhas: l === FEITA ? carga(e).get(l) ?? 0 : pilhasDa(e, l) }));
}

const dist = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;

/** Mais um baú para a linha: o livre mais perto dos que já são dela, para ficarem lado a lado. */
export function mais(e, linha) {
  if (linha === FEITA) return false;
  let melhor = -1, nota = Infinity;
  const meus = e.baus.filter((_, i) => e.dono[i] === linha);
  e.dono.forEach((d, i) => {
    if (d !== null) return;
    const n = (meus.length ? Math.min(...meus.map((b) => dist(b.pos, e.baus[i].pos))) : i) + (e.baus[i].mapa.s ? 1e9 : 0); // o de Sobras de hoje por último
    if (n < nota) { nota = n; melhor = i; }
  });
  if (melhor < 0) return false;
  e.dono[melhor] = linha;
  return true;
}

/** Um baú a menos: sai primeiro o último que ainda não era dela. */
export function menos(e, linha) {
  let i = -1;
  e.dono.forEach((d, k) => { if (d === linha && (i < 0 || e.hoje[k] !== linha || e.hoje[i] === linha)) i = k; });
  if (i < 0) return false;
  e.dono[i] = null;
  return true;
}

export function zerar(e) { e.dono = e.dono.map(() => null); }
export function comoEsta(e) { e.dono = e.hoje.slice(); }

/** Baús de regra feita à mão que perdem a regra com a divisão de agora. */
export const feitasQueMudam = (e) => e.hoje.filter((l, i) => l === FEITA && e.dono[i] !== FEITA).length;

/**
 * Sugestão: 10% para Sobras (mínimo 1), 1 baú por categoria que tem item (a maior primeiro) e o resto para quem
 * tem mais pilhas por baú. Itens e mods escolhidos ficam com o que têm, e `nova` (linha de item ou mod) ganha mais um;
 * o que vai para eles não conta na categoria. Baú com regra fica na categoria dele.
 */
export function sugerir(e, nova) {
  if (nova && !e.extras.includes(nova)) e.extras.push(nova);
  const extras = new Map(e.extras.map((l) => [l, quantos(e, l) + (l === nova ? 1 : 0)]));
  const proprias = [...extras].filter(([, n]) => n > 0).map(([l]) => regraDaLinha(l, mapaVazio()));
  const tipos = e.tipos.filter((t) => !proprias.some((m) => nivelDe(t.info, m) < 2)); // 0 item, 1 mod: vêm antes da categoria
  const N = e.baus.length;
  let sobra = N - Math.max(1, Math.round(N / PARTE_SOBRAS)) - [...extras.values()].reduce((s, n) => s + n, 0);
  const cats = CATEGORIAS.map((c) => ({ l: "c:" + c.id, p: 0, q: 0 }));
  for (const c of cats) c.p = pilhasDa({ tipos }, c.l);
  const com = cats.filter((c) => c.p > 0).sort((a, b) => b.p - a.p);
  for (const c of com) if (sobra > 0) { c.q = 1; sobra--; }
  while (sobra > 0 && com.length) { com.reduce((m, c) => (c.p / c.q > m.p / m.q ? c : m)).q++; sobra--; }

  const falta = new Map([...com.map((c) => [c.l, c.q]), ...extras]);
  const pega = (l) => { const n = falta.get(l) ?? 0; if (n > 0) falta.set(l, n - 1); return n > 0; };
  e.dono = e.casa.map((l) => (l && pega(l) ? l : null));
  for (const [l, n] of falta) for (let k = 0; k < n; k++) mais(e, l);
}

/** Baú só para um item ou mod: cria a linha e já dá um baú a ela. Devolve false sem baú livre. */
export function acrescenta(e, linha) {
  if (!mais(e, linha)) return false;
  if (!linha.startsWith("c:") && !e.extras.includes(linha)) e.extras.push(linha);
  return true;
}

/** Leva as linhas às quantidades pedidas ([linha, n]): primeiro solta, depois pega, enquanto houver baú livre. */
export function ajusta(e, pedidos) {
  for (const [l, n] of pedidos) while (quantos(e, l) > n && menos(e, l));
  for (const [l, n] of pedidos) while (quantos(e, l) < n && mais(e, l));
}

/** Quantas pilhas têm um baú melhor que o de agora. itens: [{ chave, info }]; destinos: [{ chave, mapa }]. */
export function foraDoLugar(itens, destinos) {
  const mapas = new Map(destinos.map((d) => [d.chave, d.mapa]));
  const melhor = new Map();
  let n = 0;
  for (const it of itens) {
    if (vazio(mapas.get(it.chave))) continue; // baú sem regra: arrumar não mexe
    if (!melhor.has(it.info.id)) melhor.set(it.info.id, Math.min(RECUSA, ...destinos.map((d) => nivelDe(it.info, d.mapa))));
    if (nivelDe(it.info, mapas.get(it.chave)) > melhor.get(it.info.id)) n++;
  }
  return n;
}
