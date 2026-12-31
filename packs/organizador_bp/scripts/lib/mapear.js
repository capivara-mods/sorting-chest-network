// "Mapear baús sem regra": cada baú da rede que ainda não tem regra passa a receber os itens que
// já estão dentro dele. Baú com regra (inclusive o de Sobras) e baú vazio ficam como estão. Lógica pura.
import { vazio } from "./regras.js";
import { BAU_ID, MAPEADOR_ID } from "./config.js";

const NAO_VIRA_REGRA = new Set([MAPEADOR_ID, BAU_ID]);

/**
 * destinos: [{ chave, mapa, ids }] (ids = typeIds das pilhas do baú, com repetição).
 * Devolve { mapear: [{ chave, ids }], vazios: [chave], comRegra: n }.
 */
export function planoMapear(destinos) {
  const r = { mapear: [], vazios: [], comRegra: 0 };
  for (const d of destinos) {
    if (!vazio(d.mapa)) { r.comRegra++; continue; }
    const ids = [...new Set(d.ids.filter((id) => !NAO_VIRA_REGRA.has(id)))];
    if (ids.length) r.mapear.push({ chave: d.chave, ids });
    else r.vazios.push(d.chave);
  }
  return r;
}
