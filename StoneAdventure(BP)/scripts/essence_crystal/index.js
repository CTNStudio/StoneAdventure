import { system, world } from "@minecraft/server";
import {
    CRYSTAL, CONVERT_TABLE, STONE_COIN, AMETHYST,
    TICKS_PER_POINT, CAP, STEP, DISTRIBUTE_STEP, RADIUS, AMETHYST_TICKS, XP_COST
} from "./config.js";
import { readState, writeState, clearState, accumulate } from "./state.js";
import { readState as readFurnace, writeState as writeFurnace } from "../furnace/furnace_state.js";
import { keyOf } from "../lib/blockKey.js";
import { notify } from "../lib/notify.js";
import { throttled } from "../lib/throttle.js";
import InventoryUtil from "../lib/StoneAPI/InventoryUtil.js";
import { getStonePoint, setStonePoint } from "../stone_point.js";
import { detectStructure } from "../furnace/furnace_structure.js";

const K_LIST = "stonecraft:crystals";

function loadList() {
    return JSON.parse(world.getDynamicProperty(K_LIST) ?? "[]");
}

function saveList(list) {
    world.setDynamicProperty(K_LIST, JSON.stringify(list));
}

function register(block) {
    const list = loadList();
    const key = keyOf(block.dimension, block.location);
    if (list.some(entry => entry.key === key)) return;
    list.push({
        key,
        dim: block.dimension.id,
        x: block.location.x,
        y: block.location.y,
        z: block.location.z
    });
    saveList(list);
}

function unregister(key) {
    const list = loadList();
    const next = list.filter(entry => entry.key !== key);
    if (next.length !== list.length) saveList(next);
}

function tick(key) {
    const s = readState(key);
    const next = accumulate(s, STEP);
    if (next.progress !== s.progress || next.stored !== s.stored) writeState(key, next);
}

function findFurnaces(block) {
    const dimension = block.dimension;
    const origin = block.location;
    const found = [];

    for (let dx = -RADIUS; dx <= RADIUS; dx++) {
        for (let dy = -RADIUS; dy <= RADIUS; dy++) {
            for (let dz = -RADIUS; dz <= RADIUS; dz++) {
                const pos = { x: origin.x + dx, y: origin.y + dy, z: origin.z + dz };
                const target = dimension.getBlock(pos);
                if (!target || target.typeId !== CONVERT_TABLE) continue;
                if (!detectStructure(target)) continue;
                found.push(keyOf(dimension, pos));
            }
        }
    }
    return found;
}

function distribute() {
    for (const entry of loadList()) {
        const block = world.getDimension(entry.dim).getBlock({ x: entry.x, y: entry.y, z: entry.z });
        if (!block || block.typeId !== CRYSTAL) continue;

        const s = readState(entry.key);
        if (s.stored <= 0) continue;

        const targets = findFurnaces(block);
        if (!targets.length) continue;

        const share = Math.floor(s.stored / targets.length);
        if (share <= 0) continue;

        for (const targetKey of targets) {
            const target = readFurnace(targetKey);
            target.energy += share;
            writeFurnace(targetKey, target);
        }
        s.stored -= share * targets.length;
        writeState(entry.key, s);
    }
}

function playSuccess(block) {
    const loc = block.location;
    block.dimension.spawnParticle("minecraft:crop_growth_emitter", {
        x: loc.x + 0.5,
        y: loc.y + 1.0,
        z: loc.z + 0.5
    });
}

function collect(player, key, block) {
    const s = readState(key);
    if (s.stored <= 0) {
        notify(player, "stonecraft.essence_crystal.empty");
        return;
    }
    setStonePoint(player, getStonePoint(player) + s.stored);
    notify(player, "stonecraft.essence_crystal.collected", [String(s.stored)]);
    s.stored = 0;
    writeState(key, s);
    playSuccess(block);
}

function useCoin(player, key, block, slot) {
    const s = readState(key);
    if (s.stored >= CAP) {
        notify(player, "stonecraft.essence_crystal.full");
        return;
    }
    if (player.getTotalXp() < XP_COST) {
        notify(player, "stonecraft.essence_crystal.no_xp");
        return;
    }
    if (!InventoryUtil.consumeHandItem(player, slot, STONE_COIN, 1)) return;

    player.addExperience(-XP_COST);
    s.stored += 1;
    writeState(key, s);
    notify(player, "stonecraft.essence_crystal.coin", [String(s.stored)]);
    playSuccess(block);
}

function useAmethyst(player, key, block, slot) {
    const s = readState(key);
    if (s.stored >= CAP) {
        notify(player, "stonecraft.essence_crystal.full");
        return;
    }
    if (!InventoryUtil.consumeHandItem(player, slot, AMETHYST, 1)) return;

    s.progress += AMETHYST_TICKS;
    while (s.progress >= TICKS_PER_POINT && s.stored < CAP) {
        s.progress -= TICKS_PER_POINT;
        s.stored += 1;
    }
    if (s.stored >= CAP) s.progress = 0;
    writeState(key, s);
    notify(player, "stonecraft.essence_crystal.amethyst", [String(s.stored)]);
    playSuccess(block);
}

world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
    const block = event.block;
    if (block?.typeId !== CRYSTAL) return;

    if (event.isFirstEvent === false) {
        event.cancel = true;
        return;
    }

    if (throttled(event.player, block, 5)) {   // 5 tick 内同一方块只响应一次
        event.cancel = true;
        return;
    }

    const typeId = event.itemStack?.typeId;
    if (typeId !== undefined && typeId !== STONE_COIN && typeId !== AMETHYST) return;

    event.cancel = true;
    const player = event.player;
    const slot = typeId === undefined ? undefined : InventoryUtil.resolveUsedSlot(player, typeId);

    system.run(() => {
        if (!player.isValid) return;
        const live = block.dimension.getBlock(block.location);
        if (!live || live.typeId !== CRYSTAL) return;

        const key = keyOf(live.dimension, live.location);
        register(live);

        if (typeId === STONE_COIN) useCoin(player, key, live, slot);
        else if (typeId === AMETHYST) useAmethyst(player, key, live, slot);
        else collect(player, key, live);
    });
});

world.afterEvents.playerPlaceBlock.subscribe((event) => {
    if (event.block?.typeId !== CRYSTAL) return;
    register(event.block);
});

world.beforeEvents.playerBreakBlock.subscribe((event) => {
    const block = event.block;
    if (block?.typeId !== CRYSTAL) return;

    const key = keyOf(block.dimension, block.location);
    const s = readState(key);
    const player = event.player;

    system.run(() => {
        if (s.stored > 0) setStonePoint(player, getStonePoint(player) + s.stored);
        clearState(key);
        unregister(key);
    });
});

system.runInterval(() => {
    const list = loadList();
    const alive = [];
    let changed = false;

    for (const entry of list) {
        const block = world.getDimension(entry.dim).getBlock({ x: entry.x, y: entry.y, z: entry.z });
        if (!block) {
            alive.push(entry);
            continue;
        }
        if (block.typeId !== CRYSTAL) {
            changed = true;
            continue;
        }
        tick(entry.key);
        alive.push(entry);
    }

    if (changed) saveList(alive);
}, STEP);

system.runInterval(distribute, DISTRIBUTE_STEP);
