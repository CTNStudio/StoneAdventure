import { world, ItemStack, Player } from "@minecraft/server";
import { CHAPTERS } from "./quests.js";
import { AchievementRegistry } from "../lib/CustomAchievement/index.js";
import { getUseCount, getUseItemCount, resetUseCount, resetUseItemCounts } from "./achievements.js";
import { displayMessage } from "../messageManager.js";
import { checkWeeklyProgress, getWeeklyQuests, addWeeklyKillCount } from "./weekly_routine.js";
import { addStonePoint, getStonePoint } from "../stone_point.js";
import InventoryUtil from "../lib/StoneAPI/InventoryUtil.js";
import { resolveKiller } from "../forge/damage_credit.js";
import {
    COLOR_CLAIMABLE,
    COLOR_DONE,
    COLOR_RESET,
    GLYPH_SUBMIT,
    GLYPH_DONE,
    titleNode,
} from "./quest_marks.js";
import { registerEffectModule, SEAL_TAG, CURSE_REMOVED_TAG, curseRemovedTag } from "../seven_curses/index.js";

import {
    showQuestBook,
    showMainMenu
} from "./quests_ui.js";
export {
    showQuestBook,
    showMainMenu
};

//成就注册表：自动登记 sc_achievements 章节的成就
const achievementRegistry = new AchievementRegistry()
    .autoRegisterFromChapters(CHAPTERS)
    .start();

//成就章节的任务 id，用于区分「任务」与「成就」的完成提示与成就弹窗
const achievementQuestIds = new Set(
    (CHAPTERS.find((chapter) => chapter.id === "sc_achievements")?.quests ?? []).map((quest) => quest.id)
);

const QUEST_BOOK_ID = `stonecraft:stone_encyclopedia`;
const kill_prefix = "kill_progress_";
const hit_prefix = "hit_progress_";
//Boss 击杀记录：击杀后给玩家永久 tag，后续任务据此判定，避免新任务要求重复击杀
const BOSS_KILL_TAGS = {
    "stonecraft:ancient_stone_totem": "totem_killed",
    "stonecraft:pale_martyr": "pale_martyr_killed",
};
const bossKillTagOf = (entityType) => {
    const tag = BOSS_KILL_TAGS[entityType];
    return tag ? `stonecraft:${tag}` : undefined;
};
//老玩家迁移用：旧击杀计数对应的任务 id
const BOSS_KILL_QUEST_IDS = {
    "stonecraft:ancient_stone_totem": "ancient_stone_totem",
};
//殉道者新击杀 tag 上线前的旧记录：首杀 tag、图鉴/成就 tag、两条任务的击杀计数
const PALE_MARTYR_LEGACY_TAGS = [
    "stonecraft:septem_seal_claimed",
    "stonecraft:pale_martyr",
    "stonecraft:pale_martyr_ach",
];
const PALE_MARTYR_LEGACY_QUEST_IDS = ["pale_martyr", "pale_martyr_ach"];

export function addHitCount(player, questId, increment = 1) {
    const key = `stonecraft:${hit_prefix}${questId}`;
    const current = player.getDynamicProperty(key) ?? 0;
    player.setDynamicProperty(key, current + increment);
}

export function getHitCount(player, questId) {
    const key = `stonecraft:${hit_prefix}${questId}`;
    return player.getDynamicProperty(key) ?? 0;
}

export function resetHitCount(player, questId) {
    const key = `stonecraft:${hit_prefix}${questId}`;
    player.setDynamicProperty(key, 0);
}

export function isRewardClaimed(player, questId) {
    return player.getDynamicProperty(`stonecraft:reward_claimed_${questId}`) ?? false;
}

export function setRewardClaimed(player, questId, claimed = true) {
    player.setDynamicProperty(`stonecraft:reward_claimed_${questId}`, claimed);
}

export function addKillCount(player, questId, increment = 1) {
    const key = `stonecraft:${kill_prefix}${questId}`;
    const current = player.getDynamicProperty(key) ?? 0;
    player.setDynamicProperty(key, current + increment);
}

export function getKillCount(player, questId) {
    const key = `stonecraft:${kill_prefix}${questId}`;
    return player.getDynamicProperty(key) ?? 0;
}

