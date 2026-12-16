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
                increaseStoneHeartMax(player, Math.min(2, cap - max)); // 2 点 = 1 颗心，逼近上限时截断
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
