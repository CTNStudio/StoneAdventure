import { world, system, GameMode, EntityComponentTypes } from "@minecraft/server";
import { displayMessage, messageChannels } from "../messageManager.js";

const BLUNDERBUSS = "stonecraft:stone_curse_blunderbuss";
const AMMO = "stonecraft:stone_ball";
const LOAD_SOUND = "stonecraft.curse_blunderbuss";

function countAmmo(player) {
    const container = player.getComponent(EntityComponentTypes.Inventory)?.container;
    if (!container) return 0;
    let total = 0;
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item?.typeId === AMMO) total += item.amount;
    }
    return total;
}

//生存模式下没有石球就不让进入装填，use_modifiers 的 start_sound 也就不会响
world.beforeEvents.itemUse.subscribe((event) => {
    if (event.itemStack?.typeId !== BLUNDERBUSS) return;
    const player = event.source;
    if (player?.typeId !== "minecraft:player") return;
    if (player.getGameMode() === GameMode.Creative) return;
    if (countAmmo(player) > 0) return;
    event.cancel = true;
    system.run(() => {
        if (!player.isValid) return;
        displayMessage(player, { translate: "stonecraft.blunderbuss.no_ammo" }, { channel: messageChannels.actionbar });
    });
});

//装填中途松手：掐掉还在播的装填音效
world.afterEvents.itemStopUse.subscribe(({ source, itemStack }) => {
    if (source?.typeId !== "minecraft:player") return;
    if (itemStack?.typeId !== BLUNDERBUSS) return;
    source.runCommand(`stopsound @s ${LOAD_SOUND}`);
});
