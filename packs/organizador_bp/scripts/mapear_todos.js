// "Mapear baús sem regra": a partir do Baú Organizador, cada baú da rede sem regra passa a
// receber os itens que já estão nele (o mesmo que "Copiar o que já está no baú", em todos de uma vez).
import { planoMapear } from "./lib/mapear.js";
import { redeEmCache } from "./separador.js";
import { salvarMapa } from "./mundo.js";

/** Os baús da rede com o mapa e os itens de cada um. */
export function lerParaMapear(dim, pos) {
  return redeEmCache(dim, pos).destinos.map((d) => {
    const ids = [];
    let c;
    try { c = dim.getBlock(d.pos)?.getComponent("minecraft:inventory")?.container; } catch { /* área descarregada */ }
    if (c) for (let s = 0; s < c.size; s++) { const it = c.getItem(s); if (it) ids.push(it.typeId); }
    return { chave: d.chave, pos: d.pos, mapa: d.mapa, ids };
  });
}

/** O que mapearia, sem gravar nada. */
export function simularMapear(dim, pos) {
  return planoMapear(lerParaMapear(dim, pos));
}

/** Grava as regras e devolve o plano usado. */
export function mapearTodos(dim, pos) {
  const destinos = lerParaMapear(dim, pos);
  const plano = planoMapear(destinos);
  for (const x of plano.mapear) {
    const d = destinos.find((y) => y.chave === x.chave);
    salvarMapa(x.chave, { ...d.mapa, i: x.ids, s: false });
  }
  return plano;
}
