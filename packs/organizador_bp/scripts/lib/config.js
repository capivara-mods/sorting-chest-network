// Números do Organizador de Baú. Tudo com limite: script sem limite derruba o servidor.
export const BAU_ID = "org:bau";
export const CONDUTOR_ID = "org:condutor";
export const MAPEADOR_ID = "org:mapeador";
export const SELO_ID = "org:selo";

/** Blocos que viram destino quando encostam num condutor (e que o Mapeador abre). */
export const CONTEINERES = Object.freeze(["minecraft:chest", "minecraft:trapped_chest", "minecraft:barrel"]);
/** Os que formam baú duplo com o vizinho igual. */
export const DUPLAVEIS = Object.freeze(["minecraft:chest", "minecraft:trapped_chest"]);

export const INTERVALO_TICKS = 40; // separa a cada 2 s
export const PILHAS_POR_VEZ = 8; // por baú principal, a cada passada
export const MAX_CONDUTORES = 256;
export const MAX_DESTINOS = 128;
export const MAX_NOME = 24;
export const MAX_PUXAR = 27; // pilhas por pedido no "Buscar item"

/**
 * Tela "baú" do "Buscar item" (ui/server_form.json do RP, gerada por tools/make_ui.py). Botões nesta ordem:
 * 9 abas, 5 da linha de baixo, o resumo (ver IDX) e os itens, que rolam. As abas trocam no jogo do jogador, sem o servidor.
 * O título começa com FLAG_BUSCA e o tamanho da tela (códigos de cor, não aparecem). Texto de cada item: BYTES_BUSCA bytes de nomes,
 * "§z", 4 letras de quantidade, 1 letra por aba e o nome. A tela corta em bytes: nada de § neles.
 */
export const FLAG_BUSCA = "§b§u§s§c§r";
/** Marca no título da tela "Dividir a rede", também desenhada pelo RP: um ModalForm com o aviso e uma barra por linha. */
export const FLAG_DIVIDIR = FLAG_BUSCA + "§d§r";
/** A barra do "Dividir a rede" vai até MAIS_BAUS acima do número de agora, ou até metade dos baús livres se for mais. */
export const MAIS_BAUS = 12;
/** false: as mesmas barras no formulário normal do jogo, sem ícone (basta /reload). Saída se a janela desenhada pelo RP falhar. */
export const DIVIDIR_DESENHADO = true;
/** Abas: Tudo, as categorias principais e Outros (todo o resto, inclusive plantas, drops e poções). */
export const ABAS = Object.freeze(["tudo", "minerios", "pedra", "madeira", "comida", "ferramentas", "armaduras", "redstone", "outros"]);
export const IDX = Object.freeze({ abas: 0, mapear: 9, pesquisar: 10, dividir: 11, itemOuMod: 12, voltar: 13, resumo: 14, casas: 15 });
/** A letra de cada aba depois de "Tudo", no texto do item: "_" quando ele não é dela. */
export const LETRAS_ABA = "ABCDEFGH";
/** Linhas de itens de cada tela pronta no RP. O jogo monta só a do tamanho pedido: quanto menor, mais rápido abre. */
export const LINHAS_BUSCA_TELA = Object.freeze([5, 10, 15, 20, 30]);
// shortcut: 30 linhas, com os itens de maior quantidade; os outros aparecem na lupa. Se pesar, baixar aqui (basta /reload); para mais, também no make_ui.
export const CASAS_MAX = 270;
/** O campo de busca filtra no jogo do jogador, sem o servidor: cada casa leva escondidos os nomes do item neste número de bytes. */
export const BYTES_BUSCA = 140;

/** Propriedades do mundo. */
export const PROP_PRINCIPAIS = "org:principais";
export const PROP_MAPA = "org:mapa:"; // + chave do baú
export const PROP_DESFAZER = "org:desfazer:"; // + chave do principal: lista das chaves de baú guardadas
export const PROP_ANTES = "org:antes:"; // + chave do principal + ">" + chave do baú: a regra de antes do último mapeamento

export const LINHAS_BUSCA = 24; // resultados com nome escrito, na busca digitada
export const CASAS_BUSCA = 40; // resultados em grade (ícone e quantidade)
export const LEITURAS_POR_VEZ = 512; // casas de baú que a arrumação lê por passada (2 s), por rede

/** Cor da caixinha que corre pelo condutor, pela categoria do item (Sobras e sem categoria: cinza/branco). */
export const COR_CARGA = Object.freeze({
  minerios: "#55ffff", pedra: "#b4b4b4", madeira: "#c8873e", plantas: "#55ff55", comida: "#ffaa33",
  drops: "#c27bff", ferramentas: "#e8e8ff", armaduras: "#6aa6e8", redstone: "#ff4a3d", pocoes: "#ff6fcf",
  construcao: "#e07a5f", decoracao: "#ffe066",
  sobras: "#8a8a8a", outro: "#ffffff",
});
export const TICKS_POR_BLOCO = 2; // a caixinha anda 10 blocos por segundo
export const VER_CARGA_RAIO = 48; // só anima com alguém perto
