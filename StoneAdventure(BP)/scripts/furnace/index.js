import { system, world } from "@minecraft/server";
import { CONVERT_TABLE, QUEUE_LIMIT, RECIPES } from "./furnace_config.js";
import { detectStructure } from "./furnace_structure.js";
import { readState, writeState, clearState } from "./furnace_state.js";
import { keyOf, register, unregisterKey, startTicker } from "./furnace_registry.js";
import { showFurnace } from "./furnace_ui.js";
import { notify } from "../lib/notify.js";
import { throttled } from "../lib/throttle.js";
import { getStonePoint, setStonePoint } from "../stone_point.js";
import { giveItem } from "../lib/inventory.js";
import InventoryUtil from "../lib/StoneAPI/InventoryUtil.js";

const FILL_MAP = {
    "stonecraft:lv3stone": 0,
    "stonecraft:lv4stone": 1
};

const MARROW_ITEM = "stonecraft:stone_essence";

function hasContent(s) {
    return s.queue.length > 0 || s.energy > 0 || s.marrow > 0 || Object.keys(s.output).length > 0;
}

function settle(player, s) {
    for (const task of s.queue) giveItem(player, RECIPES[task.r].input, 1);
    if (s.marrow > 0) giveItem(player, MARROW_ITEM, s.marrow);
    if (s.energy > 0) setStonePoint(player, getStonePoint(player) + s.energy);
    for (const id of Object.keys(s.output)) {
        if (s.output[id] > 0) giveItem(player, id, s.output[id]);
    }
}

function fillStone(player, key, recipeIndex, all, held, slot) {
    if (!held || held.typeId !== RECIPES[recipeIndex].input || !slot) return;

    const s = readState(key);
    const room = QUEUE_LIMIT - s.queue.length;
    if (room <= 0) {
        notify(player, "stonecraft.furnace.full");
        return;
    }

    const count = Math.min(all ? held.amount : 1, room);
    if (!InventoryUtil.consumeHandItem(player, slot, held.typeId, count)) return;

    for (let i = 0; i < count; i++) {
        s.queue.push({ r: recipeIndex, s: s.seq });
        s.seq += 1;
    }
    s.owner = player.id;
    writeState(key, s);
    notify(player, "stonecraft.furnace.queued", [String(count)]);
}

function fillMarrow(player, key, all, held, slot) {
    if (!held || held.typeId !== MARROW_ITEM || !slot) return;

    const s = readState(key);
    const count = all ? held.amount : 1;
    if (!InventoryUtil.consumeHandItem(player, slot, MARROW_ITEM, count)) return;
    s.marrow += count;
    writeState(key, s);
    notify(player, "stonecraft.furnace.marrow_in.done", [String(count)]);
}

world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
    const block = event.block;
    if (block?.typeId !== CONVERT_TABLE) return;

    if (event.isFirstEvent === false) {
        event.cancel = true;
        return;
    }

    const player = event.player;

    if (throttled(player, block, 5)) {   // 5 tick 内同一方块只响应一次
        event.cancel = true;
        return;
    }

    const dir = detectStructure(block);

    if (!dir) {
        const key = keyOf(block.dimension, block.location);
        const s = readState(key);
        if (!hasContent(s)) return;
        system.run(() => {
            settle(player, s);
            clearState(key);
            unregisterKey(key);
        });
        return;
    }

    event.cancel = true;
    const used = event.itemStack;
    const typeId = used?.typeId;
    const slot = used ? InventoryUtil.resolveUsedSlot(player, typeId) : undefined;
    const all = player.isSneaking;

    system.run(() => {
        if (!player.isValid) return;
        const live = block.dimension.getBlock(block.location);
        if (!live || live.typeId !== CONVERT_TABLE) return;

        const key = keyOf(live.dimension, live.location);
        const s = readState(key);
        s.dir = `${dir.dir.x},${dir.dir.y},${dir.dir.z},${dir.centerC}`;
        writeState(key, s);
        register(live);

        if (typeId === MARROW_ITEM) {
            fillMarrow(player, key, all, used, slot);
            return;
        }

        const recipeIndex = FILL_MAP[typeId];
        if (recipeIndex !== undefined) {
            fillStone(player, key, recipeIndex, all, used, slot);
            return;
        }

        showFurnace(player, key);
    });
});

world.beforeEvents.playerBreakBlock.subscribe((event) => {
    const block = event.block;
    if (block?.typeId !== CONVERT_TABLE) return;

    const key = keyOf(block.dimension, block.location);
    const s = readState(key);
    if (!hasContent(s)) return;

    const player = event.player;
    system.run(() => {
        settle(player, s);
        clearState(key);
        unregisterKey(key);
    });
});

startTicker();
