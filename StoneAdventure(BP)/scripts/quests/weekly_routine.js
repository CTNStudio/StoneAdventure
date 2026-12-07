import { world, system, Player, ItemStack } from "@minecraft/server";
import { ActionFormData, MessageFormData } from "@minecraft/server-ui";
import { weekly_pool, WEEKLY_COMPLETION_BONUS } from "./weekly_routine_config.js";
import { displayMessage } from "../messageManager.js";
import { buildQuestBody,  giveQuestAward, checkQuestConditionWithQuest, resetHitCount, getHitCount, giveItem, getBreakCount, resetBreakCount } from "./quests_core.js";
import { COLOR_CLAIMABLE, COLOR_DONE, COLOR_RESET, GLYPH_DONE, titleNode } from "./quest_marks.js";
import { showMainMenu } from "./quests_ui.js";
import { addStonePoint } from "../stone_point.js";
import { hasBless } from "../seven_curses/index.js";
import { BLESS } from "../seven_curses/bless.js";
const weekly_week_key = `stonecraft:weekly_week`;
const weekly_quests_key = `stonecraft:weekly_quests`;
const weekly_completed_prefix = `stonecraft:weekly_completed_`;
const weekly_claimed_prefix = `stonecraft:weekly_claimed_`;
const weekly_kill_prefix = `stonecraft:kill_progress_`;
const weekly_use_prefix = `stonecraft:use_progress_`;
const weekly_bonus_claimed_key = `stonecraft:weekly_bonus_claimed`;

function grantCompletionBonus(player) {
    const bonus = WEEKLY_COMPLETION_BONUS;
    //七祝福 3：周常全清奖励翻倍
    let factor = 1;
    try {
        if (hasBless(player, BLESS.weekly)) factor = 2;
    } catch {
    }
    if (bonus.exp) player.addExperience(bonus.exp * factor);
    if (bonus.level) player.addLevels(bonus.level * factor);
    if (bonus.stonePoint) addStonePoint(player, bonus.stonePoint * factor);
    if (bonus.items) {
        for (const item of bonus.items) {
            giveItem(player, new ItemStack(item.itemId, item.amount * factor));
        }
    }
}

function isCompletionBonusClaimed(player) {
    return player.getDynamicProperty(weekly_bonus_claimed_key) ?? false;
}

function setCompletionBonusClaimed(player) {
    player.setDynamicProperty(weekly_bonus_claimed_key, true);
}

// 检查是否已完成本周全部周常，若完成则发放额外奖励
function checkCompletionBonus(player) {
    if (isCompletionBonusClaimed(player)) return;

    const quests = getWeeklyQuests();
    if (quests.length === 0) return;

    for (const quest of quests) {
        if (!isWeeklyCompleted(player, quest.id)) return;
    }

    // 全部完成，发放
    grantCompletionBonus(player);
    setCompletionBonusClaimed(player);

    player.playSound("random.levelup");
    displayMessage(player, { translate: "sc.weekly.bonus_claimed" });
}

export function addWeeklyKillCount(player, questId, increment = 1) {
    const key = `${weekly_kill_prefix}${questId}`;
    const current = player.getDynamicProperty(key) ?? 0;
    player.setDynamicProperty(key, current + increment);
}

export function getWeeklyKillCount(player, questId) {
    const key = `${weekly_kill_prefix}${questId}`;
    return player.getDynamicProperty(key) ?? 0;
}

export function addWeeklyUseCount(player, questId, increment = 1) {
    const key = `${weekly_use_prefix}${questId}`;
    const current = player.getDynamicProperty(key) ?? 0;
    player.setDynamicProperty(key, current + increment);
}

export function getWeeklyUseCount(player, questId) {
    const key = `${weekly_use_prefix}${questId}`;
    return player.getDynamicProperty(key) ?? 0;
}

