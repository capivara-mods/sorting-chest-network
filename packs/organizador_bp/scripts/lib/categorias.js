// Categorias e mods do Mapeador. Lógica pura: recebe um "info" do item
// { id: "minecraft:iron_ingot", comida: bool, durabilidade: bool, tags: [...] }.

import { MODS_SERVIDOR } from "./servidor_mods.js";
import { dicaDe } from "./icones.js";

const nome = (id) => id.split(":").pop();
const ns = (id) => (id.includes(":") ? id.split(":")[0] : "minecraft");
const tem = (info, re) => re.test(nome(info.id));
const tag = (info, t) => (info.tags || []).includes(t);

const ARMADURA = /(helmet|chestplate|leggings|boots|_cap$|_tunic|_pants|_crown|_hood|elytra|turtle_helmet|wolf_armor|horse_armor)/;
const FERRAMENTA = /(pickaxe|_axe$|^axe$|shovel|_hoe$|sword|bow$|crossbow|trident|mace|shield|fishing_rod|shears|flint_and_steel|brush|spyglass|hammer|scythe|spear|pike|claymore|greatsword|longsword|cleaver|harpoon|staff|wand)/;

export const CATEGORIAS = Object.freeze([
  {
    id: "minerios",
    testa: (i) => tem(i, /(_ore$|^raw_|_ingot$|_nugget$|^diamond$|^emerald$|^coal$|^charcoal$|lapis_lazuli|^quartz$|amethyst_shard|netherite_scrap|ancient_debris|_gem$|^raw$)/)
      || tem(i, /^(diamond|emerald|coal|iron|gold|copper|lapis|redstone|quartz|netherite|amethyst)_block$/) && !tem(i, /^redstone_block$/),
  },
  {
    id: "pedra",
    testa: (i) => tem(i, /^(stone|cobblestone|mossy_cobblestone|deepslate|cobbled_deepslate|dirt|coarse_dirt|rooted_dirt|gravel|sand|red_sand|granite|diorite|andesite|tuff|calcite|netherrack|end_stone|blackstone|basalt|smooth_basalt|clay|mud|grass_block|podzol|mycelium|sandstone|red_sandstone|soul_sand|soul_soil|dripstone_block|pointed_dripstone|obsidian|ice|packed_ice|snow_block|cobweb)$/),
  },
  {
    id: "madeira",
    testa: (i) => tem(i, /(_log$|_wood$|_planks$|_stem$|_hyphae$|^stick$|bamboo_block|^log|^planks)/) && !tem(i, /^mushroom_stem$/),
  },
  {
    id: "plantas",
    testa: (i) => !i.comida && tem(i, /(seeds$|sapling|leaves|propagule|^wheat$|sugar_cane|cactus|kelp|vine|^bamboo$|mushroom|moss|lily_pad|fern|short_grass|tall_grass|^grass$|dandelion|poppy|tulip|orchid|allium|azure_bluet|cornflower|lily_of_the_valley|wither_rose|sunflower|lilac|peony|rose_bush|torchflower|pitcher|spore_blossom|dripleaf|azalea|cocoa_beans|nether_wart|bone_meal|flower)/) && !tem(i, /mossy_|flower_pot|banner_pattern/),
  },
  { id: "comida", testa: (i) => !!i.comida || tag(i, "minecraft:is_food") },
  {
    id: "drops",
    testa: (i) => tem(i, /^(rotten_flesh|bone|string|spider_eye|fermented_spider_eye|gunpowder|ender_pearl|ender_eye|slime_ball|leather|feather|blaze_rod|blaze_powder|ghast_tear|phantom_membrane|ink_sac|glow_ink_sac|rabbit_hide|rabbit_foot|shulker_shell|prismarine_shard|prismarine_crystals|magma_cream|breeze_rod|scute|armadillo_scute|turtle_scute|nautilus_shell|honeycomb|egg)$/),
  },
  {
    id: "ferramentas",
    testa: (i) => !tem(i, ARMADURA) && (tem(i, FERRAMENTA) || tag(i, "minecraft:is_tool") || tag(i, "minecraft:is_sword") || tag(i, "minecraft:is_pickaxe") || tag(i, "minecraft:is_axe") || tag(i, "minecraft:is_shovel") || tag(i, "minecraft:is_hoe") || (!!i.durabilidade && !i.comida)),
  },
  { id: "armaduras", testa: (i) => tem(i, ARMADURA) || tag(i, "minecraft:is_armor") || tag(i, "minecraft:trimmable_armors") },
  {
    id: "redstone",
    testa: (i) => tem(i, /^(redstone|redstone_block|redstone_torch|redstone_lamp|repeater|comparator|piston|sticky_piston|observer|dropper|dispenser|hopper|lever|daylight_detector|target|tripwire_hook|rail|golden_rail|powered_rail|detector_rail|activator_rail|tnt|note_block|sculk_sensor|calibrated_sculk_sensor|crafter|lightning_rod)$/) || tem(i, /(_button$|_pressure_plate$)/),
  },
  {
    id: "pocoes",
    testa: (i) => tem(i, /^(potion|splash_potion|lingering_potion|enchanted_book|book|writable_book|written_book|experience_bottle|glass_bottle|ominous_bottle|bookshelf)$/),
  },
  // sem `testa`: só valem quando nenhuma das de cima serve (ver `peloResto`)
  { id: "construcao" },
  { id: "decoracao" },
]);

const DECORACAO = /(carpet|candle|banner|painting|frame|lantern|torch|campfire|chain|head$|skull|coral|pot$|sherd|bed$|cushion|sign$|shelf|statue|bell|egg$|sculk|frog|web|music_disc|jukebox|cauldron|anvil|barrel|furnace|table$|loom|smoker|lectern|composter|chest$|shulker_box|end_rod|decorated)/;
const CONSTRUCAO = /(stairs|slab|_wall$|brick|concrete|terracotta|glass|_pane$|wool$|polished|chiseled|smooth_|cut_|pillar|tiles|fence|_door$|trapdoor|_bars$|quartz_block|purpur|prismarine|copper|scaffold|ladder|gilded_blackstone|magma|sponge|glowstone|sea_lantern|cinnabar|sulfur|_block$|snow)/;
/** Letras do gerador (tools/icones/gerar.py, GRUPOS): o grupo do item de mod no menu do criativo. */
const DICAS = { l: "plantas", m: "minerios", p: "pedra", w: "madeira", o: "pocoes", f: "comida", d: "decoracao" };

/** Categoria de um item que nenhum teste por nome reconheceu: a do menu do criativo, decoração ou construção. */
function peloResto(info) {
  const d = dicaDe(info.id);
  if (DICAS[d]) return DICAS[d];
  if (tem(info, DECORACAO)) return "decoracao";
  if (d === "c" || tem(info, CONSTRUCAO)) return "construcao";
  if (d === "e") return "ferramentas";
  if (d === "n") return tem(info, /block|stone|dirt|sand/) ? "pedra" : "plantas";
  return undefined;
}

/** Mods do servidor pelo prefixo do id (o Everything Update usa vários). */
export const MODS = Object.freeze([
  ...MODS_SERVIDOR,
  { id: "minecraft", prefixos: ["minecraft"] },
]);

export function categoriasDe(info) {
  const r = CATEGORIAS.filter((c) => c.testa?.(info)).map((c) => c.id);
  if (r.length) return r;
  const x = peloResto(info);
  return x ? [x] : [];
}

export function modDe(id) {
  const p = ns(id);
  const m = MODS.find((x) => x.prefixos.includes(p));
  return m ? m.id : p;
}
