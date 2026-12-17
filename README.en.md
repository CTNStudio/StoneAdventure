# Stone Adventure

[简体中文](README.md) ｜ [繁體中文](README.zh-TW.md) ｜ **English** ｜ [Русский](README.ru.md)

[![Release](https://img.shields.io/github/v/release/CTNStudio/StoneAdventure?label=release&sort=semver&color=2f81f7)](https://github.com/CTNStudio/StoneAdventure/releases)
[![License](https://img.shields.io/github/license/CTNStudio/StoneAdventure?label=license&color=2ea043)](LICENSE)
[![Minecraft](https://img.shields.io/badge/Minecraft_Bedrock-1.26.60%2B-3C8527)](https://www.minecraft.net/)
[![Downloads](https://img.shields.io/github/downloads/CTNStudio/StoneAdventure/total?label=downloads&color=e3b341)](https://github.com/CTNStudio/StoneAdventure/releases)
[![Issues](https://img.shields.io/github/issues/CTNStudio/StoneAdventure?label=issues&color=d73a49)](https://github.com/CTNStudio/StoneAdventure/issues)

![logo](https://i.imgs.ovh/2026/08/30/554c6f20aa88cd0a182c07706d298c49.png)

> "Thus I see it: the stone whispers."

Icon designed by [@星零大队长](https://www.mcmod.cn/author/29211.html). A [CTN STUDIO](https://www.ctnstudios.top/) project.

| | |
| --- | --- |
| Latest release | **1.3.2** |
| Requires | **Minecraft Bedrock 1.26.60+** |
| Type | Behavior Pack + Resource Pack (add-on) |
| Languages | 简体中文 / 繁體中文 / English / Русский |

---

## Contents

- [What is this](#what-is-this)
- [Highlights](#highlights)
- [Getting started](#getting-started)
- [Gameplay systems](#gameplay-systems)
- [Installation](#installation)
- [Repository layout](#repository-layout)
- [Download](#download)
- [Feedback and questions](#feedback-and-questions)
- [Contributing](#contributing)
- [Packaging](#packaging)
- [Changelog](#changelog)
- [License](#license)
- [Credits](#credits)

---

## What is this

A continuously updated add-on for Minecraft Bedrock. It does not change the vanilla survival rhythm — it simply makes the cobblestone lying at your feet worth picking up.

Mine stone and hunt stone creatures to stockpile stone and compressed stone, then keep upgrading your crafting stations, armor and weapons. Meanwhile the caves and the night are no longer safe: stone creatures will come for you.

> "Dig deeper, and you shall glimpse the truth."

---

## Highlights

- **Stone as currency** — every cobblestone converts into power
- **Five compression tiers** — nine stone become one; everything builds on this
- **Inlaid Essence Beads** — 20+ socketable beads, each with a dedicated gear slot
- **Stone Codex** — quests, achievements and a shop in one book
- **Stone source and weekly quests** — sell coins for source, three new weeklies every game-week
- **Stone hearts** — a second health pool that regenerates out of combat
- **Stone shields** — sneak to raise one; higher tiers hit back harder
- **The Seven Seals** — take on seven curses and seven blessings at once
- **Trail Compass** — spend stone source to locate biomes and landmarks
- **Stone tide** — after you beat the boss, weekend nights can turn into a siege
- **Multiple bosses** — the Stone Totem, the Tower Scion, each a different fight
- **Battle towers** — eight floors of escalating trials
- **Boulder Wasteland** — a new biome hiding relics of an older civilization
- **Localization** — zh-CN / zh-TW / en_US / ru_RU

---

## Getting started

The whole loop comes down to five steps:

1. **Mine** — cobblestone, deepslate, or stone creatures give you stone and stone nuggets.
2. **Compress** — 9 stone become one tier-1 compressed stone, 9 tier-1 become tier-2, and so on up to tier 5; tier 4 and above need the **Stone Crafting Table**.
3. **Upgrade** — turn compressed stone into tools, weapons and armor. The higher the tier, the stronger.
4. **Explore** — head into the Boulder Wasteland, Abandoned Post and Battle Tower for stone marrow, inlaid essence beads and expansion slabs.
5. **Challenge** — gather a Blood Sacrifice Bottle and summon **the Stone Totem**. Beat it and the world remembers you: the Stone Tide begins.

Along the way keep the **Stone Codex** open — it always tells you what to do next.

---

## Gameplay systems

### Items

Items are the bulk of this add-on, and almost all of them are tied to stone.

- **Stone tools and weapons** — axes, pickaxes, shovels, hoes and swords are fully covered and kept up to date with new Minecraft versions; there are also hammers, spears, slingshots and a multi-tool.
- **Stone armor** — crafted from compressed stone of each tier, with stronger protection the higher you go; tier 4 and above are also made in the **Stone Crafting Table**.
- **More food** — stone bread, stone apple, stone carrot, stone melon slice… and the Stone Snickers.
- **More items** — stone nuggets, the Hidden Stone, lava remains, stone marrow, inlaid essence beads, expansion slabs, stone coins, stone shields, the Trail Compass and the Sevenfold Seal Stone.

> **Tip**: tier-5 compressed stone items can no longer burn, so dropping them in lava is not a disaster.

![items](https://s41.ax1x.com/2026/08/30/pnP4g2D.png)
![items](https://s41.ax1x.com/2026/08/30/pnP4frd.png)

### Blocks

Here stone stops being a stepping stone and becomes a real resource.

- **Compressed stone** — five tiers, crafted level by level; the higher tiers go through the Stone Crafting Table.
- **Work stations** — the Stone Crafting Table handles high-tier crafting, the Stone Converter moves compressed stone up and down the tiers, and the Stone Forge modifies gear.
- **Ore** — stone marrow ore and deepslate stone marrow ore, rare underground minerals; Fortune works on them.
- **Mimic Stone Bloom** — a living block planted with the Stone of Rebirth; breaking a mature bloom may drop the Buried Stone.

![blocks](https://s41.ax1x.com/2026/08/29/pnPAMcD.png)

### Inlaid Essence Beads

Socket a gem into gear and the gear gains its affix. **Each gem is restricted to specific slots** — put it in the wrong place and nothing happens. The table below covers only part of the set.

| Gem | Slot | Effect |
| --- | --- | --- |
| Battle Intent | Weapon | Grants Strength to you on hit |
| Blood Loss | Sword | Applies bleeding; Lv3 deals percentage max-health damage |
| Detonate | Sword | Stores 3s of damage, releases it multiplied by level |
| Chain Edge | Sword | Stacks on consecutive hits, max 25; cleared on a miss |
| Daze | Hammer | Stuns the target on hit |
| Charge | Spear | Speed while holding the spear |
| Night Vision | Helmet | Grants night vision |
| Resistance | Armor | Damage reduction; 12 levels total = Resistance V |
| Vitality | Armor | Grants health boost |
| Fire Resistance | Leggings | Grants fire resistance, duration scales with level |
| Bulwark | Armor | Chance to negate damage; Lv1 5%, full 3-piece = 50% |
| Swiftness | Boots | Grants swiftness |
| Reforge | Weapon | Restores durability every 3s, amount = level |
| Plate Mend | Armor | Restores durability every 3s, amount = level |
| Keen | Weapon | Attacks have a chance to critically hit |
| Execute | Sword | Damage doubles against low-health targets |
| Sunder | Axe | Hits pierce armor for extra true damage |
| Sonic | Weapon | At full charge, right-click to fire a Warden shriek |
| Veil | Armor | At full charge, sneaking blinds and slows nearby creatures |

### Stone Codex

The **quest book, achievement list and shop** in one — the newcomer's guide and the backbone of the whole gameplay loop.

- **Chapter quests** — starting from mining and compressing, advancing chapter by chapter into exploration, combat and boss fights; progress is tracked automatically and submitted automatically, rewards are claimed in the book.
- **Achievements** — long-term goals independent of quests; finishing one pops a toast, and rewards are claimed manually.
- **Shop** — spend **stone source** on coins, inlaid essence beads, expansion slabs, Star Stones and other rare goods.
- **Settings** — pick how stone hearts are displayed, in three modes: **UI** (graphic on the action bar), **Chat** (a message whenever the value changes) and **Action bar** (plain text that always occupies the action bar). If the UI flickers or the action bar stays empty, switch to **chat mode**.

> You can also open the Stone Codex with the `/sab` command.

### Stone coins, source and weekly quests

The stone world has an economy of its own:

- **Stone coins** — the basic currency, used to trade with the **Stone Vendor**.
- **Stone source** — a kind of "mana"; earned by selling coins, finishing weeklies and unlocking achievements in the Stone Codex, and the effective route to rare goods.
- **Weekly quests** — three random ones every game-week, with a bonus for clearing all of them.

### Stone hearts and the Stone Tide

**Stone hearts** — a second life bar independent of your health:

- Small boss **Tower Scion** drops stone hearts; eating one grants **2 stone hearts**.
- Stone hearts absorb damage first; out of combat they regenerate slowly after 5 seconds, and hunger does not affect them.
- The display mode can be switched in the Stone Codex settings (UI / chat / action bar).

**Stone Tide** — the world's "thank-you gift" after you beat the boss:

- Unlocked after your first **Stone Totem** kill.
- Every game-week's **weekend nights** have a 30% chance to break out.
- When it breaks out, large numbers of stone creatures spawn around players.
- You **cannot sleep** during a Stone Tide.

### The Sevenfold Seal

Defeating the boss **White-Robed Martyr** drops the **Sevenfold Seal Stone** (one per player). Right-click to use it and you gain seven curses and seven blessings at once.

| Seven curses | Sevenfold blessings |
| --- | --- |
| Petrified | Stone creatures you kill yield stone source |
| Take more damage; stone hearts heal at half rate | Kills grant extra experience |
| Cannot trade with villagers or wandering traders | Weekly completion rewards are doubled |
| Tools and armor wear twice as fast | Keep more experience on death |
| Neutral creatures turn hostile | Immune to the Warden's sonic boom |
| Blinded in the dark | Boss loot effects are doubled |
| Can never sleep | Some items reveal their true power |

### Trail Compass

Crafted at a crafting table. Right-click to open its menu and spend **stone source** to locate a chosen biome or structure:

- **Biomes** — reports exact coordinates and distance.
- **Structures** — runs the vanilla locate; read the result in chat.
- **Cost** — **50 stone source** per use, with a **5-minute** cooldown.

### Mobs

- [Stone Guardian](https://www.mcmod.cn/item/695533.html): a stone creature whose attacks apply Slowness.
- [Stone Archer](https://www.mcmod.cn/item/695532.html): ranged attacker with sandstone and deepslate variants.
- [Stone Vendor](https://www.mcmod.cn/item/698394.html): neutral, trades in stone coins.
- **Stone Golem**: splits into Stone Guardians.
- **Stone Wanderer**, **Bursting Shell**: hostile stone creatures found in the Boulder Wasteland.
- **Wandering Collector**: a roaming trader.
- **Pillage Seeker**: belongs to the illager faction; roams the plains camps and attacks villagers, wandering traders, wandering collectors and you.
- **Sculk Statue**: spawns in the Deep Dark, hides among sculk blocks and summons stone golems when prey comes close.
- **Tower Scion**: mini-boss at the top of a Battle Tower; it has two phases.
- **White-Robed Martyr**: a boss that splits into seven shards and drops the **Sevenfold Seal Stone**.
- **Stone Totem**: the boss — two phases and four forms.

There are also **Mossy Guardian**, **Sandstone Guardian**, **Molten Golem** and **Ancient Stone Guardian** variants; the in-game **Bestiary** records your kills and discoveries.

![mobs](https://s41.ax1x.com/2026/08/30/pnP42xe.png)

### Structures

- **Stone Spawner**: 6 variants across different layers.
- **Abandoned Post**: risky to explore, generous in reward.
- **Pillage Seeker Camp**: pillage seekers camp in the plains.
- **Stone Fortress**: a full-scale stronghold where loot and danger come together.
- **Ancient Stone Altar**: in the Boulder Wasteland; the Sacrificial Dagger is on the upper floor, the Blood Pillar on the lower one.
- **Sculk Altar**: buried in the Deep Dark; this is where the White-Robed Martyr is summoned.
- **Blood Sacrifice Fortress**: an underground fortress whose roof already carries tier-5 compressed stone and an activated Blood Pillar — summon the boss without any sacrifice.
- **Stone Battle Tower**: eight floors, with the Tower Scion guarding the top.

![structures](https://i.imgs.ovh/2026/08/30/f89a426986970139b0ce21e956b78a25.png)

### Boss: the Stone Totem

Two phases, **300 HP each**, regenerating 1 HP per second — the longer it drags on, the worse it gets.

- **Phase 1**: the shell is extremely hard and **only pickaxes deal damage**; it releases shockwaves and summons stone golems.
- **Phase 2**: teleportation unlocks, plus four forms rotating every 15 seconds:
  - **Thornmire**: evoker fangs, poison shockwave, mossy guardian summons.
  - **Warfrenzy**: quad fireballs and molten golem summons; in its last 3 seconds it roars, hitting everything within 8 blocks with rapid damage and knockback.
  - **Blight**: blindness, more sandstone guardians, attacks that cause hunger.
  - **Endmost**: dragon's breath fireballs and greatly enhanced teleportation.

**Summoning**: take the **Sacrificial Dagger** from the altar's upper floor → a glass bottle plus the dagger costs you health and yields a **Blood Vial** → craft a **False Blood Vessel** → brew it with a **Stone Heart** into a **Blood Sacrifice Bottle** → right-click a **Blood Pillar** to activate and mine it → place two **tier-5 compressed stone** blocks with the activated pillar on top, the same way you build a snow golem.

> Not in the mood for a ritual? Head to the **Blood Sacrifice Fortress** — the altar there is already built.

### Biome: Boulder Wasteland

The surface is made of cobblestone. This is where the **Ancient Stone Altar** is, and where stone marrow ore is richest — gathering the materials to summon the boss usually means spending a while here.

---

## Installation

1. Download the latest release from [Releases](https://github.com/CTNStudio/StoneAdventure/releases).
2. Double-click the file to import, or use Settings → Storage → Import in game.
3. Create a world and enable **both** the behavior pack and the resource pack in world settings.
4. Make sure you are on **1.26.60 or newer**, otherwise the behavior pack will fail to load.

---

## Repository layout

| Path | Contents |
| --- | --- |
| `StoneAdventure(BP)/` | Behavior pack: items, blocks, entities, recipes, loot tables, quests, scripts |
| `StoneAdventure(RP)/` | Resource pack: textures, models, sounds, fonts, localization |
| `.github/` | Issue templates, PR template and collaboration config |
| `changelog.md` | Release notes |
| `LICENSE` | BSD-3-Clause license for the code |

---

## Download

- **GitHub Releases**: [download](https://github.com/CTNStudio/StoneAdventure/releases)
- **KLPBBS thread**: [original post](https://klpbbs.com/thread-28013-1-1.html)
- **MCMod**: [download page](https://www.mcmod.cn/download/30320.html)
- **Mirror**: [backup link](https://files.ctnstudios.top/down.php/9289ecb5bc768514537465a6041bdfc7)

---

## Feedback and questions

**Please use Issues first** — reports in chat groups tend to get buried, and Issues keep things trackable.

| I want to... | Go to |
| --- | --- |
| Report a bug (crash, wrong numbers, unexpected behavior) | [New bug report](https://github.com/CTNStudio/StoneAdventure/issues/new?template=bug_report.yml) |
| Suggest a feature or balance change | [New feature request](https://github.com/CTNStudio/StoneAdventure/issues/new?template=feature_request.yml) |
| Discuss a change before opening a PR | [New discussion issue](https://github.com/CTNStudio/StoneAdventure/issues/new) |
| Gameplay help, multiplayer, chat | [QQ group 860577116](https://qm.qq.com/q/GikRP6ZZio) |
| Survey-style feedback | [Tencent Docs form](https://docs.qq.com/form/page/DZXRZakpEUGFUR1R5) |
| Security or licensing issues | Contact us via the [CTN STUDIO site](https://www.ctnstudios.top/) |

Search existing issues before opening a new one, and keep one topic per issue.

---

## Contributing

Pull requests are welcome. To save back-and-forth, read the [PR template](.github/pull_request_template.md) first and state:

1. **What changed** — the related issue number or feature;
2. **How you verified it** — which game version and what steps;
3. **Whether art assets are involved** — textures and models are vetted by the studio artists, so unapproved texture changes may not be merged.

Match the existing code style, and update all four language files (`zh_CN`, `zh_TW`, `en_US`, `ru_RU`) together with any text change.

---

## Packaging

Clone or download this repository, compress `StoneAdventure(BP)` and `StoneAdventure(RP)` into a `.zip` archive, then change the file extension to `.mcaddon`

---

## Changelog

See [changelog.md](changelog.md) for the full version history.

---

## License

Different parts of this project are licensed differently:

| Content | License | Notes |
| --- | --- | --- |
| **Code** (scripts, pack logic) | [BSD-3-Clause](LICENSE) | Modification and redistribution allowed with the copyright notice retained |
| **Art assets** (textures, models, sounds, fonts, icons) | © CTN STUDIO, **all rights reserved** | No extraction, redistribution or commercial use without written permission |
| **NetEase edition** (Stone Craft authorized / lite versions) | **Not covered by this license** | Licensed through NetEase; rights and limits follow NetEase's terms |
| **Third-party components** | Their own licenses | See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) |

In short: **take the code, not the art.**

---

## Credits

**CTN STUDIO**

- NewBee: original author / code / design / art
- 方漓猫: code / design
- 流然LR: design
- 星零大队长: lead artist
- KuLou_D: art
- 是亚克力: art
- Goldencat: art
- 小史龙吖Slime_Dragon: art
- 哈基尽: code / design
- Stone_Nugget: English localization
- Призмарин: Russian localization

**Past members**

- 流然: English localization
- 初雪·冰: art
- 一护次叶 (left the studio): art

**Outside contributors**

- 涵AH: art
- JD: code support
- simple-mq: code contributor
- 星云: code contributor

### Thanks (in no particular order)

- simple-mq: technical support and sponsorship
- 星零大队长: some textures
- 方漓猫: maintenance
- 星云本云: some features
- StoneNugget: English translation
- MingxuanMC, 爱发电用户_VBTH: sponsorship
- 初汐HoPE: CustomAchievement component
- 虚月之主: Vibrant Visuals texture support

---

## Links

- [Hidden Years²: Gavannir at the Edge of the Sky](https://klpbbs.com/thread-85797-1-1.html)
- [Bee's Night Vision](https://klpbbs.com/thread-172833-1-1.html)
- [Stone Craft JE port](https://klpbbs.com/thread-164580-1-2.html)
- [MCMod · Stone Adventure](https://www.mcmod.cn/class/30320.html)
- [Official wiki](https://www.ctnstudios.top/wiki/works/mods/stone-adventure/)