// 重置周常进度（在刷新时调用）
function resetWeeklyProgress(player, questId) {
    player.setDynamicProperty(`${weekly_kill_prefix}${questId}`, 0);
    player.setDynamicProperty(`${weekly_use_prefix}${questId}`, 0);
    resetHitCount(player, questId);
    resetBreakCount(player, questId);
}
// 显示周常菜单
export function showWeeklyMenu(player) {
    const weeklyQuests = getWeeklyQuests();
    if (weeklyQuests.length === 0) {
        player.sendMessage({ translate: "sc.weekly.no_quests" });
        showMainMenu(player);
        return;
    }

    const form = new ActionFormData()
        .title({ translate: "sc.menu.weekly" })
        .body({ translate: "sc.weekly.body" });

    for (const quest of weeklyQuests) {
        let buttonText = quest.title;
        const completed = isWeeklyCompleted(player, quest.id);
        const claimed = isWeeklyClaimed(player, quest.id);
        if (completed && claimed) {
            buttonText = { rawtext: [titleNode(quest.title), { text: ` ${COLOR_DONE}${GLYPH_DONE}` }] };
        } else if (completed && !claimed) {
            //已提交、奖励还没领：整名橙色
            buttonText = { rawtext: [{ text: COLOR_CLAIMABLE }, titleNode(quest.title), { text: COLOR_RESET }] };
        }
        form.button(buttonText, quest.iconPath);
    }
    form.button({ translate: "gui.back" });

    form.show(player).then((response) => {
        if (response.canceled) return;
        const total = weeklyQuests.length;
        if (response.selection === total) {
            showMainMenu(player);
            return;
        }
        const selectedQuest = weeklyQuests[response.selection];
        showWeeklyQuestDetail(player, selectedQuest);
    });
}

function showWeeklyQuestDetail(player, quest) {
    const completed = isWeeklyCompleted(player, quest.id);
    const claimed = isWeeklyClaimed(player, quest.id);
    const body = buildQuestBody(quest, player);

    const form = new MessageFormData()
        .title(quest.title)
        .body(body)
        .button1({ translate: "gui.back" });

    if (!completed) {
        form.button2({ translate: "quest.not_completed" });
    } else if (completed && !claimed) {
        form.button2({ translate: "quest.claim_reward" });
    } else {
        form.button2({ translate: "quest.reward_claimed" });
    }

    form.show(player).then((response) => {
        if (response.canceled || response.selection === undefined) {
            showWeeklyMenu(player);
            return;
        }
        if (response.selection === 0) {
            showWeeklyMenu(player);
        } else if (response.selection === 1) {
            if (!completed) {
                player.sendMessage({ translate: "quest.not_completed_yet" });
                showWeeklyQuestDetail(player, quest);
            } else if (completed && !claimed) {
                // 发放奖励
                giveQuestAward(player, quest);
                setWeeklyClaimed(player, quest.id);
                player.playSound("random.orb");
                displayMessage(player, { translate: "quest.reward_claimed_success" });
                showWeeklyMenu(player);
            } else {
                player.sendMessage({ translate: "quest.reward_already_claimed" });
                showWeeklyMenu(player);
            }
        }
    });
}
function notifyWeeklyComplete(player, quest) {
    if (!player || !quest) return;
    system.run(() => {
        player.playSound("random.levelup");
    });
    let titleMessage;
    if (typeof quest.title === "string") {
        titleMessage = { text: quest.title };
    } else {
        titleMessage = quest.title;
    }

    // 周常专属提示
    const message = {
        rawtext: [
            { translate: "sc.weekly.completed" },
            { translate: "sc.text.quote_open" },
            titleMessage,
            { translate: "sc.text.quote_close" }
        ]
    };
    displayMessage(player, message);
}


// 获取当前游戏周（从第0周开始，每7天算一周）
function getCurrentWeek() {
    return Math.floor(world.getDay() / 7);
}

// 洗牌算法（Fisher–Yates）
function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

// 从池中随机抽取三个不重复的任务
function pickWeeklyQuests() {
    const shuffled = shuffleArray([...weekly_pool]);
    return shuffled.slice(0, 3).map(q => q.id);
}

// 执行刷新的内部函数
function doRefreshWeekly() {
    const currentWeek = getCurrentWeek();
    const newQuests = pickWeeklyQuests();

    world.setDynamicProperty(weekly_week_key, currentWeek);
    world.setDynamicProperty(weekly_quests_key, JSON.stringify(newQuests));

    for (const player of world.getAllPlayers()) {
        for (const questId of newQuests) {
            player.setDynamicProperty(`${weekly_completed_prefix}${questId}`, false);
            player.setDynamicProperty(`${weekly_claimed_prefix}${questId}`, false);
            resetWeeklyProgress(player, questId);
        }
    }
    for (const player of world.getAllPlayers()) {
        for (const quest of getWeeklyQuests()) {
            if (quest.condition.item || quest.condition.anyItem || quest.condition.allItems) {
                checkWeeklyProgress(player, quest);
            }
        }
    }
    for (const player of world.getAllPlayers()) {
        // 重置额外奖励标记
        player.setDynamicProperty(weekly_bonus_claimed_key, false);

        for (const questId of newQuests) {
            player.setDynamicProperty(`${weekly_completed_prefix}${questId}`, false);
            player.setDynamicProperty(`${weekly_claimed_prefix}${questId}`, false);
            resetWeeklyProgress(player, questId);
        }
    }
    world.sendMessage({ translate: "quest.reset" });
    return newQuests;
}

