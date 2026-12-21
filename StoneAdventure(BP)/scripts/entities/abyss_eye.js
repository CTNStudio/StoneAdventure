import { world, system, EquipmentSlot } from "@minecraft/server";
import { createSkyGazeState, endSkyGaze, tickSkyGaze, tryStartSkyGaze } from "./abyss_eye_skygaze.js";

const BOLT_TYPE = "stonecraft:abyss_bolt";

const PHASE2_TAG = "sc:abyss_phase2";
const PHASE3_TAG = "sc:abyss_phase3";
const LIGHT_TAG = "sc:light_bearer";
const NEXT_PHASE_KEY = "stonecraft:abyss_next_phase";

const EROSION_KEY = "stonecraft:abyss_erosion";
const MARK_KEY = "stonecraft:abyss_echo_mark";

const POOL_BASE = 350;
const POOL_WIDE = 700;
const THRESHOLD_P2 = 175;    // 350 的 50%
const THRESHOLD_P3 = 52;     // 350 的 15%
const THRESHOLD_FRENZY = 105;    // 700 的 15%
const PUPIL_CAP = 6;
const TRANSFORM_TICKS = 80;    // 阶段转换 4 秒

const PUPIL_HEAL_INTERVAL = 20;    // 小怪每秒给 Boss 回血
const PUPIL_KILL_DAMAGE = 25;    // 打死一只召唤物，Boss 掉多少血

const LIGHT_ITEMS = new Set([
    "minecraft:torch", "minecraft:soul_torch",
    "minecraft:lantern", "minecraft:soul_lantern",
    "minecraft:glowstone", "minecraft:sea_lantern", "minecraft:shroomlight",
    "minecraft:jack_o_lantern", "minecraft:end_rod", "minecraft:beacon", "minecraft:conduit",
    "minecraft:campfire", "minecraft:soul_campfire",
    "minecraft:ochre_froglight", "minecraft:verdant_froglight", "minecraft:pearlescent_froglight",
    "minecraft:lava_bucket", "minecraft:fire_charge", "minecraft:blaze_powder"
]);

const states = new Map();
const playerTimers = new Map();

function particle(dimension, location) {
    dimension.spawnParticle("stonecraft:abyss_soul", location);
}

function isPlayer(entity) {
    return entity?.typeId === "minecraft:player";
}

function shake(dimension, location, radius) {
    for (const player of dimension.getPlayers({ location, maxDistance: radius })) {
        player.runCommand("camerashake add @s 0.35 0.5 positional");
    }
}

function stateOf(boss) {
    let st = states.get(boss.id);
    if (st) return st;

    const phase = boss.hasTag(PHASE3_TAG) ? 3 : boss.hasTag(PHASE2_TAG) ? 2 : 1;
    const now = system.currentTick;
    st = {
        phase,
        nextPhase: 0,
        transformingUntil: 0,
        summonNext: now + 120,
        darkNext: 0,
        frenzy: false,
        frenzyUntil: 0,
        sonicUntil: 0,
        poolFixed: false,
        gazeOn: false,
        gazeRoarPhase: 0,
        gazeNext: 0,
        healNext: 0,
        skyGaze: createSkyGazeState()
    };

    // 转换中途退出世界：阶段 tag 已加，但血量/血量池没结算。这里补一次。
    const pend = boss.getDynamicProperty(NEXT_PHASE_KEY);
    if (pend) {
        st.nextPhase = pend;
        st.transformingUntil = Date.now() - 1;
    }

    states.set(boss.id, st);
    return st;
}

function carriesLight(player) {
    const equippable = player.getComponent("minecraft:equippable");
    if (equippable) {
        for (const slot of [EquipmentSlot.Mainhand, EquipmentSlot.Offhand]) {
            const item = equippable.getEquipment(slot);
            if (item && LIGHT_ITEMS.has(item.typeId)) return true;
        }
    }
    const container = player.getComponent("minecraft:inventory")?.container;
    if (container) {
        for (let i = 0; i < container.size; i++) {
            const item = container.getItem(i);
            if (item && LIGHT_ITEMS.has(item.typeId)) return true;
        }
    }
    return false;
}

function beginTransform(boss, st, nextPhase) {
    endSkyGaze(st.skyGaze);
    st.nextPhase = nextPhase;
    st.transformingUntil = Date.now() + TRANSFORM_TICKS * 50;
    boss.setDynamicProperty(NEXT_PHASE_KEY, nextPhase);
    boss.addTag(nextPhase === 2 ? PHASE2_TAG : PHASE3_TAG);
    boss.triggerEvent(nextPhase === 2 ? "stonecraft:enter_phase2" : "stonecraft:enter_phase3");

    shake(boss.dimension, boss.location, 64);
    boss.dimension.playSound("mob.warden.roar", boss.location);
    for (let i = 0; i < 8; i++) {
        particle(boss.dimension, {
            x: boss.location.x + (Math.random() - 0.5) * 3,
            y: boss.location.y + Math.random() * 2,
            z: boss.location.z + (Math.random() - 0.5) * 3
        });
    }
}

