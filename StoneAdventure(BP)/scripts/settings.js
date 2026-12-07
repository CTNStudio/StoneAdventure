import { system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";

//按钮顺序就是这里声明的顺序：ui → 聊天栏 → 动作栏
export const displayModes = {
    ui: "ui",
    chat: "chat",
    actionbar: "actionbar"
};

const MODE_ORDER = [displayModes.ui, displayModes.chat, displayModes.actionbar];

const storageKey = "stonecraft:display_mode";
const modeKeys = {
    [displayModes.ui]: "stonecraft.settings.mode.ui",
    [displayModes.chat]: "stonecraft.settings.mode.chat",
    [displayModes.actionbar]: "stonecraft.settings.mode.actionbar"
};

export function getDisplayMode(player) {
    const mode = player.getDynamicProperty(storageKey);
    return Object.values(displayModes).includes(mode) ? mode : displayModes.ui;
}

export function setDisplayMode(player, mode) {
    if (Object.values(displayModes).includes(mode)) {
        player.setDynamicProperty(storageKey, mode);
    }
}

export function showSettingsMenu(player, backCallback) {
    const form = new ActionFormData()
        .title({ translate: "stonecraft.settings.title" })
        .body({ translate: "stonecraft.settings.body" })
        .button({ translate: "stonecraft.settings.stone_heart" })
        .button({ translate: "gui.back" });

    form.show(player).then(response => {
        if (response.canceled || response.selection === undefined) return;
        if (response.selection === 1) {
            if (backCallback) backCallback(player);
            return;
        }
        showStoneHeartSettings(player, backCallback);
    });
}

//点一项就写进玩家动态属性，然后立刻重开自己刷新"当前"标记
function showStoneHeartSettings(player, backCallback) {
    const current = getDisplayMode(player);

    const form = new ActionFormData()
        .title({ translate: "stonecraft.settings.stone_heart" })
        .body({ translate: "stonecraft.settings.body" });

    for (const mode of MODE_ORDER) {
        const parts = [{ translate: modeKeys[mode] }];
        if (mode === current) parts.push({ text: "  " }, { translate: "stonecraft.settings.current" });
        form.button({ rawtext: parts });
    }

    form.button({ translate: "gui.back" });

    form.show(player).then(response => {
        if (response.canceled || response.selection === undefined) return;

        const picked = MODE_ORDER[response.selection];
        if (!picked) {
            if (backCallback) backCallback(player);
            return;
        }

        setDisplayMode(player, picked);
        player.sendMessage({
            translate: "stonecraft.settings.changed",
            with: { rawtext: [{ translate: modeKeys[picked] }] }
        });
        system.run(() => showStoneHeartSettings(player, backCallback));
    });
}
