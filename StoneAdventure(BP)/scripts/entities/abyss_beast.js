import { world, system, MolangVariableMap } from "@minecraft/server";
import { drawSonicLine } from "./abyss_eye_skygaze.js";

const beastType = "stonecraft:abyss_beast";
const soul = "stonecraft:sculk_soul";
const sculkChargePop = "minecraft:sculk_charge_pop_particle";
const explosionManual = "minecraft:explosion_manual";
const states = new Map();
const armorCauses = new Set(["entityAttack", "projectile", "entityExplosion", "blockExplosion", "contact", "fallingBlock", "thorns", "ramAttack", "piston"]);
const abyssGround = new Set([
  "minecraft:sculk",
  "minecraft:sculk_catalyst",
  "minecraft:sculk_shrieker",
  "minecraft:sculk_sensor",
  "minecraft:calibrated_sculk_sensor",
  "minecraft:deepslate",
  "minecraft:cobbled_deepslate",
  "minecraft:deepslate_bricks",
  "minecraft:deepslate_tiles",
]);

function healthOf(entity) {
  return entity.getComponent("minecraft:health");
}

function isAlive(entity) {
  if (!entity || entity.isValid === false) return false;
  const health = healthOf(entity);
  return !!health && health.currentValue > 0;
}

function heightOf(entity) {
  if (entity.typeId === "minecraft:player") return 1.8;
  if (entity.typeId === "stonecraft:abyss_worm") return 0.6;
  if (entity.typeId === beastType) return 3.5;
  return 1.8;
}

function centerY(entity) {
  return entity.location.y + heightOf(entity) * 0.5;
}

function hasLineOfSight(beast, target) {
  const from = { x: beast.location.x, y: beast.location.y + 3.0, z: beast.location.z };
  const to = target.getHeadLocation();
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist < 0.5) return true;
  return !beast.dimension.getBlockFromRay(
    from,
    { x: dx / dist, y: dy / dist, z: dz / dist },
    { maxDistance: dist - 0.5, includeLiquidBlocks: false, includePassableBlocks: false }
  );
}

