//底层工具库与数据定义中心
import {
    EquipmentSlot,
    EntityComponentTypes,
    ItemStack,
} from "@minecraft/server";
import InventoryUtil from "../lib/StoneAPI/InventoryUtil.js";

export const ATTRIBUTE_DEFS = [
    {
        id: "wither",
        key: "stonecraft:wither_level",
        playerKey: "stonecraft:wither",
        loreKey: "stonecraft.attribute.wither",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "blindness",
        key: "stonecraft:blindness_level",
        playerKey: "stonecraft:blindness",
        loreKey: "stonecraft.attribute.blindness",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "regeneration",
        key: "stonecraft:regeneration_level",
        playerKey: "stonecraft:regeneration",
        loreKey: "stonecraft.attribute.regeneration",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "cleansing",
        key: "stonecraft:cleansing_level",
        playerKey: "stonecraft:cleansing",
        loreKey: "stonecraft.attribute.cleansing",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "stun",
        key: "stonecraft:stun_level",
        playerKey: "stonecraft:stun",
        loreKey: "stonecraft.attribute.stun",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "battle_fury",
        key: "stonecraft:battle_fury_level",
        playerKey: "stonecraft:battle_fury",
        loreKey: "stonecraft.attribute.battle_fury",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "concuss",
        key: "stonecraft:concuss_level",
        playerKey: "stonecraft:concuss",
        loreKey: "stonecraft.attribute.concuss",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "resistance",
        key: "stonecraft:resistance_level",
        playerKey: "stonecraft:resistance",
        loreKey: "stonecraft.attribute.resistance",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "health_boost",
        key: "stonecraft:health_boost_level",
        playerKey: "stonecraft:health_boost",
        loreKey: "stonecraft.attribute.health_boost",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "night_vision",
        key: "stonecraft:night_vision_level",
        playerKey: "stonecraft:night_vision",
        loreKey: "stonecraft.attribute.night_vision",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "fire_resistance",
        key: "stonecraft:fire_resistance_level",
        playerKey: "stonecraft:fire_resistance",
        loreKey: "stonecraft.attribute.fire_resistance",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "bleeding",
        key: "stonecraft:bleeding_level",
        playerKey: "stonecraft:bleeding",
        loreKey: "stonecraft.attribute.bleeding",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "dash",
        key: "stonecraft:dash_level",
        playerKey: "stonecraft:dash",
        loreKey: "stonecraft.attribute.dash",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "bulwark",
        key: "stonecraft:bulwark_level",
        playerKey: "stonecraft:bulwark",
        loreKey: "stonecraft.attribute.bulwark",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "accumulate",
        key: "stonecraft:accumulate_level",
        playerKey: "stonecraft:accumulate",
        loreKey: "stonecraft.attribute.accumulate",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "combo",
        key: "stonecraft:combo_level",
        playerKey: "stonecraft:combo",
        loreKey: "stonecraft.attribute.combo",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        id: "speed",
        key: "stonecraft:speed_level",
        playerKey: "stonecraft:speed",
        loreKey: "stonecraft.attribute.speed",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        //回锋：武器通用，装备自身每 5 秒回复耐久
        id: "return_blade",
        key: "stonecraft:return_blade_level",
        playerKey: "stonecraft:return_blade",
        loreKey: "stonecraft.attribute.return_blade",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        //凝甲：护甲通用，装备自身每 5 秒回复耐久
        id: "coagulate_armor",
        key: "stonecraft:coagulate_armor_level",
        playerKey: "stonecraft:coagulate_armor",
        loreKey: "stonecraft.attribute.coagulate_armor",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge",
    },
    {
        //锐利：武器通用，提升暴击率，暴击造成 1.5 倍伤害
        id: "keen",
        key: "stonecraft:keen_level",
        playerKey: "stonecraft:keen",
        loreKey: "stonecraft.attribute.keen",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge"
    },
    {
        //处决：仅剑，目标低血量时伤害翻倍
        id: "execute",
        key: "stonecraft:execute_level",
        playerKey: "stonecraft:execute",
        loreKey: "stonecraft.attribute.execute",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge"
    },
    {
        //破甲：仅斧，命中额外造成无视护甲的固定伤害
        id: "sunder",
        key: "stonecraft:sunder_level",
        playerKey: "stonecraft:sunder",
        loreKey: "stonecraft.attribute.sunder",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge"
    },
    {
        //尖啸：仅剑，蓄能后右键发射监守者尖啸
        id: "sonic",
        key: "stonecraft:sonic_level",
        playerKey: "stonecraft:sonic",
        loreKey: "stonecraft.attribute.sonic",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge"
    },
    {
        //幽暗：仅胸甲，蓄能后潜行三秒使周围生物陷入黑暗与迟缓
        id: "veil",
        key: "stonecraft:veil_level",
        playerKey: "stonecraft:veil",
        loreKey: "stonecraft.attribute.veil",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge"
    },
    {
        //盾反：仅盾牌，格挡瞬间眩晕攻击者并强化下一次攻击
        id: "parry",
        key: "stonecraft:parry_level",
        playerKey: "stonecraft:parry",
        loreKey: "stonecraft.attribute.parry",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge"
    },
    {
        //不石：仅护甲，免疫石化；石化超过 50% 时只暂停增长并掉耐久
        id: "unpetrified",
        key: "stonecraft:unpetrified_level",
        playerKey: "stonecraft:unpetrified",
        loreKey: "stonecraft.attribute.unpetrified",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge"
    },
    {
        //石化：仅武器，命中把目标的石化值抬到下限
        id: "petrification",
        key: "stonecraft:petrification_level",
        playerKey: "stonecraft:petrification",
        loreKey: "stonecraft.attribute.petrification",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge"
    },
    {
        //碎岩：武器通用，对石头生物造成更高伤害
        id: "stonebane",
        key: "stonecraft:stonebane_level",
        playerKey: "stonecraft:stonebane",
        loreKey: "stonecraft.attribute.stonebane",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge"
    },
    {
        //凝视：仅剑，右键召唤千目悬空
        id: "gaze",
        key: "stonecraft:gaze_level",
        playerKey: "stonecraft:gaze",
        loreKey: "stonecraft.attribute.gaze",
        beadTagPrefix: "inlaid_essence_bead",
        materialTagPrefix: "forge"
    }];

