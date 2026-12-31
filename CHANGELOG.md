# Changelog

## 1.3.1

**In-game guide**


**Needs Minecraft 26.70 or newer.** On an older version, keep using 1.1.2.
- **New: an in-game guide.** Every player gets a guide book the first time they join, with pictures of building the network, the Mapper, Find item, Split the network and recipes. Use it to open it.
- Lost it? Craft another one: a book + a Sorting Pipe.
- The guide is in English and Brazilian Portuguese and follows the language of your game.
- New pack icon.
- Using our other add-ons too (Shaft Elevator, Trail Backpacks, Sorting Chest Network, Wings & Wheels)? Update all of them, so every guide opens correctly.

## 1.2.12

**Find item opens much faster**


**Needs Minecraft 26.70 or newer.** On an older version, keep using 1.1.2.
- **Much shorter freeze when Find item opens.** The game was building a hidden button for every item in the list. It no longer does, so big networks gain the most.
- **Lighter menus.** The search screen no longer weighs on the menus of other add-ons, and small networks open a smaller screen.
- **Split the network** now opens **Suggest** and **Clear** correctly when some chests have hand-made rules, and tells you how many of those rules will be replaced.
- **Map and tidy up** no longer takes items out of chests that have no rule.
- A new chest placed where an old one was broken no longer gets the old rule back when you use **Undo**.
- Typing an exact amount now gives you the full amount, even when it is spread over many small stacks.
- Using **Shaft Elevator** too? Update it to 1.2.1: it had the same hidden buttons.

## 1.2.8

**Search as you type, any amount, and a network that maps itself**


**Needs Minecraft 26.70 or newer.** On an older version, keep using 1.1.2.
- **Find item has a search field.** Type and the grid filters right away. The list now scrolls instead of using pages, and switching tabs no longer reopens the screen.
- **Take any amount.** Besides 1 stack, half or all, you can type exactly how many items you want.
- **New: Split the network.** Pick how many chests each category or item gets, one slider per row, starting from a suggestion, from zero or from what you have today. **Map and tidy up** then sets the rules of every chest and moves what is already stored to its new place, a few stacks at a time. **Undo** brings the old rules back (it does not move the items back).
- New categories: Building blocks and Decoration.
- Every Minecraft item now has its icon in Find item.
- Before using **Map and tidy up** on a big storage room, make a copy of your world.

## 1.1.2

**Side-by-side double chests, explosions and fuller networks**

- Fixed: double chests placed right next to each other could mix up or lose their rules, mostly while they were empty.
- A double chest touching the pipes with both halves now counts as one chest, so 128 really means 128 chests. If a network goes past the limit, the Mapper tells you in chat.
- Fixed: when part of the network was too far away to be loaded, items could end up in the Leftovers chest. They now wait in the Sorting Chest until the whole network is loaded.
- Explosions: a blown up Sorting Chest drops itself instead of a plain chest, and the half of a double chest that survives keeps its rules.
- Much less work for the server when your chests are full.
- Categories: mossy cobblestone now goes to Stone and mushroom stems only to Plants. Mossy bricks, flower pots and banner patterns are no longer sorted as Plants.

## 1.1.1

**Rules that stay with their chest, bigger networks and less lag**

- Networks now hold up to 128 chests (it was 64).
- Fixed: a chest could lose its rules when it became a double chest, or when one half of a double chest was broken. The rules now stay with the chest.
- Fixed: a new chest could start with the rules of an old chest that had been destroyed in that same spot, for example by an explosion. New chests now always start without rules.
- Chests and pipes you place or break now join or leave the network right away.
- Much less work for the server: networks are no longer searched again every 2 seconds, and the Mapper and Find item open faster in big storage rooms.
- Known limit: if an explosion destroys the half of a double chest that holds the rules, those rules are still lost.
