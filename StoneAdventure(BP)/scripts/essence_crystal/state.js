import { world } from "@minecraft/server";
import { CAP, TICKS_PER_POINT } from "./config.js";

const PREFIX = "stonecraft:crystal:";
const EMPTY = { progress: 0, stored: 0 };

export function readState(key) {
    const raw = world.getDynamicProperty(PREFIX + key);
    if (typeof raw !== "string") return { ...EMPTY };

    const state = { ...EMPTY, ...JSON.parse(raw) };
    if (!Number.isFinite(state.progress)) state.progress = 0;
    if (!Number.isFinite(state.stored)) state.stored = 0;
    return state;
}

export function writeState(key, s) {
    world.setDynamicProperty(PREFIX + key, JSON.stringify(s));
}

export function clearState(key) {
    world.setDynamicProperty(PREFIX + key, undefined);
}

export function accumulate(state, ticks) {
    if (state.stored >= CAP) return { progress: 0, stored: state.stored };

    let progress = state.progress + ticks;
    let stored = state.stored;
    while (progress >= TICKS_PER_POINT && stored < CAP) {
        progress -= TICKS_PER_POINT;
        stored += 1;
    }
    if (stored >= CAP) progress = 0;
    return { progress, stored };
}
