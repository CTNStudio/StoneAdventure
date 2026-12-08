import { system } from "@minecraft/server";

const last = new Map();

export function throttled(player, block, ticks) {
    const now = system.currentTick;
    const key = `${player.id}:${block.dimension.id}:${block.location.x}:${block.location.y}:${block.location.z}`;
    const prev = last.get(key);
    if (prev !== undefined && now - prev < ticks) return true;
    last.set(key, now);
    return false;
}