export function resetKillCount(player, questId) {
    const key = `stonecraft:${kill_prefix}${questId}`;
    player.setDynamicProperty(key, 0);
}

const break_prefix = "break_progress_";

export function addBreakCount(player, questId, increment = 1) {
    const key = `stonecraft:${break_prefix}${questId}`;
    const current = player.getDynamicProperty(key) ?? 0;
    player.setDynamicProperty(key, current + increment);
}

export function getBreakCount(player, questId) {
    const key = `stonecraft:${break_prefix}${questId}`;
    return player.getDynamicProperty(key) ?? 0;
}

export function resetBreakCount(player, questId) {
    const key = `stonecraft:${break_prefix}${questId}`;
    player.setDynamicProperty(key, 0);
}

const entityToQuests = new Map();

function initKillQuestMap() {
    entityToQuests.clear();
    for (const chapter of CHAPTERS) {
        for (const quest of chapter.quests) {
            if (quest.condition.killEntity) {
                const entityType = quest.condition.killEntity.entityType;
                if (!entityToQuests.has(entityType)) {
                    entityToQuests.set(entityType, []);
                }
                entityToQuests.get(entityType).push(quest);
            }
        }
    }
}
initKillQuestMap();

const hitItemToQuests = new Map();

function initHitItemQuestMap() {
    hitItemToQuests.clear();
    for (const chapter of CHAPTERS) {
        for (const quest of chapter.quests) {
            const cond = quest.condition.hitEntityWithItem;
            if (cond) {
                if (!hitItemToQuests.has(cond.itemId)) {
                    hitItemToQuests.set(cond.itemId, []);
                }
                hitItemToQuests.get(cond.itemId).push(quest);
            }
        }
    }
}
initHitItemQuestMap();

//方块 → 依赖它的任务/成就（挖掘方块检测）
const breakBlockToQuests = new Map();

//条件里写 blockType 或 blockTypes 都支持
function breakConditionMatches(cond, blockId) {
    if (!cond || !blockId) return false;
    if (cond.blockType && cond.blockType === blockId) return true;
    return Array.isArray(cond.blockTypes) && cond.blockTypes.includes(blockId);
}

//方块显示名：name 可以写纯字符串，也可以写 rawtext 节点；不写就退回方块 id
function breakBlockNameNode(cond) {
    if (!cond) return { text: "" };
    const name = cond.name;
    if (name === undefined || name === null || name === "") {
        const fallback = cond.blockType || (Array.isArray(cond.blockTypes) ? cond.blockTypes.join(" / ") : "");
        return { text: fallback };
    }
    return typeof name === "string" ? { text: name } : name;
}

function initBreakBlockQuestMap() {
    breakBlockToQuests.clear();
    for (const chapter of CHAPTERS) {
        if (!Array.isArray(chapter?.quests)) continue;
        for (const quest of chapter.quests) {
            const cond = quest?.condition?.breakBlock;
            if (!cond) continue;
            const blockIds = cond.blockTypes ? cond.blockTypes : (cond.blockType ? [cond.blockType] : []);
            for (const blockId of blockIds) {
                if (!breakBlockToQuests.has(blockId)) {
                    breakBlockToQuests.set(blockId, []);
                }
                breakBlockToQuests.get(blockId).push(quest);
            }
        }
    }
}
initBreakBlockQuestMap();

//玩家 tag → 依赖它的任务/成就（七兆的封印、解咒都写 tag，靠这里反查）
const playerTagToQuests = new Map();

function initPlayerTagQuestMap() {
    playerTagToQuests.clear();
    for (const chapter of CHAPTERS) {
        if (!Array.isArray(chapter?.quests)) continue;
        for (const quest of chapter.quests) {
            const cond = quest?.condition?.playerTag;
            if (!cond || !cond.tag) continue;
            if (!playerTagToQuests.has(cond.tag)) {
                playerTagToQuests.set(cond.tag, []);
            }
            playerTagToQuests.get(cond.tag).push(quest);
        }
    }
}
initPlayerTagQuestMap();

