import { ActionFormData, MessageFormData } from "@minecraft/server-ui";
import { displayMessage } from "../messageManager.js";
import { showAchievements } from "./achievements.js";
import { showSettingsMenu } from "../settings.js";
import { getStoneHeart, getStoneHeartMax, formatStoneHeartValue } from "../stone_heart/stone_heart_core.js";
import { ATTRIBUTE_DEFS, getOrZero } from "../forge/forge_utils.js";
import { TIMED_EFFECT_CONFIG } from "../forge/armor_timed_effects.js";
import { BOSS_ENTITIES } from "./bestiary_list.js";
import {
    isQuestCompleted,
    markQuestCompleted,
    giveQuestAward,
    buildQuestBody,
    checkQuestConditionWithQuest,
    isRewardClaimed,
    notifyQuestCompleted,
    checkAutoAchievement,
    buildQuestListLabel,
    buildChapterListLabel,
} from "./quests_core.js";
import { CHAPTERS } from "./quests.js";
import { showWeeklyMenu } from "./weekly_routine.js";
import { getStonePoint } from "../stone_point.js";
import { showShopMenu } from "../shop/shop.js";

//任务书只列护甲词条，武器词条随武器变化不在这里显示
const ARMOR_ATTRIBUTE_IDS = new Set(
    Object.values(TIMED_EFFECT_CONFIG)
        .filter((config) => config.armorOnly)
        .map((config) => config.effectId)
);

//制作名单
function showCredits(player) {
    const form = new ActionFormData()
        .title({ translate: "sc.credits.title" })
        .label({ translate: "sc.credits.body" })
        .divider()
        .label({ translate: "sc.credits.body2" })
        .button({ translate: "gui.back" });

    form.show(player).then((response) => {
        if (!response.canceled) {
            showMainMenu(player);
        }
    });
}

//主菜单
export function showQuestBook(player) {
    showMainMenu(player);
}

export function showMainMenu(player) {
    const form = new ActionFormData()
        .title({ translate: "stonecraft.item.stone_encyclopedia" })
        .body({ translate: "stonecraft.item.stone_encyclopedia.body" });
    const stonePoint = getStonePoint(player);
    form.label({
        translate: "stonecraft.stone_point.info",
        with: { rawtext: [{ text: stonePoint.toString() }] }
    });
    const stoneHeart = formatStoneHeartValue(getStoneHeart(player));
    const stoneHeartMax = formatStoneHeartValue(getStoneHeartMax(player));
    form.label({
        translate: "stonecraft.stone_heart.info",
        with: { rawtext: [{ text: stoneHeart.toString() }, { text: stoneHeartMax.toString() }] }
    });
    form.divider();
    form.button({ translate: "sc.menu.tasks" }, "textures/ui/quest/tasks");
    form.button({ translate: "sc.menu.bestiary" }, "textures/ui/quest/biogeography");
    form.button({ translate: "sc.menu.weekly" }, "textures/ui/quest/weekly_routine");
    form.button({ translate: "sc.menu.achievements" }, "textures/ui/quest/achievements");
    form.button({ translate: "sc.menu.shop" }, "textures/ui/quest/shop");
    form.button({ translate: "sc.menu.credits" }, "textures/ui/quest/credits");
    form.button({ translate: "stonecraft.settings.button" }, "textures/ui/quest/settings");
    form.divider();
    const attrParts = [];
    for (const def of ATTRIBUTE_DEFS) {
        if (!ARMOR_ATTRIBUTE_IDS.has(def.id)) continue;
        const level = getOrZero(player, def.playerKey, 0);
        if (level > 0) {
            attrParts.push({
                rawtext: [
                    { translate: `stonecraft.attribute.${def.id}` },
                    { text: ` Lv.${level}` }
                ]
            });
        }
    }
    const attrMessage = attrParts.length > 0
        ? { rawtext: attrParts.reduce((acc, part, i) => {
              if (i > 0) acc.push({ text: ", " });
              acc.push(part);
              return acc;
          }, []) }
        : { translate: "stonecraft.attributes.none" };
    
    form.label(attrMessage);
    
    form.show(player).then((response) => {
        if (response.canceled) return;
        switch (response.selection) {
            case 0: showTaskChapters(player); break;
            case 1: showBestiary(player); break;
            case 2: showWeeklyMenu(player); break;
            case 3: showAchievements(player); break;
            case 4: showShopMenu(player); break; 
            case 5: showCredits(player); break;
            case 6: showSettingsMenu(player, showMainMenu); break;
        }
    });
}

//任务系统
function showTaskChapters(player) {
    const form = new ActionFormData();
    form.title({ translate: "sc.menu.tasks" });
    form.body({ translate: "sc.menu.tasks.body" });
    const taskChapters = CHAPTERS.filter(ch => 
        !["sc_biogeography", "sc_achievements"].includes(ch.id)
    );
    for (const chapter of taskChapters) {
        form.button(buildChapterListLabel(player, chapter), chapter.iconPath);
    }
    form.button({ translate: "gui.back" });
    form.show(player).then((response) => {
        if (response.canceled) return;
        const total = taskChapters.length;
        if (response.selection === total) {
            showMainMenu(player);
            return;
        }
        const selectedChapter = taskChapters[response.selection];
        showChapterQuests(player, selectedChapter, () => showTaskChapters(player));
    });
}

