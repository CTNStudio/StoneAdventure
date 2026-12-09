import {
  EntityComponentTypes,
  EquipmentSlot,
  system,
  world
} from "@minecraft/server";

import { getOrZero } from "../forge_utils.js";
import { canBlock, getRaisingStartTick } from "../../lib/StoneAPI/shield.js";

const sneakSince = new Map();
const charged = new Map();

function parryLevelOf(player) {
  const equippable = player.getComponent(EntityComponentTypes.Equippable);
  for (const slot of [EquipmentSlot.Mainhand, EquipmentSlot.Offhand]) {
    const item = equippable.getEquipment(slot);
    const level = item ? getOrZero(item, "stonecraft:parry_level", 0) : 0;
    if (level > 0) return level;
  }
  return 0;
}

function playParrySpark(entity) {
  const dimension = entity.dimension;
  const location = entity.location;
  const center = { x: location.x, y: location.y + 1, z: location.z };

  dimension.playSound("random.anvil_land", center, { volume: 1, pitch: 1.5 }); //格挡成功的金属声

  for (let i = 0; i < 12; i++) {
    dimension.spawnParticle("minecraft:endrod", {
      x: center.x + (Math.random() - 0.5) * 1.0,
      y: center.y + (Math.random() - 0.5) * 0.8,
      z: center.z + (Math.random() - 0.5) * 1.0
    });
  }
  dimension.spawnParticle("minecraft:critical_hit_emitter", center);
}

export function initParryEffects() {
  world.beforeEvents.entityHurt.subscribe((event) => {
    const attacker = event.damageSource?.damagingEntity;

    const chargedMultiplier = attacker?.typeId === "minecraft:player" ? charged.get(attacker.id) : undefined;
    if (chargedMultiplier && event.damageSource.cause === "entityAttack") {
      charged.delete(attacker.id);
      event.damage *= chargedMultiplier; //盾反得手后的下一次攻击按等级增伤
    }

    const player = event.hurtEntity;
    if (player?.typeId !== "minecraft:player") return;
    if (!canBlock(player, event)) return;

    const level = parryLevelOf(player);
    if (level <= 0) return;

    //举盾起点取「潜行起蹲」和「右键举盾」里更早的那个：副手举盾不蹲下，只看 crouch 会漏掉窗口
    const sneakStart = sneakSince.get(player.id);
    const raiseStart = getRaisingStartTick(player);
    const since = sneakStart !== undefined && raiseStart !== undefined
      ? Math.min(sneakStart, raiseStart)
      : (sneakStart ?? raiseStart);
    if (since !== undefined && system.currentTick - since > [3, 6, 10][level - 1]) return; //按等级判定举盾窗口

    charged.set(player.id, [1.5, 1.8, 2][level - 1]);

    system.run(() => {
      if (!attacker?.isValid) return;
      attacker.addEffect("slowness", 40, { amplifier: 255, showParticles: false }); //眩晕 2 秒
      playParrySpark(attacker);
    });
  });

  system.runInterval(() => {
    const now = system.currentTick;
    for (const player of world.getAllPlayers()) {
      if (player.isSneaking) {
        if (!sneakSince.has(player.id)) sneakSince.set(player.id, now);
      } else {
        sneakSince.delete(player.id);
      }
    }
  }, 4);

  world.afterEvents.playerLeave.subscribe(({ playerId }) => {
    sneakSince.delete(playerId);
    charged.delete(playerId);
  });
}
