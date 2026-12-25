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

// 模组镐类方块（231 个）里只有这三种矿石不是掉自身；按战利品表规则：需钻石/下界合金级，且吃时运
const ESSENCE_ORE_DROP = "stonecraft:raw_stone_essence";
const ESSENCE_ORE_IDS = new Set([
    "stonecraft:stone_essence_ore",
    "stonecraft:cobblestone_essence_ore",
    "stonecraft:deepslate_stone_essence_ore"
]);
const ESSENCE_ORE_TIER_TAGS = ["minecraft:diamond_tier", "minecraft:netherite_tier"];

// 矿石战利品表里的时运池：时运等级 -> [额外数量, 权重]
const FORTUNE_POOLS = {
    1: [[1, 33], [0, 67]],
    2: [[1, 25], [2, 25], [0, 50]],
    3: [[1, 20], [2, 20], [3, 20], [0, 40]]
};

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

function getItemTags(item) {
    try {
        return item.getTags();
    } catch {
        return [];
    }
}

function getFortuneLevel(item) {
    try {
        const enchantable = item.getComponent("minecraft:enchantable");
        return enchantable?.getEnchantment("fortune")?.level ?? 0;
    } catch {
        return 0;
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

function rollFortuneBonus(level) {
    const pool = FORTUNE_POOLS[level];
    if (!pool) return 0;
    const total = pool.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = Math.random() * total;
    for (const [amount, weight] of pool) {
        roll -= weight;
        if (roll < 0) return amount;
    }
    return 0;
}

function getModdedDrop(block, hammer) {
    if (ESSENCE_ORE_IDS.has(block.typeId)) {
        const tags = getItemTags(hammer);
        if (!ESSENCE_ORE_TIER_TAGS.some((tag) => tags.includes(tag))) return undefined;
        const count = 1 + rollFortuneBonus(getFortuneLevel(hammer));
        return new ItemStack(ESSENCE_ORE_DROP, count);
    }

    // 其余模组镐类方块均掉自身（与原版战利品表一致）
    try {
        return block.getItemStack(1, true) ?? new ItemStack(block.typeId, 1);
    } catch {
        return new ItemStack(block.typeId, 1);
    }
}

function breakBlock(dimension, block, player, hammer, creative) {
    if (!canBreak(block)) return false;

    if (block.typeId.startsWith("stonecraft:")) {
        // 模组方块战利品表带 match_tool 条件，setblock destroy 没有工具上下文触发不了，这里按表结算
        if (!creative) spawnDrop(dimension, block, getModdedDrop(block, hammer));
        block.setType("minecraft:air");
        return true;
    }

    // 原版方块交给 destroy 模式按战利品表掉落（石头掉圆石）
    const { x, y, z } = block.location;
    try {
        dimension.runCommand(`setblock ${x} ${y} ${z} minecraft:air ${creative ? "replace" : "destroy"}`);
    } catch {
        block.setType("minecraft:air");
    }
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
                    if (target && breakBlock(dimension, target, player, hammer, creative)) extraBroken++;
                }
            }
        }

        // 额外挖掉的方块按 1 点/块扣耐久（创造模式由 damageItem 内部跳过）
        if (extraBroken > 0) damageItem(player, hammer, extraBroken);
    });
});
