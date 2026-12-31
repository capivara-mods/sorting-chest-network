<div align="center">

<img src="docs/images/logo.png" width="128" alt="Logo of Sorting Chest Network">

# Sorting Chest Network

**Automatic storage for Minecraft Bedrock: drop everything in one chest and glass pipes carry each item to the right place.**

[![CurseForge](https://img.shields.io/badge/CurseForge-download-F16436)](https://www.curseforge.com/minecraft-bedrock/addons/sorting-chest-network)
[![Minecraft Bedrock](https://img.shields.io/badge/Minecraft%20Bedrock-26.70%2B-3C8527)](#requirements)
[![Languages](https://img.shields.io/badge/Languages-EN%20|%20PT--BR-C87A3C)](#in-game-guide)
[![License](https://img.shields.io/badge/License-All%20rights%20reserved-lightgrey)](LICENSE)

**English** · [Português](README.pt-BR.md)

<img src="docs/images/cover.webp" alt="Sorting Chest Network cover: a Sorting Chest with pipes leading to a row of chests" width="100%">

</div>

## Download

**[Get it on CurseForge](https://www.curseforge.com/minecraft-bedrock/addons/sorting-chest-network)**, open the `.mcaddon` file and Minecraft imports both packs. Then turn on the behavior pack and the resource pack in your world settings.

### Requirements

- Minecraft Bedrock 26.70 or newer.
- No cheats, commands or experimental toggles.
- Works in single-player worlds and on dedicated servers.

## What it does

- **One chest for everything.** Every 2 seconds the Sorting Chest sends up to 8 stacks through the pipes, each one to the chest that takes it.
- **You choose what goes where.** The Mapper sets each chest to exact items, whole categories or leftovers.
- **Find item.** Everything stored in the network in one grid, with icons and counts. It filters as you type and pulls any amount into your inventory.
- **Split the network.** Choose how many chests each category gets with sliders. It sets the rules and tidies up what is already stored.
- **Map by contents.** One button sets up every chest without rules, using what is already inside.
- **Big storage rooms.** Up to 128 chests and 256 pipes per network. Double chests, trapped chests and barrels work.

<table>
  <tr>
    <td width="50%"><img src="docs/images/sorting-chest.webp" alt="The Sorting Chest next to a pipe line"></td>
    <td width="50%"><img src="docs/images/sorting-pipes.webp" alt="Sorting Pipes connecting in every direction"></td>
  </tr>
  <tr>
    <td align="center"><sub>The Sorting Chest</sub></td>
    <td align="center"><sub>Pipes connect by themselves</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/mapper.webp" alt="The Mapper and the chest rules screen"></td>
    <td width="50%"><img src="docs/images/find-item.webp" alt="The Find item screen"></td>
  </tr>
  <tr>
    <td align="center"><sub>Set the rules of a chest</sub></td>
    <td align="center"><sub>Find item</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/split.webp" alt="Sliders to split the network"></td>
    <td width="50%"><img src="docs/images/recipes.webp" alt="Crafting table recipes"></td>
  </tr>
  <tr>
    <td align="center"><sub>Split the network</sub></td>
    <td align="center"><sub>Recipes</sub></td>
  </tr>
</table>

## Recipes

- **Sorting Chest:** a chest in the middle, 4 copper ingots in the corners and 4 redstone on the sides.
- **Sorting Pipe** (×8): 6 copper ingots (top and bottom rows), 2 glass and 1 redstone in the middle.
- **Mapper:** a paper in the middle and 4 redstone around it.

## In-game guide

<img src="docs/images/guide.webp" alt="The guide book open, with tabs on the left and a page with pictures" width="100%">

Every player gets a guide book on the first join, in English or Brazilian Portuguese, following the language of the game. Lost it? Craft another one: a book + a Sorting Pipe.

## Good to know

- On Minecraft 26.50 and 26.60, use version 1.1.2.
- **Undo** in Split the network brings the old rules back, but does not move the items back. Copy your world before using it on a big storage room.

## Development

You need Node 22 or newer. The scripts that draw textures use Python 3 with Pillow.

```sh
npm test                  # no dependencies to install
bash tools/build.sh       # tests, then packs into dist/
```

The build makes `dist/sorting-chest-network-<version>.mcaddon`, to import in Minecraft, and `dist/sorting-chest-network-server.tgz`, with the two folders for a dedicated server.

### Redrawing the assets

```sh
python3 tools/make_textures.py   # block, item and pack textures
python3 tools/make_models.py     # pipe models
python3 tools/make_ui.py         # the screens (ui/server_form.json)
```

### How it is made

- **Behavior pack** (`packs/organizador_bp`): the network, the sorting and the screens, with the Script API. The rules are plain functions in `scripts/lib`.
- **Resource pack** (`packs/organizador_rp`): pipe models, textures, texts and the screens. `tests/json_ui.js` simulates the game screens for the tests.
- `scripts/lib/servidor_mods.js` and `servidor_icones.js` are empty on purpose: a server can list its own add-ons there, with their icons.
- The guide window (`ui/server_form.json`) is shared by our four add-ons, so they open the right guide when installed together. Change it in all four or in none.
- Code comments are in Portuguese. Every text the player sees comes from the `.lang` files, in both languages.

## License

© 2026 Adriano Rodrigues. [All rights reserved](LICENSE): do not re-upload, or reuse the code, art or sounds, without written permission.

The Find item screen is adapted from [Chest-UI](https://github.com/Herobrine643928/Chest-UI) by LeGend077 and Herobrine643928. That part stays under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.
