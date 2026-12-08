import { system } from "@minecraft/server";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { RECIPES, QUEUE_LIMIT } from "./furnace_config.js";
import { readState, writeState, reservedEnergy, reservedMarrow } from "./furnace_state.js";
import { getStonePoint, setStonePoint } from "../stone_point.js";
import { displayMessage, messageChannels } from "../messageManager.js";
import { giveItem } from "./furnace_inventory.js";

function reopen(player, key) {
    system.run(() => showFurnace(player, key));
}

function stateText(s) {
    if (!s.queue.length) return { translate: "stonecraft.furnace.state.idle" };
    const recipe = RECIPES[s.queue[0].r];
    if (s.energy < recipe.energy) return { translate: "stonecraft.furnace.state.paused.energy" };
    if (s.marrow < recipe.marrow) return { translate: "stonecraft.furnace.state.paused.marrow" };
    const percent = Math.floor((s.progress / recipe.ticks) * 100);   // 0-100
    return { translate: "stonecraft.furnace.state.running", with: [String(percent)] };
}

function costLine(recipe, key) {
    return {
        translate: key,
        with: [String(recipe.energy), String(recipe.marrow)]
    };
}

function bodyOf(s) {
    return {
        rawtext: [
            {
                translate: "stonecraft.furnace.body",
                with: [String(s.energy), String(s.marrow), String(s.queue.length), String(QUEUE_LIMIT)]
            },
            { text: " ｜ " },
            { rawtext: [stateText(s)] },
            { text: "\n" },
            { rawtext: [costLine(RECIPES[0], "stonecraft.furnace.cost.lv4")] },
            { text: "\n" },
            { rawtext: [costLine(RECIPES[1], "stonecraft.furnace.cost.lv5")] },
            { text: "\n" },
            { translate: "stonecraft.furnace.hint" }
        ]
    };
}

export function notify(player, key, withArgs) {
    const message = withArgs === undefined ? { translate: key } : { translate: key, with: withArgs };
    displayMessage(player, message, { channel: messageChannels.actionbar });
}

function injectEnergy(player, key, amount) {
    const s = readState(key);
    const held = getStonePoint(player);
    const actual = Math.min(amount, held);
    if (actual <= 0) {
        notify(player, "stonecraft.furnace.inject.invalid");
        return;
    }
    setStonePoint(player, held - actual);
    s.energy += actual;
    writeState(key, s);
    notify(player, "stonecraft.furnace.inject.done", [String(actual)]);
    reopen(player, key);
}

function withdrawFuel(player, key) {
    const s = readState(key);
    const energy = Math.max(0, s.energy - reservedEnergy(s));
    const marrow = Math.max(0, s.marrow - reservedMarrow(s));

    if (energy <= 0 && marrow <= 0) {
        notify(player, "stonecraft.furnace.withdraw.none");
        return;
    }

    if (energy > 0) {
        s.energy -= energy;
        setStonePoint(player, getStonePoint(player) + energy);
    }
    if (marrow > 0) {
        s.marrow -= marrow;
        giveItem(player, "stonecraft:stone_essence", marrow);
    }
    writeState(key, s);
    notify(player, "stonecraft.furnace.withdraw.done", [String(energy), String(marrow)]);
    reopen(player, key);
}

function takeOutput(player, key) {
    const s = readState(key);
    const ids = Object.keys(s.output);
    if (!ids.length) {
        notify(player, "stonecraft.furnace.output.none");
        return;
    }

    let total = 0;
    for (const id of ids) {
        const count = s.output[id];
        if (count > 0) {
            giveItem(player, id, count);
            total += count;
        }
    }
    s.output = {};
    writeState(key, s);
    notify(player, "stonecraft.furnace.output.done", [String(total)]);
    reopen(player, key);
}

function recipeLabel(index) {
    return { translate: index === 0 ? "stonecraft.furnace.recipe.lv4" : "stonecraft.furnace.recipe.lv5" };
}