function finishTransform(boss, st, health) {
    const next = st.nextPhase || boss.getDynamicProperty(NEXT_PHASE_KEY) || 2;

    st.phase = next;
    st.nextPhase = 0;
    st.transformingUntil = 0;
    boss.setDynamicProperty(NEXT_PHASE_KEY, undefined);
    st.summonNext = system.currentTick + 80;

    // 回血放在锁血结束时结算，不在无敌期间慢慢填
    if (next === 3) boss.triggerEvent("stonecraft:enter_phase3_pool");
    health.setCurrentValue(POOL_BASE);

    boss.dimension.playSound("mob.warden.sonic_boom", boss.location);
}

function addErosion(player) {
    const layer = player.getDynamicProperty(EROSION_KEY) ?? 0;
    if (layer < 10) player.setDynamicProperty(EROSION_KEY, layer + 1);
    const timer = playerTimers.get(player.id);
    if (timer) {
        timer.combatUntil = system.currentTick + 100;
    } else {
        playerTimers.set(player.id, { combatUntil: system.currentTick + 100 });
    }
}

function addMark(player) {
    const layer = player.getDynamicProperty(MARK_KEY) ?? 0;
    if (layer < 5) player.setDynamicProperty(MARK_KEY, layer + 1);
}

function spawnPupil(boss) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 2 + Math.random() * 2;    // 2~4 格
    const loc = {
        x: boss.location.x + Math.cos(angle) * radius,
        y: boss.location.y + Math.random(),
        z: boss.location.z + Math.sin(angle) * radius
    };
    boss.dimension.spawnEntity("stonecraft:abyss_eye_pupil", loc);
    particle(boss.dimension, loc);
}

function tickBoss(boss) {
    if (!boss.isValid) return;
    const st = stateOf(boss);
    const health = boss.getComponent("minecraft:health");
    if (!health) return;

    const now = system.currentTick;

    if (st.transformingUntil) {
        if (Date.now() >= st.transformingUntil) finishTransform(boss, st, health);
        return;
    }

    if (st.nextPhase) {
        beginTransform(boss, st, st.nextPhase);
        return;
    }

    // 老存档或异常：已经是三阶段但血量池没翻倍（只补一次，避免事件失效时无限回血）
    if (st.phase === 3 && !st.poolFixed && health.effectiveMax < POOL_WIDE) {
        st.poolFixed = true;
        boss.triggerEvent("stonecraft:enter_phase3_pool");
        health.setCurrentValue(POOL_BASE);
    }

    const hp = health.currentValue;
    if (st.phase === 1 && hp <= THRESHOLD_P2 + 1) {
        beginTransform(boss, st, 2);
        return;
    }
    if (st.phase === 2 && hp <= THRESHOLD_P3 + 1) {
        beginTransform(boss, st, 3);
        return;
    }

    if (tickSkyGaze(boss, st.skyGaze, now)) return;

    const players = boss.dimension.getPlayers({ location: boss.location, maxDistance: 32 });
    if (!players.length) return;

    if (st.phase === 3) {
        const frenzyNow = (hp <= THRESHOLD_FRENZY || now < st.frenzyUntil) && now >= st.sonicUntil;
        if (frenzyNow && !st.frenzy) {
            st.frenzy = true;
            boss.triggerEvent("stonecraft:frenzy_start");
            shake(boss.dimension, boss.location, 32);
            boss.dimension.playSound("mob.warden.roar", boss.location);
        } else if (!frenzyNow && st.frenzy) {
            st.frenzy = false;
            boss.triggerEvent("stonecraft:frenzy_end");
        }
    }

    // 光源凝视：带光源的玩家优先成为目标，震击也更快
    if (now >= st.gazeNext) {
        st.gazeNext = now + 20;
        let bearer = false;
        for (const player of boss.dimension.getPlayers({ location: boss.location, maxDistance: 16 })) {
            if (carriesLight(player)) {
                player.addTag(LIGHT_TAG);
                bearer = true;
            } else {
                player.removeTag(LIGHT_TAG);
            }
        }
        if (bearer !== st.gazeOn) {
            st.gazeOn = bearer;
            boss.triggerEvent(bearer ? "stonecraft:gaze_target_on" : "stonecraft:gaze_target_off");
        }

        const roarPhase = bearer && !st.frenzy && now >= st.sonicUntil ? st.phase : 0;
        if (roarPhase !== st.gazeRoarPhase) {
            st.gazeRoarPhase = roarPhase;
            boss.triggerEvent(roarPhase ? `stonecraft:gaze_roar_p${roarPhase}_on` : "stonecraft:gaze_roar_off");
        }
    }

    if (st.phase >= 2 && now >= st.summonNext) {
        st.summonNext = now + (st.phase === 3 ? 200 : 280);    // 10 / 14 秒
        const near = boss.dimension.getEntities({ location: boss.location, maxDistance: 24, type: "stonecraft:abyss_eye_pupil" });
        if (near.length < PUPIL_CAP) {
            const count = Math.min(2 + Math.floor(Math.random() * 3), PUPIL_CAP - near.length);    // 2~4 只
            for (let i = 0; i < count; i++) spawnPupil(boss);
            boss.dimension.playSound("mob.warden.listening", boss.location);
        }
    }

    // 小怪给 Boss 输血：每只每秒 +1，逼玩家先清场
    if (st.phase >= 2 && now >= st.healNext) {
        st.healNext = now + PUPIL_HEAL_INTERVAL;
        const count = boss.dimension.getEntities({
            location: boss.location,
            maxDistance: 16,
            type: "stonecraft:abyss_eye_pupil"
        }).length;
        // 三阶段的回血上限锁在 350，否则打掉的血会被小怪慢慢填回去
        const cap = st.phase === 3 ? Math.min(health.effectiveMax, POOL_BASE) : health.effectiveMax;
        if (count && health.currentValue < cap) {
            health.setCurrentValue(Math.min(cap, health.currentValue + count));
            boss.dimension.spawnParticle("minecraft:villager_happy", {
                x: boss.location.x,
                y: boss.location.y + 1.2,
                z: boss.location.z
            });
        }
    }

    if (now >= st.darkNext) {
        st.darkNext = now + 20;
        for (const player of boss.dimension.getPlayers({ location: boss.location, maxDistance: 16 })) {
            player.addEffect("darkness", 100, { amplifier: 0, showParticles: false });
        }
    }

    let nearest = players[0];
    let nearestDist = Infinity;
    for (const player of players) {
        const d = (player.location.x - boss.location.x) ** 2 + (player.location.z - boss.location.z) ** 2;
        if (d < nearestDist) {
            nearestDist = d;
            nearest = player;
        }
    }
    boss.setRotation({
        x: 0,
        y: Math.atan2(-(nearest.location.x - boss.location.x), nearest.location.z - boss.location.z) * 180 / Math.PI
    });
    tryStartSkyGaze(boss, st.skyGaze, nearest, now);
}

