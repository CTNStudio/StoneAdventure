
//保证顺序正确以免伤害判定出错
//盾牌的耐久损耗要按攻击来源的原始伤害算，必须先于护甲/韧性等修正伤害的监听注册
import "./items/stone_shield.js";
import "./lib/XueYuesArmorToughness/player.js";
import "./stone_heart/stone_heart_core.js";

import "./quests/quests_core.js";
import "./quests/quests_ui.js";
import { displayMessage } from "./messageManager.js";
import "./items/food.js";
import "./items/durability.js";
import "./items/attack_durability.js";
import { initItemLock } from "./items/item_lock.js";
import "./entities/entities_effect.js";
import "./blocks/ore_blocks.js";
import "./blocks/compressed_walls.js";
import "./blocks/compressed_slabs.js";
import "./items/stone_nugget.js";
import "./items/tools_use.js";
import "./items/stone_bow.js";
import "./custom_crop.js";
import "./custom_command.js";
import "./items/items_lore.js";
import "./items/sculk_veined_cross.js";
import "./items/stone_curse_blunderbuss.js";
import "./items/abyss_eye_throw.js";
import "./items/hammer.js";
import "./doll.js";
import "./stone_point.js";
import "./shop/shop.js";
import "./stone_tide/stone_tide.js";
import "./summon_boss/boss_structure_spawner.js";
import "./summon_boss/blood_offering_vial.js";
import "./summon_boss/sacrificial_blade.js";
import "./summon_boss/petrified_husk.js";
import './entities/ancient_stone_totem.js';
import './entities/spire_remnant.js';
import './entities/pale_martyr.js';
import './entities/stone_vagabond.js';
import './entities/abyss_eye.js';
import './entities/abyss_beast.js';
import './entities/abyss_worm.js';
import "./entities/stone_family_hurt.js";
import "./stone_heart/stone_heart_eat.js";
import "./stone_heart/stone_heart_feedback.js";
import "./forge/forge_core.js";
import { initPlayerAttributes } from "./forge/player_attributes.js";
import { initWeaponEffects } from "./forge/weapon_effects.js";
import { initSpearEffects } from "./forge/special_effects/spear_effects.js";
import { initComboEffects } from "./forge/special_effects/combo_effects.js";
import { initDurabilityEffects } from "./forge/special_effects/durability_effects.js";
import { initDamageEffects } from "./forge/special_effects/damage_effects.js";
import { initChargeAbilities } from "./forge/special_effects/charge_abilities.js";
import { initParryEffects } from "./forge/special_effects/parry_effects.js";
import { initGazeBead } from "./forge/special_effects/gaze.js";
import "./furnace/index.js";
import "./essence_crystal/index.js";
import "./seven_curses/index.js";
import "./seven_curses/curse.js";
import "./seven_curses/uncurses.js";
import "./seven_curses/bless.js";
import "./seven_curses/bind.js";
import "./seven_curses/commands.js";
import "./locator/index.js";
import { initPetrification } from "./petrification/index.js";
import "./entities/warden_ieb.js";
import { world } from "@minecraft/server";
//我嘞个超长导入啊

initPlayerAttributes();
initWeaponEffects();
initSpearEffects();
initComboEffects();
initDurabilityEffects();
initDamageEffects();
initChargeAbilities();
initParryEffects();
initGazeBead();
initItemLock();
initPetrification();
world.afterEvents.playerSpawn.subscribe((eventData) => {
    if (!eventData.initialSpawn) return;
    const player = eventData.player;
    const rawMessage = {
        rawtext: [
            { translate: "stonecraft.welcome.message" },
            { text: " " },
            { text: player.name }
        ]
    };
    displayMessage(player, rawMessage);
});
