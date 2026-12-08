import { world } from "@minecraft/server";
import { RECIPES } from "./furnace_config.js";

const PREFIX = "stonecraft:furnace:";

const EMPTY = {
    energy: 0,
    marrow: 0,
    queue: [],
    progress: 0,
    output: {},
    paused: false,
    owner: "",
    dir: "",
    seq: 0
};

function propertyKey(key) {
    return PREFIX + key;
}

export function readState(key) {
    const raw = world.getDynamicProperty(propertyKey(key));
    if (typeof raw !== "string") return { ...EMPTY, queue: [], output: {} };

    const state = { ...EMPTY, queue: [], output: {}, ...JSON.parse(raw) };
    if (!Number.isFinite(state.progress)) state.progress = 0;
    if (!Number.isFinite(state.energy)) state.energy = 0;
    if (!Number.isFinite(state.marrow)) state.marrow = 0;
    return state;
}

export function writeState(key, s) {
    world.setDynamicProperty(propertyKey(key), JSON.stringify(s));
}

export function clearState(key) {
    world.setDynamicProperty(propertyKey(key), undefined);
}

export function reservedEnergy(s) {
    let total = 0;
    for (const task of s.queue) total += RECIPES[task.r].energy;
    return total;
}

export function reservedMarrow(s) {
    let total = 0;
    for (const task of s.queue) total += RECIPES[task.r].marrow;
    return total;
}

export function advance(key, step) {
    const s = readState(key);

    if (!s.queue.length) {
        if (s.progress !== 0 || s.paused) {
            s.progress = 0;
            s.paused = false;
            writeState(key, s);
        }
        return null;
    }

    const recipe = RECIPES[s.queue[0].r];
    if (s.energy < recipe.energy || s.marrow < recipe.marrow) {
        if (s.paused) return null;
        s.paused = true;
        writeState(key, s);
        return s.energy < recipe.energy ? "paused:energy" : "paused:marrow";
    }

    s.paused = false;
    s.progress += step;

    while (s.queue.length) {
        const next = RECIPES[s.queue[0].r];
        if (s.progress < next.ticks) break;
        s.queue.shift();
        s.progress -= next.ticks;
        s.energy -= next.energy;
        s.marrow -= next.marrow;
        s.output[next.output] = (s.output[next.output] ?? 0) + 1;
    }

    writeState(key, s);
    return s.queue.length ? "burning" : null;
}
