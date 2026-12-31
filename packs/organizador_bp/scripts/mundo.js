// O que os outros arquivos precisam do mundo: blocos, chaves, registro de principais, mapas e selo.
import { world, system, ItemStack } from "@minecraft/server";
import { chave, canonica, lerChave, parceiro } from "./lib/chave.js";
import { lerMapa, vazio } from "./lib/regras.js";
import { nomesDe } from "./lib/nomes.js";
import { DUPLAVEIS, PROP_ANTES, PROP_DESFAZER, PROP_MAPA, PROP_PRINCIPAIS, SELO_ID } from "./lib/config.js";
import { warn } from "./log.js";

/** typeId do bloco, ou undefined se a área não está carregada. */
export function tipoEm(dim, p) {
  try {
    return dim.getBlock(p)?.typeId;
  } catch {
    return undefined;
  }
}

const FACE_NUM = { 2: "north", 3: "south", 4: "west", 5: "east" };

/** O que importa de um baú para saber se ele é duplo: tipo, para onde olha e quantas casas tem. */
export function infoBau(dim, p) {
  let b;
  try { b = dim.getBlock(p); } catch { return undefined; }
  if (!b) return undefined;
  const r = { tipo: b.typeId };
  if (!DUPLAVEIS.includes(b.typeId)) return r;
  try {
    const perm = b.permutation;
    r.face = perm.getState("minecraft:cardinal_direction") ?? FACE_NUM[perm.getState("facing_direction")];
  } catch { /* sem estado */ }
  try { r.tam = b.getComponent("minecraft:inventory")?.container?.size; } catch { /* sem inventário */ }
  return r;
}

/** Posição canônica (baú duplo = a metade de menor posição). */
export function posCanonica(dim, pos) {
  return canonica(pos, (p) => infoBau(dim, p), DUPLAVEIS);
}

export function chaveDe(dim, pos) {
  return chave(dim.id, posCanonica(dim, pos));
}

/** As duas metades de um baú duplo (ou só a posição). */
export function metades(dim, pos, info = (p) => infoBau(dim, p)) {
  const par = parceiro(pos, info, DUPLAVEIS);
  return par ? [pos, par] : [pos];
}

// ---------- principais ----------
export function principais() {
  try {
    const v = JSON.parse(world.getDynamicProperty(PROP_PRINCIPAIS) ?? "[]");
    return Array.isArray(v) ? v.filter((k) => typeof k === "string") : [];
  } catch {
    return [];
  }
}
function salvarPrincipais(lista) {
  world.setDynamicProperty(PROP_PRINCIPAIS, JSON.stringify([...new Set(lista)]));
}
export function addPrincipal(k) {
  const l = principais();
  if (!l.includes(k)) { l.push(k); salvarPrincipais(l); }
}
export function removePrincipal(k) {
  const l = principais();
  if (l.includes(k)) salvarPrincipais(l.filter((x) => x !== k));
  for (const p of ondeDesfazer(k)) if (!principais().includes(p)) apagaDesfazer(p);
}

/** Chaves canônicas dos Baús Organizadores desta dimensão. */
export function chavesPrincipais(dim) {
  return new Set(principais().map(lerChave).filter((p) => p.dim === dim.id).map((p) => chaveDe(dim, p.pos)));
}

/** É (metade de) um Baú Organizador? Compara pela chave canônica. */
export function ehPrincipal(dim, pos) {
  return chavesPrincipais(dim).has(chaveDe(dim, pos));
}

// ---------- mapas dos baús destino ----------
export function mapaDe(k) {
  try {
    return lerMapa(world.getDynamicProperty(PROP_MAPA + k));
  } catch (e) {
    warn("mapaDe", e);
    return lerMapa("");
  }
}
export function salvarMapa(k, mapa) {
  try {
    world.setDynamicProperty(PROP_MAPA + k, vazio(mapa) && !mapa.n ? undefined : JSON.stringify(mapa));
  } catch (e) {
    warn("salvarMapa", e);
  }
}