system.runInterval(() => {
    const seen = new Set();
    for (const dimensionId of ["minecraft:overworld", "minecraft:nether", "minecraft:the_end"]) {
        const dimension = world.getDimension(dimensionId);

        // 低速弹拖尾：按速度往回补 3 个点，填满 4 tick 的间隙
        for (const bolt of dimension.getEntities({ type: BOLT_TYPE })) {
            const v = bolt.getVelocity();
            for (let i = 1; i <= 3; i++) {
                try {
                    dimension.spawnParticle("stonecraft:abyss_trail", {
                        x: bolt.location.x - v.x * i,
                        y: bolt.location.y - v.y * i,
                        z: bolt.location.z - v.z * i
                    });
                }
                catch (e) {}
            }
        }

        const bosses = dimension.getEntities({ type: "stonecraft:abyss_eye" });
        for (const boss of bosses) {
            seen.add(boss.id);
            tickBoss(boss);

            // 瞳孔锁链：把召唤物和 Boss 连起来，别让它们看着像各打各的
            for (const pupil of dimension.getEntities({ location: boss.location, maxDistance: 10, type: "stonecraft:abyss_eye_pupil" })) {
                for (let i = 1; i <= 3; i++) {
                    const t = i / 4;
                    try {
                        dimension.spawnParticle("stonecraft:abyss_trail", {
                            x: pupil.location.x + (boss.location.x - pupil.location.x) * t,
                            y: pupil.location.y + (boss.location.y - pupil.location.y) * t,
                            z: pupil.location.z + (boss.location.z - pupil.location.z) * t
                        });
                    }
                    catch (e) {}
                }
            }
        }
    }
    for (const [id, st] of states) {
        if (seen.has(id)) continue;
        endSkyGaze(st.skyGaze);
        states.delete(id);
    }
}, 4);

