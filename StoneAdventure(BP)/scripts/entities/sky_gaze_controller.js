import { system, world } from "@minecraft/server";
import { gazeRingCenters, spawnGazeFinish, spawnGazeVolley } from "./abyss_eye_skygaze.js";

const controllerType = "stonecraft:sky_gaze_controller";
const eyeType = "stonecraft:sky_gaze_eye_plane";
const beamType = "stonecraft:sky_gaze_beam";
const dimensionIds = ["overworld", "nether", "the_end"];
const instances = new Map();
const finaleEffects = new Map();
const testTimers = new Map();
let testSerial = 0;

function removeEntities(instance) {
  if (instance.timerId !== null) {
    system.clearRun(instance.timerId);
    instance.timerId = null;
  }
  for (const eye of instance.eyes) {
    if (eye.entity.isValid) eye.entity.remove();
  }
  for (const beam of instance.beams) {
    if (beam.entity.isValid) beam.entity.remove();
  }
  if (instance.controller.isValid) instance.controller.remove();
}

function removeFinale(key) {
  const finale = finaleEffects.get(key);
  if (!finale) return;
  finaleEffects.delete(key);
  for (const eye of finale.eyes) {
    if (eye.isValid) eye.remove();
  }
}

function removeInstance(owner) {
  const instance = instances.get(owner);
  if (!instance) return;
  instances.delete(owner);
  const timerId = testTimers.get(owner);
  if (timerId !== undefined) {
    system.clearRun(timerId);
    testTimers.delete(owner);
  }
  removeEntities(instance);
}

function clearAll() {
  for (const timerId of testTimers.values()) system.clearRun(timerId);
  testTimers.clear();
  for (const instance of instances.values()) removeEntities(instance);
  instances.clear();
  for (const finale of finaleEffects.values()) {
    for (const eye of finale.eyes) {
      if (eye.isValid) eye.remove();
    }
  }
  finaleEffects.clear();
  for (const dimensionId of dimensionIds) {
    const dimension = world.getDimension(dimensionId);
    for (const type of [controllerType, eyeType, beamType]) {
      for (const entity of dimension.getEntities({ type })) entity.remove();
    }
  }
}

