import {
  CommandPermissionLevel,
  CustomCommandParamType,
  CustomCommandStatus,
  EquipmentSlot,
  InputPermissionCategory,
  system,
  world
} from "@minecraft/server";
import { STONEHAVEN_ID, WARD_TOTEM_ID } from "./ids.js";
import { getStoneHeartMax, setStoneHeartMax } from "../stone_heart/stone_heart_core.js";
import { unpetrifiedLevel, unpetrifiedSlowFactor, weaponPetrificationLevel } from "./beads.js";

const PROGRESS_KEY = "sa:petrify";
const DOOM_KEY = "sa:petrify_doom";
const WARD_KEY = "sa:ward_left";
const COOLDOWN_KEY = "sa:struggle_cd";
const WEAKENED_KEY = "sa:struggle_weakened";

// 石化阶段阈值，和 Java 版一致
const HAND_PERCENT = 20;
const LEG_PERCENT = 50;
const FULL_PERCENT = 100;

// Java 版 petrification_immune 标签：石类生物不会被石化
const PETRIFICATION_IMMUNE = new Set([
  "stonecraft:ancient_stone_totem",
  "stonecraft:deepslate_stone_guard",
  "stonecraft:deepslate_stone_shooter",
  "stonecraft:elder_stone_guard",
  "stonecraft:molten_elder_stone_guard",
  "stonecraft:molten_stone_guard",
  "stonecraft:molten_stone_puppet",
  "stonecraft:molten_stone_shooter",
  "stonecraft:mossy_stone_guard",
  "stonecraft:mossy_stone_shooter",
  "stonecraft:sandstone_guard",
  "stonecraft:sandstone_shooter",
  "stonecraft:sculk_statue",
  "stonecraft:spire_remnant",
  "stonecraft:stone_block",
  "stonecraft:stone_fissuring_husk",
  "stonecraft:stone_guard",
  "stonecraft:stone_puppet",
  "stonecraft:stone_shooter",
  "stonecraft:stone_vagabond",
  "stonecraft:stone_vendor"
]);

// NONE 无保护；SLOW 不石珠 ≤50%：减速累积并持续耗耐久；PAUSE 不石珠 >50%：暂停增长；FULL 完全免疫并清空
const Protection = { NONE: 0, SLOW: 1, PAUSE: 2, FULL: 3 };
const UNPETRIFIED_SLOW_LIMIT = 50;

// 被石珠石化的生物：id -> 实体，每 20 tick 补一次效果
const petrifiedMobs = new Map();

// 长按 5 秒挣扎：石化值 -50，裂过一次后下次必成，30 秒冷却
const STRUGGLE_TICKS = 100;
const STRUGGLE_COOLDOWN = 600;
const STRUGGLE_FIRST_CLEAR_CHANCE = 0.25;
// 石心共鸣扣的是 stone_heartMax（上限），两点一次
const STONE_HEART_COST = 2;

// 不石护盾剩这么多 tick 时在聊天栏提一句
const WARD_WARN_TICKS = 600;

// 石化粒子：越重越多，但上限和间隔都压住，别糊屏
const PARTICLE_ID = "minecraft:basic_smoke_particle";
const PARTICLE_INTERVAL = 40;
const PARTICLE_MAX = 4;

const WARD_HUD_KEY = "stonecraft.petrify.ward";

// 每个玩家上一次套上的效果，清空时只撤我们自己的
const applied = new Map();
const wardHud = new Set();
const wardWarned = new Set();
const holds = new Map();
const doomBites = new Map();
//减速阶段已经等过的 8 tick 轮数，按玩家 id
const slowedTicks = new Map();

export function maxProgress(entity) {
  const maxHealth = entity.getComponent("minecraft:health")?.effectiveMax ?? 20;
  return Math.max(300, Math.min(3000, Math.round(maxHealth * 15)));
}

export function progressOf(entity) {
  const value = entity.getDynamicProperty(PROGRESS_KEY);
  return typeof value === "number" ? value : 0;
}

export function percentOf(entity) {
  if (!entity) return 0;
  return Math.min(FULL_PERCENT, Math.round((progressOf(entity) / maxProgress(entity)) * FULL_PERCENT));
}

export function isHandPetrified(entity) {
  return percentOf(entity) >= HAND_PERCENT;
}

