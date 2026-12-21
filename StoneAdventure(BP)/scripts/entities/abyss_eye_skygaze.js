// 千目悬空：JE 0.7.9 AbyssEyeEntity 的凝视技能。客户端原版是自定义粒子场回放，这里用 8 只临时巨眼与光点粒子近似。
const EYE_TYPE = "stonecraft:sky_gaze_eye";
const GLOW_PARTICLE = "stonecraft:sky_gaze_glow";
const SOUL_PARTICLE = "stonecraft:abyss_soul";
const EXCLUDED_TYPES = new Set(["stonecraft:abyss_eye", "stonecraft:abyss_eye_pupil", EYE_TYPE]);

const MIN_ELEVATION = 12 * Math.PI / 180;    // 净空刚够起手时，眼环抬升 12°
const MAX_ELEVATION = 30 * Math.PI / 180;    // 露天净空拉满时 30°
const MIN_CLEARANCE = 1.13 + 8.815 * Math.sin(MIN_ELEVATION);

export function createSkyGazeState() {
    return { active: false, readyAtTick: 0, cast: undefined };
}

function clearanceAbove(dimension, center) {
    const hit = dimension.getBlockFromRay(center, { x: 0, y: 1, z: 0 }, { maxDistance: 10 });    // 向上找 10 格内的第一个碰撞方块
    if (!hit) return 10;
    const ceilingY = hit.faceLocation?.y ?? hit.block.location.y;
    return Math.max(0, ceilingY - center.y);
}

function hasLineOfSight(boss, target) {
    const from = boss.getHeadLocation();
    const to = target.getHeadLocation();
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance <= 0.5) return true;
    const hit = boss.dimension.getBlockFromRay(from, {
        x: dx / distance,
        y: dy / distance,
        z: dz / distance
    }, { maxDistance: distance - 0.5 });
    return !hit;
}

function spawnEyes(dimension, center, elevation) {
    const sinE = Math.sin(elevation);
    const cosE = Math.cos(elevation);
    // 由 JE 的落点换算成眼球中心：离中心 2.6·cosE + 6.5·sinE，抬高 9.4·sinE
    const ringRadius = 2.6 * cosE + 6.5 * sinE;
    const eyeCenterY = center.y + 9.4 * sinE;
    const eyes = [];
    for (let i = 0; i < 8; i++) {
        const theta = (i + 0.5) * Math.PI / 4;
        const eyeCenter = {
            x: center.x + Math.cos(theta) * ringRadius,
            y: eyeCenterY,
            z: center.z + Math.sin(theta) * ringRadius
        };
        const dx = center.x - eyeCenter.x;
        const dy = center.y - eyeCenter.y;
        const dz = center.z - eyeCenter.z;
        // geometry.abyss_eye 的眼球中心在实体原点上方 1.5 格；sky_gaze_eye.json 里是 2 倍缩放
        const eye = dimension.spawnEntity(EYE_TYPE, { x: eyeCenter.x, y: eyeCenter.y - 3, z: eyeCenter.z });
        if (eye) {
            eye.setRotation({
                x: Math.atan2(-dy, Math.hypot(dx, dz)) * 180 / Math.PI,
                y: Math.atan2(-dx, dz) * 180 / Math.PI
            });
        }
        eyes.push({ entity: eye, center: eyeCenter });
    }
    return eyes;
}

export function tryStartSkyGaze(boss, state, target, now) {
    if (state.active || now < state.readyAtTick || !target?.isValid) return false;

    const dx = target.location.x - boss.location.x;
    const dy = target.location.y - boss.location.y;
    const dz = target.location.z - boss.location.z;
    if (dx * dx + dy * dy + dz * dz > 28 * 28) return false;
    if (!hasLineOfSight(boss, target)) return false;

    const center = { x: target.location.x, y: target.location.y + 0.99, z: target.location.z };
    const clearance = clearanceAbove(boss.dimension, center);
    if (clearance < MIN_CLEARANCE) return false;
    const rise = Math.min(Math.sin(MAX_ELEVATION), (clearance - 1.13) / 8.815);
    const elevation = Math.asin(rise);
    const eyes = spawnEyes(boss.dimension, center, elevation);

    const anchor = { x: boss.location.x, y: boss.location.y, z: boss.location.z };
    const anchorDx = center.x - anchor.x;
    const anchorDy = center.y - (anchor.y + 1);
    const anchorDz = center.z - anchor.z;
    const anchorRotation = {
        x: Math.atan2(-anchorDy, Math.hypot(anchorDx, anchorDz)) * 180 / Math.PI,
        y: Math.atan2(-anchorDx, anchorDz) * 180 / Math.PI
    };

    state.active = true;
    state.readyAtTick = now + 300;    // 15 秒，从起手就开始计时
    state.cast = {
        center,
        elevation,
        eyes,
        anchor,
        anchorRotation,
        beamAtTick: now + 56,
        burstAtTick: now + 108,
        endAtTick: now + 128,
        lastTick: now,
        beamStarted: false,
        pulsesDone: 0,
        burstDone: false
    };

    const dimension = boss.dimension;
    dimension.playSound("mob.warden.sonic_charge", anchor, { volume: 2.2, pitch: 0.55 });
    for (let i = 0; i < 16; i++) {    // 起手时在圈边点一圈魂光，提示危险范围
        const angle = i * Math.PI / 8;
        dimension.spawnParticle(GLOW_PARTICLE, {
            x: center.x + Math.cos(angle) * 4,
            y: center.y,
            z: center.z + Math.sin(angle) * 4
        });
    }
    return true;
}