//某个 tag 出现后，立刻推进依赖它的任务/成就（自动提交 + 成就 Toast）
function checkPlayerTagQuests(player, tag) {
    if (!player || !tag) return;
    const quests = playerTagToQuests.get(tag);
    if (!quests) return;
    for (const quest of quests) {
        try {
            checkAutoAchievement(player, quest);
        } catch (error) {
            console.error("[quests] tag quest check failed", error);
        }
    }
}

//七兆：绑定封印 / 解咒 都走 effectModule 派发，这里接住并推进任务
registerEffectModule({
    onBind(player) {
        checkPlayerTagQuests(player, SEAL_TAG);
    },
    onRemoved(player, kind, id) {
        if (kind !== "curse") return;
        checkPlayerTagQuests(player, curseRemovedTag(id));
        checkPlayerTagQuests(player, CURSE_REMOVED_TAG);
    },
});

function getPlayerContainer(player) {
    return InventoryUtil.getContainer(player);
}

/**
 * @desc 检查玩家是否满足一组需求（支持物品与石源点）
 * @param player - 玩家
 * @param requirements - 需求数组
 * @returns {boolean}
 */
function hasEnoughItems(player, requirements) {
    if (!Array.isArray(requirements)) return false;

    const itemRequirements = [];
    for (const req of requirements) {
        if (req.type === "stonePoint") {
            if (getStonePoint(player) < req.amount) return false;
        } else {
            itemRequirements.push(req);
        }
    }
    return InventoryUtil.hasEnoughItems(player, itemRequirements);
}

function hasItemWithTag(player, tag) {
    const container = getPlayerContainer(player);
    if (!container) return false;
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item && typeof item.getTags === "function") {
            if (item.getTags().includes(tag)) return true;
        }
    }
    return false;
}

