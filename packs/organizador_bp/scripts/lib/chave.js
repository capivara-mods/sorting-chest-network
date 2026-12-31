// Chave de um bloco no mundo: "dimensão|x,y,z". Lógica pura.

export function chave(dim, p) {
  return `${dim}|${p.x},${p.y},${p.z}`;
}

export function lerChave(k) {
  const [dim, xyz] = k.split("|");
  const [x, y, z] = xyz.split(",").map(Number);
  return { dim, pos: { x, y, z } };
}

export const VIZINHOS = Object.freeze([
  { x: 0, y: 0, z: -1, lado: "n" },
  { x: 0, y: 0, z: 1, lado: "s" },
  { x: 1, y: 0, z: 0, lado: "e" },
  { x: -1, y: 0, z: 0, lado: "w" },
  { x: 0, y: 1, z: 0, lado: "u" },
  { x: 0, y: -1, z: 0, lado: "d" },
]);

export const soma = (p, d) => ({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z });

/** Menor posição (x, depois z, depois y): as duas metades de um baú duplo dão a mesma chave. */
export function menor(a, b) {
  if (a.x !== b.x) return a.x < b.x ? a : b;
  if (a.z !== b.z) return a.z < b.z ? a : b;
  return a.y <= b.y ? a : b;
}

// Para onde o baú olha -> em que eixo fica a outra metade de um baú duplo (sempre de lado).
const EIXO_DO_PAR = { north: "x", south: "x", east: "z", west: "z" };

/**
 * A outra metade de um baú duplo, ou null. Metades que se juntam são do mesmo tipo, olham para o mesmo
 * lado e ficam lado a lado; 27 casas = baú simples. Vários duplos encostados formam uma fila, que só
 * tem um jeito de virar pares: 1-2, 3-4, 5-6… Então o par sai da posição na fila.
 * `info(pos)` devolve { tipo, face, tam }, ou undefined em área não carregada.
 */
export function parceiro(pos, info, duplaveis) {
  const eu = info(pos);
  const eixo = EIXO_DO_PAR[eu?.face];
  if (!eixo || !duplaveis.includes(eu.tipo) || eu.tam === 27) return null;
  const em = (n) => ({ ...pos, [eixo]: pos[eixo] + n });
  /** Quantas metades iguais há para um lado; undefined se a fila entra em área não carregada. */
  const conta = (lado) => {
    for (let n = 1; ; n++) {
      const o = info(em(lado * n));
      if (!o) return undefined;
      if (o.tipo !== eu.tipo || o.face !== eu.face || o.tam === 27) return n - 1;
    }
  };
  const antes = conta(-1);
  if (antes % 2) return em(-1);
  const depois = conta(1);
  if (depois % 2) return em(1);
  // fila cortada por área não carregada: vale o lado que deu para contar
  if (antes === undefined) return depois === undefined ? null : em(-1);
  return depois === undefined ? em(1) : null;
}

/** Posição canônica de um baú: ele mesmo, ou a metade de menor posição se for baú duplo. */
export function canonica(pos, info, duplaveis) {
  const par = parceiro(pos, info, duplaveis);
  return par ? menor(pos, par) : pos;
}
