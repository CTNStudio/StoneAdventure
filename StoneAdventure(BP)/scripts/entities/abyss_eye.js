import { world, system, MolangVariableMap } from "@minecraft/server";
import { percentOf, protectionOf, setPercent, petrificationGainMultiplier } from "../petrification/petrify.js";
import { drawSonicLine, spawnGazeFinish } from "./abyss_eye_skygaze.js";
import { clearSkyGaze, startSkyGaze } from "./sky_gaze_controller.js";
import { gazeDamageTiers } from "./sky_gaze_damage.js";
import { displayMessage, messageChannels } from "../messageManager.js";

const bossType = "stonecraft:abyss_eye";
const addTypes = new Set(["stonecraft:abyss_beast", "stonecraft:abyss_worm"]);
const excludedTypes = new Set([bossType, "stonecraft:sky_gaze_controller", "stonecraft:sky_gaze_beam", "stonecraft:sky_gaze_eye_plane", ...addTypes]);
const phaseKey = "stonecraft:abyss_phase2";
const phaseIntroKey = "stonecraft:abyss_intro_left";
const PHASE_TWO_INTRO_TICKS = 72;
const SKILL_DEBUFF_CHANCE = 0.35;

const sound = {
  ambient: "entity.abyss_eye.ambient",
  hurt: "entity.abyss_eye.hurt",
  death: "entity.abyss_eye.death",
  roar: "entity.abyss_eye.roar",
  phaseTransition: "entity.abyss_eye.phase_transition",
  gazeCharge: "entity.abyss_eye.gaze_charge",
  gazeFire: "entity.abyss_eye.gaze_fire",
  gazeHit: "entity.abyss_eye.gaze_hit",
  gazePulse: "entity.abyss_eye.gaze_pulse",
  gazeBurst: "entity.abyss_eye.gaze_burst",
  petrifyCharge: "entity.abyss_eye.petrify_charge",
  petrifyScan: "entity.abyss_eye.petrify_scan",
  volleyCharge: "entity.abyss_eye.volley_charge",
  volley: "entity.abyss_eye.volley",
  orbPop: "entity.abyss_eye.orb_pop",
  tideCharge: "entity.abyss_eye.tide_charge",
  tide: "entity.abyss_eye.tide",
  shift: "entity.abyss_eye.shift",
  shiftArrive: "entity.abyss_eye.shift_arrive",
  decoy: "entity.abyss_eye.decoy",
  call: "entity.abyss_eye.call",
  callSpawn: "entity.abyss_eye.call_spawn",
  finaleLock: "entity.abyss_eye.finale_lock",
  finaleStrike: "entity.abyss_eye.finale_strike",
  tripleCharge: "entity.abyss_eye.triple_charge",
  tripleFire: "entity.abyss_eye.triple_fire",
  tripleHit: "entity.abyss_eye.triple_hit",
  triplePulse: "entity.abyss_eye.triple_pulse",
  tripleBurst: "entity.abyss_eye.triple_burst",
  riftLock: "entity.abyss_eye.rift_lock",
  riftCut: "entity.abyss_eye.rift_cut",
  singularityPull: "entity.abyss_eye.singularity_pull",
  singularityBeat: "entity.abyss_eye.singularity_beat",
  singularity: "entity.abyss_eye.singularity",
  beamsCharge: "entity.abyss_eye.beams_charge",
  beamsOpen: "entity.abyss_eye.beams_open",
  beamsSweep: "entity.abyss_eye.beams_sweep",
  swarm: "entity.abyss_eye.swarm",
  swarmSpawn: "entity.abyss_eye.swarm_spawn",
  stormCharge: "entity.abyss_eye.storm_charge",
  stormOpen: "entity.abyss_eye.storm_open",
  stormWave: "entity.abyss_eye.storm_wave",
  stormLast: "entity.abyss_eye.storm_last",
};

const soul = "stonecraft:sculk_soul";
const soulFireFlame = "minecraft:blue_flame_particle";
const sculkChargePop = "minecraft:sculk_charge_pop_particle";
const portalDirectional = "minecraft:portal_directional";
const sonic = "minecraft:sonic_explosion";
const explosionManual = "minecraft:explosion_manual";
const warnDust = "stonecraft:dust_warn";
const safeDust = "stonecraft:dust_safe";
const abyssDust = "stonecraft:dust_abyss";
const voidDust = "stonecraft:dust_void";
const petrifyDust = "stonecraft:dust_petrify";
const passableBlocks = new Set([
  "minecraft:short_grass", "minecraft:tall_grass", "minecraft:tallgrass", "minecraft:fern", "minecraft:large_fern",
  "minecraft:deadbush", "minecraft:seagrass", "minecraft:tall_seagrass", "minecraft:kelp", "minecraft:vine",
  "minecraft:sculk_vein", "minecraft:torch", "minecraft:redstone_torch", "minecraft:soul_torch",
  "minecraft:fire", "minecraft:soul_fire", "minecraft:light_block", "minecraft:structure_void",
]);
const armorCauses = new Set(["entityAttack", "projectile", "entityExplosion", "blockExplosion", "contact", "fallingBlock", "thorns", "ramAttack", "piston"]);

const skill = {
  gaze: 1,
  petrify: 2,
  volley: 3,
  tide: 4,
  shift: 5,
  call: 6,
  finale: 7,
  p2Gaze: 8,
  p2Rift: 9,
  p2Singularity: 10,
  p2Beams: 11,
  p2Swarm: 12,
  p2Storm: 13,
};

const states = new Map();

function newState(boss) {
  return {
    boss,
    phaseTwo: false,
    pendingPhaseHeal: false,
    pendingHealTicks: 0,
    synced: false,
    active: 0,
    elapsed: 0,
    castGap: 0,
    cooldown: {
      gaze: 60,
      petrify: 160,
      volley: 220,
      tide: 280,
      shift: 120,
      call: 300,
      finale: 420,
      p2Gaze: 0,
      p2Rift: 0,
      p2Singularity: 0,
      p2Beams: 0,
      p2Swarm: 0,
      p2Storm: 0,
    },
    kiteTicks: 0,
    lastStandUsed: false,
    forcedTarget: undefined,
    meleeCooldown: 0,
    anchor: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    lift: 0,
    groundCheck: 0,
    ambientTicks: 0,
    introLeft: 0,
    gaze: [],
    orbs: [],
    tideRadius: 2.5,
    tideHit: new Set(),
    shiftDest: { x: 0, y: 0, z: 0 },
    decoy: { x: 0, y: 0, z: 0, ticks: 0 },
    finale: { baseY: 0, eyeAngle: 0, strikes: [], serial: 0 },
    rift: [{ armed: false }, { armed: false }],
    sing: { x: 0, y: 0, z: 0, imploded: false },
    beams: { angle: 0 },
    storm: { baseY: 0, angle: 0 },
  };
}

function play(dimension, id, location, volume = 1, pitch = 1) {
  dimension.playSound(id, location, { volume, pitch });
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

function particle(dimension, id, x, y, z, molang) {
  try {
    let variables = molang;
    if (!variables) {
      if (id === soul) variables = soulVariables();
      else if (id === sculkChargePop || id === portalDirectional) variables = randomDirectionMolang();
    }
    if (variables) dimension.spawnParticle(id, { x, y, z }, variables);
    else dimension.spawnParticle(id, { x, y, z });
  } catch (error) {
    if (!isUnloadedError(error)) throw error;
  }
}

function isUnloadedError(error) {
  const name = error?.name ?? "";
  const text = String(error?.message ?? error);
  return name === "LocationInUnloadedChunkError" || name === "LocationOutOfWorldBoundariesError"
    || text.includes("LocationInUnloadedChunkError") || text.includes("LocationOutOfWorldBoundariesError") || text.includes("outside of the world boundaries");
}

function blockLoaded(dimension, x, y, z) {
  return getBlockSafe(dimension, x, y, z) !== undefined;
}

function getBlockSafe(dimension, x, y, z) {
  try {
    return dimension.getBlock({ x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) });
  } catch (error) {
    if (!isUnloadedError(error)) throw error;
    return undefined;
  }
}

function burst(dimension, id, x, y, z, count, spreadX, spreadY, spreadZ) {
  for (let i = 0; i < count; i++) {
    particle(
      dimension, id,
      x + (Math.random() * 2 - 1) * spreadX,
      y + (Math.random() * 2 - 1) * spreadY,
      z + (Math.random() * 2 - 1) * spreadZ
    );
  }
}

function drawLine(dimension, id, from, to, count) {
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    particle(dimension, id, from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, from.z + (to.z - from.z) * t);
  }
}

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
  if (entity.typeId === "stonecraft:abyss_beast") return 3.5;
  const head = entity.getHeadLocation?.();
  if (head) return Math.max(0.6, head.y - entity.location.y + 0.5);
  return 1.8;
}

function bodyCenterY(entity) {
  return entity.location.y + heightOf(entity) * 0.5;
}

