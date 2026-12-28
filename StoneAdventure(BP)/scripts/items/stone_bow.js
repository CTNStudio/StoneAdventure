import { world, system, EquipmentSlot, EntityComponentTypes, ItemComponentTypes } from "@minecraft/server";

const BOW_ID = "stonecraft:stone_bow";
const ARROW_ID = "stonecraft:stone_arrow";
const VANILLA_ARROW_ID = "minecraft:arrow";
const INFINITY_ARROW_TAG = "stonecraft:infinity_arrow"; // 无限弓射出的石箭：落地后不再回收
const TIPPED_PREFIX = "tipped_arrow.effect."; // 药水箭的本地化键前缀

// 药水箭效果：本地化键后缀 -> 目标效果与持续刻数（原版药水时长的 1/8）
const TIPPED_EFFECTS = {
  nightVision: ["night_vision", 440],
  invisibility: ["invisibility", 440],
  jump: ["jump_boost", 440],
  fireResistance: ["fire_resistance", 440],
  moveSpeed: ["speed", 440],
  moveSlowdown: ["slowness", 220],
  waterBreathing: ["water_breathing", 440],
  heal: ["instant_health", 1],
  harm: ["instant_damage", 1],
  poison: ["poison", 100],
  regeneration: ["regeneration", 100],
  damageBoost: ["strength", 440],
  weakness: ["weakness", 220],
  wither: ["wither", 100],
  turtleMaster: ["turtle_master", 40],
  slowFalling: ["slow_falling", 220],
  freezing: ["freezing", 100],
  windCharged: ["wind_charged", 440],
  weaving: ["weaving", 440],
  oozing: ["oozing", 440],
  infested: ["infested", 440]
};

function hasInfinityBow(shooter) {
  if (!shooter?.isValid) return false;
  const equippable = shooter.getComponent(EntityComponentTypes.Equippable);
  return [EquipmentSlot.Mainhand, EquipmentSlot.Offhand].some((slot) => {
    const item = equippable?.getEquipment(slot);
    return item?.typeId === BOW_ID && item.getComponent(ItemComponentTypes.Enchantable)?.getEnchantment("infinity");
  });
}

function markArrow(arrow, shooter) {
  if (!arrow?.isValid || arrow.typeId !== ARROW_ID) return; // 射中实体的箭 destroy_on_hit，命中事件里实体已被移除
  if (!hasInfinityBow(shooter)) return;
  arrow.addTag(INFINITY_ARROW_TAG);
}

function itemLocKey(item) {
  try {
    return item.localizationKey ?? "";
  } catch {
    return "";
  }
}

function snapshotArrows(player) {
  const container = player.getComponent(EntityComponentTypes.Inventory)?.container;
  const snapshot = new Map();
  if (!container) return snapshot;
  for (let i = 0; i < container.size; i++) {
    const item = container.getItem(i);
    if (item?.typeId !== VANILLA_ARROW_ID && item?.typeId !== ARROW_ID) continue;
    snapshot.set(i, { typeId: item.typeId, amount: item.amount, loc: itemLocKey(item), stack: item.clone() });
  }
  return snapshot;
}

// 画弓时记下箭矢堆叠，发射后对比背包找出被消耗的那一格（药水箭靠 localizationKey 区分）
const drawSnapshots = new Map();
const arrowShots = new Map(); // 飞行中箭实体 id -> 发射信息
const landedShots = new Map(); // 已插在方块上的箭实体 id -> { arrow, shot, location, dimensionId }
let pendingPickup; // 刚被原版拾取移除的插地箭，等紧随其后的背包变化事件配上

function resolveShot(shot) {
  if (shot.resolved) return shot;
  shot.resolved = true;
  const player = world.getAllPlayers().find((p) => p.id === shot.ownerId);
  const container = player?.getComponent(EntityComponentTypes.Inventory)?.container;
  let chosen;
  if (container) {
    for (const [slot, snap] of shot.snapshot) {
      const cur = container.getItem(slot);
      const curAmount = cur?.typeId === snap.typeId ? cur.amount : 0;
      if (curAmount < snap.amount) {
        chosen = snap;
        break;
      }
    }
  }
  if (!chosen) {
    // 无限附魔的普通箭、创造模式不消耗箭矢，按背包顺序取第一组箭
    for (const snap of shot.snapshot.values()) {
      chosen = snap;
      break;
    }
  }
  if (!chosen || chosen.typeId !== VANILLA_ARROW_ID) return shot;
  if (!chosen.loc.startsWith(TIPPED_PREFIX)) return shot;

  const effect = TIPPED_EFFECTS[chosen.loc.slice(TIPPED_PREFIX.length)];
  shot.effect = effect ? { id: effect[0], ticks: effect[1] } : undefined;
  const stack = chosen.stack.clone();
  stack.amount = 1;
  shot.returnStack = stack; // 药水箭按原版规则照常消耗，落地后拾回同效果药水箭
  return shot;
}

world.afterEvents.entitySpawn.subscribe(({ entity }) => {
  if (!entity?.isValid || entity.typeId !== ARROW_ID) return; // 事件派发时箭可能已被移除
  const owner = entity.getComponent("minecraft:projectile")?.owner;
  if (owner) markArrow(entity, owner);
});

