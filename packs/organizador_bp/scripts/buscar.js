// "Buscar item": no Baú Organizador, o Mapeador abre uma tela de baú com o que tem na rede:
// abas de categoria, os itens rolando, com ícone e quantidade, e um campo que filtra enquanto se digita (no próprio jogo). Clicar num item abre
// "quanto puxar", e os itens vão direto para o inventário de quem pediu. Não passam pelo principal:
// senão o separador mandaria o item de volta para o baú em 2 s.
// A grade é desenhada pelo RP (ui/server_form.json, gerado por tools/make_ui.py).
import { system } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { resumo, chavesBusca, espalha, letrasAba, lerQuanto, planoPuxar, qtdCurta, opcoesQuanto } from "./lib/busca.js";
import { numero3D, texturaDe, ITEM_ABA } from "./lib/icones.js";
import { caminhoAte } from "./lib/rede.js";
import { ABAS, BYTES_BUSCA, CASAS_MAX, COR_CARGA, FLAG_BUSCA, IDX, LETRAS_ABA, LINHAS_BUSCA_TELA, MAX_PUXAR, VER_CARGA_RAIO } from "./lib/config.js";
import { redeEmCache, infoDe, contDe } from "./separador.js";
import { animaCarga } from "./carga.js";
import { simularMapear, mapearTodos } from "./mapear_todos.js";
import { pesquisar, listaDeItens } from "./pesquisar.js";
import { botaoVoltar, escolheItemOuMod, menuDividir, voltarAtras } from "./dividir.js";
import { avisa, nomeItem, mostra, textosDoItem, T } from "./mundo.js";
import { warn } from "./log.js";

const nomeCat = (cat) => (cat === "tudo" ? T("org.busca.tudo") : cat === "outros" ? T("org.busca.outros") : T("org.cat." + cat));

/** Todas as pilhas dos baús carregados da rede, e esses baús com quantas casas cada um tem. */
export function lerRede(dim, pos) {
  const rede = redeEmCache(dim, pos);
  const itens = [], baus = [];
  for (const d of rede.destinos) {
    const c = contDe(dim, d.pos);
    if (!c) continue;
    baus.push({ chave: d.chave, pos: d.pos, mapa: d.mapa, tam: c.size });
    let cheias = c.size - c.emptySlotsCount; // baú vazio nem é lido, e o meio cheio só até a última pilha
    for (let s = 0; s < c.size && cheias > 0; s++) {
      const it = c.getItem(s);
      if (!it) continue;
      cheias--;
      const info = infoDe(it);
      itens.push({ chave: d.chave, pos: d.pos, slot: s, id: info.id, qtd: it.amount, cats: info.cats, info });
    }
  }
  return { rede, itens, baus };
}

