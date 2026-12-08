import { system, world } from "@minecraft/server";
import { CONVERT_TABLE, STEP } from "./furnace_config.js";
import { advance, readState } from "./furnace_state.js";
import { displayMessage, messageChannels } from "../messageManager.js";

const K_LIST = "stonecraft:furnaces";

export function loadList() {
    return JSON.parse(world.getDynamicProperty(K_LIST) ?? "[]");
}

export function saveList(list) {
    world.setDynamicProperty(K_LIST, JSON.stringify(list));
}

export function keyOf(dimension, location) {
    return `${dimension.id}:${location.x}:${location.y}:${location.z}`;
}

export function register(block) {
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

export function unregisterKey(key) {
    const list = loadList();
    const next = list.filter(entry => entry.key !== key);
    if (next.length !== list.length) saveList(next);
}

export function unregister(block) {
    unregisterKey(keyOf(block.dimension, block.location));
}

function notifyPause(key, result) {
    const owner = readState(key).owner;
    if (!owner) return;
    const player = world.getAllPlayers().find(p => p.id === owner);
    if (!player) return;
    displayMessage(player, {
        translate: result === "paused:energy"
            ? "stonecraft.furnace.state.paused.energy"
            : "stonecraft.furnace.state.paused.marrow"
    }, { channel: messageChannels.actionbar });
}

function spawnSmoke(block, key) {
    const dir = readState(key).dir;
    if (!dir) return;
    const [dx, dy, dz, centerC] = dir.split(",").map(Number);
    const loc = block.location;
    const dimension = block.dimension;
    const reach = centerC || 2;
    dimension.spawnParticle("minecraft:basic_smoke_particle", {
        x: loc.x + dx * reach + 0.5,
        y: loc.y + dy * reach + 0.5,
        z: loc.z + dz * reach + 0.5
    });
    dimension.spawnParticle("minecraft:basic_smoke_particle", {
        x: loc.x + 0.5 - dx * 0.6,
        y: loc.y + 0.5 - dy * 0.6,
        z: loc.z + 0.5 - dz * 0.6
    });
}

export function startTicker() {
    system.runInterval(() => {
        const list = loadList();
        const alive = [];

        for (const entry of list) {
            const block = world.getDimension(entry.dim).getBlock({ x: entry.x, y: entry.y, z: entry.z });
            if (!block) {
                alive.push(entry);   // 区块未加载：保留坐标，不推进
                continue;
            }
            if (block.typeId !== CONVERT_TABLE) continue;
            const result = advance(entry.key, STEP);
            if (result === "burning") spawnSmoke(block, entry.key);
            else if (result) notifyPause(entry.key, result);
            alive.push(entry);
        }

        if (alive.length !== list.length) saveList(alive);
    }, STEP);
}