export function checkQuestConditionWithQuest(player, quest) {
    const condition = quest.condition;
    const messages = [];

    if (condition.item) {
        if (!hasEnoughItems(player, [{
            itemId: condition.item.itemId,
            amount: condition.item.amount
        }])) {
            messages.push({
                translate: "quest.not_enough.item",
                with: { rawtext: [{ text: condition.item.amount.toString() }, condition.item.name] }
            });
        }
    }

    if (condition.anyItem && Array.isArray(condition.anyItem)) {
        let hasAny = false;
        const itemNames = [];
        for (const item of condition.anyItem) {
            if (hasEnoughItems(player, [{
                itemId: item.itemId,
                amount: item.amount
            }])) {
                hasAny = true;
                break;
            }
            itemNames.push(item.name);
        }
        if (!hasAny) {
            const nameList = { rawtext: [] };
            for (let i = 0; i < itemNames.length; i++) {
                if (i > 0) nameList.rawtext.push({ text: ", " });
                nameList.rawtext.push(itemNames[i]);
            }
            messages.push({
                translate: "quest.not_enough.any_item",
                with: nameList
            });
        }
    }

    if (condition.allItems && Array.isArray(condition.allItems)) {
        for (const item of condition.allItems) {
            if (!hasEnoughItems(player, [{
                itemId: item.itemId,
                amount: item.amount
            }])) {
                messages.push({
                    translate: "quest.not_enough.item",
                    with: { rawtext: [{ text: item.amount.toString() }, item.name] }
                });
            }
        }
    }

    if (condition.anyTag && Array.isArray(condition.anyTag)) {
        let hasAny = false;
        const missingTags = [];
        for (const tagItem of condition.anyTag) {
            if (hasItemWithTag(player, tagItem.tag)) {
                hasAny = true;
                break;
            } else {
                missingTags.push(tagItem.name);
            }
        }
        if (!hasAny) {
            const nameList = { rawtext: [] };
            for (let i = 0; i < missingTags.length; i++) {
                if (i > 0) nameList.rawtext.push({ text: ", " });
                nameList.rawtext.push(missingTags[i]);
            }
            messages.push({
                translate: "quest.not_enough.any_tag_item",
                with: nameList
            });
        }
    }

    if (condition.killEntity) {
        const required = condition.killEntity.amount || 1;
        const bossKillTag = bossKillTagOf(condition.killEntity.entityType);
        const bossAlreadyKilled = bossKillTag ? player.hasTag(bossKillTag) : false;
        const current = bossAlreadyKilled ? required : getKillCount(player, quest.id);
        if (current < required) {
            messages.push({
                translate: "quest.not_enough.kill",
                with: { rawtext: [{ text: required.toString() }, condition.killEntity.name] }
            });
        }
    }
    if (condition.useItem) {
        const required = condition.useItem.amount || 1;
        const current = getUseCount(player, quest.id);
        if (current < required) {
            messages.push({
                translate: "quest.not_enough.use_item",
                with: { rawtext: [{ text: required.toString() }, condition.useItem.name] }
            });
        }
    }
    if (condition.useTag) {
        const required = condition.useTag.amount || 1;
        const current = getUseCount(player, quest.id);
        if (current < required) {
            messages.push({
                translate: "quest.not_enough.use_tag",
                with: { rawtext: [{ text: required.toString() }, condition.useTag.name] }
            });
        }
    }
    if (condition.useEachItem) {
        const items = condition.useEachItem.items;
        for (const item of items) {
            const required = item.amount || 1;
            const current = getUseItemCount(player, quest.id, item.itemId);
            if (current < required) {
                const itemName = item.name || { text: item.itemId };
                messages.push({
                    translate: "quest.not_enough.use_each_item",
                    with: { rawtext: [{ text: required.toString() }, itemName] }
                });
                break;
            }
        }
    }
    if (condition.hitEntityWithItem) {
        const required = condition.hitEntityWithItem.amount || 1;
        const current = getHitCount(player, quest.id);
        if (current < required) {
            messages.push({
                translate: "quest.not_enough.hit",
                with: { rawtext: [
                    { text: required.toString() },
                    condition.hitEntityWithItem.name,
                    { text: ` §7(${current}/${required})` }
                ] }
            });
        }
    }
    if (condition.breakBlock) {
        const required = condition.breakBlock.amount || 1;
        const current = getBreakCount(player, quest.id);
        if (current < required) {
            messages.push({
                translate: "quest.not_enough.break_block",
                with: {
                    rawtext: [
                        { text: required.toString() },
                        breakBlockNameNode(condition.breakBlock)
                    ]
                }
            });
        }
    }
    if (condition.playerTag) {
        const tag = condition.playerTag.tag;
        let hasTag = false;
        try {
            hasTag = !!(player && tag && player.hasTag(tag));
        } catch {
            hasTag = false;
        }
        if (!hasTag) {
            messages.push({
                translate: "quest.not_enough.player_tag",
                with: { rawtext: [condition.playerTag.name || { text: tag || "" }] }
            });
        }
    }
    return { success: messages.length === 0, messages };
}

function takeItems(player, itemId, amount) {
    const container = getPlayerContainer(player);
    if (!container) return false;
    let remaining = amount;
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item && item.typeId === itemId) {
            if (item.amount > remaining) {
                item.amount -= remaining;
                container.setItem(i, item);
                return true;
            } else {
                remaining -= item.amount;
                container.setItem(i, undefined);
                if (remaining === 0) return true;
            }
        }
    }
    return false;
}

export function giveItem(player, itemStack) {
    return InventoryUtil.giveItem(player, itemStack);
}

export function isQuestCompleted(player, quest) {
    return player.hasTag(`stonecraft:${quest.id}`);
}

export function markQuestCompleted(player, quest) {
    player.addTag(`stonecraft:${quest.id}`);
    //只有已登记的成就才弹 Toast，普通任务不再触发「未注册的成就」警告
    const achievementId = `custom.achievement.${quest.id}`;
    if (achievementRegistry.get(achievementId)) {
        achievementRegistry.grant(player, achievementId);
    }
    if (quest.condition.useEachItem) {
        resetUseItemCounts(player, quest.id, quest.condition.useEachItem.items);
    }
    if (quest.manualReward) {
        setRewardClaimed(player, quest.id, false);
    }
    const killTag = `stonecraft:kill_${quest.id}`;
    if (player.hasTag(killTag)) player.removeTag(killTag);
    resetKillCount(player, quest.id);
    resetUseCount(player, quest.id);
    resetHitCount(player, quest.id);
    resetBreakCount(player, quest.id);
    playChapterCompleteSound(player, quest);
}

