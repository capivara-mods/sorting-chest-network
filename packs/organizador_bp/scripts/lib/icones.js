// Ícone de cada item: na tela "baú" do "Buscar item" e nos formulários. Lógica pura.
import { TABELA } from "./icones_tabela.js";
import { COPIADAS, ICONES_SERVIDOR, PACOTES } from "./servidor_icones.js";

export const ICONE_FALTA = "textures/ui/org_sem_icone";
const RP_ORG = "2ab7fe79-ca0b-4187-bab6-d1ee602a7366";

const caminho = (c) => (c.startsWith("i:") ? "textures/items/" + c.slice(2) : c.startsWith("b:") ? "textures/blocks/" + c.slice(2) : c);
// Object.hasOwn: um id qualquer ("constructor") não pode cair no protótipo da tabela
const doJogo = (id) => (Object.hasOwn(TABELA, id) ? TABELA[id] : undefined);
/** [textura, número do pacote, dica da categoria, "x" se a textura não foi copiada] de um item de mod. */
const doServidor = (id) => (Object.hasOwn(ICONES_SERVIDOR, id) ? ICONES_SERVIDOR[id].split("|") : []);

/** Para a tela "Buscar item" desenhar o bloco do Minecraft em 3D: 50000 + o número dele, ou 10000 se não tem. Sempre 5 algarismos. */
export function numero3D(id) {
  const c = doJogo(id);
  return c?.startsWith("#") ? 50000 + parseInt(c.slice(1), 10) : 10000;
}

/** A textura do item. Nos blocos do Minecraft a tabela guarda "#número|textura". */
export function texturaDe(id) {
  const c = doJogo(id);
  const t = c === undefined ? doServidor(id)[0] : c.startsWith("#") ? c.split("|")[1] : c;
  return t ? caminho(t) : ICONE_FALTA;
}

/** O servidor tem as texturas copiadas (tools/icones/texturas.py)? Sem elas o formulário novo mostra o nome do item. */
export const TEM_IMAGEM = COPIADAS;
/**
 * Para o formulário novo (CustomForm): ele só mostra imagem do NOSSO resource pack (visto no jogo em 2026-12-26: textura do
 * Minecraft pelo uuid dele não aparece) e quer o caminho do arquivo, com ".png". Por isso as cópias em textures/org_i/<pack>/.
 */
export function imagemDe(id) {
  const t = texturaDe(id), [, n, , falta] = doServidor(id);
  const nossa = t.includes("/org_");
  if (!nossa && (falta || !COPIADAS)) return { imagePackId: RP_ORG, imageSrc: ICONE_FALTA + ".png" };
  const pack = Number(n) ? PACOTES[n].slice(0, 8) : "jogo";
  return { imagePackId: RP_ORG, imageSrc: (nossa ? t : `textures/org_i/${pack}/${t.slice("textures/".length)}`) + ".png" };
}

/** Letra que diz a categoria pelo grupo do menu do criativo (lib/categorias.js), só nos itens de mod. */
export const dicaDe = (id) => doServidor(id)[2];

/** Item que representa cada aba, categoria ou mod. */
export const ITEM_ABA = Object.freeze({
  tudo: "minecraft:chest",
  minerios: "minecraft:iron_ingot",
  pedra: "minecraft:cobblestone",
  madeira: "minecraft:oak_log",
  plantas: "minecraft:wheat_seeds",
  comida: "minecraft:bread",
  drops: "minecraft:bone",
  ferramentas: "minecraft:diamond_pickaxe",
  armaduras: "minecraft:iron_chestplate",
  redstone: "minecraft:redstone",
  pocoes: "minecraft:enchanted_book",
  construcao: "minecraft:brick_block",
  decoracao: "minecraft:painting",
  outros: "minecraft:name_tag",
});