function isHoldingStoneBow(player) {
  const equippable = player.getComponent(EntityComponentTypes.Equippable);
  return [EquipmentSlot.Mainhand, EquipmentSlot.Offhand].some((slot) => equippable?.getEquipment(slot)?.typeId === BOW_ID);
}

world.afterEvents.itemStartUse.subscribe(({ source, itemStack }) => {
  if (source?.typeId !== "minecraft:player" || itemStack?.typeId !== BOW_ID) return;
  drawSnapshots.set(source.id, snapshotArrows(source));
});

world.afterEvents.itemStopUse.subscribe(({ source, itemStack }) => {
  if (source?.typeId !== "minecraft:player" || itemStack?.typeId !== BOW_ID) return;
  drawSnapshots.delete(source.id);
});

function registerVanillaArrow(entity, owner) {
  const snapshot = drawSnapshots.get(owner.id);
  if (!snapshot) return;
  drawSnapshots.delete(owner.id);
  const shot = {
    ownerId: owner.id,
    snapshot,
    infinity: !!hasInfinityBow(owner),
    resolved: false,
    returnStack: undefined,
    effect: undefined
  };
  arrowShots.set(entity.id, shot);
  system.run(() => resolveShot(shot));
}

world.afterEvents.entitySpawn.subscribe(({ entity }) => {
  if (!entity?.isValid || entity.typeId !== VANILLA_ARROW_ID) return;
  let owner;
  try {
    owner = entity.getComponent("minecraft:projectile")?.owner;
  } catch {
    return;
  }
  if (owner?.typeId === "minecraft:player" && isHoldingStoneBow(owner)) registerVanillaArrow(entity, owner);
});

world.afterEvents.projectileHitBlock.subscribe((event) => {
  const projectile = event.projectile;
  const shot = projectile ? arrowShots.get(projectile.id) : undefined;
  if (!shot) {
    if (projectile?.isValid && projectile.typeId === ARROW_ID) markArrow(projectile, event.source);
    return;
  }
  arrowShots.delete(projectile.id);
  resolveShot(shot);
  if (!shot.returnStack && !shot.infinity) return;
  if (!projectile.isValid) return;
  // 箭正常插在方块上；原版拾取成普通箭后，在背包变化事件里替换回药水箭或撤销无限箭的拾取
  landedShots.set(projectile.id, {
    arrow: projectile,
    shot,
    location: projectile.location,
    dimensionId: projectile.dimension.id
  });
});

world.afterEvents.playerInventoryItemChange.subscribe((event) => {
  const { player, itemStack, beforeItemStack, slot } = event;
  if (!player || !itemStack || itemStack.typeId !== VANILLA_ARROW_ID) return;
  if (itemLocKey(itemStack).startsWith(TIPPED_PREFIX)) return;
  const prevAmount = beforeItemStack?.typeId === VANILLA_ARROW_ID ? beforeItemStack.amount : 0;
  if (itemStack.amount <= prevAmount) return; // 只处理新增箭矢的拾取，忽略发射消耗/堆叠移动
  if (!pendingPickup || system.currentTick - pendingPickup.tick > 5) return;
  const entry = pendingPickup.entry;
  if (entry.dimensionId !== player.dimension.id) return;
  const dx = entry.location.x - player.location.x;
  const dy = entry.location.y - player.location.y;
  const dz = entry.location.z - player.location.z;
  if (dx * dx + dy * dy + dz * dz > 16) return;
  pendingPickup = undefined;

  const container = player.getComponent(EntityComponentTypes.Inventory)?.container;
  if (container && slot >= 0 && slot < container.size) container.setItem(slot, beforeItemStack);
  if (entry.shot.returnStack) giveTippedArrow(container, player, entry.shot.returnStack);
  if (entry.arrow.isValid) entry.arrow.remove();
});

function giveTippedArrow(container, player, stack) {
  if (container) {
    for (let i = 0; i < container.size; i++) {
      const item = container.getItem(i);
      if (item?.typeId !== VANILLA_ARROW_ID || itemLocKey(item) !== itemLocKey(stack) || item.amount >= item.maxAmount) continue;
      item.amount += 1;
      container.setItem(i, item);
      return;
    }
  }
  const leftover = container?.addItem(stack.clone()) ?? stack.clone();
  if (leftover) player.dimension.spawnItem(leftover, player.location);
}

world.afterEvents.projectileHitEntity.subscribe((event) => {
  const projectile = event.projectile;
  const shot = projectile ? arrowShots.get(projectile.id) : undefined;
  if (!shot) return;
  arrowShots.delete(projectile.id);
  resolveShot(shot);
  if (!shot.effect) return;
  const hitEntity = event.getEntityHit().entity;
  if (!hitEntity?.isValid) return;
  hitEntity.addEffect(shot.effect.id, shot.effect.ticks, { amplifier: 0, showParticles: true });
});

world.afterEvents.entityRemove.subscribe(({ removedEntityId }) => {
  arrowShots.delete(removedEntityId);
  const entry = landedShots.get(removedEntityId);
  if (!entry) return;
  landedShots.delete(removedEntityId);
  pendingPickup = { entry, tick: system.currentTick };
});
