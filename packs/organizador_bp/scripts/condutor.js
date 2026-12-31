// Encaixe dos condutores: cada lado liga quando o vizinho é condutor, baú ou barril.
// Só muda quando alguém coloca ou quebra um bloco do lado: nada roda por tick.
import { world } from "@minecraft/server";
import { ladosLigados } from "./lib/rede.js";
import { VIZINHOS, soma } from "./lib/chave.js";
import { CONDUTOR_ID } from "./lib/config.js";
import { tipoEm } from "./mundo.js";
import { warn } from "./log.js";

export function atualizar(dim, pos) {
  try {
    const b = dim.getBlock(pos);
    if (!b || b.typeId !== CONDUTOR_ID) return;
    const lados = ladosLigados(pos, (p) => tipoEm(dim, p));
    let perm = b.permutation;
    for (const [l, on] of Object.entries(lados)) perm = perm.withState(`org:${l}`, on);
    if (!perm.matches(CONDUTOR_ID, b.permutation.getAllStates())) b.setPermutation(perm);
  } catch (e) {
    warn("condutor atualizar", e);
  }
}

/** O bloco em `pos` e os 6 vizinhos. */
export function atualizarEmVolta(dim, pos) {
  atualizar(dim, pos);
  for (const d of VIZINHOS) atualizar(dim, soma(pos, d));
}

export function iniciarCondutores() {
  world.afterEvents.playerPlaceBlock.subscribe((ev) => atualizarEmVolta(ev.dimension, ev.block.location));
  world.afterEvents.playerBreakBlock.subscribe((ev) => {
    for (const d of VIZINHOS) atualizar(ev.dimension, soma(ev.block.location, d));
  });
}
