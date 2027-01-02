//祝福 7：部分物品的真正力量得以释放

import { hasBless } from "./index.js";
import { BLESS } from "./bless.js";

export const TRUE_POWER_BLESS_ID = BLESS.truePower;

export const TRUE_POWER = {
    //寻迹罗盘：石源消耗与冷却时间均按基础值的 1/5 结算
    "stonecraft:trail_compass": {
        stonePointRatio: 1 / 5,
        cooldownRatio: 1 / 5
    },
    //磐石咒铳：开启强化蓄力弹（数值见 scripts/items/stone_curse_blunderbuss.js）
    "stonecraft:stone_curse_blunderbuss": {
        enabled: true
    }
};

/**
 * 取某件物品对这名玩家的「真正力量」配置。
 * @returns {{ stonePointRatio?: number, cooldownRatio?: number, enabled?: boolean } | undefined}
 *          未配置该物品、或玩家没有第 7 祝福时返回 undefined。
 */
export function truePowerOf(player, itemId) {
    const entry = TRUE_POWER[itemId];
    if (!entry) return undefined;
    if (!hasBless(player, TRUE_POWER_BLESS_ID)) return undefined;
    return entry;
}
