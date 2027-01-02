import { system, world } from "@minecraft/server";
import { getOrZero } from "../forge_utils.js";
import { castGazeAt } from "../../entities/sky_gaze_controller.js";
import { gazeDamageTiers } from "../../entities/sky_gaze_damage.js";

const cooldownUntil = new Map();

function hitPoint(origin, view, hit) {
  const block = hit.block.location;
  switch (hit.face) {
    case "Up": return { x: origin.x + (view.x * (block.y + 1 - origin.y)) / view.y, y: block.y + 1, z: origin.z + (view.z * (block.y + 1 - origin.y)) / view.y };
    case "Down": return { x: origin.x + (view.x * (block.y - origin.y)) / view.y, y: block.y, z: origin.z + (view.z * (block.y - origin.y)) / view.y };
    case "North": return { x: origin.x + (view.x * (block.z - origin.z)) / view.z, y: origin.y + (view.y * (block.z - origin.z)) / view.z, z: block.z };
    case "South": return { x: origin.x + (view.x * (block.z + 1 - origin.z)) / view.z, y: origin.y + (view.y * (block.z + 1 - origin.z)) / view.z, z: block.z + 1 };
    case "West": return { x: block.x, y: origin.y + (view.y * (block.x - origin.x)) / view.x, z: origin.z + (view.z * (block.x - origin.x)) / view.x };
    case "East": return { x: block.x + 1, y: origin.y + (view.y * (block.x + 1 - origin.x)) / view.x, z: origin.z + (view.z * (block.x + 1 - origin.x)) / view.x };
  }
  return { x: block.x + 0.5, y: block.y + 0.5, z: block.z + 0.5 };
}

function gazeCenter(player) {
  const origin = player.getHeadLocation();
  const view = player.getViewDirection();
  const hit = player.dimension.getBlockFromRay(origin, view, {
    maxDistance: 24, // 凝视落点最远 24 格
    includeLiquidBlocks: false,
    includePassableBlocks: false,
  });
  if (!hit) {
    return { x: origin.x + view.x * 24, y: origin.y + view.y * 24, z: origin.z + view.z * 24 };
  }
  return hitPoint(origin, view, hit);
}

let initialized = false;

export function initGazeBead() {
  if (initialized) return;
  initialized = true;

  world.afterEvents.itemUse.subscribe((event) => {
    const player = event.source;
    if (player?.typeId !== "minecraft:player") return;
    const item = event.itemStack;
    const level = Math.min(Math.max(Math.floor(getOrZero(item, "stonecraft:gaze_level", 0)), 0), 3);
    if (level <= 0) return;
    if (getOrZero(item, "stonecraft:sonic_level", 0) > 0) return; //和 JE 一致：同把剑有尖啸时右键先归尖啸

    const now = system.currentTick;
    if (now < (cooldownUntil.get(player.id) ?? 0)) return;
    cooldownUntil.set(player.id, now + 160); //凝视冷却 8 秒

    const tier = level === 1 ? gazeDamageTiers.normal : gazeDamageTiers.phaseTwo;
    const multiplier = [1, 1.1, 1.5][level - 1]; //一阶段原始倍率、二阶段+10%、二阶段+50%
    castGazeAt(player, gazeCenter(player), [1, 3, 5][level - 1], 1.6, 1.25, {
      radius: tier.radius,
      halfHeight: tier.halfHeight,
      pulseDamage: tier.pulseDamage * multiplier,
      finalDamage: tier.finalDamage * multiplier,
    });
  });

  world.afterEvents.playerLeave.subscribe(({ playerId }) => cooldownUntil.delete(playerId));
}