function showTask(player, key, seq) {
    const s = readState(key);
    const index = s.queue.findIndex(task => task.s === seq);
    if (index < 1) {
        system.run(() => showQueue(player, key));
        return;
    }

    let ticks = RECIPES[s.queue[0].r].ticks - s.progress;
    for (let j = 1; j <= index; j++) ticks += RECIPES[s.queue[j].r].ticks;
    const eta = Math.ceil(ticks / 20);   // 20 tick = 1 秒

    const form = new ActionFormData()
        .title({ translate: "stonecraft.furnace.queue.title" })
        .body({
            rawtext: [
                { rawtext: [recipeLabel(s.queue[index].r)] },
                { text: "\n" },
                { translate: "stonecraft.furnace.queue.detail", with: [String(index), String(eta)] }
            ]
        })
        .button({ translate: "stonecraft.furnace.queue.cancel" })
        .button({ translate: "gui.back" });

    form.show(player).then(response => {
        if (response.canceled || response.selection === undefined) return;
        if (response.selection === 1) {
            system.run(() => showQueue(player, key));
            return;
        }

        const latest = readState(key);
        const target = latest.queue.findIndex(task => task.s === seq);
        if (target < 1) {
            system.run(() => showQueue(player, key));
            return;
        }

        const removed = latest.queue.splice(target, 1)[0];
        writeState(key, latest);
        giveItem(player, RECIPES[removed.r].input, 1);
        notify(player, "stonecraft.furnace.queue.cancelled");
        system.run(() => showQueue(player, key));
    });
}

function queueBody(s) {
    if (!s.queue.length) return { translate: "stonecraft.furnace.queue.empty" };

    const current = s.queue[0];
    const recipe = RECIPES[current.r];
    const percent = Math.floor((s.progress / recipe.ticks) * 100);
    const remain = Math.ceil((recipe.ticks - s.progress) / 20);   // 20 tick = 1 秒
    const parts = [
        { rawtext: [recipeLabel(current.r)] },
        { text: "\n" },
        { translate: "stonecraft.furnace.queue.current", with: [String(percent), String(remain)] }
    ];

    if (s.queue.length > 1) {
        parts.push({ text: "\n" });
        parts.push({ translate: "stonecraft.furnace.queue.burning", with: [String(s.queue.length - 1)] });
    }
    return { rawtext: parts };
}

function showQueue(player, key) {
    const s = readState(key);
    const form = new ActionFormData()
        .title({ translate: "stonecraft.furnace.queue.title" })
        .body(queueBody(s));

    for (let i = 1; i < s.queue.length; i++) {
        form.button({ rawtext: [{ text: `${i}. ` }, recipeLabel(s.queue[i].r)] });
    }
    form.button({ translate: "gui.back" });

    form.show(player).then(response => {
        if (response.canceled || response.selection === undefined) return;
        if (response.selection >= s.queue.length - 1) {
            reopen(player, key);
            return;
        }
        const seq = s.queue[response.selection + 1].s;
        system.run(() => showTask(player, key, seq));
    });
}

function showInject(player, key) {
    const held = getStonePoint(player);
    const form = new ActionFormData()
        .title({ translate: "stonecraft.furnace.inject.title" })
        .body({ translate: "stonecraft.furnace.inject.body", with: [String(held)] })
        .button({ text: "100" })
        .button({ text: "500" })
        .button({ text: "1000" })
        .button({ translate: "stonecraft.furnace.inject.all" })
        .button({ translate: "stonecraft.furnace.inject.custom" })
        .button({ translate: "gui.back" });

    form.show(player).then(response => {
        if (response.canceled || response.selection === undefined) return;
        if (response.selection === 5) {
            reopen(player, key);
            return;
        }
        if (response.selection === 4) {
            new ModalFormData()
                .title({ translate: "stonecraft.furnace.inject.title" })
                .textField({ translate: "stonecraft.furnace.inject.prompt" }, "")
                .show(player).then(modal => {
                    if (modal.canceled || !modal.formValues) return;
                    const value = Number(modal.formValues[0]);
                    if (!Number.isFinite(value) || value <= 0) {
                        notify(player, "stonecraft.furnace.inject.invalid");
                        return;
                    }
                    injectEnergy(player, key, Math.floor(value));
                });
            return;
        }
        const amounts = [100, 500, 1000];
        injectEnergy(player, key, amounts[response.selection]);
    });
}

export function showFurnace(player, key) {
    const s = readState(key);
    const form = new ActionFormData()
        .title({ translate: "stonecraft.furnace.title" })
        .body(bodyOf(s))
        .button({ translate: "stonecraft.furnace.inject" })
        .button({ translate: "stonecraft.furnace.withdraw" })
        .button({ translate: "stonecraft.furnace.output" })
        .button({ translate: "stonecraft.furnace.queue" })
        .button({ translate: "stonecraft.furnace.close" });

    form.show(player).then(response => {
        if (response.canceled || response.selection === undefined) return;
        switch (response.selection) {
            case 0: system.run(() => showInject(player, key)); break;
            case 1: withdrawFuel(player, key); break;
            case 2: takeOutput(player, key); break;
            case 3: system.run(() => showQueue(player, key)); break;
            default: break;
        }
    });
}