function isHostile(entity, boss) {
  if (!entity || entity.id === boss.id) return false;
  if (excludedTypes.has(entity.typeId)) return false;
  return isAlive(entity);
}

function addEffect(entity, id, durationTicks, amplifier, showParticles = true) {
  if (!isAlive(entity)) return;
  entity.addEffect(id, durationTicks, { amplifier, showParticles });
}

function harm(entity, amount) {
  entity.applyDamage(amount, { cause: "magic" });
}

function isSolidBlock(block) {
  return !!block && block.isAir !== true && block.isLiquid !== true && !passableBlocks.has(block.typeId);
}

function surfaceY(dimension, x, z, refY) {
  for (let y = Math.floor(refY + 1); y >= Math.floor(refY - 5); y--) {
    const block = getBlockSafe(dimension, x, y, z);
    if (block === undefined) return refY + 0.15;
    if (isSolidBlock(block)) return y + 1.06;
  }
  return refY + 0.15;
}

function findStandY(dimension, x, z, refY) {
  for (let y = Math.floor(refY + 3); y >= Math.floor(refY - 6); y--) {
    const bx = Math.floor(x);
    const bz = Math.floor(z);
    if (!isSolidBlock(getBlockSafe(dimension, bx, y, bz))) continue;
    const above1 = getBlockSafe(dimension, bx, y + 1, bz);
    const above2 = getBlockSafe(dimension, bx, y + 2, bz);
    if (above1 === undefined || above2 === undefined) return NaN;
    if (!isSolidBlock(above1) && !isSolidBlock(above2)) return y + 1;
  }
  return NaN;
}

function hasLineOfSightFrom(dimension, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist < 0.5) return true;
  const hit = dimension.getBlockFromRay(
    from,
    { x: dx / dist, y: dy / dist, z: dz / dist },
    { maxDistance: dist - 0.5, includeLiquidBlocks: false, includePassableBlocks: false }
  );
  return !hit;
}

function hasLineOfSight(boss, target) {
  return hasLineOfSightFrom(boss.dimension, { x: boss.location.x, y: boss.location.y + 1.7, z: boss.location.z }, target.getHeadLocation());
}

function chestOf(target) {
  return { x: target.location.x, y: target.location.y + heightOf(target) * 0.55, z: target.location.z };
}

function clearanceAbove(dimension, center) {
  const hit = dimension.getBlockFromRay(
    center,
    { x: 0, y: 1, z: 0 },
    { maxDistance: 10, includeLiquidBlocks: false, includePassableBlocks: false }
  );
  if (!hit) return 10;
  const hitY = hit.faceLocation?.y ?? hit.block.location.y;
  return Math.max(0, hitY - center.y);
}

function gazeElevation(clearance) {
  const rise = (clearance - 1.5) / 9.544;
  return Math.asin(Math.max(Math.sin((12 * Math.PI) / 180), Math.min(Math.sin((30 * Math.PI) / 180), rise)));
}

function gazeClearance(boss, target) {
  return clearanceAbove(boss.dimension, chestOf(target));
}

