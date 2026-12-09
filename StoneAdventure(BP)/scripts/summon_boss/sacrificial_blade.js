//血祭自己
import { world, ItemStack } from "@minecraft/server";
import InventoryUtil from "../lib/StoneAPI/InventoryUtil.js";

const BLADE_ID = "stonecraft:sacrificial_blade";
const BOTTLE_ID = "minecraft:glass_bottle";
const BLOOD_ID = "stonecraft:blood_bottle";

function findItemSlot(player, itemId) {
    const container = player.getComponent("minecraft:inventory").container;
    if (!container) return -1;
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item && item.typeId === itemId) {
            return i;
        }
    }
    return -1;
}

world.afterEvents.itemUse.subscribe((event) => {
    const { source, itemStack } = event;
    if (source?.typeId !== "minecraft:player" || itemStack?.typeId !== BLADE_ID) return;

    const handSlot = InventoryUtil.resolveUsedSlot(source, BLADE_ID);
    if (!handSlot) return;

    const bottleSlot = findItemSlot(source, BOTTLE_ID);
    if (bottleSlot === -1) return;

    // 先占位再扣瓶，避免副手放不下血瓶时把瓶子吞了
    if (!InventoryUtil.setHandItem(source, handSlot, new ItemStack(BLOOD_ID, 1))) return;

    const container = source.getComponent("minecraft:inventory").container;
    const bottle = container.getItem(bottleSlot);
    if (bottle.amount > 1) {
        bottle.amount -= 1;
        container.setItem(bottleSlot, bottle);
    } else {
        container.setItem(bottleSlot, undefined);
    }

    source.applyDamage(10);
    source.playSound("random.break");
    source.playSound("stonecraft.poured_into_the_bottle");
});
