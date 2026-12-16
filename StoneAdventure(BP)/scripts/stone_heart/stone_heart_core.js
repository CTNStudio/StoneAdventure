import { world, system } from '@minecraft/server';
import { showStoneHeartFeedback } from './stone_heart_feedback.js';
import { displayModes, getDisplayMode } from '../settings.js';
import { tryBulwarkBlock } from '../forge/armor_timed_effects.js';
import { canBlock } from '../lib/StoneAPI/shield.js';
import { hasCurse, hasSeal } from '../seven_curses/index.js';
import { CURSE } from '../seven_curses/curse.js';
import { updateStoneHeartDisplay } from './stone_heart_display.js';

const regenDelay = 100;
const regenSpeed = 0.5;
const stoneHeartInvulnerabilityTicks = 10;

//回复效率倍率：七咒「受伤更重，石心愈合减半」在这里生效
const REGEN_MULTIPLIERS = [
    { curse: CURSE.fragile, factor: 0.5 },
];

function regenMultiplierOf(player) {
    let factor = 1;
    for (const rule of REGEN_MULTIPLIERS) {
        try {
            if (hasCurse(player, rule.curse)) factor *= rule.factor;
        } catch {
        }
    }
    return factor;
}

const pendingDamage = new Map();
const lastDamageTick = new Map();
const lastRegenTick = new Map();
const stoneHeartInvulnerabilityUntil = new Map();

function getNumberProperty(player, id) {
  const value = player.getDynamicProperty(id);
  return typeof value === 'number' ? value : 0;
}

export function formatStoneHeartValue(value) {
  return (Math.round(value * 2) / 2).toString();
}

function notifyStoneHeartChanged(player, stoneHeart, stoneHeartMax) {
  if (stoneHeartMax <= 0) {
    return;
  }

  const displayMode = getDisplayMode(player);
  //ui 与 actionbar 模式由 updateStoneHeartDisplay 持续刷新，不再额外发消息
  if (displayMode === displayModes.ui || displayMode === displayModes.actionbar) {
    return;
  }

  const message = {
    translate: 'stonecraft.stone_heart.status',
    with: {
      rawtext: [
        { text: formatStoneHeartValue(stoneHeart) },
        { text: formatStoneHeartValue(stoneHeartMax) }
      ]
    }
  };

  if (displayMode === displayModes.chat) {
    player.sendMessage(message);
  }
}

export function getStoneHeartMax(player) {
  return Math.max(0, getNumberProperty(player, 'stone_heartMax'));
}

//阶段上限只限制继续吃石心，不截断已超限的 stone_heartMax
export function getStoneHeartCap(player) {
  return 10 // 基础阶段上限
    + (player.hasTag('stonecraft:totem_killed') ? 10 : 0) // 击败石之图腾
    + (hasSeal(player) ? 10 : 0) // 获得七兆；解除诅咒不会移除 seven_seal
    + (player.hasTag('stonecraft:pale_martyr_killed') || player.hasTag('stonecraft:septem_seal_claimed') ? 5 : 0); // 击败白衣的殉道者
}

export function getStoneHeart(player) {
  return Math.min(
    getStoneHeartMax(player),
    Math.max(0, getNumberProperty(player, 'stone_heart'))
  );
}

export function setStoneHeart(player, amount) {
    const stoneHeartMax = getStoneHeartMax(player);
    const oldStoneHeart = getStoneHeart(player);
    const stoneHeart = Math.min(stoneHeartMax, Math.max(0, amount));
    player.setDynamicProperty('stone_heart', stoneHeart);
    if (stoneHeart !== oldStoneHeart) {
      notifyStoneHeartChanged(player, stoneHeart, stoneHeartMax);
    }
    return stoneHeart;
}

export function setStoneHeartMax(player, amount) {
    const oldStoneHeartMax = getStoneHeartMax(player);
    const oldStoneHeart = getStoneHeart(player);
    const stoneHeartMax = Math.max(0, amount);
    const stoneHeart = stoneHeartMax > oldStoneHeartMax
        ? Math.min(stoneHeartMax, oldStoneHeart + stoneHeartMax - oldStoneHeartMax)
        : Math.min(oldStoneHeart, stoneHeartMax);
    player.setDynamicProperties({
        'stone_heartMax': stoneHeartMax,
        'stone_heart': stoneHeart
    });
    if (stoneHeart !== oldStoneHeart || stoneHeartMax !== oldStoneHeartMax) {
      notifyStoneHeartChanged(player, stoneHeart, stoneHeartMax);
    }
    return stoneHeartMax;
}

export function increaseStoneHeartMax(player, amount) {
  if (typeof amount !== 'number' || amount === 0) {
    return getStoneHeartMax(player);
  }

  return setStoneHeartMax(player, getStoneHeartMax(player) + amount);
}

export function restoreStoneHeart(player, amount) {
  if (typeof amount !== 'number' || amount <= 0) {
    return getStoneHeart(player);
  }

  return setStoneHeart(player, getStoneHeart(player) + amount);
}

export function damageStoneHeart(player, amount) {
  if (typeof amount !== 'number' || amount <= 0) {
    return getStoneHeart(player);
  }

  return setStoneHeart(player, getStoneHeart(player) - amount);
}

function resetRegen(player) {
  lastDamageTick.set(player.id, system.currentTick);
  lastRegenTick.delete(player.id);
}

