import { EquipmentSlot, world, system } from "@minecraft/server";
import { WARD_TOTEM_ID } from "./ids.js";
import { grantWard, setPercent } from "./petrify.js";

const DURABILITY_COST = 100;
const WARD_TICKS = 12000;

function heldTotem(equippable) {
  if (!equippable) return undefined;
  for (const slot of [EquipmentSlot.Mainhand, EquipmentSlot.Offhand]) {
    const item = equippable.getEquipment(slot);
    if (item?.typeId === WARD_TOTEM_ID) return { slot, item };
  }
  return undefined;
}

export function initTotem() {
  world.afterEvents.itemUse.subscribe((event) => {
    if (event.itemStack?.typeId !== WARD_TOTEM_ID) return;

    const player = event.source;
    const equippable = player.getComponent("minecraft:equippable");
    const held = heldTotem(equippable);
    if (!held) return;
    system.run(() => {player.playSound('random.totem');}); //啥子大肥鱼忘记添加声音了
    const durability = held.item.getComponent("minecraft:durability");
    // 创造模式不扣耐久
    const cost = String(player.getGameMode()).toLowerCase() === "creative" ? 0 : DURABILITY_COST;
    if (!durability || durability.damage + cost > durability.maxDurability) return;

    grantWard(player, WARD_TICKS);
    setPercent(player, 0);

    if (cost > 0) {
      durability.damage += cost;
      equippable.setEquipment(held.slot, durability.damage >= durability.maxDurability ? undefined : held.item);
    }

    player.playSound("item.totem.use");
    player.sendMessage({ translate: "stonecraft.petrify.ward.on" });
    player.dimension.spawnParticle("minecraft:totem_particle", {
      x: player.location.x,
      y: player.location.y + 1,
      z: player.location.z
    });
  });
}
