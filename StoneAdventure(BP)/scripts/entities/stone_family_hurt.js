import { world } from "@minecraft/server";
import { mainHandHasTag } from "../petrification/petrify.js";

export const stoneFamilies = ["stone", "stone_boss"]; //碎岩生物family列表

world.beforeEvents.entityHurt.subscribe((event) => {
    const target = event.hurtEntity;
    const attacker = event.damageSource?.damagingEntity;
    if (!attacker) return;
    if (!stoneFamilies.some((family) => target.matches({ families: [family] }))) return;
    if (mainHandHasTag(attacker, "minecraft:is_pickaxe")) {
        event.damage *= 2.0;
    }
});