//一整个章节完成播放音效
function playChapterCompleteSound(player, quest) {
    const chapter = CHAPTERS.find((ch) => Array.isArray(ch.quests) && ch.quests.some((q) => q.id === quest.id));
    if (!chapter) return;
    if (chapter.id === "sc_biogeography" || chapter.id === "sc_achievements") return;
    if (!chapter.quests.every((q) => isQuestCompleted(player, q))) return;
    player.playSound("random.levelup");
}

export function giveQuestAward(player, quest) {
    const award = quest.award;
    if (award.exp) {
        player.addExperience(award.exp);
    }
    if (award.level) {
        player.addLevels(award.level);
    }
    if (award.items && Array.isArray(award.items)) {
        for (const item of award.items) {
            const itemStack = new ItemStack(item.itemId, item.amount);
            giveItem(player, itemStack);
        }
    }
    if (award.stonePoint && typeof award.stonePoint === 'number') {
        addStonePoint(player, award.stonePoint);
    }
    if (quest.manualReward) {
        setRewardClaimed(player, quest.id, true);
    } else {
        player.playSound("random.levelup");
        const prefix = { translate: "quest.finished" };
        let titleMessage;
        if (typeof quest.title === "string") {
            titleMessage = { text: quest.title };
        } else {
            titleMessage = quest.title;
        }
        const message = {
            rawtext: [
                prefix,
                { translate: "sc.text.quote_open" },
                titleMessage,
                { translate: "sc.text.quote_close" }
            ]
        };
        player.sendMessage(message);
    }
}

// ===== 列表显示状态（只读，不参与任何奖励判定/提交/领取） =====
// 条件已满足但还没提交。这里只调纯判据函数，绝不调用 checkAutoAchievement
// （那个会真的提交）；并且先用完成态兜住，避免击杀计数被清零后倒退回「未完成」。
export function isQuestSubmittable(player, quest) {
    if (!player || !quest) return false;
    if (isQuestCompleted(player, quest)) return false;
    return checkQuestConditionWithQuest(player, quest).success === true;
}

// 四态的列表皮肤：未完成 / 可提交 / 待领奖 / 已领奖
// options.submitBadge=true 时才计算「可提交」（只有生物志需要，代价是逐条重算判据）
export function buildQuestListLabel(player, quest, options = {}) {
    if (!quest) return "";
    if (isQuestCompleted(player, quest)) {
        const manualReward = quest.manualReward === true;
        // 已领奖，或本来就没有手动领奖步骤（生物志：奖励在提交时已发）
        if (!manualReward || isRewardClaimed(player, quest.id)) {
            return { rawtext: [titleNode(quest.title), { text: ` ${COLOR_DONE}${GLYPH_DONE}` }] };
        }
        // 已提交、奖励还没领：整名橙色
        return { rawtext: [{ text: COLOR_CLAIMABLE }, titleNode(quest.title), { text: COLOR_RESET }] };
    }
    if (options.submitBadge === true && isQuestSubmittable(player, quest)) {
        return { rawtext: [titleNode(quest.title), { text: ` ${COLOR_CLAIMABLE}${GLYPH_SUBMIT}` }] };
    }
    return quest.title;
}

// 章节按钮：有奖励待领 → 整名橙色；全部领完 → 末尾 ✔；其余保持原样
export function buildChapterListLabel(player, chapter) {
    const quests = chapter?.quests ?? [];
    let hasClaimable = false;
    let allDone = quests.length > 0;
    for (const quest of quests) {
        const completed = isQuestCompleted(player, quest);
        const unclaimed = completed && quest.manualReward === true && !isRewardClaimed(player, quest.id);
        if (unclaimed) hasClaimable = true;
        if (!completed || unclaimed) allDone = false;
    }
    if (hasClaimable) {
        return { rawtext: [{ text: COLOR_CLAIMABLE }, titleNode(chapter.title), { text: COLOR_RESET }] };
    }
    if (allDone) {
        return { rawtext: [titleNode(chapter.title), { text: ` ${COLOR_DONE}${GLYPH_DONE}` }] };
    }
    return chapter.title;
}