/** A grade. Os botões seguem a ordem de IDX (config.js): a tela do RP põe cada um no lugar. */
export async function menuBuscar(player, block, ) {
  if (!block.isValid) return;
  const { itens } = lerRede(block.dimension, block.location);
  if (!itens.length) { avisa(player, "org.busca.vazia"); return; }
  const todos = resumo(itens), casas = Math.min(CASAS_MAX, todos.length), volta = () => menuBuscar(player, block);
  const abasDe = (x) => letrasAba(x.cats, ABAS.slice(1, -1), LETRAS_ABA);
  const lista = espalha(todos.slice(0, casas), ABAS.length, abasDe);

  const linhas = Math.ceil(casas / ABAS.length), tela = LINHAS_BUSCA_TELA.findIndex((n) => n >= linhas);
  const cabem = todos.length === casas, voltar = botaoVoltar(block.dimension, block.location);

  const f = new ActionFormData().title({ rawtext: [{ text: `${FLAG_BUSCA}§${tela}§r` }, T("org.busca.titulo")] });
  // botão sem texto a tela esconde; a figura é a da casa, porque sem nenhuma o jogo mostra um xadrez rosa
  const nada = () => f.button("", "textures/ui/org_casa");
  for (const a of ABAS) f.button(nomeCat(a), texturaDe(ITEM_ABA[a]));
  f.button(T("org.busca.mapear"), texturaDe("minecraft:writable_book"));
  // a lupa procura em toda a rede: só aparece quando nem tudo coube aqui
  if (cabem) nada(); else f.button(T("org.busca.pesquisar"), "textures/ui/magnifyingGlass");
  f.button(T("org.rede.titulo"), texturaDe("minecraft:hopper"));
  f.button(T("org.rede.item_ou_mod"), "textures/ui/org_mais");
  if (voltar) f.button(T(voltar), voltar === "org.rede.parar" ? "textures/ui/cancel" : "textures/ui/undoArrow"); else nada();
  f.button(cabem ? T("org.busca.tipos", [casas]) : T("org.busca.tipos_de", [casas, todos.length]));
  for (const r of lista) f.button({ rawtext: [{ text: `${chavesBusca(textosDoItem(r.id), BYTES_BUSCA)}§z${qtdCurta(r.total)}${abasDe(r)}${numero3D(r.id)}` }, nomeItem(r.id)] }, texturaDe(r.id));
  for (let k = casas; k < LINHAS_BUSCA_TELA[tela] * ABAS.length; k++) nada();

  const r = await mostra(f, player);
  if (!r || r.selection === undefined) return;
  const s = r.selection;
  if (s === IDX.mapear) return menuMapear(player, block);
  if (s === IDX.pesquisar) return menuPesquisar(player, block);
  if (s === IDX.dividir) return menuDividir(player, block);
  if (s === IDX.itemOuMod) return escolheItemOuMod(player, block, itens, volta);
  if (s === IDX.voltar && voltar) return voltarAtras(player, block);
  const item = lista[s - IDX.casas];
  if (!item) return volta(); // casa vazia
  return menuQuanto(player, block, item.id, volta);
}

/** A lupa: procura enquanto digita. Voltar de "quanto puxar" cai aqui de novo, com o que estava digitado. */
function menuPesquisar(player, block, digitado = "") {
  if (!block.isValid) return;
  const { itens } = lerRede(block.dimension, block.location);
  return pesquisar(player, {
    titulo: T("org.busca.pesquisar"),
    lista: listaDeItens(resumo(itens)),
    digitado,
    ao: (x, termo) => menuQuanto(player, block, x.id, () => menuPesquisar(player, block, termo)),
    voltar: () => menuBuscar(player, block),
  });
}

/** "Mapear baús sem regra": confirma, grava e volta para a busca. */
async function menuMapear(player, block) {
  if (!block.isValid) return;
  const plano = simularMapear(block.dimension, block.location);
  if (!plano.mapear.length) { avisa(player, "org.mapear.nada"); return menuBuscar(player, block); }
  const f = new ActionFormData()
    .title(T("org.mapear.titulo"))
    .body(T("org.mapear.pergunta", [plano.mapear.length, plano.vazios.length]))
    .button(T("org.mapear.sim"), "textures/items/book_writable")
    .button(T("org.btn.voltar"));
  const r = await mostra(f, player);
  if (r?.selection === 0 && block.isValid) {
    const feito = mapearTodos(block.dimension, block.location);
    avisa(player, "org.mapear.feito", [feito.mapear.length]);
  }
  return menuBuscar(player, block);
}