function aimRotation(center, point) {
  const dx = center.x - point.x;
  const dy = center.y - point.y;
  const dz = center.z - point.z;
  return {
    x: (-Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI,
    y: (Math.atan2(-dx, dz) * 180) / Math.PI,
  };
}

export function startSkyGaze(dimension, center, elevation, offset, phaseTwo, owner) {
  const isTest = owner.startsWith("item:");
  if (!isTest) {
    const baseOwner = owner.split("#")[0];
    for (const existing of [...instances.keys()]) {
      if (!existing.startsWith("item:") && existing.split("#")[0] !== baseOwner) removeInstance(existing);
    }
  }
  removeInstance(owner);
  const controller = dimension.spawnEntity(controllerType, center);
  const eyes = [];
  const beams = [];
  const parkY = center.y + 160;
  for (const point of gazeRingCenters(center, elevation, offset)) {
    const rotation = aimRotation(center, point);
    const entity = dimension.spawnEntity(eyeType, point);
    entity.setProperty("stonecraft:gaze_pitch", rotation.x);
    entity.setRotation({ x: 0, y: rotation.y });
    entity.teleport(point, { rotation: { x: 0, y: rotation.y } });
    eyes.push({ entity });

    // 光束在停车位先完成属性动画的起始同步，开火时只传送位置，避免刚出现时俯仰过冲。
    const parked = { x: point.x, y: parkY, z: point.z };
    const beam = dimension.spawnEntity(beamType, parked);
    beam.setProperty("stonecraft:gaze_pitch", rotation.x);
    beam.setRotation({ x: 0, y: rotation.y });
    beam.teleport(parked, { rotation: { x: 0, y: rotation.y } });
    beams.push({
      entity: beam,
      midpoint: { x: (point.x + center.x) * 0.5, y: (point.y + center.y) * 0.5, z: (point.z + center.z) * 0.5 },
    });
  }
  spawnGazeVolley(dimension, center, elevation, offset);
  const instance = { controller, eyes, beams, dimension, center, elevation, offset, phaseTwo, owner, timerId: null };
  instances.set(owner, instance);
  let local = 0;
  instance.timerId = system.runInterval(() => {
    if (local === 47) {
      for (const beam of instance.beams) {
        if (beam.entity.isValid) beam.entity.teleport(beam.midpoint);
      }
    }
    if (local >= 109 && instance.beams.length > 0) {
      for (const beam of instance.beams) {
        if (beam.entity.isValid) beam.entity.remove();
      }
      instance.beams = [];
    }
    local++;
    if (local >= 128) {
      if (instance.timerId !== null) {
        system.clearRun(instance.timerId);
        instance.timerId = null;
      }
    }
  }, 1);
}

export function startFinaleEyes(dimension, anchor, owner) {
  const key = `${owner}#finale`;
  removeFinale(key);
  const eyes = [];
  for (let k = 0; k < 8; k++) {
    const angle = (k * Math.PI) / 4;
    const point = {
      x: anchor.x + Math.cos(angle) * 10,
      y: anchor.y + 5,
      z: anchor.z + Math.sin(angle) * 10,
    };
    const rotation = aimRotation({ x: anchor.x, y: anchor.y + 1.2, z: anchor.z }, point);
    const entity = dimension.spawnEntity(eyeType, point);
    entity.setProperty("stonecraft:gaze_pitch", rotation.x);
    entity.setRotation({ x: 0, y: rotation.y });
    entity.teleport(point, { rotation: { x: 0, y: rotation.y } });
    eyes.push(entity);
  }
  finaleEffects.set(key, { eyes, anchor, dimension });
}

export function tickFinaleEyes(elapsed, owner) {
  const finale = finaleEffects.get(`${owner}#finale`);
  if (!finale) return;
  const angle0 = elapsed * 0.012;
  for (let k = 0; k < finale.eyes.length; k++) {
    const entity = finale.eyes[k];
    if (!entity.isValid) continue;
    const angle = angle0 + (k * Math.PI) / 4;
    const point = {
      x: finale.anchor.x + Math.cos(angle) * 10,
      y: finale.anchor.y + 5,
      z: finale.anchor.z + Math.sin(angle) * 10,
    };
    const rotation = aimRotation({ x: finale.anchor.x, y: finale.anchor.y + 1.2, z: finale.anchor.z }, point);
    entity.teleport(point);
    entity.setRotation({ x: 0, y: rotation.y });
  }
}

export function clearSkyGaze(owner) {
  if (owner === undefined) {
    clearAll();
    return;
  }
  removeInstance(owner);
  const prefix = `${owner}#`;
  for (const key of [...instances.keys()]) {
    if (key.startsWith(prefix)) removeInstance(key);
  }
  removeFinale(`${owner}#finale`);
  for (const key of [...finaleEffects.keys()]) {
    if (key.startsWith(prefix)) removeFinale(key);
  }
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

function castTestGaze(player) {
  const dimension = player.dimension;
  const center = { x: player.location.x, y: player.location.y + 1.0, z: player.location.z };
  const elevation = gazeElevation(clearanceAbove(dimension, center));
  const owner = `item:${player.id}:${++testSerial}`;
  dimension.playSound("mob.warden.sonic_charge", center, { volume: 2.2, pitch: 0.55 });
  startSkyGaze(dimension, center, elevation, 0, false, owner);
  let local = 0;
  const timerId = system.runInterval(() => {
    if (local === 47) dimension.playSound("mob.warden.sonic_boom", center, { volume: 2.4, pitch: 0.65 });
    if (local === 109) dimension.playSound("mob.warden.sonic_boom", center, { volume: 2.0, pitch: 0.5 });
    if (local >= 109 && local < 128) spawnGazeFinish(dimension, center, local - 109);
    local++;
    if (local >= 128) {
      system.clearRun(timerId);
      testTimers.delete(owner);
      clearSkyGaze(owner);
    }
  }, 1);
  testTimers.set(owner, timerId);
}

world.afterEvents.itemUse.subscribe((event) => {
  if (event.itemStack?.typeId !== "stonecraft:sky_gaze_test") return;
  castTestGaze(event.source);
});

world.afterEvents.worldLoad.subscribe(() => clearAll());
