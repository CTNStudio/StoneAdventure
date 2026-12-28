import { system, MolangVariableMap } from "@minecraft/server";

const eyeParticle = "stonecraft:sky_gaze_eye";
const laserShell = "stonecraft:sky_gaze_laser_shell";
const laserCore = "stonecraft:sky_gaze_laser_core";
const beamSoul = "stonecraft:sculk_soul";
const beamAbyss = "stonecraft:abyss_soul";
const beamImpact = "minecraft:sonic_explosion";

let soulMolang;

function soulVariables() {
  if (!soulMolang) {
    soulMolang = new MolangVariableMap();
    soulMolang.setVector3("variable.direction", { x: 0, y: 1, z: 0 });
  }
  return soulMolang;
}

function safeParticle(dimension, id, location, molang) {
  try {
    const variables = molang ?? (id === beamSoul ? soulVariables() : undefined);
    if (variables) dimension.spawnParticle(id, location, variables);
    else dimension.spawnParticle(id, location);
  } catch (error) {
    if (error?.name !== "LocationInUnloadedChunkError" && !String(error?.message ?? error).includes("LocationInUnloadedChunkError")) throw error;
  }
}

/** 一圈巨眼的眼球前脸中心：JE SaFxSkyGaze 以命中点为原点、朝眼方向排布；前脸到命中点固定 7.96 格（IMPACT_Z=-6 → 前脸 z≈1.96）。 */
export function gazeRingCenters(center, elevationRad, angleOffsetRad, eyeCount = 8) {
  const cosE = Math.cos(elevationRad);
  const sinE = Math.sin(elevationRad);
  const ringRadius = 7.96 * cosE; // 12°~30° 时约 6.9~7.8 格
  const height = 7.96 * sinE; // 眼高随净空仰角抬升，约 1.65~3.98 格
  const centers = [];
  for (let k = 0; k < eyeCount; k++) {
    // 与 JE SaFxSkyGaze.spawnRing 相同：单眼/三眼/五眼围着命中点均分一圈
    const theta = ((k + 0.5) * Math.PI * 2) / eyeCount + angleOffsetRad;
    centers.push({
      x: center.x + Math.cos(theta) * ringRadius,
      y: center.y + height,
      z: center.z + Math.sin(theta) * ringRadius,
    });
  }
  return centers;
}

/** 每次服务端锁定一圈时调用：8 张新像素巨眼（法线朝圈心）+ 圈心外的幽匿光点提示。 */
export function spawnGazeVolley(dimension, center, elevationRad, angleOffsetRad) {
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI * 2) / 16;
    safeParticle(dimension, beamAbyss, {
      x: center.x + Math.cos(a) * 4,
      y: center.y + 0.1,
      z: center.z + Math.sin(a) * 4,
    });
  }
}

/**
 * 激光阶段：用从 JE 新版像素巨眼贴图裁出的青色方块粒子叠出「三层方柱 + 螺旋 + 声波方环」。
 * 方块粒子面朝镜头，但沿光束按螺旋排布；亮芯取虹膜高光色，外壳取虹膜青色。
 */
export function drawGazeBeams(dimension, center, elevationRad, angleOffsetRad) {
  const tick = system.currentTick;
  for (const eye of gazeRingCenters(center, elevationRad, angleOffsetRad)) {
    const dx = center.x - eye.x;
    const dy = center.y - eye.y;
    const dz = center.z - eye.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const uz = dz / len;
    // 垂直于光束方向的两条轴，用来在光束周围摆方块与声波环
    const ax = Math.abs(uy) < 0.9 ? 1 : 0;
    const ay = Math.abs(uy) < 0.9 ? 0 : 1;
    let bx = uy * ax - uz * ay;
    let by = uz * ax;
    let bz = ux * ay - uy * ax;
    const bl = Math.hypot(bx, by, bz) || 1;
    bx /= bl;
    by /= bl;
    bz /= bl;
    const cx = uy * bz - uz * by;
    const cy = uz * bx - ux * bz;
    const cz = ux * by - uy * bx;
    const steps = Math.max(12, Math.round(len / 0.32));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = eye.x + dx * t;
      const py = eye.y + dy * t;
      const pz = eye.z + dz * t;
      safeParticle(dimension, laserCore, { x: px, y: py, z: pz });
      const twist = i * 0.9 + tick * 0.35;
      const off = 0.2 + 0.04 * Math.sin(i * 0.8 + tick * 0.35);
      const ca = Math.cos(twist) * off;
      const sa = Math.sin(twist) * off;
      safeParticle(dimension, laserShell, {
        x: px + bx * ca + cx * sa,
        y: py + by * ca + cy * sa,
        z: pz + bz * ca + cz * sa,
      });
      if (i % 4 === 0) safeParticle(dimension, beamSoul, { x: px, y: py, z: pz });
      if (i % 5 === 0) {
        const ringRadius = 0.34 + 0.05 * Math.sin(tick * 0.4 + i);
        for (let k = 0; k < 4; k++) {
          const angle = (k * Math.PI) / 2 + i * 0.6;
          const rc = Math.cos(angle) * ringRadius;
          const rs = Math.sin(angle) * ringRadius;
          safeParticle(dimension, laserShell, {
            x: px + bx * rc + cx * rs,
            y: py + by * rc + cy * rs,
            z: pz + bz * rc + cz * rs,
          });
        }
      }
    }
  }
  safeParticle(dimension, beamImpact, { x: center.x, y: center.y, z: center.z });
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI * 2) / 6 + tick * 0.5;
    const r = 0.35 + 0.1 * Math.sin(tick * 0.6 + k);
    safeParticle(dimension, laserCore, {
      x: center.x + Math.cos(a) * r,
      y: center.y + Math.sin(a) * r,
      z: center.z + Math.cos(a + 1.3) * r,
    });
  }
}

/** 终幕/兽啸的监守者声波束：用同一套 JE 像素色块从起点铺到终点，代替会显示成紫色漩涡的泛用粒子。 */
export function drawSonicLine(dimension, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  for (let i = 1; i <= 14; i++) {
    const t = i / 14;
    safeParticle(dimension, "minecraft:sonic_explosion", { x: from.x + dx * t, y: from.y + dy * t, z: from.z + dz * t });
  }
}

/** 千目收尾：激光收束后冲击点残留的像素碎片环向外扩散、上浮并逐渐消失（对应 JE VFX 的 finalChunks / fadingSoul）。 */
export function spawnGazeFinish(dimension, center, age) {
  const radius = 0.15 + age * 0.085;
  for (let k = 0; k < 14; k++) {
    const yf = 1 - (2 * (k + 0.5)) / 14;
    const ring = Math.sqrt(Math.max(0, 1 - yf * yf));
    const angle = k * 2.399963 + age * 0.2;
    const px = center.x + Math.cos(angle) * ring * radius;
    const py = center.y + yf * radius + age * 0.02;
    const pz = center.z + Math.sin(angle) * ring * radius;
    safeParticle(dimension, laserShell, { x: px, y: py, z: pz });
    if (k % 3 === 0) safeParticle(dimension, laserCore, { x: px, y: py, z: pz });
    if (k % 4 === 0) safeParticle(dimension, beamSoul, { x: px * 1.08 - center.x * 0.08, y: py + 0.12, z: pz * 1.08 - center.z * 0.08 });
  }
}