/** Quanto puxar: a quantidade digitada, 1 pilha, metade ou tudo. Depois `volta` para a tela de onde veio. */
async function menuQuanto(player, block, id, volta) {
  if (!block.isValid) return;
  const { itens } = lerRede(block.dimension, block.location);
  const doItem = itens.filter((x) => x.id === id);
  if (!doItem.length) { avisa(player, "org.busca.sumiu"); return volta(); }
  const total = doItem.reduce((s, x) => s + x.qtd, 0);
  const ops = opcoesQuanto(doItem.map((x) => x.qtd), MAX_PUXAR), max = ops.at(-1).n;
  const f = new ActionFormData()
    .title({ rawtext: [nomeItem(id)] })
    .body({ rawtext: [T("org.busca.quanto", [total, doItem.length])] });
  const icone = texturaDe(id);
  if (max > 1) f.button(T("org.busca.digitar"), "textures/ui/pencil_edit_icon");
  for (const o of ops) {
    f.button(T(o.tipo === "uma" ? "org.busca.uma" : o.tipo === "metade" ? "org.busca.metade" : max < total ? "org.busca.maximo" : "org.busca.tudo_n", [o.n]), icone);
  }
  f.button(T("org.btn.voltar"));
  const r = await mostra(f, player);
  if (!r || r.selection === undefined) return;
  const s = r.selection - (max > 1 ? 1 : 0);
  if (s >= ops.length) return volta();
  let n = ops[s]?.n;
  if (s < 0) {
    const m = new ModalFormData().title({ rawtext: [nomeItem(id)] }).textField(T("org.busca.quantos", [max]), "5").submitButton(T("org.busca.puxar"));
    const d = await mostra(m, player);
    if (!d) return;
    n = lerQuanto(d.formValues?.[0], max);
    if (!n) return menuQuanto(player, block, id, volta);
  }
  // Passa o item só depois de a tela fechar, e só reabre a busca depois: mexer no inventário com
  // um formulário abrindo/fechando deixa o item invisível até o jogador abrir outra tela.
  system.runTimeout(() => {
    try { puxar(player, block, id, n); } catch (e) { warn("puxar", e); }
    system.runTimeout(() => { if (player.isValid) volta(); }, 10);
  }, 2);
}

/** Tira `n` itens de `id` dos baús da rede e põe no inventário do jogador. */
export function puxar(player, block, id, n) {
  if (!block.isValid) return;
  const dim = block.dimension;
  const { rede, itens } = lerRede(dim, block.location); // de novo: alguém pode ter mexido enquanto o menu estava aberto
  const plano = planoPuxar(itens, id, n, MAX_PUXAR);
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (!inv || !plano.length) { avisa(player, "org.busca.sumiu"); return; }
  let movidos = 0, cheio = false;
  const deOnde = [];
  for (const p of plano) {
    let c;
    try { c = dim.getBlock(p.pos)?.getComponent("minecraft:inventory")?.container; } catch { /* área descarregada */ }
    const it = c?.getItem(p.slot);
    if (!it || it.typeId !== id) continue;
    // addItem no inventário do jogador (o jogo avisa o cliente na hora; transferItem para o
    // inventário do jogador deixava o item invisível até ele abrir um baú) e o resto volta à casa
    const antes = it.amount, leva = Math.min(p.leva, antes), parte = it.clone();
    parte.amount = leva;
    let resto, foi = 0;
    try {
      resto = inv.addItem(parte);
      foi = leva - (resto?.amount ?? 0);
      if (foi === antes) c.setItem(p.slot, undefined);
      else if (foi) { it.amount = antes - foi; c.setItem(p.slot, it); }
    } catch (e) { warn("puxar", e); continue; }
    if (foi) { movidos += foi; if (!deOnde.some((d) => d.chave === p.chave)) deOnde.push(p); }
    if (resto !== undefined) { cheio = true; break; }
  }
  const msg = movidos ? [{ text: `§a+${movidos} ` }, nomeItem(id)] : [T("org.busca.nada")];
  if (cheio) msg.push({ text: " §e" }, T("org.busca.inv_cheio"));
  try { player.onScreenDisplay.setActionBar({ rawtext: msg }); } catch (e) { warn("avisa", e); }
  if (!movidos) return;
  let perto = false;
  try { perto = dim.getPlayers({ location: block.location, maxDistance: VER_CARGA_RAIO }).length > 0; } catch { /* sem jogadores */ }
  if (!perto) return;
  const cor = COR_CARGA[plano[0].cats[0]] ?? COR_CARGA.outro;
  deOnde.slice(0, 8).forEach((p, i) => animaCarga(dim, caminhoAte(rede.busca, p.pos).reverse(), cor, i * 3));
}
