import { world, system } from "@minecraft/server";
import { getStoneHeartCap, getStoneHeartMax, increaseStoneHeartMax } from "./stone_heart_core.js";
import { addStonePoint } from "../stone_point.js";
import { displayMessage, messageChannels } from "../messageManager.js";

world.afterEvents.itemCompleteUse.subscribe((event) => {
    const player = event.source;
    const itemId = event.itemStack.typeId;

    switch (itemId) {
        case "stonecraft:stone_heart": {
            const cap = getStoneHeartCap(player);
            const max = getStoneHeartMax(player);
            if (max >= cap) {
                addStonePoint(player, 200); // 达到阶段上限后 1 颗食物石心折算的石源
                displayMessage(player, { translate: "stonecraft.stone_heart.cap_converted" }, { channel: messageChannels.actionbar });
            } else {
                const gained = Math.min(2, cap - max); // 2 点 = 1 颗心
                increaseStoneHeartMax(player, gained);
                if (gained < 2) { // 临近上限吃不满整颗，按吞掉处理
                    addStonePoint(player, 100); // 吞掉石心的返还石源
                    displayMessage(player, { translate: "stonecraft.stone_heart.near_cap_refund" }, { channel: messageChannels.actionbar });
                }
            }
            system.run(() => {
                player.playSound("random.levelup", {
                    volume: 0.6,
                    pitch: 1.4
                });
            });
            break;
        }
        default: break;
    }
});