/** 直接按百分比写进度，命令、药水、石珠都走这里；非玩家同步纳入石化效果循环。 */
export function setPercent(entity, percent) {
  const clamped = Math.max(0, Math.min(FULL_PERCENT, Math.round(percent)));
  entity.setDynamicProperty(PROGRESS_KEY, Math.round((maxProgress(entity) * clamped) / FULL_PERCENT));
  if (clamped < FULL_PERCENT) entity.setDynamicProperty(DOOM_KEY, undefined);
  if (entity.typeId === "minecraft:player") return;
  //非玩家不走玩家主循环，石化效果靠 petrifiedMobs 每 20 tick 重挂
  if (clamped > 0) {
    petrifiedMobs.set(entity.id, entity);
    applyMobStage(entity, percentOf(entity));
  } else {
    petrifiedMobs.delete(entity.id);
  }
}

function addProgress(entity, amount) {
  const next = Math.min(maxProgress(entity), progressOf(entity) + amount);
  entity.setDynamicProperty(PROGRESS_KEY, next);
}

// 兼容两种投递方式：参数逐个传入，或包成一个数组/对象；实体选择器给的是数组，未传目标时为 undefined
export function readArgs(received) {
  let flat = received;
  if (flat.length === 1 && Array.isArray(flat[0])) flat = flat[0];

  const first = flat[0];
  let value;
  let target;
  if (first && typeof first === "object" && !Array.isArray(first) && "value" in first) {
    value = first.value;
    target = first.target;
  } else {
    value = flat[0];
    target = flat[1];
  }

  return {
    value,
    targets: target === undefined ? undefined : Array.isArray(target) ? target : [target]
  };
}

export function wardTicks(entity) {
  const value = entity.getDynamicProperty(WARD_KEY);
  return typeof value === "number" ? value : 0;
}

export function isWarded(entity) {
  return wardTicks(entity) > 0;
}

/**
 * 石类生物和不石图腾永远完全免疫并清空；不石珠在石化 ≤50% 时减速累积，超过后只能暂停增长。
 */
export function protectionOf(entity) {
  if (!entity) return Protection.NONE;
  if (PETRIFICATION_IMMUNE.has(entity.typeId)) return Protection.FULL;
  if (entity.typeId !== "minecraft:player") return Protection.NONE;
  if (isWarded(entity)) return Protection.FULL;
  if (unpetrifiedLevel(entity) > 0) {
    return percentOf(entity) <= UNPETRIFIED_SLOW_LIMIT ? Protection.SLOW : Protection.PAUSE;
  }
  return Protection.NONE;
}

/** 不石图腾给的护盾，期间完全免疫石化。 */
export function grantWard(player, ticks) {
  player.setDynamicProperty(WARD_KEY, ticks);
  wardWarned.delete(player.id);
}

function setEffect(entity, effect, amplifier, ticks) {
  const current = entity.getEffect(effect);
  // 档位没变就只续时长，别每轮都重挂
  if (current?.amplifier === amplifier && current.duration > 10) return;
  if (current) entity.removeEffect(effect);
  entity.addEffect(effect, ticks, { amplifier, showParticles: false });
}

function inWater(entity) {
  const { x, y, z } = entity.location;
  const dim = entity.dimension;
  const feet = dim.getBlock({ x: Math.floor(x), y: Math.floor(y + 0.1), z: Math.floor(z) });
  if (feet?.typeId === "minecraft:water") return true;
  const head = dim.getBlock({ x: Math.floor(x), y: Math.floor(y + 1.5), z: Math.floor(z) });
  return head?.typeId === "minecraft:water";
}

function tickDoom(player, percent) {
  if (percent < FULL_PERCENT) {
    if (player.getDynamicProperty(DOOM_KEY) !== undefined) player.setDynamicProperty(DOOM_KEY, undefined);
    doomBites.delete(player.id);
    return;
  }

  let startAt = player.getDynamicProperty(DOOM_KEY);
  if (typeof startAt !== "number") {
    // 3~7 分钟后开始每 3 秒掉 1 点。用真实时间而不是 system.currentTick，
    // 否则退出重进后 tick 归零，完全石化的玩家会永远等不到第一口。
    startAt = Date.now() + 180000 + Math.floor(Math.random() * 240000);
    player.setDynamicProperty(DOOM_KEY, startAt);
    doomBites.set(player.id, 0);
  }

  const bites = Math.floor((Date.now() - startAt) / 3000);
  if (bites <= 0) return;
  // 重连的玩家不补算离线期间那几口
  if (!doomBites.has(player.id)) doomBites.set(player.id, bites);
  const done = doomBites.get(player.id);
  if (bites <= done) return;
  player.applyDamage(bites - done);
  doomBites.set(player.id, bites);
}

function cooldownOf(player) {
  const value = player.getDynamicProperty(COOLDOWN_KEY);
  return typeof value === "number" ? value : 0;
}

