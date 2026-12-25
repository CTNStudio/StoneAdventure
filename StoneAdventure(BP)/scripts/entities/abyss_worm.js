import { world, system } from "@minecraft/server";

const wormType = "stonecraft:abyss_worm";
const armorCauses = new Set(["entityAttack", "projectile", "entityExplosion", "blockExplosion", "contact", "fallingBlock", "thorns", "ramAttack", "piston"]);
const sculkBlocks = new Set([
  "minecraft:sculk",
  "minecraft:sculk_vein",
  "minecraft:sculk_catalyst",
  "minecraft:sculk_shrieker",
]);
const states = new Map();

function healthOf(entity) {
  return entity.getComponent("minecraft:health");
}

function isAlive(entity) {
  if (!entity || entity.isValid === false) return false;
  const health = healthOf(entity);
  return !!health && health.currentValue > 0;
}

function findTarget(worm) {
  const forcedId = worm.getDynamicProperty("stonecraft:abyss_target");
  if (typeof forcedId === "string") {
    const forced = world.getEntity?.(forcedId);
    if (forced && isAlive(forced)) {
      const fdx = forced.location.x - worm.location.x;
      const fdy = forced.location.y - worm.location.y;
      const fdz = forced.location.z - worm.location.z;
      if (fdx * fdx + fdy * fdy + fdz * fdz <= 24 * 24) return forced;
    }
  }
  let best;
  let bestDist = 24 * 24;
  const candidates = [
    ...worm.dimension.getPlayers({ location: worm.location, maxDistance: 24 }),
    ...worm.dimension.getEntities({ type: "minecraft:iron_golem", location: worm.location, maxDistance: 24 }),
  ];
  for (const candidate of candidates) {
    if (candidate.isValid === false) continue;
    const mode = String(candidate.getGameMode?.() ?? "").toLowerCase();
    if (mode === "creative" || mode === "spectator") continue;
    const dx = candidate.location.x - worm.location.x;
    const dy = candidate.location.y - worm.location.y;
    const dz = candidate.location.z - worm.location.z;
    const dist = dx * dx + dy * dy + dz * dz;
    if (dist <= bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

function tickWorm(st) {
  const worm = st.worm;
  const health = healthOf(worm);
  if (!health || health.currentValue <= 0) return;
  if (st.meleeCooldown > 0) st.meleeCooldown--;
  const below = worm.dimension.getBlock({
    x: Math.floor(worm.location.x),
    y: Math.floor(worm.location.y) - 1,
    z: Math.floor(worm.location.z),
  });
  const onSculk = !!below && sculkBlocks.has(below.typeId);
  if (onSculk !== st.onSculk) {
    st.onSculk = onSculk;
    worm.triggerEvent(onSculk ? "stonecraft:sculk_speed" : "stonecraft:land_speed");
  }
  const target = findTarget(worm);
  if (!target) return;
  const dx = target.location.x - worm.location.x;
  const dy = target.location.y - worm.location.y;
  const dz = target.location.z - worm.location.z;
  if (st.meleeCooldown <= 0 && dx * dx + dy * dy + dz * dz <= 3.16) {
    target.applyDamage(5, { cause: "entityAttack", damagingEntity: worm });
    st.meleeCooldown = 20;
  }
}

function tickAll() {
  const seen = new Set();
  for (const dimensionId of ["overworld", "nether", "the_end"]) {
    for (const worm of world.getDimension(dimensionId).getEntities({ type: wormType })) {
      if (!worm.isValid) continue;
      seen.add(worm.id);
      let st = states.get(worm.id);
      if (!st) {
        st = { worm, onSculk: false, meleeCooldown: 0 };
        states.set(worm.id, st);
      } else if (st.worm !== worm) {
        st.worm = worm;
      }
      tickWorm(st);
    }
  }
  for (const id of states.keys()) {
    if (!seen.has(id)) states.delete(id);
  }
}

world.afterEvents.entityDie.subscribe((event) => {
  if (event.deadEntity?.typeId === wormType) states.delete(event.deadEntity.id);
});

world.beforeEvents.entityHurt.subscribe((event) => {
  const victim = event.hurtEntity;
  if (!victim || victim.typeId !== wormType) return;
  if (!armorCauses.has(event.damageSource?.cause)) return;
  const armor = Math.max(6 / 5, Math.min(20, 6 - event.damage / 2)); // 6 护甲 / 0 韧性
  event.damage *= 1 - armor / 25;
});

system.runInterval(tickAll, 1);
