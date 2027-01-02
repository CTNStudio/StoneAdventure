//千目悬空伤害档位：Boss、凝视珠、投掷深渊之眼共用
export const gazeDamageTiers = {
  normal: { radius: 4, halfHeight: 4.5, pulseDamage: 4, finalDamage: 5 },
  phaseTwo: { radius: 4.5, halfHeight: 5, pulseDamage: 4, finalDamage: 6 },
};

const excludedTypes = new Set([
  "stonecraft:sky_gaze_controller",
  "stonecraft:sky_gaze_eye_plane",
  "stonecraft:sky_gaze_beam",
]);

function heightOf(entity) {
  if (entity.typeId === "minecraft:player") return 1.8;
  if (entity.typeId === "stonecraft:abyss_worm") return 0.6;
  if (entity.typeId === "stonecraft:abyss_beast") return 3.5;
  const head = entity.getHeadLocation?.();
  if (head) return Math.max(0.6, head.y - entity.location.y + 0.5);
  return 1.8;
}

export function damageInGazeCylinder(dimension, source, center, radius, halfHeight, amount) {
  for (const victim of dimension.getEntities({
    location: center,
    maxDistance: Math.hypot(radius, halfHeight) + 1,
  })) {
    if (!victim.isValid || victim.id === source?.id) continue;
    if (excludedTypes.has(victim.typeId)) continue;
    if (!victim.getComponent("minecraft:health")) continue;
    const dx = victim.location.x - center.x;
    const dz = victim.location.z - center.z;
    if (dx * dx + dz * dz > radius * radius) continue;
    if (Math.abs(victim.location.y + heightOf(victim) * 0.5 - center.y) > halfHeight) continue;
    victim.applyDamage(amount, {
      cause: "magic",
      damagingEntity: source?.isValid ? source : undefined,
    });
  }
}