function approachAngle(current, target, maxDelta) {
  const diff = ((((target - current) % 360) + 540) % 360) - 180;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

function faceToward(st, target, maxDeg) {
  const boss = st.boss;
  const dx = target.location.x - boss.location.x;
  const dz = target.location.z - boss.location.z;
  const dy = bodyCenterY(target) - (boss.location.y + 1.2);
  const targetYaw = (Math.atan2(dz, dx) * 180) / Math.PI - 90;
  const targetPitch = (-Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
  st.yaw = approachAngle(st.yaw, targetYaw, maxDeg);
  st.pitch = Math.max(-90, Math.min(90, approachAngle(st.pitch, targetPitch, maxDeg)));
}

function findTarget(st) {
  const boss = st.boss;
  if (st.forcedTarget) {
    const forced = st.forcedTarget;
    if (isAlive(forced) && !excludedTypes.has(forced.typeId)) {
      const fdx = forced.location.x - boss.location.x;
      const fdy = forced.location.y - boss.location.y;
      const fdz = forced.location.z - boss.location.z;
      if (fdx * fdx + fdy * fdy + fdz * fdz <= 48 * 48) return forced;
    }
    st.forcedTarget = undefined;
  }
  let best;
  let bestDist = 48 * 48;
  for (const player of boss.dimension.getPlayers({ location: boss.location, maxDistance: 48 })) {
    if (player.isValid === false) continue;
    const mode = String(player.getGameMode?.() ?? "").toLowerCase();
    if (mode === "creative" || mode === "spectator") continue;
    const dx = player.location.x - boss.location.x;
    const dy = player.location.y - boss.location.y;
    const dz = player.location.z - boss.location.z;
    const dist = dx * dx + dy * dy + dz * dz;
    if (dist <= bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return best;
}

function addsAlive(st) {
  const boss = st.boss;
  let count = 0;
  for (const entity of boss.dimension.getEntities({ location: boss.location, maxDistance: 66 })) {
    if (addTypes.has(entity.typeId) && isAlive(entity)) count++;
  }
  return count;
}

function setAnchor(st) {
  const boss = st.boss;
  st.anchor = { x: boss.location.x, y: boss.location.y, z: boss.location.z };
  const rotation = boss.getRotation();
  st.yaw = rotation.y;
  st.pitch = rotation.x;
  st.lift = 0;
}

function applyRoot(st) {
  const boss = st.boss;
  boss.clearVelocity();
  boss.teleport(
    { x: st.anchor.x, y: st.anchor.y + st.lift, z: st.anchor.z },
    { rotation: { x: st.pitch, y: st.yaw } }
  );
}

function groundBelow(dimension, x, z, refY, maxDrop) {
  const bx = Math.floor(x);
  const bz = Math.floor(z);
  for (let y = Math.floor(refY); y >= Math.floor(refY - maxDrop); y--) {
    const block = getBlockSafe(dimension, bx, y, bz);
    if (block === undefined) return NaN;
    if (isSolidBlock(block)) return y + 1;
  }
  return NaN;
}

/** 风暴抬升和阶段切换时把 Boss 收回地面。 */
function restoreLift(st) {
  if (st.lift <= 0) return;
  const boss = st.boss;
  const ground = groundBelow(boss.dimension, st.anchor.x, st.anchor.z, st.anchor.y, 48);
  const landY = Number.isFinite(ground) ? Math.min(st.anchor.y, ground) : st.anchor.y;
  boss.clearVelocity();
  boss.teleport({ x: st.anchor.x, y: landY, z: st.anchor.z }, { rotation: { x: st.pitch, y: st.yaw } });
  st.lift = 0;
}

function keepNearGround(st) {
  const boss = st.boss;
  const ground = groundBelow(boss.dimension, boss.location.x, boss.location.z, boss.location.y, 48);
  if (!Number.isFinite(ground)) return;
  if (boss.location.y - ground > 2.5) {
    boss.clearVelocity();
    boss.teleport({ x: boss.location.x, y: ground, z: boss.location.z }, { rotation: { x: st.pitch, y: st.yaw } });
  }
}

function startSkill(st, id) {
  st.active = id;
  st.elapsed = 0;
  st.lift = 0;
  setAnchor(st);
}

function clearAllBeams(st) {
  if (st?.boss?.id) clearSkyGaze(st.boss.id);
  if (st) st.gaze = [];
}

function endSkill(st) {
  clearAllBeams(st);
  st.active = 0;
  st.elapsed = 0;
  st.castGap = 24;
  st.lift = 0;
}

function tickCooldowns(st) {
  for (const key of Object.keys(st.cooldown)) {
    if (st.cooldown[key] > 0) st.cooldown[key]--;
  }
  if (st.castGap > 0) st.castGap--;
  if (st.meleeCooldown > 0) st.meleeCooldown--;
}

function drawGroundRing(st, cx, cz, refY, radius, particleId, points) {
  const dimension = st.boss.dimension;
  for (let k = 0; k < points; k++) {
    const a = (k * Math.PI * 2) / points;
    const x = cx + Math.cos(a) * radius;
    const z = cz + Math.sin(a) * radius;
    particle(dimension, particleId, x, surfaceY(dimension, x, z, refY), z);
  }
}

function victimsInCylinder(st, cx, cy, cz, radius, halfHeight) {
  const boss = st.boss;
  const found = [];
  for (const victim of boss.dimension.getEntities({
    location: { x: cx, y: cy, z: cz },
    maxDistance: Math.hypot(radius, halfHeight) + 1,
  })) {
    if (!isHostile(victim, boss)) continue;
    const dx = victim.location.x - cx;
    const dz = victim.location.z - cz;
    if (dx * dx + dz * dz > radius * radius) continue;
    if (Math.abs(bodyCenterY(victim) - cy) > halfHeight) continue;
    found.push(victim);
  }
  return found;
}

function damageInCylinder(st, cx, cy, cz, radius, halfHeight, amount, effectId, effectTicks, amplifier, effectChance = 1) {
  for (const victim of victimsInCylinder(st, cx, cy, cz, radius, halfHeight)) {
    harm(victim, amount);
    if (effectId && Math.random() < effectChance) addEffect(victim, effectId, effectTicks, amplifier);
  }
}

// ---------- 千目悬空 / 千目轮转 ----------

function startGazeWave(st, target, wave, offsetRad, phaseTwo) {
  const boss = st.boss;
  const dimension = boss.dimension;
  let x;
  let y;
  let z;
  let elevation;
  if (target && isAlive(target)) {
    x = target.location.x;
    y = target.location.y + heightOf(target) * 0.55;
    z = target.location.z;
    elevation = gazeElevation(gazeClearance(boss, target));
  } else if (wave > 0 && st.gaze[wave - 1]) {
    const previous = st.gaze[wave - 1];
    x = previous.x;
    y = previous.y;
    z = previous.z;
    elevation = previous.elevation;
  } else {
    x = boss.location.x;
    y = boss.location.y + 1;
    z = boss.location.z;
    elevation = gazeElevation(10);
  }
  const volley = { x, y, z, elevation, offset: offsetRad };
  st.gaze[wave] = volley;
  play(dimension, phaseTwo ? sound.tripleCharge : sound.gazeCharge, boss.location, 2.2, 1.0);
  startSkyGaze(dimension, { x, y, z }, elevation, offsetRad, phaseTwo, `${boss.id}#${wave}`);
}

function tickGazeVolley(st, local, volley, phaseTwo) {
  const boss = st.boss;
  const dimension = boss.dimension;
  const { x, y, z } = volley;
  const tier = phaseTwo ? gazeDamageTiers.phaseTwo : gazeDamageTiers.normal;
  if (local === 47) play(dimension, phaseTwo ? sound.tripleFire : sound.gazeFire, boss.location, 2.4, 1.0);
  if (local >= 54 && local < 109 && (local - 54) % 12 === 0) {
    const impact = local === 54;
    play(
      dimension,
      phaseTwo ? (impact ? sound.tripleHit : sound.triplePulse) : (impact ? sound.gazeHit : sound.gazePulse),
      { x, y, z },
      impact ? 1.65 : 0.78,
      1.0
    );
    damageInCylinder(st, x, y, z, tier.radius, tier.halfHeight, tier.pulseDamage, "darkness", 100, 0, SKILL_DEBUFF_CHANCE);
  }
  if (local === 109) {
    damageInCylinder(
      st, x, y, z, tier.radius, tier.halfHeight,
      tier.finalDamage, "slowness", phaseTwo ? 100 : 80, 2, SKILL_DEBUFF_CHANCE
    );
    burst(dimension, soul, x, y, z, phaseTwo ? 48 : 40, phaseTwo ? 2.4 : 2.2, phaseTwo ? 1.4 : 1.2, phaseTwo ? 2.4 : 2.2);
    if (phaseTwo) particle(dimension, sonic, x, y, z);
    play(dimension, phaseTwo ? sound.tripleBurst : sound.gazeBurst, { x, y, z }, phaseTwo ? 2.2 : 2.0, 1.0);
  }
  if (local >= 109 && local < 128) {
    spawnGazeFinish(dimension, { x, y, z }, local - 109);
  }
}

function startGaze(st, target) {
  startSkill(st, skill.gaze);
  st.cooldown.gaze = 240;
  st.gaze = [];
  startGazeWave(st, target, 0, 0, false);
}

function tickGaze(st, elapsed) {
  if (elapsed === 28) {
    const target = findTarget(st);
    startGazeWave(st, target, 1, (22.5 * Math.PI) / 180, false);
  }
  if (elapsed < 128) tickGazeVolley(st, elapsed, st.gaze[0], false);
  const secondLocal = elapsed - 28;
  if (secondLocal >= 0 && secondLocal < 128) tickGazeVolley(st, secondLocal, st.gaze[1], false);
  if (elapsed + 1 >= 156) endSkill(st);
}

function startP2Gaze(st, target) {
  startSkill(st, skill.p2Gaze);
  st.cooldown.p2Gaze = 260;
  st.gaze = [];
  startGazeWave(st, target, 0, 0, true);
}

function tickP2Gaze(st, elapsed) {
  for (let w = 1; w < 3; w++) {
    if (elapsed === w * 20) {
      const target = findTarget(st);
      startGazeWave(st, target, w, (w * 22.5 * Math.PI) / 180, true);
    }
  }
  for (let w = 0; w < 3; w++) {
    const local = elapsed - w * 20;
    if (local < 0 || local >= 128) continue;
    tickGazeVolley(st, local, st.gaze[w], true);
  }
  if (elapsed + 1 >= 168) endSkill(st);
}

// ---------- 石化凝视 ----------

function startPetrify(st) {
  startSkill(st, skill.petrify);
  st.cooldown.petrify = 360;
  play(st.boss.dimension, sound.petrifyCharge, st.boss.location, 1.8, 1.0);
}

function tickPetrify(st, elapsed, target) {
  const boss = st.boss;
  const dimension = boss.dimension;
  if (elapsed < 12) {
    if (target) faceToward(st, target, 3.0);
    if (elapsed % 2 === 0) burst(dimension, sculkChargePop, boss.location.x, boss.location.y + 1.3, boss.location.z, 4, 0.5, 0.2, 0.5);
    return;
  }
  const scan = elapsed - 12;
  if (target) faceToward(st, target, 1.5);
  if (scan >= 50) {
    endSkill(st);
    return;
  }
  const yawRad = (st.yaw * Math.PI) / 180;
  const fx = -Math.sin(yawRad);
  const fz = Math.cos(yawRad);
  const eye = { x: boss.location.x, y: boss.location.y + 1.3, z: boss.location.z };
  const apply = scan % 10 === 0;
  for (const victim of dimension.getEntities({ location: boss.location, maxDistance: 24 })) {
    if (!isHostile(victim, boss)) continue;
    const head = victim.getHeadLocation?.() ?? {
      x: victim.location.x,
      y: victim.location.y + heightOf(victim) * 0.85,
      z: victim.location.z,
    };
    const dx = victim.location.x - eye.x;
    const dz = victim.location.z - eye.z;
    const dy = head.y - eye.y;
    const flat = Math.hypot(dx, dz);
    if (Math.sqrt(dx * dx + dy * dy + dz * dz) > 22) continue;
    if (flat > 0.6 && (dx * fx + dz * fz) / flat < Math.cos((25 * Math.PI) / 180)) continue;
    if (Math.abs(dy) > 6 + flat * 0.45) continue;
    if (!hasLineOfSightFrom(dimension, { x: eye.x, y: boss.location.y + 1.7, z: eye.z }, head)) continue;
    if (scan % 3 === 0) drawLine(dimension, soul, eye, head, 10);
    if (apply) {
      addEffect(victim, "slowness", 40, 0);
      if (protectionOf(victim) === 0 && isAlive(victim)) {
        const cur = percentOf(victim);
        const gain = Math.ceil(3 * petrificationGainMultiplier(victim));
        if (cur < 100) setPercent(victim, Math.min(100, cur + gain));
      }
      burst(dimension, petrifyDust, victim.location.x, victim.location.y + 1.0, victim.location.z, 6, 0.3, 0.4, 0.3);
    }
  }
  if (apply) play(dimension, sound.petrifyScan, boss.location, 1.45, 1.0);
}

// ---------- 碎瞳弹幕 / 终焉风暴的瞳弹 ----------

function explodeOrb(st, x, y, z) {
  const boss = st.boss;
  const dimension = boss.dimension;
  const damage = st.phaseTwo ? 5 : 4;
  const darkness = st.phaseTwo ? 100 : 80;
  for (const victim of dimension.getEntities({ location: { x, y, z }, maxDistance: 4 })) {
    if (!isHostile(victim, boss)) continue;
    const dx = victim.location.x - x;
    const dy = bodyCenterY(victim) - y;
    const dz = victim.location.z - z;
    if (dx * dx + dy * dy + dz * dz > 9) continue;
    harm(victim, damage);
    if (Math.random() < SKILL_DEBUFF_CHANCE) addEffect(victim, "darkness", darkness, 0);
  }
  burst(dimension, soul, x, y, z, 18, 0.5, 0.5, 0.5);
  burst(dimension, soulFireFlame, x, y, z, 8, 0.3, 0.3, 0.3);
  play(dimension, sound.orbPop, { x, y, z }, 0.62, 1.0);
}

function spawnOrb(st, x, y, z, dx, dz, speed) {
  if (st.orbs.length >= 64) return;
  st.orbs.push({ x, y, z, vx: dx * speed, vy: 0, vz: dz * speed, age: 0 });
}

function tickOrbs(st) {
  const boss = st.boss;
  const dimension = boss.dimension;
  const orbLife = st.phaseTwo ? 80 : 50;
  for (let i = st.orbs.length - 1; i >= 0; i--) {
    const orb = st.orbs[i];
    orb.age++;
    const from = { x: orb.x, y: orb.y, z: orb.z };
    const to = { x: orb.x + orb.vx, y: orb.y + orb.vy, z: orb.z + orb.vz };
    particle(dimension, soulFireFlame, from.x, from.y, from.z);
    if (orb.age % 2 === 0) burst(dimension, soul, orb.x, orb.y, orb.z, 1, 0.05, 0.05, 0.05);
    const dist = Math.hypot(orb.vx, orb.vy, orb.vz);
    const hit = dimension.getBlockFromRay(
      from,
      { x: orb.vx / dist, y: orb.vy / dist, z: orb.vz / dist },
      { maxDistance: dist, includeLiquidBlocks: false, includePassableBlocks: false }
    );
    if (hit) {
      const point = hit.faceLocation ?? to;
      explodeOrb(st, point.x, point.y, point.z);
      st.orbs.splice(i, 1);
      continue;
    }
    orb.x = to.x;
    orb.y = to.y;
    orb.z = to.z;
    let struck = false;
    for (const victim of dimension.getEntities({ location: orb, maxDistance: 2 })) {
      if (!isHostile(victim, boss)) continue;
      const dx = victim.location.x - orb.x;
      const dz = victim.location.z - orb.z;
      if (dx * dx + dz * dz > 1.44) continue;
      if (orb.y < victim.location.y - 0.5 || orb.y > victim.location.y + heightOf(victim) + 0.5) continue;
      struck = true;
      break;
    }
    if (struck || orb.age >= orbLife) {
      explodeOrb(st, orb.x, orb.y, orb.z);
      st.orbs.splice(i, 1);
    }
  }
}

function startVolley(st) {
  startSkill(st, skill.volley);
  st.cooldown.volley = 280;
  play(st.boss.dimension, sound.volleyCharge, st.boss.location, 1.8, 1.0);
}

function tickVolley(st, elapsed) {
  const boss = st.boss;
  const dimension = boss.dimension;
  if (elapsed % 2 === 0) burst(dimension, soul, boss.location.x, boss.location.y + 1.2, boss.location.z, 6, 0.6, 0.4, 0.6);
  if (elapsed + 1 < 16) return;
  const originY = boss.location.y + 1.2;
  for (let k = 0; k < 12; k++) {
    const theta = (2 * Math.PI * k) / 12;
    const dx = Math.cos(theta);
    const dz = Math.sin(theta);
    spawnOrb(st, boss.location.x + dx * 1.6, originY, boss.location.z + dz * 1.6, dx, dz, 0.5);
  }
  play(dimension, sound.volley, boss.location, 1.8, 1.0);
  endSkill(st);
}

// ---------- 暗潮冲击 ----------

function startTide(st) {
  startSkill(st, skill.tide);
  st.cooldown.tide = 400;
  st.tideRadius = 2.5;
  st.tideHit = new Set();
  play(st.boss.dimension, sound.tideCharge, st.boss.location, 1.8, 1.0);
}

function tickTide(st, elapsed) {
  const boss = st.boss;
  const dimension = boss.dimension;
  if (elapsed < 40) {
    if (elapsed % 5 === 0) {
      drawGroundRing(st, boss.location.x, boss.location.z, boss.location.y, 14, warnDust, 56);
      drawGroundRing(st, boss.location.x, boss.location.z, boss.location.y, 2.5, safeDust, 20);
    }
    return;
  }
  const prev = st.tideRadius;
  const next = Math.min(14, prev + 1.5);
  st.tideRadius = next;
  if (prev <= 2.5) play(dimension, sound.tide, boss.location, 2.0, 1.0);
  for (let k = 0; k < 44; k++) {
    const a = (k * Math.PI * 2) / 44;
    const px = boss.location.x + Math.cos(a) * next;
    const pz = boss.location.z + Math.sin(a) * next;
    particle(dimension, soul, px, surfaceY(dimension, px, pz, boss.location.y) + 0.45, pz);
  }
  for (const victim of dimension.getEntities({ location: boss.location, maxDistance: 22 })) {
    if (!isHostile(victim, boss)) continue;
    if (victim.location.y + heightOf(victim) < boss.location.y - 16 || victim.location.y > boss.location.y + 17) continue;
    const dx = victim.location.x - boss.location.x;
    const dz = victim.location.z - boss.location.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.5 || dist > 14 || dist > next || dist <= prev) continue;
    if (st.tideHit.has(victim.id)) continue;
    st.tideHit.add(victim.id);
    harm(victim, 7);
    if (Math.random() < SKILL_DEBUFF_CHANCE) addEffect(victim, "darkness", 100, 0);
    victim.applyKnockback({ x: (dx / dist) * 1.2, z: (dz / dist) * 1.2 }, 0.35);
  }
  if (next >= 14) endSkill(st);
}

// ---------- 瞳影置换 ----------

function startShift(st, target) {
  startSkill(st, skill.shift);
  st.cooldown.shift = 320;
  st.kiteTicks = 0;
  const boss = st.boss;
  const dimension = boss.dimension;
  const view = target.getViewDirection?.();
  let hx = view?.x ?? 0;
  let hz = view?.z ?? 0;
  let hlen = Math.hypot(hx, hz);
  if (hlen < 0.05) {
    hx = target.location.x - boss.location.x;
    hz = target.location.z - boss.location.z;
    hlen = Math.max(0.01, Math.hypot(hx, hz));
  }
  hx /= hlen;
  hz /= hlen;
  let destX = target.location.x - hx * 6;
  let destZ = target.location.z - hz * 6;
  let destY = findStandY(dimension, destX, destZ, target.location.y);
  if (Number.isNaN(destY)) {
    destX = target.location.x;
    destY = target.location.y;
    destZ = target.location.z;
  }
  st.shiftDest = { x: destX, y: destY, z: destZ };
  play(dimension, sound.shift, boss.location, 1.8, 1.0);
}

function tickShift(st, elapsed, target) {
  const boss = st.boss;
  const dimension = boss.dimension;
  const dest = st.shiftDest;
  if (elapsed % 2 === 0) {
    burst(dimension, soul, boss.location.x, boss.location.y + 1.0, boss.location.z, 6, 1.0, 0.8, 1.0);
    burst(dimension, soul, dest.x, dest.y + 1.0, dest.z, 4, 0.4, 0.5, 0.4);
  }
  if (elapsed + 1 < 16) return;
  st.decoy = { x: boss.location.x, y: boss.location.y, z: boss.location.z, ticks: 20 };
  const teleported = boss.teleport({ x: dest.x, y: dest.y, z: dest.z }, { rotation: { x: st.pitch, y: st.yaw } });
  if (!teleported) boss.teleport(dest, { rotation: { x: st.pitch, y: st.yaw } });
  play(dimension, sound.shiftArrive, dest, 1.55, 1.0);
  burst(dimension, soul, dest.x, dest.y + 1.0, dest.z, 24, 0.6, 0.6, 0.6);
  burst(dimension, soul, st.decoy.x, st.decoy.y + 1.0, st.decoy.z, 24, 0.6, 0.6, 0.6);
  boss.clearVelocity();
  if (target) {
    faceToward(st, target, 180);
    boss.setRotation({ x: st.pitch, y: st.yaw });
  }
  endSkill(st);
}

function tickDecoy(st) {
  const decoy = st.decoy;
  if (decoy.ticks <= 0) return;
  decoy.ticks--;
  const boss = st.boss;
  const dimension = boss.dimension;
  if (decoy.ticks > 0) {
    if (decoy.ticks % 2 === 0) {
      burst(dimension, soul, decoy.x, decoy.y + 1.0, decoy.z, 2, 0.3, 0.4, 0.3);
      drawGroundRing(st, decoy.x, decoy.z, decoy.y, 4, warnDust, 32);
    }
    return;
  }
  for (const victim of dimension.getEntities({ location: decoy, maxDistance: 7 })) {
    if (!isHostile(victim, boss)) continue;
    const dx = victim.location.x - decoy.x;
    const dz = victim.location.z - decoy.z;
    if (dx * dx + dz * dz > 16) continue;
    if (victim.location.y + heightOf(victim) < decoy.y - 3 || victim.location.y > decoy.y + 4) continue;
    harm(victim, 6);
    if (Math.random() < SKILL_DEBUFF_CHANCE) addEffect(victim, "darkness", 80, 0);
  }
  burst(dimension, soul, decoy.x, decoy.y + 1.0, decoy.z, 50, 1.8, 1.0, 1.8);
  burst(dimension, explosionManual, decoy.x, decoy.y + 0.8, decoy.z, 2, 1.0, 0.2, 1.0);
  play(dimension, sound.decoy, decoy, 1.8, 1.0);
}

// ---------- 幽匿呼唤 / 深渊兽潮 ----------

function spawnAdd(st, typeId, location, target) {
  const entity = st.boss.dimension.spawnEntity(typeId, location, { initialPersistence: true });
  if (target && target.isValid !== false) entity.setDynamicProperty("stonecraft:abyss_target", target.id);
  entity.setRotation({ x: 0, y: Math.random() * 360 });
  return entity;
}

function startCall(st) {
  startSkill(st, skill.call);
  st.cooldown.call = 700;
  play(st.boss.dimension, sound.call, st.boss.location, 1.8, 1.0);
}

function tickCall(st, elapsed, target) {
  const boss = st.boss;
  const dimension = boss.dimension;
  if (elapsed % 5 === 0 || elapsed === 19) {
    drawGroundRing(st, boss.location.x, boss.location.z, boss.location.y, 3.5, safeDust, 24);
    burst(dimension, soul, boss.location.x, boss.location.y + 1.2, boss.location.z, 8, 1.4, 0.8, 1.4);
  }
  if (elapsed + 1 < 20) return;
  const base = Math.random() * Math.PI * 2;
  for (let k = 0; k < 3; k++) {
    const angle = base + (k * Math.PI * 2) / 3;
    const px = boss.location.x + Math.cos(angle) * 3.5;
    const pz = boss.location.z + Math.sin(angle) * 3.5;
    let py = findStandY(dimension, px, pz, boss.location.y);
    if (Number.isNaN(py)) py = boss.location.y;
    spawnAdd(st, k === 2 ? "stonecraft:abyss_beast" : "stonecraft:abyss_worm", { x: px, y: py, z: pz }, target);
    burst(dimension, soul, px, py + 0.8, pz, 24, 0.5, 0.6, 0.5);
  }
  play(dimension, sound.callSpawn, boss.location, 1.6, 1.0);
  endSkill(st);
}

function startP2Swarm(st) {
  startSkill(st, skill.p2Swarm);
  st.cooldown.p2Swarm = 600;
  play(st.boss.dimension, sound.swarm, st.boss.location, 2.4, 1.0);
}

function tickP2Swarm(st, elapsed, target) {
  const boss = st.boss;
  const dimension = boss.dimension;
  if (elapsed < 24) {
    if (elapsed % 5 === 0) drawGroundRing(st, boss.location.x, boss.location.z, boss.location.y, 4.8, abyssDust, 32);
    return;
  }
  const base = Math.random() * Math.PI * 2;
  for (let k = 0; k < 5; k++) {
    const angle = base + (k * Math.PI * 2) / 5;
    const px = boss.location.x + Math.cos(angle) * 4.8;
    const pz = boss.location.z + Math.sin(angle) * 4.8;
    let py = findStandY(dimension, px, pz, boss.location.y);
    if (Number.isNaN(py)) py = boss.location.y;
    spawnAdd(st, k < 2 ? "stonecraft:abyss_beast" : "stonecraft:abyss_worm", { x: px, y: py, z: pz }, target);
    burst(dimension, soul, px, py + 0.8, pz, 24, 0.5, 0.6, 0.5);
  }
  burst(dimension, soul, boss.location.x, boss.location.y + 1, boss.location.z, 60, 3.0, 1.0, 3.0);
  play(dimension, sound.swarmSpawn, boss.location, 2.4, 1.0);
  endSkill(st);
}

// ---------- 终幕·千目合璧 ----------

function startFinale(st) {
  startSkill(st, skill.finale);
  st.cooldown.finale = 900;
  st.finale = { baseY: st.anchor.y, eyeAngle: 0, strikes: [], serial: 0 };
  play(st.boss.dimension, sound.roar, st.boss.location, 2.2, 1.0);
  applyRoot(st);
}

function finaleEyePos(st, index) {
  const angle = st.finale.eyeAngle + (index * Math.PI) / 4;
  const boss = st.boss;
  return {
    x: boss.location.x + Math.cos(angle) * 10,
    y: st.finale.baseY + 5,
    z: boss.location.z + Math.sin(angle) * 10,
  };
}

function tickFinale(st, elapsed) {
  const boss = st.boss;
  const dimension = boss.dimension;
  const finale = st.finale;
  st.lift = Math.min(1.5, (elapsed + 1) * 0.04);
  finale.eyeAngle = elapsed * 0.012;
  for (let k = 0; k < 8; k++) {
    const pos = finaleEyePos(st, k);
    particle(dimension, soul, pos.x, pos.y, pos.z);
    if (elapsed % 10 === k) burst(dimension, soulFireFlame, pos.x, pos.y, pos.z, 3, 0.15, 0.15, 0.15);
  }
  if (elapsed >= 20 && (elapsed - 20) % 30 === 0) {
    for (const player of dimension.getPlayers({ location: boss.location, maxDistance: 32 })) {
      if (finale.strikes.length >= 16) break;
      if (!isAlive(player)) continue;
      if (String(player.getGameMode?.() ?? "").toLowerCase() === "spectator") continue;
      finale.strikes.push({
        x: player.location.x,
        y: player.location.y,
        z: player.location.z,
        timer: 20,
        eye: finale.serial % 8,
      });
      finale.serial++;
      try {
        player.playSound(sound.finaleLock, { volume: 0.8, pitch: 1.0 });
      } catch {
      }
    }
  }
  if (elapsed + 1 >= 240) {
    endSkill(st);
  }
}

function tickStrikes(st) {
  const finale = st.finale;
  if (!finale.strikes.length) return;
  const boss = st.boss;
  const dimension = boss.dimension;
  for (let i = finale.strikes.length - 1; i >= 0; i--) {
    const strike = finale.strikes[i];
    strike.timer--;
    if (strike.timer > 0) {
      if (strike.timer % 4 === 0 || strike.timer <= 3) drawGroundRing(st, strike.x, strike.z, strike.y, 1.5, warnDust, 16);
      continue;
    }
    for (const victim of dimension.getEntities({ location: strike, maxDistance: 6 })) {
      if (!isHostile(victim, boss)) continue;
      const dx = victim.location.x - strike.x;
      const dz = victim.location.z - strike.z;
      if (dx * dx + dz * dz > 2.25) continue;
      if (victim.location.y + heightOf(victim) < strike.y - 2 || victim.location.y > strike.y + 3.5) continue;
      harm(victim, 6);
      if (Math.random() < SKILL_DEBUFF_CHANCE) addEffect(victim, "darkness", 60, 0);
    }
    burst(dimension, soul, strike.x, strike.y + 0.8, strike.z, 26, 0.25, 2.6, 0.25);
    particle(dimension, sonic, strike.x, strike.y + 0.6, strike.z);
    drawSonicLine(dimension, finaleEyePos(st, strike.eye), { x: strike.x, y: strike.y + 0.5, z: strike.z });
    play(dimension, sound.finaleStrike, { x: strike.x, y: strike.y, z: strike.z }, 1.1, 1.0);
    finale.strikes.splice(i, 1);
  }
}

// ---------- 裂界十字 ----------

function lockRiftWave(st, target, wave) {
  const boss = st.boss;
  const dimension = boss.dimension;
  let x;
  let z;
  let refY;
  if (target && isAlive(target)) {
    x = target.location.x;
    z = target.location.z;
    refY = target.location.y;
  } else {
    x = boss.location.x;
    z = boss.location.z;
    refY = boss.location.y;
  }
  const wy = surfaceY(dimension, x, z, refY);
  st.rift[wave] = { x, y: wy, z, timer: 26, armed: true };
  play(dimension, sound.riftLock, { x, y: wy + 0.5, z }, 1.8, 1.0);
}

function startP2Rift(st, target) {
  startSkill(st, skill.p2Rift);
  st.cooldown.p2Rift = 240;
  st.rift = [{ armed: false }, { armed: false }];
  lockRiftWave(st, target, 0);
}

function drawRiftTelegraph(st, wave, finalWarn) {
  const dimension = st.boss.dimension;
  const { x: cx, y: cy, z: cz } = wave;
  for (let i = 0; i <= 22; i++) {
    const d = -11 + i;
    const yx = surfaceY(dimension, cx + d, cz, cy);
    const yz = surfaceY(dimension, cx, cz + d, cy);
    particle(dimension, finalWarn ? voidDust : warnDust, cx + d, yx + 0.05, cz);
    particle(dimension, finalWarn ? voidDust : warnDust, cx, yz + 0.05, cz + d);
  }
  burst(dimension, safeDust, cx, cy + 0.2, cz, 3, 0.15, 0.1, 0.15);
}

function triggerRift(st, wave) {
  const boss = st.boss;
  const dimension = boss.dimension;
  const { x: cx, y: cy, z: cz } = wave;
  for (let i = 0; i <= 22; i++) {
    const d = -11 + i;
    const yx = surfaceY(dimension, cx + d, cz, cy);
    const yz = surfaceY(dimension, cx, cz + d, cy);
    particle(dimension, soul, cx + d, yx + 0.4, cz);
    particle(dimension, soulFireFlame, cx + d, yx + 0.2, cz);
    particle(dimension, soul, cx, yz + 0.4, cz + d);
    particle(dimension, soulFireFlame, cx, yz + 0.2, cz + d);
  }
  for (const victim of dimension.getEntities({ location: { x: cx, y: cy, z: cz }, maxDistance: 14 })) {
    if (!isHostile(victim, boss)) continue;
    if (victim.location.y + heightOf(victim) < cy - 3 || victim.location.y > cy + 4.5) continue;
    const dx = victim.location.x - cx;
    const dz = victim.location.z - cz;
    const onX = Math.abs(dz) <= 1.35 && Math.abs(dx) <= 11;
    const onZ = Math.abs(dx) <= 1.35 && Math.abs(dz) <= 11;
    if (!onX && !onZ) continue;
    harm(victim, 10);
    if (Math.random() < SKILL_DEBUFF_CHANCE) {
      addEffect(victim, "darkness", 100, 0);
      addEffect(victim, "slowness", 80, 1);
    }
  }
  particle(dimension, sonic, cx, cy + 1, cz);
  particle(dimension, explosionManual, cx, cy + 0.5, cz);
  play(dimension, sound.riftCut, { x: cx, y: cy, z: cz }, 2.4, 1.0);
}

function tickP2Rift(st, elapsed) {
  if (elapsed === 18) {
    const target = findTarget(st);
    lockRiftWave(st, target, 1);
  }
  for (let w = 0; w < 2; w++) {
    const wave = st.rift[w];
    if (!wave.armed) continue;
    wave.timer--;
    if (wave.timer > 0) {
      if (wave.timer % 4 === 0 || wave.timer <= 4) drawRiftTelegraph(st, wave, wave.timer <= 4);
      continue;
    }
    triggerRift(st, wave);
    wave.armed = false;
  }
  if (elapsed + 1 >= 46) endSkill(st);
}

// ---------- 归墟奇点 ----------

function startP2Singularity(st, target) {
  startSkill(st, skill.p2Singularity);
  st.cooldown.p2Singularity = 320;
  const boss = st.boss;
  const dimension = boss.dimension;
  const hasTarget = target && isAlive(target);
  const sx = hasTarget ? target.location.x : boss.location.x;
  const sz = hasTarget ? target.location.z : boss.location.z;
  const refY = hasTarget ? target.location.y : boss.location.y;
  st.sing = { x: sx, y: surfaceY(dimension, sx, sz, refY), z: sz, imploded: false };
  play(dimension, sound.singularityPull, { x: st.sing.x, y: st.sing.y + 1.0, z: st.sing.z }, 2.4, 1.0);
}

function tickP2Singularity(st, elapsed) {
  const boss = st.boss;
  const dimension = boss.dimension;
  const sing = st.sing;
  if (elapsed < 74) {
    if (elapsed % 3 === 0) {
      const cy = sing.y + 1;
      for (let arm = 0; arm < 4; arm++) {
        for (let j = 0; j < 3; j++) {
          const r = 2 + ((elapsed * 0.18 + j * 3 + arm * 1.3) % 9);
          const a = elapsed * 0.22 + (arm * Math.PI) / 2 + r * 0.35;
          const y = cy + Math.sin(elapsed * 0.2 + arm) * 0.4;
          const px = sing.x + Math.cos(a) * r;
          const pz = sing.z + Math.sin(a) * r;
          particle(dimension, voidDust, px, y, pz);
          if (j === 0) particle(dimension, portalDirectional, px, cy, pz);
        }
      }
      burst(dimension, soul, sing.x, sing.y + 1, sing.z, 2, 0.25, 0.35, 0.25);
    }
    if (elapsed % 5 === 0) drawGroundRing(st, sing.x, sing.z, sing.y, 11, abyssDust, 48);
    for (const victim of dimension.getEntities({ location: { x: sing.x, y: sing.y, z: sing.z }, maxDistance: 21 })) {
      if (!isHostile(victim, boss)) continue;
      if (victim.location.y + heightOf(victim) < sing.y - 8 || victim.location.y > sing.y + 10) continue;
      const dx = sing.x - victim.location.x;
      const dz = sing.z - victim.location.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 11 || dist < 0.3) continue;
      const pull = 0.13 * (0.5 + (1 - dist / 11));
      victim.applyKnockback({ x: (dx / dist) * pull, z: (dz / dist) * pull }, 0);
      if (elapsed % 10 === 0 && Math.random() < SKILL_DEBUFF_CHANCE) addEffect(victim, "darkness", 50, 0, false);
    }
    if (elapsed % 20 === 0) {
      play(dimension, sound.singularityBeat, { x: sing.x, y: sing.y, z: sing.z }, 1.5, 0.9 + elapsed * 0.004);
    }
    return;
  }
  if (!sing.imploded) {
    sing.imploded = true;
    for (const victim of dimension.getEntities({ location: { x: sing.x, y: sing.y, z: sing.z }, maxDistance: 12 })) {
      if (!isHostile(victim, boss)) continue;
      const dx = victim.location.x - sing.x;
      const dz = victim.location.z - sing.z;
      if (dx * dx + dz * dz > 6.5 * 6.5) continue;
      if (victim.location.y + heightOf(victim) < sing.y - 4 || victim.location.y > sing.y + 5) continue;
      harm(victim, 12);
      if (Math.random() < SKILL_DEBUFF_CHANCE) {
        addEffect(victim, "darkness", 120, 0);
        addEffect(victim, "slowness", 100, 1);
      }
    }
    burst(dimension, soul, sing.x, sing.y + 1, sing.z, 90, 2.2, 1.2, 2.2);
    burst(dimension, portalDirectional, sing.x, sing.y + 1, sing.z, 60, 2.0, 1.0, 2.0);
    burst(dimension, explosionManual, sing.x, sing.y + 0.8, sing.z, 4, 1.2, 0.4, 1.2);
    play(dimension, sound.singularity, { x: sing.x, y: sing.y, z: sing.z }, 2.6, 1.0);
    drawGroundRing(st, sing.x, sing.z, sing.y, 6.5, voidDust, 48);
  }
  if (elapsed + 1 >= 86) endSkill(st);
}

// ---------- 瞳光轮转 ----------

function startP2Beams(st, target) {
  startSkill(st, skill.p2Beams);
  st.cooldown.p2Beams = 300;
  const boss = st.boss;
  const aim = Math.atan2(target.location.z - boss.location.z, target.location.x - boss.location.x);
  st.beams = { angle: aim + Math.PI * 0.25 };
  play(boss.dimension, sound.beamsCharge, boss.location, 2.4, 1.0);
}

function beamReach(st, angle) {
  const boss = st.boss;
  const from = { x: boss.location.x, y: boss.location.y + 1.0, z: boss.location.z };
  const hit = boss.dimension.getBlockFromRay(
    from,
    { x: Math.cos(angle), y: 0, z: Math.sin(angle) },
    { maxDistance: 15, includeLiquidBlocks: false, includePassableBlocks: false }
  );
  let reach = 15;
  if (hit?.faceLocation) {
    reach = Math.hypot(hit.faceLocation.x - from.x, hit.faceLocation.y - from.y, hit.faceLocation.z - from.z);
  } else if (hit) {
    reach = Math.hypot(hit.block.location.x + 0.5 - from.x, hit.block.location.z + 0.5 - from.z);
  }
  // 光束末端落在未加载区块时逐步收短，避免向未加载区块刷粒子
  while (reach > 0.2 && !blockLoaded(boss.dimension, from.x + Math.cos(angle) * reach, from.y, from.z + Math.sin(angle) * reach)) {
    reach -= 0.5;
  }
  return Math.max(0, reach);
}

function drawP2Beams(st, active) {
  const boss = st.boss;
  const dimension = boss.dimension;
  const ox = boss.location.x;
  const oy = boss.location.y + 1.0;
  const oz = boss.location.z;
  for (let arm = 0; arm < 4; arm++) {
    const angle = st.beams.angle + (arm * Math.PI) / 2;
    const reach = beamReach(st, angle);
    if (reach <= 0.1) continue;
    const steps = Math.max(1, Math.floor(reach / 0.8));
    for (let i = 1; i <= steps; i++) {
      const d = (reach * i) / steps;
      const px = ox + Math.cos(angle) * d;
      const pz = oz + Math.sin(angle) * d;
      particle(dimension, active ? abyssDust : warnDust, px, oy, pz);
      if (active && i % 3 === 0) particle(dimension, soul, px, oy, pz);
    }
  }
}

function pulseP2Beams(st) {
  const boss = st.boss;
  const dimension = boss.dimension;
  const beamY = boss.location.y + 1.0;
  const reaches = [];
  for (let arm = 0; arm < 4; arm++) reaches.push(beamReach(st, st.beams.angle + (arm * Math.PI) / 2));
  for (const victim of dimension.getEntities({ location: boss.location, maxDistance: 20 })) {
    if (!isHostile(victim, boss)) continue;
    if (Math.abs(bodyCenterY(victim) - (beamY + 0.2)) > 2.4) continue;
    const dx = victim.location.x - boss.location.x;
    const dz = victim.location.z - boss.location.z;
    let hit = false;
    for (let arm = 0; arm < 4; arm++) {
      const angle = st.beams.angle + (arm * Math.PI) / 2;
      const ux = Math.cos(angle);
      const uz = Math.sin(angle);
      const proj = dx * ux + dz * uz;
      const perp = Math.abs(dx * uz - dz * ux);
      if (proj < 0.5 || proj > reaches[arm] || perp > 1.25) continue;
      hit = true;
      break;
    }
    if (!hit) continue;
    harm(victim, 3);
    if (Math.random() < SKILL_DEBUFF_CHANCE) {
      addEffect(victim, "darkness", 60, 0);
      addEffect(victim, "slowness", 30, 0);
    }
  }
}

function tickP2Beams(st, elapsed) {
  const boss = st.boss;
  const dimension = boss.dimension;
  const active = elapsed >= 28;
  if (active && elapsed > 28) st.beams.angle += 0.048;
  if (elapsed === 28) play(dimension, sound.beamsOpen, boss.location, 2.2, 1.0);
  if (elapsed % 3 === 0 || elapsed === 28) drawP2Beams(st, active);
  if (!active && elapsed % 8 === 0) drawGroundRing(st, boss.location.x, boss.location.z, boss.location.y, 15, warnDust, 56);
  if (active && (elapsed - 28) % 8 === 0) {
    play(dimension, sound.beamsSweep, boss.location, 1.55, 1.0);
    pulseP2Beams(st);
  }
  if (elapsed + 1 >= 100) endSkill(st);
}

// ---------- 终焉·千目风暴 ----------

function startP2Storm(st) {
  startSkill(st, skill.p2Storm);
  st.cooldown.p2Storm = 900;
  st.storm = { baseY: st.anchor.y, angle: Math.random() * Math.PI * 2 };
  play(st.boss.dimension, sound.stormCharge, st.boss.location, 2.6, 1.0);
}

function drawStormCharge(st, elapsed) {
  const boss = st.boss;
  const dimension = boss.dimension;
  const cx = st.anchor.x;
  const cy = st.anchor.y + Math.min(3, elapsed * 0.055) + 0.9;
  const cz = st.anchor.z;
  const rOuter = 8.0 - (elapsed % 40) * 0.16;
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI * 2) / 16 + elapsed * 0.18;
    particle(dimension, voidDust, cx + Math.cos(a) * rOuter, cy, cz + Math.sin(a) * rOuter);
  }
  for (let k = 0; k < 4; k++) {
    const a = elapsed * 0.25 + (k * Math.PI) / 2;
    const r = 4.0 + Math.sin(elapsed * 0.3 + k) * 1.2;
    particle(dimension, soul, cx + Math.cos(a) * r, cy + 0.6, cz + Math.sin(a) * r);
  }
}