system.runInterval(() => {
    const now = system.currentTick;
    for (const player of world.getAllPlayers()) {
        const mark = player.getDynamicProperty(MARK_KEY) ?? 0;
        const erosion = player.getDynamicProperty(EROSION_KEY) ?? 0;
        let timer = playerTimers.get(player.id);
        if (!timer || !timer.last) {
            timer = {
                last: player.location,
                still: 0,
                move: 0,
                combatUntil: timer?.combatUntil ?? 0,
                decayAt: timer?.decayAt ?? now
            };
            playerTimers.set(player.id, timer);
        }

        const moved = Math.abs(player.location.x - timer.last.x) > 0.08
            || Math.abs(player.location.z - timer.last.z) > 0.08;
        timer.last = player.location;

        if (moved) {
            timer.still = 0;
            timer.move = (timer.move ?? 0) + 1;
            // 每 10 tick 一次，累到 4 次 = 2 秒叠一层
            if (timer.move >= 4) {
                timer.move = 0;
                if (mark > 0 && mark < 5) player.setDynamicProperty(MARK_KEY, mark + 1);
            }
        } else {
            timer.move = 0;
            timer.still += 1;
            // 累到 8 次 = 4 秒退一层
            if (timer.still >= 8) {
                timer.still = 0;
                if (mark > 0) player.setDynamicProperty(MARK_KEY, mark - 1);
            }
        }

        if (erosion > 0 && now >= timer.combatUntil && now >= timer.decayAt) {
            timer.decayAt = now + 60;    // 3 秒一层
            player.setDynamicProperty(EROSION_KEY, erosion - 1);
        }
    }
}, 10);

world.afterEvents.playerLeave.subscribe((event) => {
    playerTimers.delete(event.playerId);
});

world.beforeEvents.entityHurt.subscribe((event) => {
    const victim = event.hurtEntity;
    const attacker = event.damageSource?.damagingEntity;

    if (victim?.typeId === "stonecraft:abyss_eye") {
        const st = states.get(victim.id);
        if (!st) return;
        // 三阶段无敌：只能靠打死召唤物扣血
        if (st.transformingUntil || st.phase === 3) {
            event.cancel = true;
            return;
        }

        const threshold = st.phase === 1 ? THRESHOLD_P2 : st.phase === 2 ? THRESHOLD_P3 : 0;
        if (!threshold) return;

        const health = victim.getComponent("minecraft:health");
        if (!health) return;

        const room = health.currentValue - threshold;
        if (room <= 0 || event.damage >= room) {
            event.cancel = true;
            st.nextPhase = st.phase + 1;
        }
        return;
    }

    if (!isPlayer(victim)) return;

    // 瞳孔的弹也算 Boss 的攻击：同样叠侵蚀和标记，召唤物才不是"各打各的"
    let boss = null;
    if (attacker?.typeId === "stonecraft:abyss_eye") {
        boss = attacker;
    } else if (attacker?.typeId === BOLT_TYPE) {
        const near = victim.dimension.getEntities({ location: victim.location, maxDistance: 32, type: "stonecraft:abyss_eye" });
        boss = near[0] ?? null;
    }
    if (!boss) return;

    addErosion(victim);
    const st = states.get(boss.id);
    if (st && st.phase >= 2) addMark(victim);

    const erosion = victim.getDynamicProperty(EROSION_KEY) ?? 0;
    const mark = victim.getDynamicProperty(MARK_KEY) ?? 0;
    if (!erosion && !mark) return;

    const multiplier = Math.min(1.6, 1 + erosion * 0.04 + mark * 0.06);
    event.damage = event.damage * multiplier;
});

world.afterEvents.entityDie.subscribe((event) => {
    const dead = event.deadEntity;

    // 打死召唤物 → 扣 Boss 血，这是三阶段唯一的输出方式
    if (dead?.typeId === "stonecraft:abyss_eye_pupil") {
        const boss = dead.dimension.getEntities({
            location: dead.location,
            maxDistance: 64,
            type: "stonecraft:abyss_eye"
        })[0];
        if (!boss) return;
        const st = states.get(boss.id);
        if (!st || st.phase !== 3) return;
        const health = boss.getComponent("minecraft:health");
        if (!health) return;

        health.setCurrentValue(Math.max(0, health.currentValue - PUPIL_KILL_DAMAGE));
        boss.dimension.spawnParticle("minecraft:sculk_soul", boss.location);
        boss.dimension.playSound("mob.warden.hurt", boss.location);
        return;
    }

    const boss = dead;
    if (boss?.typeId !== "stonecraft:abyss_eye") return;

    const st = states.get(boss.id);
    if (st) endSkyGaze(st.skyGaze);
    states.delete(boss.id);

    const pupils = boss.dimension.getEntities({ location: boss.location, maxDistance: 32, type: "stonecraft:abyss_eye_pupil" });
    for (const pupil of pupils) {
        pupil.remove();
    }

    for (const player of boss.dimension.getPlayers({ location: boss.location, maxDistance: 64 })) {
        player.setDynamicProperty(EROSION_KEY, 0);
        player.setDynamicProperty(MARK_KEY, 0);
        playerTimers.delete(player.id);
    }

    particle(boss.dimension, boss.location);
});
