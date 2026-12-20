import { ActionFormData } from "@minecraft/server-ui";
import { ItemStack, system } from "@minecraft/server";
import { giveItem } from "../quests/quests_core.js";
import { SHOP_TRADES } from "./shop_config.js";
import { addStonePoint, getStonePoint, removeStonePoint } from "../stone_point.js";
import { showMainMenu } from "../quests/quests_ui.js";
import InventoryUtil from "../lib/StoneAPI/InventoryUtil.js";
import { WorldDay } from "../lib/StoneAPI/worldDay.js";

const shopWeekKey = "stonecraft:shop_week";
const shopBoughtPrefix = "stonecraft:shop_bought_";

function boughtThisWeek(player, tradeId) {
    if (player.getDynamicProperty(shopWeekKey) !== WorldDay.getCurrentWeek()) return 0;
    return player.getDynamicProperty(`${shopBoughtPrefix}${tradeId}`) ?? 0;
}

function addBought(player, tradeId) {
    const week = WorldDay.getCurrentWeek();
    if (player.getDynamicProperty(shopWeekKey) !== week) {
        for (const trade of SHOP_TRADES) {
            if (trade.limit === undefined) continue;
            player.setDynamicProperty(`${shopBoughtPrefix}${trade.id}`, 0);
        }
        player.setDynamicProperty(shopWeekKey, week);
    }
    player.setDynamicProperty(`${shopBoughtPrefix}${tradeId}`, boughtThisWeek(player, tradeId) + 1);
}

function isWeeklySoldOut(player, trade) {
    if (trade.limit === undefined) return false;
    return boughtThisWeek(player, trade.id) >= trade.limit;
}

function hasEnoughItems(player, requirements) {
    for (const req of requirements) {
        if (req.type === "stonePoint") {
            if (getStonePoint(player) < req.amount) return false;
        }
    }
    const container = InventoryUtil.getContainer(player);
    const itemReqs = requirements.filter(r => r.type !== "stonePoint");
    return InventoryUtil.hasEnoughItems(player, itemReqs);
}

function takeItemsFromPlayer(player, requirements) {
    for (const req of requirements) {
        if (req.type === "stonePoint") {
            if (getStonePoint(player) < req.amount) return false;
        }
    }
    for (const req of requirements) {
        if (req.type === "stonePoint") {
            removeStonePoint(player, req.amount);
        }
    }
    const itemReqs = requirements.filter(r => r.type !== "stonePoint");
    return InventoryUtil.takeItems(player, itemReqs);
}

function formatEntry(entry) {
    if (entry.type === "stonePoint") {
        return {
            translate: "sc.shop.stone_point",
            with: { rawtext: [{ text: entry.amount.toString() }] }
        };
    }
    const name = entry.name || { text: entry.itemId };
    return {
        translate: "sc.shop.item_count",
        with: { rawtext: [name, { text: entry.amount.toString() }] }
    };
}

function buildButtonText(trade) {
    //格式：[动作名] 需求 → 奖励
    const raw = [{ text: "[" }, trade.name, { text: "] " }];
    for (let i = 0; i < trade.requirements.length; i++) {
        if (i > 0) raw.push({ translate: "sc.shop.separator" });
        raw.push(formatEntry(trade.requirements[i]));
    }
    raw.push({ translate: "sc.shop.arrow" });
    for (let i = 0; i < trade.rewards.length; i++) {
        if (i > 0) raw.push({ translate: "sc.shop.separator" });
        raw.push(formatEntry(trade.rewards[i]));
    }
    return { rawtext: raw };
}

function grantRewards(player, trade) {
    for (const reward of trade.rewards) {
        if (reward.type === "stonePoint") {
            addStonePoint(player, reward.amount);
        } else {
            giveItem(player, new ItemStack(reward.itemId, reward.amount));
        }
    }
}

export function showShopMenu(player) {
    const form = new ActionFormData()
        .title({ translate: "shop.title" })
        .body({ translate: "shop.body" });

    for (const trade of SHOP_TRADES) {
        form.button(buildButtonText(trade), trade.iconPath);
    }
    form.button({ translate: "gui.back" });

    form.show(player).then((response) => {
        if (response.canceled) return;
        const total = SHOP_TRADES.length;
        if (response.selection === total) {
            showMainMenu(player);
            return;
        }

        const trade = SHOP_TRADES[response.selection];

        if (isWeeklySoldOut(player, trade)) {
            player.sendMessage({ translate: "shop.weekly_limit_reached" });
            player.playSound("game.player.attack.nodamage", { volume: 1, pitch: 1 });
        } else if (!hasEnoughItems(player, trade.requirements)) {
            player.sendMessage({ translate: "shop.cannot_afford" });
            player.playSound("game.player.attack.nodamage", { volume: 1, pitch: 1 });
        } else if (takeItemsFromPlayer(player, trade.requirements)) {
            grantRewards(player, trade);
            if (trade.limit !== undefined) addBought(player, trade.id);
            player.sendMessage({ translate: "shop.purchase_success" });
            player.playSound("random.levelup", { volume: 1, pitch: 1 });
        } else {
            player.sendMessage({ translate: "shop.purchase_failed" });
            player.playSound("game.player.attack.nodamage", { volume: 1, pitch: 1 });
        }

        // 延迟一 tick 后刷新商店界面，避免 UI 冲突
        system.run(() => showShopMenu(player));
    });
}