// Um @minecraft/server de mentira, só com o que os scripts usam. Importar antes dos scripts.
import { registerHooks } from "node:module";

const evento = () => { const l = []; return { subscribe: (f) => l.push(f), dispara: (ev) => l.forEach((f) => f(ev)) }; };
export const xyz = (p) => `${p.x},${p.y},${p.z}`;
export const props = new Map(), blocos = new Map(), drops = [], timers = [];
export const conta = { blocos: 0, casas: 0 };
export let passada;
export const intervalos = [];

export class ItemStack {
  constructor(id, n = 1) { this.typeId = id; this.amount = n; this.maxAmount = 64; }
  clone() { return new ItemStack(this.typeId, this.amount); }
  getComponent() {}
  getTags() { return []; }
  isStackableWith(o) { return o.typeId === this.typeId; }
}

/** Inventário de baú; transferItem completa pilhas e depois ocupa casa vazia, como no jogo. */
export function casas(n = 27) {
  const s = Array(n).fill(undefined);
  return {
    s, size: n,
    get emptySlotsCount() { return s.filter((x) => !x).length; },
    getItem(i) { conta.casas++; return s[i]; },
    transferItem(i, dst) {
      const it = s[i];
      for (const x of dst.s) {
        if (!x || !it.isStackableWith(x)) continue;
        const n = Math.min(it.amount, x.maxAmount - x.amount);
        x.amount += n; it.amount -= n;
        if (!it.amount) { s[i] = undefined; return undefined; }
      }
      const livre = dst.s.indexOf(undefined);
      if (livre < 0) return it;
      dst.s[livre] = it; s[i] = undefined;
      return undefined;
    },
    setItem(i, it) { s[i] = it; },
    /** Completa pilhas e ocupa casas vazias; devolve o que não coube. */
    addItem(it) {
      const r = it.clone();
      for (const x of s) if (x && it.isStackableWith(x)) { const k = Math.min(r.amount, x.maxAmount - x.amount); x.amount += k; r.amount -= k; }
      for (let i = 0; i < n && r.amount > 0; i++) if (!s[i]) { s[i] = r.clone(); r.amount = 0; }
      return r.amount ? r : undefined;
    },
    swapItems(i, j, outro) { [s[i], outro.s[j]] = [outro.s[j], s[i]]; },
  };
}

/** Valor em `blocos`: o typeId, "descarregado", ou { t, f: para onde olha, c: casas() }. */
export const dim = {
  id: "minecraft:overworld",
  getBlock(p) {
    conta.blocos++;
    let b = blocos.get(xyz(p));
    if (b === "descarregado") return undefined;
    if (typeof b === "string") blocos.set(xyz(p), b = { t: b, f: "north", c: b.startsWith("minecraft:") ? casas() : undefined });
    const permutation = { getState: (s) => (s === "minecraft:cardinal_direction" ? b?.f : undefined), withState() { return this; }, matches: () => true, getAllStates: () => ({}) };
    return { typeId: b?.t ?? "minecraft:air", location: p, dimension: dim, permutation, getComponent: () => b?.c && { container: b.c } };
  },
  getEntities: ({ type }) => (type === "minecraft:item" ? [...drops] : [{ remove() {} }]),
  getPlayers: () => [],
  spawnItem: (st, onde) => cai(st, onde),
};
export function cai(itemStack, location) {
  const e = { location, getComponent: () => ({ itemStack }), remove() { drops.splice(drops.indexOf(e), 1); } };
  drops.push(e);
}
export const chaveEm = (x, y, z) => `${dim.id}|${x},${y},${z}`;

export function limpaMundo() { for (const m of [blocos, props]) m.clear(); drops.length = 0; }
export const disparaTimers = () => { while (timers.length) timers.shift()(); };

/** Baú duplo: x e x+1 (ou z e z+1, olhando para leste). Devolve o inventário. */
export function duplo(x, y, z, f = "north") {
  const c = casas(54);
  for (const i of [0, 1]) blocos.set(f === "north" ? `${x + i},${y},${z}` : `${x},${y},${z + i}`, { t: "minecraft:chest", f, c });
  return c;
}

