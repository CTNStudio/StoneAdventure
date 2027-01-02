import { world, system, GameMode, EntityComponentTypes } from "@minecraft/server";
import { displayMessage, messageChannels } from "../messageManager.js";
import { getStonePoint, removeStonePoint } from "../stone_point.js";
import { truePowerOf } from "../seven_curses/true_power.js";

const BLUNDERBUSS = "stonecraft:stone_curse_blunderbuss";
const AMMO = "stonecraft:stone_ball";
const SHOT = "stonecraft:projectile_stone_ball";
const LOAD_SOUND = "stonecraft.curse_blunderbuss";

function countAmmo(player) {
    const container = player.getComponent(EntityComponentTypes.Inventory)?.container;
    if (!container) return 0;
    let total = 0;
    for (let i = 0; i < container.size; i++) {
        const item = container.getItem(i);
        if (item?.typeId === AMMO) total += item.amount;
    }
    return total;
}

//生存模式下没有石球就不让进入装填，use_modifiers 的 start_sound 也就不会响
world.beforeEvents.itemUse.subscribe((event) => {
    if (event.itemStack?.typeId !== BLUNDERBUSS) return;
    const player = event.source;
    if (player?.typeId !== "minecraft:player") return;
    if (player.getGameMode() === GameMode.Creative) return;
    if (countAmmo(player) > 0) return;
    event.cancel = true;
    system.run(() => {
        if (!player.isValid) return;
        displayMessage(player, { translate: "stonecraft.blunderbuss.no_ammo" }, { channel: messageChannels.actionBar ?? messageChannels.actionbar });
    });
});

//装填中途松手：掐掉还在播的装填音效
world.afterEvents.itemStopUse.subscribe(({ source, itemStack }) => {
    if (source?.typeId !== "minecraft:player") return;
    if (itemStack?.typeId !== BLUNDERBUSS) return;
    source.runCommand(`stopsound @s ${LOAD_SOUND}`);
});

//已蓄满、等待下一发石球认领的玩家 id；蓄满到松手发射可能隔几十 tick，切物品/重新蓄力都不清，只有打出强化弹才消耗
const readyEnhanced = new Set();
const enhancedShots = new Set();
const trackers = new Map();

function isLivingTarget(entity, ownerId) {
    if (!entity?.isValid || entity.id === ownerId) return false;
    if (entity.typeId === "minecraft:armor_stand") return false; // 盔甲架有血条但不是活物
    const health = entity.getComponent("minecraft:health");
    return !!health && health.currentValue > 0;
}

function aimPoint(entity) {
    const feet = entity.location;
    const head = entity.getHeadLocation();
    return { x: feet.x, y: (feet.y + head.y) / 2, z: feet.z };
}

//目标只要在石球 3 格内就锁定，之后每 tick 只对锁定目标算，不再重新扫描
function findTarget(projectile, ownerId) {
    const from = projectile.location;
    const nearby = projectile.dimension.getEntities({ location: from, maxDistance: 5 }); // 放宽查询范围，下面再按实体中心卡 3 格
    let best;
    let bestDistSq = 9;
    for (const entity of nearby) {
        if (!isLivingTarget(entity, ownerId)) continue;
        const aim = aimPoint(entity);
        const dx = aim.x - from.x;
        const dy = aim.y - from.y;
        const dz = aim.z - from.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq <= bestDistSq) {
            best = entity;
            bestDistSq = distSq;
        }
    }
    return best;
}

function updateTracking(state) {
    const projectile = state.projectile;
    if (!projectile?.isValid) return false;
    if (!state.target) {
        state.target = findTarget(projectile, state.ownerId);
        if (!state.target) return true;
    }
    const target = state.target;
    if (!isLivingTarget(target, state.ownerId)) return false;
    const from = projectile.location;
    const aim = aimPoint(target);
    const dx = aim.x - from.x;
    const dy = aim.y - from.y;
    const dz = aim.z - from.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > 3) return false; // 目标离开 3 格就放弃，不再换目标
    const velocity = projectile.getVelocity();
    const speed = Math.hypot(velocity.x, velocity.y, velocity.z);
    if (speed <= 0 || dist <= 0) return true;
    //只修正方向、保持速度，弹道仍会被方块挡住
    projectile.clearVelocity();
    projectile.applyImpulse({ x: (dx / dist) * speed, y: (dy / dist) * speed, z: (dz / dist) * speed });
    return true;
}

function stopTracking(projectileId) {
    const state = trackers.get(projectileId);
    if (!state) return;
    trackers.delete(projectileId);
    system.clearRun(state.handle);
}

function startTracking(projectile, ownerId) {
    const state = { projectile, ownerId, target: undefined, handle: undefined };
    trackers.set(projectile.id, state);
    state.handle = system.runInterval(() => {
        if (!updateTracking(state)) stopTracking(projectile.id);
    }, 1);
}

world.afterEvents.itemCompleteUse.subscribe(({ source, itemStack }) => {
    if (itemStack?.typeId !== BLUNDERBUSS) return;
    const player = source;
    if (!player?.isValid) return;
    if (!truePowerOf(player, BLUNDERBUSS)?.enabled) return;
    if (!readyEnhanced.has(player.id)) {
        const creative = player.getGameMode() === GameMode.Creative;
        if (!creative && getStonePoint(player) < 100) return; // 石源不足按普通弹打出
        if (!creative) removeStonePoint(player, 100); // 强化弹固定消耗 100 石源，发射即不退
        readyEnhanced.add(player.id);
    }
    const feet = player.location;
    player.dimension.spawnParticle("stonecraft:magic_circle", { x: feet.x, y: feet.y + 0.02, z: feet.z }); // 脚下法阵，粒子自身 3 秒后收起
});

world.afterEvents.entitySpawn.subscribe(({ entity }) => {
    if (!entity?.isValid || entity.typeId !== SHOT) return;
    const owner = entity.getComponent("minecraft:projectile")?.owner;
    if (owner?.typeId !== "minecraft:player") return;
    if (!readyEnhanced.delete(owner.id)) return;
    enhancedShots.add(entity.id);
    startTracking(entity, owner.id);
});

world.beforeEvents.entityHurt.subscribe((event) => {
    const projectile = event.damageSource?.damagingProjectile;
    if (!projectile || projectile.typeId !== SHOT) return;
    if (!enhancedShots.has(projectile.id)) return;
    event.damage *= 5; // 强化弹按实际命中伤害 ×5
});

world.afterEvents.projectileHitEntity.subscribe((event) => {
    const projectile = event.projectile;
    if (!projectile || projectile.typeId !== SHOT) return;
    if (!enhancedShots.has(projectile.id)) return;
    const hit = event.getEntityHit()?.entity;
    if (hit?.isValid && hit.getComponent("minecraft:health")?.currentValue > 0) {
        hit.addEffect("slowness", 40, { amplifier: 4, showParticles: true }); // 缓慢 V 持续 2 秒
    }
    stopTracking(projectile.id);
    system.runTimeout(() => enhancedShots.delete(projectile.id), 1);
});

world.afterEvents.entityRemove.subscribe(({ removedEntityId }) => {
    enhancedShots.delete(removedEntityId);
    stopTracking(removedEntityId);
});
