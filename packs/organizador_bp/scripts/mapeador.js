// Mapeador: clique num baú (ou barril) com ele na mão e diga o que entra ali.
// No Baú Organizador, mostra a rede inteira. Não gasta e não abre o baú.
import { world, system } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { CATEGORIAS, MODS } from "./lib/categorias.js";
import { vazio } from "./lib/regras.js";
import { CONTEINERES, MAPEADOR_ID, MAX_CONDUTORES, MAX_DESTINOS } from "./lib/config.js";
import { chaveDe, ehPrincipal, mapaDe, salvarMapa, principais, tipoEm, avisa, nomeItem, mostra, T } from "./mundo.js";
import { menuBuscar } from "./buscar.js";
import { redeEmCache } from "./separador.js";
import { lerChave } from "./lib/chave.js";
import { warn } from "./log.js";

const NL = { text: "\n" };

function linhasRegras(m) {
  const r = [];
  for (const id of m.i) r.push({ text: "§a• §r" }, nomeItem(id), NL);
  for (const c of m.c) r.push({ text: "§b• §r" }, T("org.cat." + c), NL);
  for (const x of m.m) r.push({ text: "§6• §r" }, T("org.mod." + x), NL);
  return r;
}

/** Está ligado a algum Baú Organizador desta dimensão? */
function naRede(dim, k) {
  for (const pk of principais()) {
    const { dim: d, pos } = lerChave(pk);
    if (d !== dim.id || tipoEm(dim, pos) === undefined) continue; // área não carregada: não guardar uma rede vazia
    try {
      if (redeEmCache(dim, pos).destinos.some((x) => x.chave === k)) return true;
    } catch (e) { warn("naRede", e); }
  }
  return false;
}

// ---------- baú destino ----------
async function menuDestino(player, block) {
  if (!block.isValid || !CONTEINERES.includes(block.typeId)) return;
  const dim = block.dimension;
  const k = chaveDe(dim, block.location);
  const m = mapaDe(k);
  const corpo = [naRede(dim, k) ? T("org.form.na_rede") : T("org.form.fora"), NL, NL];
  if (m.s) corpo.push(T("org.form.sobras"));
  else if (vazio(m)) corpo.push(T("org.form.nada"));
  else corpo.push(T("org.form.recebe"), NL, ...linhasRegras(m));

  const botoes = [
    ["inventario", "org.btn.inventario", "textures/items/book_normal"],
    ["copiar", "org.btn.copiar", "textures/blocks/chest_front"],
    ["cats", "org.btn.cats", "textures/blocks/crafting_table_front"],
    ["sobras", m.s ? "org.btn.nao_sobras" : "org.btn.sobras", "textures/items/paper"],
  ];
  if (!vazio(m) && !m.s) botoes.push(["tirar", "org.btn.tirar", "textures/blocks/barrier"]);
  botoes.push(["limpar", "org.btn.limpar", "textures/items/bucket_empty"], ["fechar", "org.btn.fechar", undefined]);

  const f = new ActionFormData().title(T("org.form.bau")).body({ rawtext: corpo });
  for (const [, key, icone] of botoes) f.button(T(key), icone);
  const r = await mostra(f, player);
  if (!r || r.selection === undefined) return;
  const acao = botoes[r.selection][0];
  if (acao === "fechar") return;
  const continuar = await executar(acao, player, block, k, mapaDe(k));
  if (continuar) await menuDestino(player, block);
}

function addItem(m, id) {
  if (!m.i.includes(id)) m.i.push(id);
  m.s = false;
}

function itensDoInventario(player) {
  const inv = player.getComponent("minecraft:inventory")?.container;
  const ids = [];
  if (!inv) return ids;
  for (let s = 0; s < inv.size; s++) {
    const it = inv.getItem(s);
    if (it && it.typeId !== MAPEADOR_ID && !ids.includes(it.typeId)) ids.push(it.typeId);
  }
  return ids;
}

