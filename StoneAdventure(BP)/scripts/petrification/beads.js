import {
  EntityComponentTypes,
  EquipmentSlot
} from "@minecraft/server";

// 和锻造系统共用同一套键：珠子在石头锻造台镶嵌时写的就是这两个属性
const UNPETRIFIED_KEY = "stonecraft:unpetrified_level";
const PETRIFICATION_KEY = "stonecraft:petrification_level";

function equippable(player) {
  return player.getComponent(EntityComponentTypes.Equippable);
}

function levelOf(item, key) {
  if (!item) return 0;
  try {
    const value = item.getDynamicProperty(key);
    return typeof value === "number" ? value : 0;
  } catch {
    return 0;
  }
}

//四件护甲里最高的不石等级。
export function unpetrifiedLevel(player) {
  const equip = equippable(player);
  if (!equip) return 0;
  let best = 0;
  for (const slot of [EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet]) {
    const level = levelOf(equip.getEquipment(slot), UNPETRIFIED_KEY);
    if (level > best) best = level;
  }
  return best;
}

//不石等级对石化累积间隔的倍率：1/2/3 级分别为 ×2/×4/×8
export function unpetrifiedSlowFactor(level) {
  return 2 ** Math.min(Math.max(level, 0), 3);
}

//主手武器上的石化等级，1/2/3 对应命中后 1%/20%/50% 的下限。
export function weaponPetrificationLevel(player) {
  const equip = equippable(player);
  if (!equip) return 0;
  return levelOf(equip.getEquipment(EquipmentSlot.Mainhand), PETRIFICATION_KEY);
}