//已完成的任务不再显示计数（完成时计数被重置为 0），改显示绿色对勾
function progressSuffix(player, quest, current, required) {
    if (player && player.hasTag(`stonecraft:${quest.id}`)) return " §a√";
    return ` §7(${current}/${required})`;
}

export function buildQuestBody(quest, player) {
    const condition = quest.condition;
    const award = quest.award;
    let body = {
        rawtext: [
            typeof quest.description === "string" ? { text: quest.description } : quest.description,
            { text: "\n\n" },
            { translate: "quest.condition.header" }
        ]
    };

    if (condition.item) {
        body.rawtext.push({
            translate: "quest.item",
            with: { rawtext: [{ text: condition.item.amount.toString() }, condition.item.name] }
        });
    } else if (condition.allItems && condition.allItems.length > 0) {
        body.rawtext.push({ translate: "quest.condition.all_items" });
        for (let i = 0; i < condition.allItems.length; i++) {
            const item = condition.allItems[i];
            if (i > 0) body.rawtext.push({ text: "\n" });
            body.rawtext.push({
                translate: "quest.item",
                with: { rawtext: [{ text: item.amount.toString() }, item.name] }
            });
        }
    } else if (condition.anyItem && condition.anyItem.length > 0) {
        body.rawtext.push({ translate: "quest.condition.any_item" });
        for (let i = 0; i < condition.anyItem.length; i++) {
            const item = condition.anyItem[i];
            if (i > 0) body.rawtext.push({ translate: "quest.or" });
            body.rawtext.push({
                translate: "quest.item",
                with: { rawtext: [{ text: item.amount.toString() }, item.name] }
            });
        }
    } else if (condition.anyTag && condition.anyTag.length > 0) {
        body.rawtext.push({ translate: "quest.condition.any_tag_item" });
        for (let i = 0; i < condition.anyTag.length; i++) {
            const tagItem = condition.anyTag[i];
            if (i > 0) body.rawtext.push({ translate: "quest.or" });
            body.rawtext.push({
                translate: "quest.item_with_tag",
                with: { rawtext: [tagItem.name] }
            });
        }
    } else if (condition.killEntity) {
        const required = condition.killEntity.amount || 1;
        const bossKillTag = player ? bossKillTagOf(condition.killEntity.entityType) : undefined;
        const current = bossKillTag && player.hasTag(bossKillTag) ? required : getKillCount(player, quest.id);
        body.rawtext.push({
            translate: "quest.kill",
            with: {
                rawtext: [
                    condition.killEntity.name,
                    { text: progressSuffix(player, quest, current, required) }
                ]
            }
        });
    } else if (condition.useItem) {
        const required = condition.useItem.amount || 1;
        body.rawtext.push({
            translate: "quest.use_item",
            with: { rawtext: [{ text: required.toString() }, condition.useItem.name] }
        });
        if (player) {
            const current = getUseCount(player, quest.id);
            body.rawtext.push({
                text: progressSuffix(player, quest, current, required)
            });
        }
    } else if (condition.useTag) {
        const required = condition.useTag.amount || 1;
        body.rawtext.push({
            translate: "quest.use_tag",
            with: { rawtext: [{ text: required.toString() }, condition.useTag.name] }
        });
        if (player) {
            const current = getUseCount(player, quest.id);
            body.rawtext.push({ text: progressSuffix(player, quest, current, required) });
        }
    } else if (condition.useEachItem) {
        const items = condition.useEachItem.items;
        body.rawtext.push({ translate: "quest.need_all_items" });
        for (const item of items) {
            const required = item.amount || 1;
            const current = player ? getUseItemCount(player, quest.id, item.itemId) : 0;
            const name = item.name || { text: item.itemId };
            const progress = player ? progressSuffix(player, quest, current, required) : "";
            body.rawtext.push({ text: "  " });
            body.rawtext.push(name);
            body.rawtext.push({
                translate: "quest.item_count",
                with: { rawtext: [{ text: required.toString() }] }
            });
            body.rawtext.push({ text: progress });
            body.rawtext.push({ text: "\n" });
        }
    } else if (condition.hitEntityWithItem) {
        const required = condition.hitEntityWithItem.amount || 1;
        const current = getHitCount(player, quest.id);
        const completed = player && player.hasTag(`stonecraft:${quest.id}`);
        const shown = completed ? required : current;
        body.rawtext.push({
            translate: "quest.hit",
            with: {
                rawtext: [
                    condition.hitEntityWithItem.name,
                    { text: `§7(${shown}/${required})` }
                ]
            }
        });
    }
    else if (condition.breakBlock) {
        const required = condition.breakBlock.amount || 1;
        body.rawtext.push({
            translate: "quest.break_block",
            with: { rawtext: [{ text: required.toString() }, condition.breakBlock.name] }
        });
        if (player) {
            const current = getBreakCount(player, quest.id);
            body.rawtext.push({ text: progressSuffix(player, quest, current, required) });
        }
    }
    else if (condition.playerTag) {
        //玩家 tag 类条件（七兆的封印/解咒标记），名称由数据里的 name 提供
        body.rawtext.push(condition.playerTag.name || { text: condition.playerTag.tag || "" });
    }
    else {
        body.rawtext.push({ translate: "quest.condition.none" });
    }

    body.rawtext.push({ text: "\n\n" }, { translate: "quest.award.header" });

    if (award.items && award.items.length > 0) {
        for (const item of award.items) {
            body.rawtext.push({
                translate: "quest.item",
                with: { rawtext: [{ text: item.amount.toString() }, item.name] }
            });
        }
    }
    if (award.exp) {
        body.rawtext.push({
            translate: "quest.xp",
            with: { rawtext: [{ text: award.exp.toString() }] }
        });
    }
    if (award.level) {
        body.rawtext.push({
            translate: "quest.level",
            with: { rawtext: [{ text: award.level.toString() }] }
        });
    }
    if (award.stonePoint && typeof award.stonePoint === 'number') {
        body.rawtext.push({
            translate: "quest.stone_point",
            with: { rawtext: [{ text: award.stonePoint.toString() }] }
        });
    }
    if ((!award.items || award.items.length === 0) && !award.exp && !award.level) {
        body.rawtext.push({ translate: "quest.award.none" });
    }

    return body;
}