// 按需刷新（周数变化时才刷新）
export function refreshWeeklyIfNeeded() {
    const currentWeek = getCurrentWeek();
    const storedWeek = world.getDynamicProperty(weekly_week_key);
    if (storedWeek !== undefined && storedWeek === currentWeek) {
        return false;
    }
    doRefreshWeekly();
    return true;
}

// 强制刷新（不管周数是否变化）
export function forceRefreshWeekly() {
    return doRefreshWeekly();
}

// 获取本周三个任务对象
export function getWeeklyQuests() {
    const questsJson = world.getDynamicProperty(weekly_quests_key);
    if (!questsJson) return [];
    try {
        const questIds = JSON.parse(questsJson);
        return questIds.map(id => weekly_pool.find(q => q.id === id)).filter(Boolean);
    } catch {
        return [];
    }
}

// 检查玩家是否已完成某个周常任务
export function isWeeklyCompleted(player, questId) {
    return player.getDynamicProperty(`${weekly_completed_prefix}${questId}`) ?? false;
}

// 检查玩家是否已领取奖励
export function isWeeklyClaimed(player, questId) {
    return player.getDynamicProperty(`${weekly_claimed_prefix}${questId}`) ?? false;
}

// 标记周常任务为已完成
export function setWeeklyCompleted(player, questId) {
    player.setDynamicProperty(`${weekly_completed_prefix}${questId}`, true);
}

// 标记周常任务已领取奖励
export function setWeeklyClaimed(player, questId) {
    player.setDynamicProperty(`${weekly_claimed_prefix}${questId}`, true);
}

// 检查并自动完成某个周常任务（如果条件满足）
export function checkWeeklyProgress(player, quest) {
    if (!player || !quest) return false;
    if (isWeeklyCompleted(player, quest.id)) return false;
    if (isWeeklyClaimed(player, quest.id)) return false;

    const condition = quest.condition;
    let satisfied = false;

    if (condition.killEntity) {
        const count = getWeeklyKillCount(player, quest.id);
        satisfied = count >= (condition.killEntity.amount || 1);
    } else if (condition.useItem) {
        const count = getWeeklyUseCount(player, quest.id);
        satisfied = count >= (condition.useItem.amount || 1);
    } else if (condition.useTag) {
        const count = getWeeklyUseCount(player, quest.id);
        satisfied = count >= (condition.useTag.amount || 1);
    } else if (condition.item || condition.anyItem || condition.allItems) {
        const result = checkQuestConditionWithQuest(player, quest);
        satisfied = result.success;
    } else if (condition.hitEntityWithItem) {
        const count = getHitCount(player, quest.id);
        satisfied = count >= (condition.hitEntityWithItem.amount || 1);
    } else if (condition.breakBlock) {
        const count = getBreakCount(player, quest.id);
        satisfied = count >= (condition.breakBlock.amount || 1);
    }

    if (!satisfied) return false;

    setWeeklyCompleted(player, quest.id);
    notifyWeeklyComplete(player, quest);
    checkCompletionBonus(player);
    return true;
}

// 在玩家登录时刷新
world.afterEvents.playerSpawn.subscribe(({ player }) => {
    system.run(() => {
        refreshWeeklyIfNeeded();
        for (const quest of getWeeklyQuests()) {
            if (quest.condition.item || quest.condition.anyItem || quest.condition.allItems) {
                checkWeeklyProgress(player, quest);
            }
        }
    });
});

// 定期检查（每20 tick检查一次，确保不会错过刷新）
system.runInterval(() => {
    refreshWeeklyIfNeeded();
}, 20);
world.afterEvents.playerInventoryItemChange.subscribe(({ player }) => {
    if (!player) return;
    system.runTimeout(() => {
        for (const quest of getWeeklyQuests()) {
            if (quest.condition.item || quest.condition.anyItem || quest.condition.allItems) {
                checkWeeklyProgress(player, quest);
            }
        }
    }, 2);
});