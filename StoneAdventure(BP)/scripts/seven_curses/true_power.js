//祝福 7：部分物品的真正力量得以释放

import { hasBless } from "./index.js";
import { BLESS } from "./bless.js";

export const TRUE_POWER_BLESS_ID = BLESS.truePower;

export const TRUE_POWER = {
    //寻迹罗盘：石源 50 → 10，冷却 6000 tick → 1200 tick（60 秒）
    "stonecraft:trail_compass": {
        stonePointCost: 10,
        cooldownTicks: 1200
    }
};

/**
 * 取某件物品对这名玩家的「真正力量」数值。
 * @returns {{ stonePointCost?: number, cooldownTicks?: number } | undefined}
 *          未配置该物品、或玩家没有第 7 祝福时返回 undefined。
 */
export function truePowerOf(player, itemId) {
    const entry = TRUE_POWER[itemId];
    if (!entry) return undefined;
    if (!hasBless(player, TRUE_POWER_BLESS_ID)) return undefined;
    return entry;
}