function tickStruggle(player, percent) {
  const cooldown = Math.max(0, cooldownOf(player) - 10);
  if (cooldown !== cooldownOf(player)) player.setDynamicProperty(COOLDOWN_KEY, cooldown);

  if (percent < LEG_PERCENT || cooldown > 0 || !player.isSneaking) {
    holds.delete(player.id);
    return;
  }

  const held = (holds.get(player.id) ?? 0) + 10;
  holds.set(player.id, held);
  if (held < STRUGGLE_TICKS) return;

  holds.delete(player.id);
  resolveStruggle(player, percent);
}

/**
 * 长按潜行 5 秒的结果：
 * 完全石化且石心上限够两点时，先走石心共鸣（石心上限 -2，直接解脱）；
 * 否则按 Java 版挣扎：石化值 -50，第一次有 25% 直接打碎，裂过一次后下次必成。
 */
function resolveStruggle(player, percent) {
  if (percent >= FULL_PERCENT && getStoneHeartMax(player) >= STONE_HEART_COST) {
    // 扣上限而不是当前值：20 → 18，setStoneHeartMax 会把当前石心夹进新上限
    setStoneHeartMax(player, getStoneHeartMax(player) - STONE_HEART_COST);
    setPercent(player, 0);
    player.playSound("random.break");
    player.sendMessage({ translate: "stonecraft.petrify.struggle.resonance" });
    return;
  }

  player.setDynamicProperty(COOLDOWN_KEY, STRUGGLE_COOLDOWN);
  player.playSound("dig.stone");

  const left = Math.max(0, percent - LEG_PERCENT);
  const weakened = player.getDynamicProperty(WEAKENED_KEY) === true;
  let cleared = left <= 0 || weakened;
  if (!cleared && percent >= FULL_PERCENT && Math.random() < STRUGGLE_FIRST_CLEAR_CHANCE) cleared = true;

  if (cleared) {
    setPercent(player, 0);
    player.setDynamicProperty(WEAKENED_KEY, undefined);
    player.sendMessage({ translate: "stonecraft.petrify.struggle.break" });
    return;
  }

  setPercent(player, left);
  player.setDynamicProperty(WEAKENED_KEY, true);
  player.sendMessage({ rawtext: [{ translate: "stonecraft.petrify.struggle.half" }, { text: ` ${left}%` }] });
}

function showWardHud(player) {
  wardHud.add(player.id);
  const seconds = Math.ceil(wardTicks(player) / 20);
  const text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  player.onScreenDisplay.setActionBar({ rawtext: [{ translate: WARD_HUD_KEY }, { text: ` §f${text}` }] });
}

function clearWardHud(player) {
  if (wardHud.delete(player.id)) player.onScreenDisplay.setActionBar("");
}

// 枚举在不同版本里不一定齐全，取不到就跳过，别让一次调用炸掉整轮 tick
function setInputLock(player, category, allowed) {
  if (category === undefined) return;
  try {
    player.inputPermissions.setPermissionCategory(category, allowed);
  } catch {
  }
}

function applyStage(player, percent) {
  // 50% 定身；之前按 6 档减速
  const slow = percent >= LEG_PERCENT ? 255 : Math.min(5, Math.floor((percent / LEG_PERCENT) * 6));
  setEffect(player, "slowness", slow, 30);
  applied.set(player.id, slow);

  if (percent >= HAND_PERCENT) setEffect(player, "mining_fatigue", 255, 30);
  else {
    const current = player.getEffect("mining_fatigue");
    if (current?.amplifier === 255) player.removeEffect("mining_fatigue");
  }

  const moveLocked = percent >= LEG_PERCENT;
  const cameraLocked = percent >= FULL_PERCENT;
  setInputLock(player, InputPermissionCategory.LateralMovement, !moveLocked);
  setInputLock(player, InputPermissionCategory.Jump, !moveLocked);
  setInputLock(player, InputPermissionCategory.Camera, !cameraLocked);
  // 完全石化时连背包都打不开（Java 版是关容器，BE 只能从输入层拦）
  setInputLock(player, InputPermissionCategory.Inventory, !cameraLocked);
}

function resetStage(player) {
  const slow = applied.get(player.id);
  if (slow !== undefined) {
    const current = player.getEffect("slowness");
    if (current?.amplifier === slow) player.removeEffect("slowness");
    applied.delete(player.id);
  }
  const mining = player.getEffect("mining_fatigue");
  if (mining?.amplifier === 255) player.removeEffect("mining_fatigue");

  setInputLock(player, InputPermissionCategory.LateralMovement, true);
  setInputLock(player, InputPermissionCategory.Jump, true);
  setInputLock(player, InputPermissionCategory.Camera, true);
  setInputLock(player, InputPermissionCategory.Inventory, true);
}