function spawnStormWave(st, wave) {
  const boss = st.boss;
  const storm = st.storm;
  const originX = st.anchor.x;
  const originZ = st.anchor.z;
  const originY = storm.baseY + 1.2;
  const base = storm.angle + wave * 0.31;
  for (let k = 0; k < 10; k++) {
    const theta = base + (2 * Math.PI * k) / 10;
    const dx = Math.cos(theta);
    const dz = Math.sin(theta);
    spawnOrb(st, originX + dx * 1.6, originY, originZ + dz * 1.6, dx, dz, 0.42);
  }
  play(
    boss.dimension,
    wave === 4 ? sound.stormLast : sound.stormWave,
    { x: originX, y: originY, z: originZ },
    2.4,
    1.0
  );
  burst(boss.dimension, soul, originX, originY, originZ, 16, 0.5, 0.5, 0.5);
}

function tickP2Storm(st, elapsed) {
  const boss = st.boss;
  const dimension = boss.dimension;
  const storm = st.storm;
  if (elapsed < 40) {
    st.lift = Math.min(3, (elapsed + 1) * 0.055);
    if (elapsed % 2 === 0) drawStormCharge(st, elapsed);
    if (elapsed + 1 === 40) play(dimension, sound.stormOpen, boss.location, 1.7, 1.0);
    return;
  }
  st.lift = Math.min(3, 40 * 0.055);
  storm.angle += 0.09;
  const active = elapsed - 40;
  if (active % 2 === 0) burst(dimension, soul, boss.location.x, boss.location.y + 1.0, boss.location.z, 4, 0.5, 0.4, 0.5);
  if (active % 20 === 0) {
    const wave = active / 20;
    if (wave < 5) spawnStormWave(st, wave);
  }
  if (elapsed + 1 >= 150) {
    restoreLift(st);
    endSkill(st);
  }
}