//自动完成
export function checkAutoAchievement(player, quest) {
    if (!player || !quest) return false;
    if (quest.autoComplete !== true) return false;
    if (isQuestCompleted(player, quest)) return false;

    const result = checkQuestConditionWithQuest(player, quest);
    if (!result.success) return false;
    markQuestCompleted(player, quest);
    notifyCompleted(player, quest);
    return true;
}

export function notifyAchievementComplete(player, quest) {
    if (!player || !quest) return;
    player.playSound("random.levelup");
    const prefix = { translate: "quest.completed_go_claim" };
    let titleMessage;
    if (typeof quest.title === "string") {
        titleMessage = { text: quest.title };
    } else {
        titleMessage = quest.title;
    }
    const message = {
        rawtext: [
            prefix,
            { translate: "sc.text.quote_open" },
            titleMessage,
            { translate: "sc.text.quote_close" }
        ]
    };
    displayMessage(player, message);
}

//任务（非成就）的提交成功提示
export function notifyQuestCompleted(player, quest) {
    if (!player || !quest) return;
    player.playSound("random.orb");
    const titleMessage = typeof quest.title === "string" ? { text: quest.title } : quest.title;
    displayMessage(player, {
        rawtext: [
            { translate: "quest.done" },
            { translate: "sc.text.quote_open" },
            titleMessage,
            { translate: "sc.text.quote_close" }
        ]
    });
}

//按章节分流完成提示：成就走成就 Toast，任务走任务提示
function notifyCompleted(player, quest) {
    if (achievementQuestIds.has(quest.id)) {
        notifyAchievementComplete(player, quest);
    } else {
        notifyQuestCompleted(player, quest);
    }
}