const ARMOR_SLOTS = [
  EquipmentSlot.Head,
  EquipmentSlot.Chest,
  EquipmentSlot.Legs,
  EquipmentSlot.Feet
];

/** 生物没有属性和 AI 锁，只能用效果近似：虚弱压伤害，缓慢到 255 等于定身。 */
function applyMobStage(entity, percent) {
  try {
    if (percent >= HAND_PERCENT) {
      entity.addEffect("weakness", 60, { amplifier: 1, showParticles: false });
    }
    if (percent >= LEG_PERCENT) {
      entity.addEffect("slowness", 60, { amplifier: 255, showParticles: false });
    }
    if (percent >= FULL_PERCENT) {
      entity.addEffect("weakness", 60, { amplifier: 255, showParticles: false });
    }
  } catch {
  }
}

/**
 * 石化珠命中：1/2/3 级分别把石化值抬到 1%/20%/50% 的下限。
 * 与 Java 版一致——目标已有任何保护（不石图腾 / 不石珠 / 石类生物）就完全不生效。
 */
function applyBeadPetrification(target, level) {
  let valid = false;
  try {
    valid = !!target && target.isValid;
  } catch {
    valid = false;
  }
  if (!valid) return;
  if (protectionOf(target) !== Protection.NONE) return;

  const floor = level >= 3 ? LEG_PERCENT : level === 2 ? HAND_PERCENT : 1;
  if (percentOf(target) < floor) setPercent(target, floor);

  if (target.typeId !== "minecraft:player") {
    petrifiedMobs.set(target.id, target);
    applyMobStage(target, percentOf(target));
  }
}

const UNPETRIFIED_LEVEL_KEY = "stonecraft:unpetrified_level";

/**
 * 不石珠的耐久代价，和等级无关：≤50% 的减速阶段每 20 tick、>50% 的暂停阶段每 60 tick，
 * 每件带珠护甲各扣 1 点。
 */
function drainUnpetrifiedArmor(player, intervalTicks) {
  if (system.currentTick % intervalTicks !== 0) return;
  const equip = player.getComponent("minecraft:equippable");
  if (!equip) return;

  for (const slot of ARMOR_SLOTS) {
    const item = equip.getEquipment(slot);
    if (!item) continue;
    const level = item.getDynamicProperty(UNPETRIFIED_LEVEL_KEY);
    if (typeof level !== "number" || level <= 0) continue;

    const durability = item.getComponent("minecraft:durability");
    if (!durability) continue;

    if (durability.damage + 1 >= durability.maxDurability) {
      equip.setEquipment(slot, undefined);
      player.playSound("random.break");
      continue;
    }
    durability.damage += 1;
    equip.setEquipment(slot, item);
  }
}

// JE 的 isStoneLike：实体路径带 stone / golem 的石类生物不吃镐子加成
function isStoneLike(entity) {
  const path = entity.typeId.split(":")[1] ?? entity.typeId;
  return path.includes("stone") || path.includes("golem");
}

// 只认主手；副手拿镐不参与攻击，不该吃加成
export function mainHandHasTag(player, tag) {
  const equip = player.getComponent("minecraft:equippable");
  return equip?.getEquipment(EquipmentSlot.Mainhand)?.hasTag(tag) === true;
}

