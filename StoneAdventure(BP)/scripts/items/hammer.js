import {
    world,
    system,
    GameMode,
    EntityEquippableComponent,
    EquipmentSlot
} from "@minecraft/server";

const HAMMER_TAG = "stonecraft:is_hammer";
const RADIUS = 1; // 以被挖方块为中心，3x3x3 共 27 格

// 不参与范围挖掘的方块：不可破坏方块 + 自带脚本状态的方块（直接抹掉会丢数据）
const SKIPPED_BLOCKS = new Set([
    "minecraft:bedrock",
    "minecraft:barrier",
    "minecraft:command_block",
    "minecraft:repeating_command_block",
    "minecraft:chain_command_block",
    "minecraft:structure_block",
    "minecraft:structure_void",
    "minecraft:jigsaw",
    "minecraft:end_portal_frame",
    "minecraft:end_portal",
    "minecraft:end_gateway",
    "minecraft:nether_portal",
    "minecraft:reinforced_deepslate",
    "minecraft:light_block",
    "minecraft:deny",
    "minecraft:allow",
    "minecraft:border_block",
    "stonecraft:stone_convert_table",
    "stonecraft:essence_crystal",
    "stonecraft:stone_smithing_table"
]);

function isHammer(item) {
    if (!item) return false;
    try {
        return item.hasTag(HAMMER_TAG);
    } catch {
        return false;
    }
}

function getHeldHammer(player) {
    try {
        const equippable = player.getComponent(EntityEquippableComponent.componentId);
        const item = equippable?.getEquipment(EquipmentSlot.Mainhand);
        return isHammer(item) ? item : undefined;
    } catch {
        return undefined;
    }
}

function canBreak(block) {
    if (!block || block.isAir || block.isLiquid) return false;
    return !SKIPPED_BLOCKS.has(block.typeId);
}

function breakBlock(dimension, block, player) {
    if (!canBreak(block)) return;

    const location = block.location;
    const center = { x: location.x + 0.5, y: location.y + 0.5, z: location.z + 0.5 };

    let drop;
    try {
        drop = block.getItemStack(1, true);
    } catch {
        drop = undefined;
    }

    block.setType("minecraft:air");

    if (drop && player.getGameMode() !== GameMode.Creative) {
        dimension.spawnItem(drop, center);
    }
}

world.beforeEvents.playerBreakBlock.subscribe((event) => {
    const { player, block, itemStack } = event;
    if (!player || !block || !player.isSneaking) return;
    if (!isHammer(itemStack) && !getHeldHammer(player)) return;

    const dimension = block.dimension;
    const origin = { x: block.location.x, y: block.location.y, z: block.location.z };

    // beforeEvent 里不能改方块，延后一 tick 再处理周围的 26 格（中心格已由原版破坏）
    system.run(() => {
        if (!player.isValid) return;

        for (let dx = -RADIUS; dx <= RADIUS; dx++) {
            for (let dy = -RADIUS; dy <= RADIUS; dy++) {
                for (let dz = -RADIUS; dz <= RADIUS; dz++) {
                    if (dx === 0 && dy === 0 && dz === 0) continue;

                    const target = dimension.getBlock({
                        x: origin.x + dx,
                        y: origin.y + dy,
                        z: origin.z + dz
                    });
                    if (target) breakBlock(dimension, target, player);
                }
            }
        }
    });
});