function showChapterQuests(player, chapter, backCallback) {
    //打开章节时补一次自动提交检查，覆盖「物品早就在背包里」的情况
    for (const quest of chapter.quests) {
        if (quest.autoComplete === true) checkAutoAchievement(player, quest);
    }
    const form = new ActionFormData();
    form.title(chapter.title);
    if (chapter.description) form.body(chapter.description);
    for (const quest of chapter.quests) {
        form.button(buildQuestListLabel(player, quest), quest.iconPath);
    }
    form.button({ translate: "gui.back" });
    form.show(player).then((response) => {
        if (response.canceled) return;
        const total = chapter.quests.length;
        if (response.selection === total) {
            if (backCallback) backCallback(player);
            return;
        }
        const selectedQuest = chapter.quests[response.selection];
        const returnToChapter = () => showChapterQuests(player, chapter, backCallback);
        showQuestDetail(player, selectedQuest, returnToChapter);
    });
}

function showQuestDetail(player, quest, returnCallback) {
    const isCompleted = isQuestCompleted(player, quest);
    const manualReward = quest.manualReward === true;
    const canClaim = isCompleted && manualReward && !isRewardClaimed(player, quest.id);
    const body = buildQuestBody(quest, player);
    const form = new MessageFormData()
        .title(quest.title)
        .body(body)
        .button1({ translate: "gui.back" });

    if (!isCompleted) {
        form.button2({ translate: "quest.check" });
    } else if (canClaim) {
        form.button2({ translate: "quest.claim_reward" });
    } else if (!manualReward) {
        //没有手动领奖步骤（生物志）：奖励在提交时已经发放，这里只是状态说明
        form.button2({ translate: "quest.ui.completed" });
    } else {
        form.button2({ translate: "quest.reward_claimed" });
    }

    form.show(player).then((response) => {
        if (response.canceled || response.selection === undefined) return;
        if (response.selection === 0) {
            if (returnCallback) {
                returnCallback(player);
            } else {
                showQuestBook(player);
            }
            return;
        }
        if (!isCompleted) {
            tryCompleteQuest(player, quest, returnCallback);
        } else if (canClaim) {
            claimQuestReward(player, quest, () => showQuestDetail(player, quest, returnCallback));
        } else if (!manualReward) {
            //已经发过奖、也没有领奖步骤：按钮只是个状态说明，点它直接返回
            if (returnCallback) {
                returnCallback(player);
            } else {
                showQuestBook(player);
            }
        } else {
            displayMessage(player, { translate: "quest.reward_already_claimed" });
        }
    });
}

function tryCompleteQuest(player, quest, returnCallback) {
    if (isQuestCompleted(player, quest)) {
        displayMessage(player, { translate: "quest.already_completed" });
        if (returnCallback) {
            returnCallback(player);
        } else {
            showQuestBook(player);
        }
        return;
    }

    const result = checkQuestConditionWithQuest(player, quest);

    if (!result.success) {
        displayMessage(player, { rawtext: result.messages });
        showQuestDetail(player, quest, returnCallback);
        return;
    }

    markQuestCompleted(player, quest);

    //手动领奖的任务：提交后停在详情页，由玩家点「领取奖励」
    if (quest.manualReward === true) {
        notifyQuestCompleted(player, quest);
        showQuestDetail(player, quest, returnCallback);
        return;
    }

    giveQuestAward(player, quest);

    if (returnCallback) {
        returnCallback(player);
    } else {
        showQuestBook(player);
    }
}

function claimQuestReward(player, quest, afterCallback) {
    if (quest.manualReward !== true || isRewardClaimed(player, quest.id)) {
        displayMessage(player, { translate: "quest.reward_already_claimed" });
        if (afterCallback) afterCallback(player);
        return;
    }

    giveQuestAward(player, quest);
    player.playSound("random.orb");
    displayMessage(player, { translate: "quest.reward_claimed_success" });

    if (afterCallback) afterCallback(player);
}

//生物志
function showBestiary(player) {
    const bestiaryChapter = CHAPTERS.find(ch => ch.id === "sc_biogeography");
    const allQuests = bestiaryChapter.quests;
    const bossQuests = allQuests.filter(q => 
        q.condition.killEntity && BOSS_ENTITIES.includes(q.condition.killEntity.entityType)
    );
    const normalQuests = allQuests.filter(q => 
        q.condition.killEntity && !BOSS_ENTITIES.includes(q.condition.killEntity.entityType)
    );

    const form = new ActionFormData()
        .title({ translate: "sc.menu.bestiary" })
        .body({ translate: "sc.menu.bestiary.body" })
        .button({ translate: "sc.bestiary.normal" })
        .button({ translate: "sc.bestiary.boss" })
        .button({ translate: "gui.back" });
    form.show(player).then((response) => {
        if (response.canceled) return;
        if (response.selection === 0) {
            showQuestList(player, normalQuests, { translate: "sc.bestiary.normal" }, showBestiary);
        } else if (response.selection === 1) {
            showQuestList(player, bossQuests, { translate: "sc.bestiary.boss" }, showBestiary);
        } else if (response.selection === 2) {
            showMainMenu(player);
        }
    });
}

function showQuestList(player, quests, title, backCallback) {
    const form = new ActionFormData().title(title);
    for (const quest of quests) {
        //生物志是唯一有「条件已满足但还没提交」窗口的类别，这里才做只读重算
        form.button(buildQuestListLabel(player, quest, { submitBadge: true }), quest.iconPath);
    }
    form.button({ translate: "gui.back" });
    form.show(player).then((response) => {
        if (response.canceled) return;
        const total = quests.length;
        if (response.selection === total) {
            if (backCallback) backCallback(player);
            return;
        }
        const selectedQuest = quests[response.selection];
        showQuestDetail(player, selectedQuest, () => showQuestList(player, quests, title, backCallback));
    });
}
