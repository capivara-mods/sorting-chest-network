// O "mapa" de um baú destino e a escolha de para onde vai cada item. Lógica pura.
// Mapa: { n: nome, i: [ids], c: [categorias], m: [mods], s: sobras }.
import { categoriasDe, modDe } from "./categorias.js";
import { MAX_NOME } from "./config.js";

export function mapaVazio() {
  return { n: "", i: [], c: [], m: [], s: false };
}

/** Lê o mapa salvo (texto JSON) sem confiar no formato. */
export function lerMapa(txt) {
  const v = mapaVazio();
  if (typeof txt !== "string" || !txt) return v;
  let o;
  try { o = JSON.parse(txt); } catch { return v; }
  if (!o || typeof o !== "object") return v;
  const lista = (x) => (Array.isArray(x) ? [...new Set(x.filter((s) => typeof s === "string" && s.length < 80))] : []);
  v.n = typeof o.n === "string" ? o.n.slice(0, MAX_NOME) : "";
  v.i = lista(o.i);
  v.c = lista(o.c);
  v.m = lista(o.m);
  v.s = o.s === true;
  return v;
}

export const vazio = (m) => !m.s && !m.i.length && !m.c.length && !m.m.length;

/**
 * Baú duplo formado ou desfeito: a regra fica na chave da metade de menor posição, que pode mudar.
 * Devolve o mapa a gravar na chave nova, ou null (nada na velha, ou a nova já tem regra própria).
 */
export function mapaQueMuda(velho, novo) {
  const tem = (m) => !vazio(m) || !!m.n;
  return tem(velho) && !tem(novo) ? velho : null;
}

export function nomeLimpo(txt) {
  return String(txt ?? "").replace(/§./g, "").replace(/[\r\n]/g, " ").trim().slice(0, MAX_NOME);
}

/** Quanto a regra de um baú pede o item: menor = mais direto. SOBRAS aceita tudo; RECUSA = não aceita. */
export const SOBRAS = 4;
export const RECUSA = 9;

/**
 * 0 item exato, 1 mod inteiro, 2 categoria, 3 "Minecraft (itens normais)", 4 Sobras, 9 não aceita.
 * O mod vem antes da categoria: senão um baú "tudo do Ethercraft" ficaria quase vazio. O mod "minecraft"
 * fica depois: na frente, ele levaria tudo dos baús de categoria.
 */
export function nivelDe(info, mapa) {
  if (mapa.i.includes(info.id)) return 0;
  const mod = info.mod ?? modDe(info.id);
  const doMod = mapa.m.includes(mod);
  if (doMod && mod !== "minecraft") return 1;
  if (mapa.c.length) {
    const cats = info.cats ?? categoriasDe(info);
    if (mapa.c.some((c) => cats.includes(c))) return 2;
  }
  if (doMod) return 3;
  return mapa.s ? SOBRAS : RECUSA;
}

/**
 * Ordem dos destinos que aceitam o item, do nível mais direto para Sobras. Dentro de cada nível,
 * a ordem dos destinos da rede (o mais perto do principal primeiro).
 * destinos: [{ chave, mapa }]. Devolve as chaves.
 */
export function ordemDestinos(info, destinos) {
  return destinos
    .map((d) => ({ k: d.chave, n: nivelDe(info, d.mapa) }))
    .filter((x) => x.n !== RECUSA)
    .sort((a, b) => a.n - b.n) // estável: mantém a ordem da rede
    .map((x) => x.k);
}
