import {
    world,
    system,
    ItemStack,
    GameMode,
    EntityEquippableComponent,
    EquipmentSlot
} from "@minecraft/server";
import { damageItem } from "./durability.js";

const HAMMER_TAG = "stonecraft:is_hammer";
const RADIUS = 1; // 以被挖方块为中心，3x3x3 共 27 格

// 与锤子自身 minecraft:digger 的判定保持一致：只挖镐类可挖方块
const PICKAXE_BLOCK_TAGS = [
    "minecraft:is_pickaxe_item_destructible",
    "stone",
    "metal",
    "stone_pick_diggable",
    "iron_pick_diggable"
];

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

function getMainhand(player) {
    try {
        const equippable = player.getComponent(EntityEquippableComponent.componentId);
        return equippable?.getEquipment(EquipmentSlot.Mainhand);
    } catch {
        return undefined;
    }
}

function isPickaxeBlock(block) {
    try {
        const tags = block.permutation.getTags();
        return PICKAXE_BLOCK_TAGS.some((tag) => tags.includes(tag));
    } catch {
        return false;
    }
}

function canBreak(block) {
    if (!block || block.isAir || block.isLiquid) return false;
    if (SKIPPED_BLOCKS.has(block.typeId)) return false;
    return isPickaxeBlock(block);
}

function spawnDrop(dimension, block, itemStack) {
    if (!itemStack) return;
    const location = block.location;
    dimension.spawnItem(itemStack, {
        x: location.x + 0.5,
        y: location.y + 0.5,
        z: location.z + 0.5
    });
}

function getSelfDrop(block) {
    try {
        return block.getItemStack(1, true) ?? new ItemStack(block.typeId, 1);
    } catch {
        return new ItemStack(block.typeId, 1);
    }
}

// 用原版 /loot 的 mine 来源结算方块自己的战利品表：以玩家主手锤子为工具上下文，
// 模组方块战利品表里的 match_tool 条件、附魔加成都由原版处理；方块没有战利品表时命令会失败
function spawnLootFromTable(dimension, block, player) {
    const { x, y, z } = block.location;
    try {
        dimension.runCommand(
            `execute as "${player.name}" run loot spawn ${x} ${y} ${z} mine ${x} ${y} ${z} mainhand`
        );
        return true;
    } catch {
        return false;
    }
}

function destroyVanillaBlock(dimension, block) {
    const { x, y, z } = block.location;
    try {
        dimension.runCommand(`setblock ${x} ${y} ${z} minecraft:air destroy`);
        return true;
    } catch {
        return false;
    }
}

function breakBlock(dimension, block, player, creative) {
    if (!canBreak(block)) return false;

    if (!creative) {
        if (spawnLootFromTable(dimension, block, player)) {
            block.setType("minecraft:air");
            return true;
        }

        // 战利品表结算失败：原版方块退回 destroy，模组方块（无战利品表）退回掉自身
        if (block.typeId.startsWith("minecraft:") && destroyVanillaBlock(dimension, block)) {
            return true;
        }
        spawnDrop(dimension, block, getSelfDrop(block));
    }

    block.setType("minecraft:air");
    return true;
}

world.beforeEvents.playerBreakBlock.subscribe((event) => {
    const { player, block, itemStack } = event;
    if (!player || !block || !player.isSneaking) return;
    if (!isHammer(itemStack) && !isHammer(getMainhand(player))) return;

    const dimension = block.dimension;
    const origin = { x: block.location.x, y: block.location.y, z: block.location.z };

    // beforeEvent 里不能改方块，延后一 tick 再处理周围的 26 格（中心格已由原版破坏）
    system.run(() => {
        if (!player.isValid) return;

        const hammer = getMainhand(player);
        if (!isHammer(hammer)) return;

        const creative = player.getGameMode() === GameMode.Creative;
        let extraBroken = 0;

        for (let dx = -RADIUS; dx <= RADIUS; dx++) {
            for (let dy = -RADIUS; dy <= RADIUS; dy++) {
                for (let dz = -RADIUS; dz <= RADIUS; dz++) {
                    if (dx === 0 && dy === 0 && dz === 0) continue;

                    const target = dimension.getBlock({
                        x: origin.x + dx,
                        y: origin.y + dy,
                        z: origin.z + dz
                    });
                    if (target && breakBlock(dimension, target, player, creative)) extraBroken++;
                }
            }
        }

        // 额外挖掉的方块按 1 点/块扣耐久（创造模式由 damageItem 内部跳过）
        if (extraBroken > 0) damageItem(player, hammer, extraBroken);
    });
});