//事件监听
world.afterEvents.entityDie.subscribe((event) => {
    const { deadEntity, damageSource } = event;
    //任务计数只认真实伤害来源与锻造归属，不做「附近玩家」兜底（与改动前口径一致）
    const player = resolveKiller(deadEntity, damageSource, { nearestFallback: false });
    if (!player) return;
    const entityType = deadEntity.typeId;

    //击杀 Boss 记录到玩家 tag（永久，用于后续任务判定）
    const bossKillTag = bossKillTagOf(entityType);
    if (bossKillTag) {
        try {
            player.addTag(bossKillTag);
        } catch (error) {
            console.error("[quests] failed to add boss kill tag", error);
        }
    }
    const weeklyQuests = getWeeklyQuests();
    for (const quest of weeklyQuests) {
        if (quest.condition.killEntity && quest.condition.killEntity.entityType === entityType) {
            addWeeklyKillCount(player, quest.id, 1);
            checkWeeklyProgress(player, quest);
        }
    }
    const quests = entityToQuests.get(entityType);
    if (!quests) return;
    for (const quest of quests) {
        if (isQuestCompleted(player, quest)) continue;
        addKillCount(player, quest.id, 1);
        checkAutoAchievement(player, quest);
    }
});

world.afterEvents.playerSpawn.subscribe((event) => {
    const player = event.player;

    //迁移：本次更新前已击杀过 Boss 的玩家，由旧的击杀计数补发 tag
    for (const [entityType, questId] of Object.entries(BOSS_KILL_QUEST_IDS)) {
        const tag = bossKillTagOf(entityType);
        if (!tag) continue;
        try {
            if (!player.hasTag(tag) && getKillCount(player, questId) >= 1) {
                player.addTag(tag);
            }
        } catch {
        }
    }

    //迁移：旧记录里击杀过殉道者的玩家补发永久击杀 tag
    try {
        const martyrKillTag = bossKillTagOf("stonecraft:pale_martyr");
        const killedMartyr = PALE_MARTYR_LEGACY_TAGS.some((tag) => player.hasTag(tag))
            || PALE_MARTYR_LEGACY_QUEST_IDS.some((questId) => getKillCount(player, questId) >= 1);
        if (killedMartyr && !player.hasTag(martyrKillTag)) {
            player.addTag(martyrKillTag);
        }
    } catch {
    }

    if (!event.initialSpawn) return;

    const hasReceived = player.getDynamicProperty(`stonecraft:received_book`);
    if (hasReceived) return;

    const bookItem = new ItemStack(QUEST_BOOK_ID, 1);
    giveItem(player, bookItem);
    player.setDynamicProperty(`stonecraft:received_book`, true);
});

//挖掘方块：任务/成就按 blockType 索引，周常直接遍历本周三个任务
world.afterEvents.playerBreakBlock.subscribe((event) => {
    const player = event.player;
    if (!player) return;
    //afterEvents 里 block 已经被破坏，优先读 brokenBlockPermutation
    const blockId = event.brokenBlockPermutation?.type?.id ?? event.block?.typeId;
    if (!blockId) return;

    const quests = breakBlockToQuests.get(blockId);
    if (quests) {
        for (const quest of quests) {
            if (isQuestCompleted(player, quest)) continue;
            addBreakCount(player, quest.id, 1);
            checkAutoAchievement(player, quest);
        }
    }

    for (const quest of getWeeklyQuests()) {
        if (!breakConditionMatches(quest.condition?.breakBlock, blockId)) continue;
        addBreakCount(player, quest.id, 1);
        checkWeeklyProgress(player, quest);
    }
});

world.afterEvents.itemUse.subscribe((event) => {
    if (event.itemStack.typeId === QUEST_BOOK_ID) {
        showQuestBook(event.source);
    }
});
world.afterEvents.projectileHitEntity.subscribe((event) => {
    const projectile = event.projectile;
    const source = event.source;
    if (!(source instanceof Player)) return;

    const itemId = projectile.typeId;

    const quests = hitItemToQuests.get(itemId);
    if (quests) {
        for (const quest of quests) {
            if (isQuestCompleted(source, quest)) continue;
            addHitCount(source, quest.id, 1);
            checkAutoAchievement(source, quest);
        }
    }

    const weeklyQuests = getWeeklyQuests();
    for (const quest of weeklyQuests) {
        const cond = quest.condition.hitEntityWithItem;
        if (cond && cond.itemId === itemId) {
            addHitCount(source, quest.id, 1);
            checkWeeklyProgress(source, quest);
        }
    }
});