function queueStoneHeartDamage(player, amount) {
  if (amount <= 0) {
    return;
  }

  pendingDamage.set(
    player.id,
    (pendingDamage.get(player.id) ?? 0) + amount
  );
}

function commitStoneHeartDamage() {
  if (pendingDamage.size === 0) {
    return;
  }

  for (const [id, amount] of pendingDamage) {
    const player = world.getEntity(id);

    if (player?.typeId !== 'minecraft:player') {
      continue;
    }

    setStoneHeart(player, getStoneHeart(player) - amount);
  }

  pendingDamage.clear();
}

function regenStoneHeart() {
  const now = system.currentTick;

  for (const player of world.getAllPlayers()) {
    const stoneHeartMax = getStoneHeartMax(player);

    if (stoneHeartMax <= 0) {
      lastDamageTick.delete(player.id);
      lastRegenTick.delete(player.id);
      continue;
    }

    const stoneHeart = getStoneHeart(player);
    //显示跟着回血循环走（5 刻一次），不再单独开 2 刻定时器
    updateStoneHeartDisplay(player, stoneHeart, stoneHeartMax);

    if (stoneHeart >= stoneHeartMax) {
      if (stoneHeart !== stoneHeartMax) {
        setStoneHeart(player, stoneHeartMax);
      }

      lastRegenTick.delete(player.id);
      continue;
    }

    const damageTick = lastDamageTick.get(player.id);

    if (damageTick === undefined) {
      lastDamageTick.set(player.id, now);
      continue;
    }

    if (now - damageTick < regenDelay) {
      lastRegenTick.delete(player.id);
      continue;
    }

    const startTick = Math.max(
      damageTick + regenDelay,
      lastRegenTick.get(player.id) ?? damageTick + regenDelay
    );

    const elapsedTicks = now - startTick;

    //回复效率 = 基础效率 × 玩家倍率（七咒等来源在这里叠加，没有则乘 1.0）
    const speed = regenSpeed * regenMultiplierOf(player);

    if (elapsedTicks <= 0 || speed <= 0) {
      continue;
    }

    const amount = elapsedTicks / 20 * speed;
    const actualAmount = Math.min(
      Math.floor(amount / 0.5) * 0.5,
      stoneHeartMax - stoneHeart
    );

    if (actualAmount <= 0) {
      continue;
    }

    setStoneHeart(player, stoneHeart + actualAmount);

    const usedTicks = actualAmount / speed * 20;
    lastRegenTick.set(player.id, startTick + usedTicks);

    if (getStoneHeart(player) >= stoneHeartMax) {
      setStoneHeart(player, stoneHeartMax);
      lastRegenTick.delete(player.id);
    }
  }
}

//石心不防的伤害类型：直接走原版结算，不消耗石心、不打断回复
export function isStoneHeartExempt(cause) {
  return cause === 'selfDestruct';
}

world.beforeEvents.entityHurt.subscribe(event => {
  const player = event.hurtEntity;

  if (player.typeId !== 'minecraft:player') {
    return;
  }

  //盾牌格挡优先：本次伤害由 StoneAPI 的盾牌逻辑接管，石心不消耗、也不打断回复
  if (canBlock(player, event)) {
    return;
  }

  if (isStoneHeartExempt(event.damageSource.cause)) {
    return;
  }

  resetRegen(player);

  const tick = system.currentTick;
  const invulnerabilityUntil =
    stoneHeartInvulnerabilityUntil.get(player.id) ?? -1;

  if (tick < invulnerabilityUntil) {
    event.damage = 0;
    return;
  }

  if (tryBulwarkBlock(player, event.damage)) {
    event.damage = 0;
    stoneHeartInvulnerabilityUntil.set(
      player.id,
      tick + stoneHeartInvulnerabilityTicks
    );
    return;
  }

  const damage = event.damage;

  const stoneHeartMax = getStoneHeartMax(player);
  if (stoneHeartMax <= 0) {
    return;
  }

  const queuedDamage = pendingDamage.get(player.id) ?? 0;
  const stoneHeart = Math.max(0, getStoneHeart(player) - queuedDamage);

  if (stoneHeart <= 0) {
    return;
  }

  stoneHeartInvulnerabilityUntil.set(
    player.id,
    tick + stoneHeartInvulnerabilityTicks
  );

  if (damage < 0.5) {
    showStoneHeartFeedback(player, false);
    event.damage = 0;
    return;
  }

  // 正常石心吸收
  const stoneHeartDamage = Math.min(damage, stoneHeart);
  const remainingDamage = damage - stoneHeartDamage;

  queueStoneHeartDamage(player, stoneHeartDamage);

  showStoneHeartFeedback(player, stoneHeart - stoneHeartDamage <= 0);

  event.damage = Math.max(0, remainingDamage);
});

system.run(commitStoneHeartDamage);
system.runInterval(commitStoneHeartDamage, 1);
system.runInterval(regenStoneHeart, 5);

world.afterEvents.playerSpawn.subscribe(event => {
    const player = event.player;
    lastDamageTick.set(player.id, system.currentTick);
    lastRegenTick.delete(player.id);
    stoneHeartInvulnerabilityUntil.delete(player.id);
    pendingDamage.delete(player.id);
    if (!event.initialSpawn) {
        //死亡重生清空当前石心，上限保留
        setStoneHeart(player, 0);
    }
});