export function extractTagSuffix(tag, prefix) {
    if (typeof tag !== "string") return "";
    const base = `${prefix}_`;
    if (!tag.startsWith(base)) return "";
    return tag.slice(base.length);
}

export function getMainHandItem(player) {
    return InventoryUtil.getMainHandItem(player);
}

export function setMainHandItem(player, item) {
    return InventoryUtil.setMainHandItem(player, item);
}

export function giveItem(player, item) {
    return InventoryUtil.giveItem(player, item);
}

export function pushLore(text, item) {
    if (!item) return item;
    try {
        const lore = item.getLore?.() ?? [];
        lore.push(text);
        item.setLore(lore);
    } catch {
    }
    return item;
}

export function getOrZero(target, key, defaultValue = 0) {
    try {
        const value = target?.getDynamicProperty?.(key);
        if (typeof value === "number" && Number.isFinite(value)) return value;
        if (typeof value === "boolean") return value ? 1 : 0;
        if (typeof value === "string" && value !== "") {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : defaultValue;
        }
        if (value === undefined || value === null) return defaultValue;
        return defaultValue;
    } catch {
        return defaultValue;
    }
}

export function getAttributeLevel(item, def) {
    if (!item || !def) return 0;
    const level = getOrZero(item, def.key, 0);
    if (level > 0) return level;
    return getOrZero(item, def.playerKey, 0);
}

export function setOrClearDynamicProperty(target, key, value) {
    try {
        if (value === undefined || value === null || value === "") {
            target.setDynamicProperty(key, undefined);
        } else {
            target.setDynamicProperty(key, value);
        }
        return true;
    } catch {
        return false;
    }
}

export function createItem(typeId, amount = 1) {
    try {
        return new ItemStack(typeId, amount);
    } catch {
        return undefined;
    }
}