// ---------- 调度 ----------

function tryStartSkill(st, target, distSqr) {
  const boss = st.boss;
  const cd = st.cooldown;
  const health = healthOf(boss);
  if (st.phaseTwo) {
    if (cd.p2Storm <= 0 && distSqr <= 36 * 36) return startP2Storm(st);
    if (cd.p2Gaze <= 0 && distSqr <= 30 * 30 && hasLineOfSight(boss, target) && gazeClearance(boss, target) >= 1.5 + 9.544 * Math.sin((12 * Math.PI) / 180)) {
      return startP2Gaze(st, target);
    }
    if (cd.petrify <= 0 && distSqr <= 22 * 22 && hasLineOfSight(boss, target)) return startPetrify(st);
    if (cd.p2Singularity <= 0 && distSqr <= 28 * 28) return startP2Singularity(st, target);
    if (cd.p2Beams <= 0 && distSqr <= 24 * 24) return startP2Beams(st, target);
    if (cd.p2Rift <= 0 && distSqr <= 30 * 30 && hasLineOfSight(boss, target)) return startP2Rift(st, target);
    if (cd.p2Swarm <= 0 && addsAlive(st) < 6) return startP2Swarm(st);
    return;
  }
  if (cd.finale <= 0 && distSqr <= 32 * 32) return startFinale(st);
  if (!st.lastStandUsed && health.currentValue <= health.effectiveMax * 0.12 && distSqr <= 32 * 32) {
    st.lastStandUsed = true;
    return startFinale(st);
  }
  if (cd.gaze <= 0 && distSqr <= 28 * 28 && hasLineOfSight(boss, target) && gazeClearance(boss, target) >= 1.5 + 9.544 * Math.sin((12 * Math.PI) / 180)) {
    return startGaze(st, target);
  }
  if (cd.tide <= 0 && distSqr <= 16 * 16) return startTide(st);
  if (cd.volley <= 0 && distSqr <= 24 * 24 && hasLineOfSight(boss, target)) return startVolley(st);
  if (cd.call <= 0 && addsAlive(st) < 3) return startCall(st);
  if (cd.shift <= 0 && (distSqr >= 100 || st.kiteTicks >= 50)) return startShift(st, target);
}

