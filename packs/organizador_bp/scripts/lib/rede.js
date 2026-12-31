// A rede de um Baú Organizador: anda pelos condutores a partir do principal e junta os baús
// encostados neles. Lógica pura: `tipoEm(pos)` devolve o typeId do bloco (ou undefined se a
// área não está carregada). Busca em largura, com limite de condutores e de destinos.
import { VIZINHOS, soma } from "./chave.js";
import { CONDUTOR_ID, CONTEINERES, MAX_CONDUTORES, MAX_DESTINOS } from "./config.js";

const k = (p) => `${p.x},${p.y},${p.z}`;

/**
 * principal: posições do baú principal (1, ou 2 se for duplo).
 * ehPrincipal(pos): true se a posição é de outro (ou deste) Baú Organizador: não vira destino.
 * metades(pos): as posições do baú (2 se for duplo): ele entra uma vez, pela metade mais perto.
 * Devolve { condutores: [pos], destinos: [pos], cheia, parcial }, destinos na ordem em que foram achados
 * (os mais perto do principal primeiro). cheia: passou do limite; parcial: há área não carregada.
 */
export function descobrirRede(principal, tipoEm, ehPrincipal, metades = (p) => [p], limites = {}) {
  const maxC = limites.condutores ?? MAX_CONDUTORES;
  const maxD = limites.destinos ?? MAX_DESTINOS;
  const visto = new Set(principal.map(k));
  const fila = [];
  const condutores = [];
  const destinos = [];
  const pai = new Map(); // "x,y,z" -> posição de onde a busca chegou (para refazer o caminho)
  let cheia = false, parcial = false;

  const olha = (de) => {
    for (const d of VIZINHOS) {
      const v = soma(de, d);
      const kv = k(v);
      if (visto.has(kv)) continue;
      const t = tipoEm(v);
      if (t === undefined && !d.y) parcial = true; // para cima e para baixo é o fim do mundo, não área descarregada
      if (t === CONDUTOR_ID) {
        visto.add(kv);
        if (condutores.length >= maxC) { cheia = true; continue; }
        condutores.push(v);
        pai.set(kv, de);
        fila.push(v);
      } else if (t && CONTEINERES.includes(t) && tipoEm(de) === CONDUTOR_ID) {
        // só vale baú encostado num condutor (encostado só no principal não conta)
        for (const m of metades(v)) visto.add(k(m));
        if (ehPrincipal(v)) continue;
        if (destinos.length >= maxD) { cheia = true; continue; }
        pai.set(kv, de);
        destinos.push(v);
      }
    }
  };
  for (const p of principal) olha(p);
  while (fila.length) olha(fila.shift());
  return { condutores, destinos, cheia, parcial, pai };
}

/** Caminho do principal até `alvo` (posições, do principal ao alvo), pelos pais da busca. */
export function caminhoAte(rede, alvo, max = 80) {
  const r = [alvo];
  let p = rede.pai.get(k(alvo));
  while (p && r.length < max) {
    r.unshift(p);
    p = rede.pai.get(k(p));
  }
  return r;
}

/** O que tem em cada lado de um condutor: "cano" (outro condutor), "bau" (baú/barril) ou "nada". */
export function ladosLigados(pos, tipoEm) {
  const r = {};
  for (const d of VIZINHOS) {
    const t = tipoEm(soma(pos, d));
    r[d.lado] = t === CONDUTOR_ID ? "cano" : t && CONTEINERES.includes(t) ? "bau" : "nada";
  }
  return r;
}