function findTarget(beast) {
  const forcedId = beast.getDynamicProperty("stonecraft:abyss_target");
  if (typeof forcedId === "string") {
    const forced = world.getEntity?.(forcedId);
    if (forced && isAlive(forced)) {
      const fdx = forced.location.x - beast.location.x;
      const fdy = forced.location.y - beast.location.y;
      const fdz = forced.location.z - beast.location.z;
      if (fdx * fdx + fdy * fdy + fdz * fdz <= 40 * 40) return forced;
    }
  }
  let best;
  let bestDist = 40 * 40;
  const candidates = [
    ...beast.dimension.getPlayers({ location: beast.location, maxDistance: 40 }),
    ...beast.dimension.getEntities({ type: "minecraft:iron_golem", location: beast.location, maxDistance: 40 }),
  ];
  for (const candidate of candidates) {
    if (candidate.isValid === false) continue;
    const mode = String(candidate.getGameMode?.() ?? "").toLowerCase();
    if (mode === "creative" || mode === "spectator") continue;
    const dx = candidate.location.x - beast.location.x;
    const dy = candidate.location.y - beast.location.y;
    const dz = candidate.location.z - beast.location.z;
    const dist = dx * dx + dy * dy + dz * dz;
    if (dist <= bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

function burst(dimension, id, x, y, z, count, spreadX, spreadY, spreadZ) {
  for (let i = 0; i < count; i++) {
    safeParticle(dimension, id, {
      x: x + (Math.random() * 2 - 1) * spreadX,
      y: y + (Math.random() * 2 - 1) * spreadY,
      z: z + (Math.random() * 2 - 1) * spreadZ,
    });
  }
}

let soulMolang;

function soulVariables() {
  if (!soulMolang) {
    soulMolang = new MolangVariableMap();
    soulMolang.setVector3("variable.direction", { x: 0, y: 1, z: 0 });
  }
  return soulMolang;
}

function randomDirectionMolang() {
  const molang = new MolangVariableMap();
  const y = Math.random() * 2 - 1;
  const angle = Math.random() * Math.PI * 2;
  const radius = Math.sqrt(Math.max(0, 1 - y * y));
  molang.setVector3("variable.direction", {
    x: Math.cos(angle) * radius,
    y,
    z: Math.sin(angle) * radius,
  });
  return molang;
}

function safeParticle(dimension, id, location, molang) {
  try {
    let variables = molang;
    if (!variables) {
      if (id === soul) variables = soulVariables();
      else if (id === sculkChargePop) variables = randomDirectionMolang();
    }
    if (variables) dimension.spawnParticle(id, location, variables);
    else dimension.spawnParticle(id, location);
  } catch (error) {
    if (error?.name !== "LocationInUnloadedChunkError" && !String(error?.message ?? error).includes("LocationInUnloadedChunkError")) throw error;
  }
}

function play(dimension, id, location, volume, pitch) {
  dimension.playSound(id, location, { volume, pitch });
}

function newState(beast) {
  return {
    beast,
    slamTicks: 0,
    slamCooldown: 0,
    shriekTicks: 0,
    shriekCooldown: 0,
    skillFired: false,
    tickCount: 0,
    meleeCooldown: 0,
  };
}

function slamImpact(st) {
  const beast = st.beast;
  const dimension = beast.dimension;
  const ox = beast.location.x;
  const oy = beast.location.y;
  const oz = beast.location.z;
  for (const victim of dimension.getEntities({ location: beast.location, maxDistance: 16 })) {
    if (victim.id === beast.id || victim.typeId === beastType || victim.typeId === "stonecraft:sky_gaze_beam" || victim.typeId === "stonecraft:sky_gaze_eye_plane" || !isAlive(victim)) continue;
    const dx = victim.location.x - ox;
    const dz = victim.location.z - oz;
    if (Math.abs(dx) > 6.75 || Math.abs(dz) > 6.75) continue;
    if (victim.location.y + heightOf(victim) < oy - 6 || victim.location.y > oy + 9.5) continue;
    if (!hasLineOfSight(beast, victim)) continue;
    victim.applyDamage(9, { cause: "entityAttack", damagingEntity: beast });
    if (isAlive(victim)) victim.addEffect("slowness", 120, { amplifier: 2, showParticles: true });
    const length = Math.max(0.01, Math.hypot(dx, dz));
    victim.applyKnockback({ x: (dx / length) * 1.3, z: (dz / length) * 1.3 }, 0.6);
  }
  burst(dimension, soul, ox, oy + 0.4, oz, 70, 3.4, 0.25, 3.4);
  burst(dimension, explosionManual, ox, oy + 0.6, oz, 3, 1.6, 0.1, 1.6);
  play(dimension, "mob.warden.attack_impact", beast.location, 2.0, 0.7);
  play(dimension, "block.sculk_catalyst.bloom", beast.location, 1.4, 0.6);
}

function shriekBurst(st) {
  const beast = st.beast;
  const dimension = beast.dimension;
  const ox = beast.location.x;
  const oy = beast.location.y;
  const oz = beast.location.z;
  for (const victim of dimension.getEntities({ location: beast.location, maxDistance: 34 })) {
    if (victim.id === beast.id || victim.typeId === beastType || victim.typeId === "stonecraft:sky_gaze_beam" || victim.typeId === "stonecraft:sky_gaze_eye_plane" || !isAlive(victim)) continue;
    const dx = victim.location.x - ox;
    const dz = victim.location.z - oz;
    if (Math.abs(dx) > 16.75 || Math.abs(dz) > 16.75) continue;
    if (victim.location.y + heightOf(victim) < oy - 16 || victim.location.y > oy + 19.5) continue;
    victim.applyDamage(5, { cause: "magic" });
    if (isAlive(victim)) {
      victim.addEffect("darkness", 220, { amplifier: 0, showParticles: true });
      victim.addEffect("slowness", 100, { amplifier: 1, showParticles: true });
    }
    const ey = oy + 2.4;
    drawSonicLine(dimension, { x: ox, y: ey, z: oz }, { x: victim.location.x, y: centerY(victim), z: victim.location.z });
  }
  safeParticle(dimension, "minecraft:sonic_explosion", { x: ox, y: oy + 2.4, z: oz });
  play(dimension, "mob.warden.sonic_boom", beast.location, 2.0, 0.8);
}

function sculkRegen(st) {
  const beast = st.beast;
  const health = healthOf(beast);
  if (!health || health.currentValue >= health.effectiveMax) return;
  const block = beast.dimension.getBlock({
    x: Math.floor(beast.location.x),
    y: Math.floor(beast.location.y) - 1,
    z: Math.floor(beast.location.z),
  });
  if (!block || !abyssGround.has(block.typeId)) return;
  health.setCurrentValue(Math.min(health.effectiveMax, health.currentValue + 4));
  burst(beast.dimension, soul, beast.location.x, beast.location.y + 1.2, beast.location.z, 8, 0.5, 0.8, 0.5);
}

function beginSlam(st) {
  const beast = st.beast;
  st.slamTicks = 26;
  st.slamCooldown = 160;
  st.skillFired = false;
  play(beast.dimension, "mob.warden.roar", beast.location, 1.6, 0.75);
  burst(beast.dimension, sculkChargePop, beast.location.x, beast.location.y + 2.6, beast.location.z, 18, 0.6, 0.4, 0.6);
}

function beginShriek(st) {
  st.shriekTicks = 40;
  st.shriekCooldown = 240;
  st.skillFired = false;
  play(st.beast.dimension, "block.sculk_shrieker.shriek", st.beast.location, 2.0, 0.7);
}

function tickBeast(st) {
  const beast = st.beast;
  const health = healthOf(beast);
  if (!health || health.currentValue <= 0) return;
  st.tickCount++;
  if (st.slamCooldown > 0) st.slamCooldown--;
  if (st.shriekCooldown > 0) st.shriekCooldown--;
  if (st.meleeCooldown > 0) st.meleeCooldown--;
  if (st.slamTicks > 0) {
    st.slamTicks--;
    if (!st.skillFired && st.slamTicks <= 14) {
      st.skillFired = true;
      slamImpact(st);
    }
    return;
  }
  if (st.shriekTicks > 0) {
    st.shriekTicks--;
    if (!st.skillFired && st.shriekTicks <= 20) {
      st.skillFired = true;
      shriekBurst(st);
    }
    return;
  }
  if (st.tickCount % 40 === 0) sculkRegen(st);
  const target = findTarget(beast);
  if (!target) return;
  const dx = target.location.x - beast.location.x;
  const dy = target.location.y - beast.location.y;
  const dz = target.location.z - beast.location.z;
  const distSqr = dx * dx + dy * dy + dz * dz;
  if (st.meleeCooldown <= 0 && distSqr <= 9.6) {
    target.applyDamage(14, { cause: "entityAttack", damagingEntity: beast });
    st.meleeCooldown = 20;
  }
  if (st.slamCooldown <= 0 && distSqr <= 36 && hasLineOfSight(beast, target)) {
    beginSlam(st);
  } else if (st.shriekCooldown <= 0 && distSqr <= 400 && hasLineOfSight(beast, target)) {
    beginShriek(st);
  }
}

function tickAll() {
  const seen = new Set();
  for (const dimensionId of ["overworld", "nether", "the_end"]) {
    for (const beast of world.getDimension(dimensionId).getEntities({ type: beastType })) {
      if (!beast.isValid) continue;
      seen.add(beast.id);
      let st = states.get(beast.id);
      if (!st) {
        st = newState(beast);
        states.set(beast.id, st);
      } else if (st.beast !== beast) {
        st.beast = beast;
      }
      tickBeast(st);
    }
  }
  for (const id of states.keys()) {
    if (!seen.has(id)) states.delete(id);
  }
}

world.afterEvents.entityDie.subscribe((event) => {
  if (event.deadEntity?.typeId === beastType) states.delete(event.deadEntity.id);
});

world.beforeEvents.entityHurt.subscribe((event) => {
  const victim = event.hurtEntity;
  if (!victim || victim.typeId !== beastType) return;
  const cause = event.damageSource?.cause;
  if (cause === "fall") {
    event.damage = 0;
    return;
  }
  if (!armorCauses.has(cause)) return;
  const armor = Math.max(12 / 5, Math.min(20, 12 - event.damage / 3.5)); // 12 护甲 / 6 韧性
  event.damage *= 1 - armor / 25;
});

system.runInterval(tickAll, 1);