function tickActive(st, target, elapsed) {
  switch (st.active) {
    case skill.gaze:
      return tickGaze(st, elapsed);
    case skill.petrify:
      return tickPetrify(st, elapsed, target);
    case skill.volley:
      return tickVolley(st, elapsed);
    case skill.tide:
      return tickTide(st, elapsed);
    case skill.shift:
      return tickShift(st, elapsed, target);
    case skill.call:
      return tickCall(st, elapsed, target);
    case skill.finale:
      return tickFinale(st, elapsed);
    case skill.p2Gaze:
      return tickP2Gaze(st, elapsed);
    case skill.p2Rift:
      return tickP2Rift(st, elapsed);
    case skill.p2Singularity:
      return tickP2Singularity(st, elapsed);
    case skill.p2Beams:
      return tickP2Beams(st, elapsed);
    case skill.p2Swarm:
      return tickP2Swarm(st, elapsed, target);
    case skill.p2Storm:
      return tickP2Storm(st, elapsed);
    default:
      return endSkill(st);
  }
}

function enterPhaseTwo(st) {
  if (st.phaseTwo) return;
  const boss = st.boss;
  st.phaseTwo = true;
  boss.setDynamicProperty(phaseKey, true);
  boss.triggerEvent("stonecraft:enter_phase2");
  // 组件组要等事件落地后下一 tick 才把生命上限抬到 720，立刻写 720 会越界报错
  st.pendingPhaseHeal = true;
  st.pendingHealTicks = 0;
  clearAllBeams(st);
  restoreLift(st);
  setAnchor(st);
  boss.clearVelocity();
  st.active = 0;
  st.elapsed = 0;
  st.lift = 0;
  st.castGap = 0;
  st.introLeft = PHASE_TWO_INTRO_TICKS;
  boss.setDynamicProperty(phaseIntroKey, st.introLeft);
  st.orbs = [];
  st.decoy.ticks = 0;
  st.finale.strikes = [];
  st.tideHit.clear();
  st.rift = [{ armed: false }, { armed: false }];
  st.sing.imploded = false;
  st.lastStandUsed = true;
  st.cooldown.p2Storm = 0;
  st.cooldown.p2Gaze = 60;
  st.cooldown.p2Rift = 100;
  st.cooldown.p2Singularity = 140;
  st.cooldown.p2Beams = 80;
  st.cooldown.p2Swarm = 240;
  st.cooldown.petrify = 120;
  const dimension = boss.dimension;
  play(dimension, sound.phaseTransition, boss.location, 3.0, 1.0);
  burst(dimension, soul, boss.location.x, boss.location.y + 1.2, boss.location.z, 120, 3.2, 2.0, 3.2);
  burst(dimension, sonic, boss.location.x, boss.location.y + 1.0, boss.location.z, 3, 1.5, 0.8, 1.5);
  burst(dimension, explosionManual, boss.location.x, boss.location.y + 1.0, boss.location.z, 6, 1.6, 1.0, 1.6);
}

