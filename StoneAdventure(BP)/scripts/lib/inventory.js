import { EntityComponentTypes, EquipmentSlot, ItemStack } from "@minecraft/server";

export function containerOf(player) {
    return player.getComponent(EntityComponentTypes.Inventory).container;
}

export function mainHandOf(player) {
    const equippable = player.getComponent(EntityComponentTypes.Equippable);
    return equippable?.getEquipment(EquipmentSlot.Mainhand);
}

export function countItem(container, typeId) {
    let total = 0;
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item?.typeId === typeId) total += item.amount;
    }
    return total;
}

export function takeItem(container, typeId, amount) {
    let left = amount;
    for (let i = 0; i < container.size && left > 0; i++) {
        const item = container.getItem(i);
        if (item?.typeId !== typeId) continue;
        const used = Math.min(item.amount, left);
        left -= used;
        if (item.amount === used) {
            container.setItem(i, undefined);
        } else {
            item.amount -= used;
            container.setItem(i, item);
        }
    }
    return left === 0;
}

export function giveItem(player, typeId, amount) {
    const container = containerOf(player);
    let left = amount;
    while (left > 0) {
        const stack = Math.min(left, 64);   // 单堆上限
        const rest = container.addItem(new ItemStack(typeId, stack));
        left -= stack;
        if (rest) player.dimension.spawnItem(rest, player.location);
    }
}