async function executar(acao, player, block, k, m) {
  switch (acao) {
    case "inventario": {
      const ids = itensDoInventario(player);
      if (!ids.length) { avisa(player, "org.inv.vazio"); return true; }
      const f = new ModalFormData().title(T("org.inv.titulo")).dropdown(T("org.inv.campo"), ids.map(nomeItem), { defaultValueIndex: 0 });
      const r = await mostra(f, player);
      if (!r) return true;
      const id = ids[r.formValues[0]];
      addItem(m, id);
      salvarMapa(k, m);
      player.onScreenDisplay.setActionBar({ rawtext: [{ text: "§a+ " }, nomeItem(id)] });
      return true;
    }
    case "copiar": {
      const c = block.isValid ? block.getComponent("minecraft:inventory")?.container : undefined;
      let n = 0;
      if (c) for (let s = 0; s < c.size; s++) {
        const it = c.getItem(s);
        if (it && !m.i.includes(it.typeId)) { m.i.push(it.typeId); n++; }
      }
      if (!n) { avisa(player, "org.msg.bau_vazio"); return true; }
      m.s = false;
      salvarMapa(k, m);
      avisa(player, "org.msg.copiados", [n]);
      return true;
    }
    case "cats": {
      const f = new ModalFormData().title(T("org.cats.titulo"));
      for (const c of CATEGORIAS) f.toggle(T("org.cat." + c.id), { defaultValue: m.c.includes(c.id) });
      for (const x of MODS) f.toggle({ rawtext: [{ text: "§6" }, T("org.form.mod"), { text: ": §r" }, T("org.mod." + x.id)] }, { defaultValue: m.m.includes(x.id) });
      const r = await mostra(f, player);
      if (!r) return true;
      const v = r.formValues.filter((x) => typeof x === "boolean");
      m.c = CATEGORIAS.filter((_, i) => v[i]).map((c) => c.id);
      m.m = MODS.filter((_, i) => v[CATEGORIAS.length + i]).map((x) => x.id);
      if (m.c.length || m.m.length) m.s = false;
      salvarMapa(k, m);
      avisa(player, "org.msg.salvo");
      return true;
    }
    case "sobras":
      m.s = !m.s;
      salvarMapa(k, m);
      avisa(player, m.s ? "org.msg.sobras_on" : "org.msg.sobras_off");
      return true;
    case "tirar": {
      const regras = [...m.i.map((x) => ["i", x]), ...m.c.map((x) => ["c", x]), ...m.m.map((x) => ["m", x])];
      const f = new ActionFormData().title(T("org.tirar.titulo"));
      for (const [t, x] of regras) f.button(t === "i" ? nomeItem(x) : T((t === "c" ? "org.cat." : "org.mod.") + x));
      f.button(T("org.btn.voltar"));
      const r = await mostra(f, player);
      if (!r || r.selection === undefined || r.selection >= regras.length) return true;
      const [t, x] = regras[r.selection];
      m[t] = m[t].filter((y) => y !== x);
      salvarMapa(k, m);
      return true;
    }
    case "limpar":
      m.i = []; m.c = []; m.m = []; m.s = false;
      salvarMapa(k, m);
      avisa(player, "org.msg.limpo");
      return true;
  }
  return false;
}

// ---------- Baú Organizador ----------
/** No principal o Mapeador abre direto o "Buscar item". */
async function menuPrincipal(player, block) {
  const rede = redeEmCache(block.dimension, block.location);
  if (!rede.destinos.length) { avisa(player, "org.principal.vazia"); return; }
  if (rede.cheia) player.sendMessage(T("org.principal.cheia", [MAX_DESTINOS, MAX_CONDUTORES]));
  await menuBuscar(player, block);
}

export function iniciarMapeador() {
  world.beforeEvents.playerInteractWithBlock.subscribe((ev) => {
    if (!ev.isFirstEvent || ev.itemStack?.typeId !== MAPEADOR_ID) return;
    if (!CONTEINERES.includes(ev.block.typeId)) return;
    ev.cancel = true; // não abre o baú
    const { player, block } = ev;
    system.run(() => {
      try {
        if (ehPrincipal(block.dimension, block.location)) menuPrincipal(player, block);
        else menuDestino(player, block);
      } catch (e) { warn("mapeador", e); }
    });
  });
}