function restorePhaseTwo(st) {
  const boss = st.boss;
  st.phaseTwo = true;
  st.lastStandUsed = true;
  const savedIntro = boss.getDynamicProperty(phaseIntroKey);
  st.introLeft = typeof savedIntro === "number"
    ? Math.max(0, Math.min(PHASE_TWO_INTRO_TICKS, savedIntro))
    : 0;
  if (st.introLeft > 0) {
    const elapsed = PHASE_TWO_INTRO_TICKS - st.introLeft;
    st.cooldown.p2Gaze = Math.max(0, 60 - elapsed);
    st.cooldown.p2Rift = Math.max(0, 100 - elapsed);
    st.cooldown.p2Singularity = Math.max(0, 140 - elapsed);
    st.cooldown.p2Beams = Math.max(0, 80 - elapsed);
    st.cooldown.p2Swarm = Math.max(0, 240 - elapsed);
    st.cooldown.petrify = Math.max(0, 120 - elapsed);
    setAnchor(st);
  }
  boss.triggerEvent("stonecraft:enter_phase2");
}

function tickBoss(st) {
  const boss = st.boss;
  const health = healthOf(boss);
  if (!health || health.currentValue <= 0) return;
  if (!st.synced) {
    st.synced = true;
    if (boss.getDynamicProperty(phaseKey) === true) restorePhaseTwo(st);
  }
  if (st.pendingPhaseHeal && health.effectiveMax >= 720) {
    health.setCurrentValue(health.effectiveMax);
    st.pendingPhaseHeal = false;
  } else if (st.pendingPhaseHeal) {
    st.pendingHealTicks++;
    if (st.pendingHealTicks <= 3) {
      boss.triggerEvent("stonecraft:enter_phase2");
    } else if (st.pendingHealTicks > 10) {
      health.setCurrentValue(health.effectiveMax);
      st.pendingPhaseHeal = false;
      console.warn("stonecraft:abyss_eye phase2 health cap did not reach 720");
    }
  }
  st.ambientTicks = (st.ambientTicks + 1) % 10;
  if (st.ambientTicks === 0) {
    particle(
      boss.dimension,
      soul,
      boss.location.x + (Math.random() - 0.5) * 2.6,
      boss.location.y + 1.2 + Math.random() * 1.6,
      boss.location.z + (Math.random() - 0.5) * 2.6
    );
  }
  tickCooldowns(st);
  if (st.introLeft > 0) {
    st.introLeft--;
    if (st.introLeft > 0) boss.setDynamicProperty(phaseIntroKey, st.introLeft);
    else boss.setDynamicProperty(phaseIntroKey, undefined);
    applyRoot(st);
    return;
  }
  tickOrbs(st);
  tickStrikes(st);
  tickDecoy(st);
  if (!st.phaseTwo && health.currentValue <= health.effectiveMax * 0.33) {
    enterPhaseTwo(st);
    return;
  }
  const target = findTarget(st);
  if (st.active !== 0) {
    st.elapsed++;
    tickActive(st, target, st.elapsed - 1);
    if (st.active !== 0) applyRoot(st);
    return;
  }
  st.groundCheck++;
  if (st.groundCheck % 10 === 0) keepNearGround(st);
  if (!target) {
    st.kiteTicks = 0;
    return;
  }
  const dx = target.location.x - boss.location.x;
  const dy = target.location.y - boss.location.y;
  const dz = target.location.z - boss.location.z;
  const distSqr = dx * dx + dy * dy + dz * dz;
  if (distSqr > 100) st.kiteTicks++;
  else st.kiteTicks = 0;
  if (st.meleeCooldown <= 0 && distSqr <= 36.6 && hasLineOfSight(boss, target)) {
    target.applyDamage(16, { cause: "entityAttack", damagingEntity: boss });
    st.meleeCooldown = 20;
  }
  if (st.castGap > 0) return;
  tryStartSkill(st, target, distSqr);
}