// ---------- regras de antes do último mapeamento, para "Desfazer" ----------
// Uma propriedade por baú: a regra de 128 baús não cabe numa só (o jogo corta em 32 mil letras).
const propAntes = (kp, k) => PROP_ANTES + kp + ">" + k;
function chavesGuardadas(kp) {
  try { return JSON.parse(world.getDynamicProperty(PROP_DESFAZER + kp) ?? "[]"); } catch { return []; }
}
/** Onde pode estar o "desfazer" de um principal: num baú duplo fica na metade de menor posição, que pode ser a vizinha. */
function ondeDesfazer(k) {
  const { dim, pos } = lerChave(k);
  return [pos, { ...pos, x: pos.x - 1 }, { ...pos, z: pos.z - 1 }].map((p) => chave(dim, p));
}
/** Baú novo em `k`: a regra guardada era do baú que estava ali antes. */
export function esqueceGuardada(k) {
  for (const kp of principais().flatMap(ondeDesfazer)) {
    if (!chavesGuardadas(kp).includes(k)) continue;
    const regras = guardados(kp);
    regras.delete(k);
    guardaDesfazer(kp, regras);
  }
}
/** Map chave do baú -> regra de antes. */
export function guardados(kp) {
  return new Map(chavesGuardadas(kp).map((k) => [k, lerMapa(world.getDynamicProperty(propAntes(kp, k)))]));
}
export function guardaDesfazer(kp, regras) {
  apagaDesfazer(kp);
  if (!regras.size) return;
  for (const [k, m] of regras) world.setDynamicProperty(propAntes(kp, k), JSON.stringify(m));
  world.setDynamicProperty(PROP_DESFAZER + kp, JSON.stringify([...regras.keys()]));
}
export function apagaDesfazer(kp) {
  const ks = chavesGuardadas(kp);
  for (const k of ks) world.setDynamicProperty(propAntes(kp, k), undefined);
  if (ks.length) world.setDynamicProperty(PROP_DESFAZER + kp, undefined);
}

// ---------- selo ----------
const centroSelo = (p) => ({ x: p.x + 0.5, y: p.y + 0.875, z: p.z + 0.5 });
export function selosEm(dim, pos) {
  try {
    return dim.getEntities({ type: SELO_ID, location: centroSelo(pos), maxDistance: 0.6 });
  } catch {
    return [];
  }
}
export function poeSelo(dim, pos) {
  try {
    if (selosEm(dim, pos).length) return;
    dim.spawnEntity(SELO_ID, centroSelo(pos));
  } catch (e) {
    warn("poeSelo", e);
  }
}
export function tiraSelo(dim, pos) {
  for (const e of selosEm(dim, pos)) {
    try { e.remove(); } catch (er) { warn("tiraSelo", er); }
  }
}

export function avisa(player, key, valores = []) {
  try {
    player.onScreenDisplay.setActionBar({ translate: key, with: valores.map(String) });
  } catch (e) {
    warn("avisa", e);
  }
}

/** Texto traduzido (rawtext), com valores opcionais. */
export const T = (key, w) => (w ? { translate: key, with: w.map(String) } : { translate: key });

export const espera = (ticks) => new Promise((ok) => system.runTimeout(ok, ticks));

/** Mostra um formulário; fechado ou com erro devolve undefined. */
export async function mostra(form, player) {
  try {
    for (let i = 0; ; i++) {
      const r = await form.show(player);
      if (!r.canceled) return r;
      if (r.cancelationReason !== "UserBusy" || i === 5) return undefined;
      await espera(4); // a tela anterior ainda não saiu
    }
  } catch (e) {
    warn("form.show", e);
    return undefined;
  }
}

const chaves = new Map(); // typeId -> chave de texto do jogo
function chaveTexto(id) {
  if (!chaves.has(id)) {
    let k;
    try { k = new ItemStack(id, 1).localizationKey; } catch { /* item que saiu do jogo */ }
    chaves.set(id, k ?? null);
  }
  return chaves.get(id);
}

/** Nome do item na língua de quem vê (rawtext). */
export function nomeItem(id) {
  const k = chaveTexto(id);
  return k ? { translate: k } : { text: id };
}

/** Os textos em que a busca procura um item: nome em português, em inglês e o id. */
export function textosDoItem(id) {
  return [...nomesDe(chaveTexto(id) ?? ""), id.split(":").pop()];
}