export function initPetrify() {
  // 泡在石界的水里就开始石化，8 tick +1（Java 版泡石油的速率）；不石珠减速阶段按等级拉长间隔
  system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
      if (player.dimension.id !== STONEHAVEN_ID || !inWater(player)) {
        slowedTicks.delete(player.id);
        continue;
      }

      const protection = protectionOf(player);
      if (protection === Protection.FULL) {
        // 完全免疫时接触即清空，等价于 Java 版 onOilContact
        if (percentOf(player) > 0) setPercent(player, 0);
        slowedTicks.delete(player.id);
        continue;
      }
      if (protection === Protection.PAUSE) {
        slowedTicks.delete(player.id);
        continue;
      }
      if (protection === Protection.SLOW) {
        const waited = (slowedTicks.get(player.id) ?? 0) + 1;
        if (waited < unpetrifiedSlowFactor(unpetrifiedLevel(player))) {
          slowedTicks.set(player.id, waited);
          continue;
        }
        slowedTicks.delete(player.id);
      }
      addProgress(player, 1);
    }
  }, 8);

  system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
      const ward = wardTicks(player);
      if (ward > 0) player.setDynamicProperty(WARD_KEY, Math.max(0, ward - 10));
      if (ward - 10 <= 0) {
        clearWardHud(player);
        wardWarned.delete(player.id);
      } else if (ward > WARD_WARN_TICKS && ward - 10 <= WARD_WARN_TICKS && !wardWarned.has(player.id)) {
        wardWarned.add(player.id);
        player.sendMessage({ translate: "stonecraft.petrify.ward.ending" });
      }

      const percent = percentOf(player);
      if (percent <= 0) {
        resetStage(player);
        if (ward > 0) showWardHud(player);
        continue;
      }

      const protection = protectionOf(player);
      // 不石图腾：直接清空
      if (protection === Protection.FULL) {
        setPercent(player, 0);
        resetStage(player);
        if (ward > 0) showWardHud(player);
        continue;
      }

      // 不石珠两个阶段都不再清空进度：≤50% 减速阶段每 20 tick 扣护甲耐久，>50% 暂停阶段每 60 tick
      if (protection === Protection.SLOW || protection === Protection.PAUSE) {
        drainUnpetrifiedArmor(player, protection === Protection.SLOW ? 20 : 60);
        applyStage(player, percent);
        tickStruggle(player, percent);
        tickDoom(player, percent);
        continue;
      }

      applyStage(player, percent);
      tickStruggle(player, percent);
      tickDoom(player, percent);
    }
  }, 10);

  // 石化越重粒子越多；一轮 40 tick，最多 4 颗
  system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
      const percent = percentOf(player);
      if (percent <= 0) continue;
      const count = Math.min(PARTICLE_MAX, Math.ceil(percent / 25));
      for (let i = 0; i < count; i++) {
        player.dimension.spawnParticle(PARTICLE_ID, {
          x: player.location.x + (Math.random() - 0.5) * 1.2,
          y: player.location.y + 0.2 + Math.random() * 1.4,
          z: player.location.z + (Math.random() - 0.5) * 1.2
        });
      }
    }
  }, PARTICLE_INTERVAL);

  // 被石珠石化的生物：补效果 + 冒粒子，直到实体消失
  system.runInterval(() => {
    for (const [id, entity] of petrifiedMobs) {
      let valid = false;
      try {
        valid = !!entity && entity.isValid;
      } catch {
        valid = false;
      }
      if (!valid) {
        petrifiedMobs.delete(id);
        continue;
      }

      const percent = percentOf(entity);
      if (percent <= 0) {
        petrifiedMobs.delete(id);
        continue;
      }

      applyMobStage(entity, percent);
      try {
        entity.dimension.spawnParticle(PARTICLE_ID, {
          x: entity.location.x,
          y: entity.location.y + 0.8,
          z: entity.location.z
        });
      } catch {
      }
    }
  }, 20);

  // 手部石化后不能用物品、不能交互、打不出伤害；不石图腾例外，石化后也能用
  const cancelHand = (event) => {
    if (event.itemStack?.typeId === WARD_TOTEM_ID) return;
    const player = event.player ?? event.source;
    if (player && percentOf(player) >= HAND_PERCENT) event.cancel = true;
  };
  world.beforeEvents.playerInteractWithBlock.subscribe(cancelHand);
  world.beforeEvents.playerInteractWithEntity.subscribe(cancelHand);
  world.beforeEvents.itemUse.subscribe(cancelHand);

  world.beforeEvents.entityHurt.subscribe((event) => {
    // 受击会打断挣扎
    if (event.hurtEntity?.typeId === "minecraft:player" && percentOf(event.hurtEntity) >= LEG_PERCENT) {
      holds.delete(event.hurtEntity.id);
    }
    const attacker = event.damageSource.damagingEntity;
    if (attacker?.typeId !== "minecraft:player") return;
    if (percentOf(attacker) >= HAND_PERCENT) {
      event.cancel = true;
      return;
    }

    const target = event.hurtEntity;
    // 完全石化的目标被主手镐子敲：×3（JE onLivingHurt；石类生物不吃）
    if (
      target &&
      percentOf(target) >= FULL_PERCENT &&
      !isStoneLike(target) &&
      mainHandHasTag(attacker, "minecraft:is_pickaxe")
    ) {
      event.damage *= 3;
    }

    // 石化珠：命中给目标叠一层石化。beforeEvents 里不能改实体状态，推到下一 tick
    const level = weaponPetrificationLevel(attacker);
    if (level > 0 && target) {
      system.run(() => applyBeadPetrification(target, level));
    }
  });
}