function tickAll() {
  const seen = new Set();
  for (const dimensionId of ["overworld", "nether", "the_end"]) {
    const dimension = world.getDimension(dimensionId);
    for (const boss of dimension.getEntities({ type: bossType })) {
      if (!boss.isValid) continue;
      seen.add(boss.id);
      let st = states.get(boss.id);
      if (!st) {
        st = newState(boss);
        states.set(boss.id, st);
      } else if (st.boss !== boss) {
        st.boss = boss;
      }
      tickBoss(st);
    }
  }
  for (const id of states.keys()) {
    if (!seen.has(id)) {
      clearAllBeams(states.get(id));
      states.delete(id);
    }
  }
}

world.beforeEvents.entityHurt.subscribe((event) => {
  const victim = event.hurtEntity;
  if (!victim || victim.typeId !== bossType) return;
  const cause = event.damageSource?.cause;
  if (cause === "fall") {
    event.damage = 0;
    return;
  }
  const st = states.get(victim.id);
  if (st?.pendingPhaseHeal) {
    event.damage = 0;
    return;
  }
  let amount = event.damage;
  const adds = st ? addsAlive(st) : victim.dimension.getEntities({ location: victim.location, maxDistance: 66 }).filter((e) => addTypes.has(e.typeId) && isAlive(e)).length;
  if (adds > 0) amount *= 0.8;
  const health = healthOf(victim);
  const phaseTwo = st ? st.phaseTwo : victim.getDynamicProperty(phaseKey) === true;
  if (!phaseTwo && health && amount >= health.currentValue) amount = Math.max(0, health.currentValue - 1);
  if (armorCauses.has(cause)) {
    const armor = Math.max(14 / 5, Math.min(20, 14 - amount / 4)); // 14 护甲 / 8 韧性
    amount *= 1 - armor / 25;
  }
  event.damage = amount;
  let attacker = event.damageSource?.damagingEntity;
  if (attacker && !healthOf(attacker)) attacker = attacker.getComponent?.("minecraft:projectile")?.owner;
  if (!attacker || attacker.id === victim.id || excludedTypes.has(attacker.typeId)) return;
  if (st) st.forcedTarget = attacker;
  if (Math.random() < 0.35) {
    const marked = attacker;
    system.run(() => {
      if (!marked.isValid || !healthOf(marked)) return;
      addEffect(marked, "darkness", 100, 0);
    });
  }
});

world.afterEvents.entityDie.subscribe((event) => {
  if (event.deadEntity?.typeId === bossType) {
    clearAllBeams(states.get(event.deadEntity.id));
    states.delete(event.deadEntity.id);
  }
});

const sleepBlockingTypes = new Set([bossType, ...addTypes]);

// 与 JE 的 isPreventingPlayerRest 一致：附近有存活的深渊生物时不能睡觉。
world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
  const player = event.player;
  if (!player?.isValid) return;
  const block = event.block;
  if (!block) return;
  const id = String(block.typeId);
  if (id !== "minecraft:bed" && !id.endsWith("_bed")) return;

  let blocked = false;
  try {
    for (const entity of player.dimension.getEntities({ location: player.location, maxDistance: 14 })) {
      if (!sleepBlockingTypes.has(entity.typeId) || !isAlive(entity)) continue;
      const dx = entity.location.x - player.location.x;
      const dy = entity.location.y - player.location.y;
      const dz = entity.location.z - player.location.z;
      // 对应玩家包围盒 inflate(8, 5, 8)
      if (Math.abs(dx) <= 8.3 && Math.abs(dz) <= 8.3 && dy >= -5 && dy <= 6.8) {
        blocked = true;
        break;
      }
    }
  } catch {
  }
  if (!blocked) return;
  try {
    event.cancel = true;
  } catch {
  }
  system.run(() => {
    try {
      if (player.isValid) {
        displayMessage(player, { translate: "sc.tide.sleep_blocked" }, { channel: messageChannels.actionbar });
      }
    } catch {
    }
  });
});

world.afterEvents.entityHurt.subscribe((event) => {
  const victim = event.hurtEntity;
  if (!victim || victim.typeId !== bossType) return;
  const st = states.get(victim.id);
  if (!st || st.phaseTwo) return;
  const health = healthOf(victim);
  if (health && health.currentValue > 0 && health.currentValue <= health.effectiveMax * 0.33) enterPhaseTwo(st);
});

system.runInterval(tickAll, 1);
