import { world, EquipmentSlot, EntityComponentTypes, ItemComponentTypes } from "@minecraft/server";

const BOW_ID = "stonecraft:stone_bow";
const ARROW_ID = "stonecraft:stone_arrow";
const INFINITY_ARROW_TAG = "stonecraft:infinity_arrow"; // 无限弓射出的箭：落地后不再回收

function markArrow(arrow, shooter) {
  const bow = shooter?.getComponent(EntityComponentTypes.Equippable)?.getEquipment(EquipmentSlot.Mainhand);
  const infinity = bow?.getComponent(ItemComponentTypes.Enchantable)?.getEnchantment("infinity");
  if (arrow.typeId !== ARROW_ID || bow?.typeId !== BOW_ID || !infinity) return;
  arrow.addTag(INFINITY_ARROW_TAG);
}

world.afterEvents.entitySpawn.subscribe(({ entity }) => {
  if (entity.typeId !== ARROW_ID) return;
  const owner = entity.getComponent("minecraft:projectile")?.owner;
  if (owner) markArrow(entity, owner);
});

function onArrowHit({ projectile, source }) {
  if (!projectile?.typeId.includes("arrow")) return;
  markArrow(projectile, source);
}

world.afterEvents.projectileHitBlock.subscribe(onArrowHit);
world.afterEvents.projectileHitEntity.subscribe(onArrowHit);