export const eventos = {
  depois: { playerPlaceBlock: evento(), playerBreakBlock: evento(), blockExplode: evento() },
  antes: { playerBreakBlock: evento(), explosion: evento() },
};
globalThis.__mc = {
  ItemStack,
  world: {
    getDynamicProperty: (n) => props.get(n),
    setDynamicProperty: (n, v) => (v === undefined ? props.delete(n) : props.set(n, v)),
    getDimension: () => dim, afterEvents: eventos.depois, beforeEvents: eventos.antes,
  },
  system: { currentTick: 0, runInterval: (f) => { passada = f; intervalos.push(f); }, runTimeout: (f) => timers.push(f), run: (f) => timers.push(f) },
};
const falso = "data:text/javascript," + encodeURIComponent(
  "export const { world, system, ItemStack } = globalThis.__mc; export class BlockPermutation {} export class MolangVariableMap {}");

// ---------- @minecraft/server-ui: guarda os formulários abertos, para o teste clicar ----------
export const telas = [];
class Observavel {
  constructor(v) { this.v = v; this.l = []; }
  getData() { return this.v; }
  setData(v) { this.v = v; }
  subscribe(f) { this.l.push(f); return f; }
  /** O jogador digitou. */
  digita(v) { this.v = v; this.l.forEach((f) => f(v)); }
}
class CustomForm {
  constructor(player, titulo) { this.titulo = titulo; this.c = []; }
  poe(tipo, o) { this.c.push({ tipo, ...o }); return this; }
  label(texto, o) { return this.poe("label", { texto, o }); }
  button(texto, clica, o) { return this.poe("botao", { texto, clica, o }); }
  textField(texto, obs, o) { return this.poe("campo", { texto, obs, o }); }
  multiButtonRow(b) { if (b.length > 3) throw new Error("no máximo 3 botões"); return this.poe("linha", { b }); }
  divider() { return this; }
  closeButton() { return this; }
  show() { telas.push(this); return new Promise((ok) => { this.fecha = ok; }); }
  close() { this.fecha("ServerClosed"); }
}
/** Formulários comuns abertos: título, corpo e botões como texto; `responde(n)` é o clique. */
export const acoes = [];
const cru = (m) => (typeof m === "string" ? m : m.rawtext ? m.rawtext.map(cru).join("") : m.text ?? [m.translate, ...(m.with ?? [])].join(" "));
class ActionFormData {
  constructor() { this.botoes = []; this.icones = []; }
  title(t) { this.titulo = cru(t); return this; }
  body(t) { this.corpo = cru(t); return this; }
  button(t, icone) { this.botoes.push(cru(t)); this.icones.push(icone); return this; }
  show() { acoes.push(this); return new Promise((ok) => { this.responde = (selection) => ok({ canceled: false, selection }); }); }
}
/** ModalForm: uma linha por campo; `envia(valores)` responde como o jogo (null em texto). */
export const modais = [];
class ModalFormData {
  constructor() { this.linhas = []; }
  title(t) { this.titulo = cru(t); return this; }
  label(t) { this.linhas.push({ tipo: "label", texto: cru(t) }); return this; }
  header(t) { this.linhas.push({ tipo: "header", texto: cru(t) }); return this; }
  textField(t, dica) { this.linhas.push({ tipo: "input", texto: cru(t), dica }); return this; }
  slider(t, min, max, o) {
    const valor = o?.defaultValue ?? min;
    if (!(min < max && valor >= min && valor <= max)) throw new Error(`barra de ${min} a ${max} em ${valor}`);
    this.linhas.push({ tipo: "slider", texto: cru(t), dica: cru(o?.tooltip ?? ""), min, max, valor });
    return this;
  }
  submitButton(t) { this.enviar = cru(t); return this; }
  show() { modais.push(this); return new Promise((ok) => { this.envia = (formValues) => ok({ canceled: false, formValues }); }); }
}
globalThis.__ui = { CustomForm, ObservableString: Observavel, ObservableBoolean: Observavel, ObservableUIRawMessage: Observavel, ActionFormData, ModalFormData };
const falsoUi = "data:text/javascript," + encodeURIComponent(
  "export const { CustomForm, ObservableString, ObservableBoolean, ObservableUIRawMessage, ActionFormData, ModalFormData } = globalThis.__ui;");
const FALSOS = { "@minecraft/server": falso, "@minecraft/server-ui": falsoUi };
registerHooks({ resolve: (s, c, prox) => (FALSOS[s] ? { url: FALSOS[s], shortCircuit: true } : prox(s, c)) });