function victimsAt(dimension, center) {
    const victims = [];
    for (const entity of dimension.getEntities({ location: center, maxDistance: 7 })) {
        if (EXCLUDED_TYPES.has(entity.typeId) || entity.isValid === false) continue;
        if (!entity.getComponent("minecraft:health")) continue;
        const dx = entity.location.x - center.x;
        const dz = entity.location.z - center.z;
        if (dx * dx + dz * dz > 16) continue;    // 半径 4 的圆柱
        if (Math.abs(entity.location.y + 0.9 - center.y) > 4.5) continue;
        victims.push(entity);
    }
    return victims;
}

function drawBeams(dimension, cast) {
    const center = cast.center;
    for (const eye of cast.eyes) {
        const from = eye.center;
        for (let i = 1; i <= 14; i++) {
            const t = i / 14;
            dimension.spawnParticle(GLOW_PARTICLE, {
                x: from.x + (center.x - from.x) * t,
                y: from.y + (center.y - from.y) * t,
                z: from.z + (center.z - from.z) * t
            });
        }
    }
}

export function tickSkyGaze(boss, state, now) {
    const cast = state.cast;
    if (!state.active || !cast) return false;

    // 区块卸载或严重掉帧后不补算中间伤害，本次施法直接作废
    if (now - cast.lastTick > 8) {
        endSkyGaze(state);
        return false;
    }
    cast.lastTick = now;

    const dimension = boss.dimension;

    if (!cast.beamStarted) {
        for (let i = 0; i < 3; i++) {    // 蓄力时落点周围升起灵魂光点
            const angle = Math.random() * Math.PI * 2;
            const radius = 1.2 + Math.random() * 2.6;
            dimension.spawnParticle(SOUL_PARTICLE, {
                x: cast.center.x + Math.cos(angle) * radius,
                y: cast.center.y - 0.8 + Math.random() * 2.4,
                z: cast.center.z + Math.sin(angle) * radius
            });
        }
    }

    if (!cast.beamStarted && now >= cast.beamAtTick) {
        cast.beamStarted = true;
        dimension.playSound("mob.warden.sonic_boom", boss.location, { volume: 2.4, pitch: 0.65 });
    }

    if (cast.beamStarted) {
        while (cast.pulsesDone < 5 && now >= cast.beamAtTick + cast.pulsesDone * 12) {
            cast.pulsesDone += 1;
            for (const victim of victimsAt(dimension, cast.center)) {
                victim.applyDamage(4, { cause: "magic" });    // 每 0.6 秒的脉冲伤害
                if (victim.isValid) victim.addEffect("darkness", 100, { amplifier: 0, showParticles: false });
            }
        }
    }

    if (!cast.burstDone && now >= cast.burstAtTick) {
        cast.burstDone = true;
        for (const victim of victimsAt(dimension, cast.center)) {
            victim.applyDamage(5, { cause: "magic" });    // 收束一击
            if (victim.isValid) victim.addEffect("slowness", 80, { amplifier: 2, showParticles: false });
        }
        dimension.playSound("mob.warden.sonic_boom", cast.center, { volume: 2.0, pitch: 0.5 });
        for (let i = 0; i < 40; i++) {
            dimension.spawnParticle("minecraft:sculk_soul", {
                x: cast.center.x + (Math.random() - 0.5) * 4.4,
                y: cast.center.y + (Math.random() - 0.5) * 2.4,
                z: cast.center.z + (Math.random() - 0.5) * 4.4
            });
        }
    }

    if (cast.beamStarted && !cast.burstDone) drawBeams(dimension, cast);

    if (now >= cast.endAtTick) {
        endSkyGaze(state);
        return false;
    }

    // 施法期间定在原地盯着落点；JE 是停寻路并禁用近战、游荡两类 goal
    boss.clearVelocity();
    boss.teleport(cast.anchor, { rotation: cast.anchorRotation });
    return true;
}

export function endSkyGaze(state) {
    if (!state) return;
    const cast = state.cast;
    if (cast) {
        for (const eye of cast.eyes) {
            if (eye.entity?.isValid) eye.entity.remove();
        }
    }
    state.active = false;
    state.cast = undefined;
}
