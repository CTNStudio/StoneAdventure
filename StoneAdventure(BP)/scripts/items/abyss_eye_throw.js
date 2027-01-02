import { system, world } from "@minecraft/server";
import { castGazeAt } from "../entities/sky_gaze_controller.js";
import { gazeDamageTiers } from "../entities/sky_gaze_damage.js";

const projectileType = "stonecraft:thrown_abyss_eye";
const handled = new Set();

function onProjectileHit(event) {
  const projectile = event.projectile;
  if (!projectile || projectile.typeId !== projectileType) return;
  if (handled.has(projectile.id)) return;
  handled.add(projectile.id);

  const dimension = event.dimension ?? projectile.dimension;
  const center = event.location ?? projectile.location;
  castGazeAt(event.source ?? projectile, center, 8, 2.2, 1.0, gazeDamageTiers.phaseTwo);
  if (projectile.isValid) projectile.remove();

  dimension.playSound("random.glass", center, { volume: 1.0, pitch: 0.7 });
  for (let i = 0; i < 24; i++) {
    dimension.spawnParticle("stonecraft:abyss_soul", {
      x: center.x + (Math.random() - 0.5) * 0.7,
      y: center.y + (Math.random() - 0.5) * 0.7,
      z: center.z + (Math.random() - 0.5) * 0.7,
    });
  }
  system.runTimeout(() => handled.delete(projectile.id), 20);
}

world.afterEvents.projectileHitBlock.subscribe(onProjectileHit);
world.afterEvents.projectileHitEntity.subscribe(onProjectileHit);
