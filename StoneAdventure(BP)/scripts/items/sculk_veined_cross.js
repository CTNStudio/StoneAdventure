import { world, system, EquipmentSlot, ItemComponentTypes } from "@minecraft/server";
import { hasBless } from "../seven_curses/index.js";
import { BLESS } from "../seven_curses/bless.js";

const SHADE_FADE_TICK = 580;

function spawnShade(player, angle) {
    const location = {
        x: player.location.x + Math.cos(angle) * 1.5,
        y: player.location.y + 0.5,
        z: player.location.z + Math.sin(angle) * 1.5
    };

    const shade = player.dimension.spawnEntity("stonecraft:pale_martyr_shade", location);
    const tameable = shade.getComponent("minecraft:tameable");
    if (tameable) tameable.tame(player);

    player.dimension.spawnParticle("stonecraft:abyss_soul", location);

    system.runTimeout(() => {
        if (!shade.isValid) return;
        try {
            shade.dimension.spawnParticle("stonecraft:abyss_soul", shade.location);
        }
        catch (e) {
        }
        shade.dimension.playSound("mob.warden.heartbeat", shade.location);
    }, SHADE_FADE_TICK);
}

world.afterEvents.itemCompleteUse.subscribe((event) => {
    const player = event.source;
    if (!player || event.itemStack?.typeId !== "stonecraft:sculk_veined_cross") return;

    const equippable = player.getComponent("equippable");
    if (!equippable) return;

    // 显式记录物品来自哪个槽位
    let slot = EquipmentSlot.Mainhand;
    let item = equippable.getEquipment(EquipmentSlot.Mainhand);
    if (!item) {
        slot = EquipmentSlot.Offhand;
        item = equippable.getEquipment(EquipmentSlot.Offhand);
    }
    if (!item || item.typeId !== "stonecraft:sculk_veined_cross") return;

    const count = hasBless(player, BLESS.doll) ? 7 : 4;
    for (let i = 0; i < count; i++) {
        spawnShade(player, (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3);
    }
    player.dimension.playSound("shriek.sculk_shrieker", player.location);

    const durability = item.getComponent(ItemComponentTypes.Durability);
    if (!durability) return;

    const nextDamage = durability.damage + 7;
    if (nextDamage >= durability.maxDurability) {
        // 只清空来源槽位（避免误删另一只手的同款物品）
        equippable.setEquipment(slot, undefined);
        system.run(() => {
            player.playSound("random.break");
        });
        return;
    }

    durability.damage = nextDamage;
    // 写回来源槽位，而不是写死主手
    equippable.setEquipment(slot, item);
});

world.beforeEvents.entityHurt.subscribe((event) => {
    const victim = event.hurtEntity;
    const attacker = event.damageSource?.damagingEntity;
    if (victim?.typeId !== "minecraft:player") return;
    if (attacker?.typeId !== "stonecraft:pale_martyr_shade") return;
    event.cancel = true;
});
