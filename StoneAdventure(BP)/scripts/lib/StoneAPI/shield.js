//StoneAPI —— 盾牌格挡库
//用法（可分散在多个脚本，组件名自定）：
//    const shields = new ShieldRegistry();
//    shields.addComponent("stonecraft:shield");
//    shields.register();
//物品侧声明（thorns 可省略，省略即不反伤）：
//    "stonecraft:shield": { "thorns": 4 }
import { world, system, EquipmentSlot, EntityComponentTypes } from "@minecraft/server";
import { recoverPreMitigationDamage } from "./incomingDamage.js";
//不填 thorns 时的反伤值
const DEFAULT_THORNS = 0;
//可被格挡的伤害类型
//未列入的 magic（守卫者激光/龙息/状态效果）、sonicBoom（监守者）、fall（摔落）、fire 等都会被拒绝
const BLOCKABLE_CAUSES = new Set([
	"entityAttack",    //近战
	"mobAttack",       //生物近战
	"projectile",      //箭/三叉戟/雪球/鸡蛋/潜影贝/火球/羊驼唾沫/河豚刺
	"entityExplosion", //苦力怕、恶魂火球、TNT、水晶等
	"blockExplosion",  //床、重生锚
	"contact",         //河豚、甜浆果等接触伤害
	"ramAttack",       //劫掠兽冲撞
	"charging",        //冲撞类
]);
//近战会禁用盾牌的生物：生物默认武器走 held_item，equippable 的 Mainhand 取不到，
//所以持斧生物按 typeId 列出来，玩家持斧则走 holdsAxe 判定
const DISABLE_FOR_MELEE_MOBS = new Set([
	"minecraft:warden",
	"minecraft:piglin_brute",
	"minecraft:vindicator"
]);
//已注册的盾牌组件名
const shieldComponents = new Set();
//entityId -> 可格挡截止 tick（攻击/使用物品中）
const busyUntil = new Map();
//entityId -> 禁用截止 tick
const disableUntil = new Map();
let subscribed = false;
const nowTick = () => system.currentTick;

//可反弹的投掷物 family（原版箭矢 type_family 含 "arrow"）
const REFLECT_PROJECTILE_FAMILY = "arrow";
//被盾格挡后会进入眩晕的 family（劫掠兽）
const STUN_FAMILY = "ravager";

//判断攻击者是否在实体正前方
export function AttackerInFront(entity, attacker, threshold = 0) {
	try {
		const view = entity.getViewDirection();
		const from = entity.getHeadLocation();
		const to = attacker.getHeadLocation();
		const dx = to.x - from.x;
		const dy = to.y - from.y;
		const dz = to.z - from.z;
		const len = Math.hypot(dx, dy, dz) || 1;
		const dot = (dx / len) * view.x + (dy / len) * view.y + (dz / len) * view.z;
		return dot > threshold;
	} catch {
		return false;
	}
}
function markBusy(entity, ticks = 10) {
	try {
		if (!entity?.isValid) return;
		busyUntil.set(entity.id, nowTick() + ticks);
	} catch {
	}
}
//正在使用物品的玩家 id（由 itemStartUse / itemStopUse 维护，不依赖使用时长）
const usingItem = new Set();
function startUsing(entity) {
	try {
		if (!entity?.isValid) return;
		usingItem.add(entity.id);
	} catch {
	}
}
function stopUsing(entity) {
	try {
		if (!entity) return;
		usingItem.delete(entity.id);
	} catch {
	}
}
//用盾（副手功能实验下的右键使用）与潜行举盾并列，命中任一即视为举盾
//entityId -> 本次连续举盾的起始 tick
const raising = new Map();
function isShieldItem(stack) {
	if (!stack) return false;
	for (const id of shieldComponents) {
		if (stack.getComponent(id)) return true;
	}
	return false;
}
function startRaising(entity) {
	if (entity?.isValid) raising.set(entity.id, nowTick());
}
function stopRaising(entity) {
	if (entity) raising.delete(entity.id);
}
function isRaising(entity) {
	return raising.has(entity.id);
}
//当前连续举盾的起始 tick；未举盾返回 undefined（盾反窗口要用它算起举时长）
export function getRaisingStartTick(entity) {
	return entity ? raising.get(entity.id) : undefined;
}
function isBusy(entity) {
	try {
		if (usingItem.has(entity.id)) return true;
		const until = busyUntil.get(entity.id);
		if (until === undefined) return false;
		if (nowTick() > until) {
			busyUntil.delete(entity.id);
			return false;
		}
		return true;
	} catch {
		return false;
	}
}
function isDisabled(entity) {
	try {
		const until = disableUntil.get(entity.id);
		if (until === undefined) return false;
		if (nowTick() > until) {
			disableUntil.delete(entity.id);
			return false;
		}
		return true;
	} catch {
		return false;
	}
}
//取玩家手持的盾牌（主手优先，其次副手）
function getShield(player) {
	try {
		const equippable = player.getComponent(EntityComponentTypes.Equippable);
		if (!equippable) return undefined;
		for (const slot of [EquipmentSlot.Mainhand, EquipmentSlot.Offhand]) {
			const item = equippable.getEquipment(slot);
			if (!item) continue;
			for (const id of shieldComponents) {
				const component = item.getComponent(id);
				if (!component) continue;
				const params = component.customComponentParameters?.params ?? {};
				return { item, slot, componentId: id, params };
			}
		}
	} catch {
	}
	return undefined;
}
//核心判定：能否格挡本次伤害（所有条件收敛在这里）
export function canBlock(player, event) {
	try {
		if (!player?.isValid) return false;
		if (player.typeId !== "minecraft:player") return false;
		const source = event?.damageSource;
		if (!source) return false;
		//蹲下举盾，或正在使用盾牌（副手功能实验）
		if (!player.isSneaking && !isRaising(player)) return false;
		//禁用冷却中
		if (isDisabled(player)) return false;
		//正在攻击或使用物品
		if (isBusy(player)) return false;
		//伤害类型必须可格挡
		if (!BLOCKABLE_CAUSES.has(source.cause)) return false;
		//攻击者必须在正前方
		const attacker = source.damagingEntity;
		if (attacker && !AttackerInFront(player, attacker, 0)) return false;
		//必须手持盾牌
		if (!getShield(player)) return false;
		return true;
	} catch {
		return false;
	}
}
function damageShield(player, shield, amount) {
	try {
		const equippable = player.getComponent(EntityComponentTypes.Equippable);
		const live = equippable?.getEquipment(shield.slot);
		if (live?.typeId !== shield.item?.typeId) return;
		const durability = live.getComponent("minecraft:durability");
		if (!durability || durability.damage >= durability.maxDurability) return;
		durability.damage = Math.min(durability.maxDurability, durability.damage + amount);
		equippable.setEquipment(shield.slot, live);
	} catch {
	}
}
function knockbackAttacker(player, attacker) {
	try {
		const from = player.getHeadLocation();
		const to = attacker.getHeadLocation();
		const dx = to.x - from.x;
		const dz = to.z - from.z;
		const dist = Math.hypot(dx, dz) || 1;
		attacker.applyKnockback(
			{ x: (dx / dist) * 1.6, z: (dz / dist) * 1.6 },
			0.45
		);
	} catch {
	}
}
//回射普通箭：在受伤事件取消前缓存投射物状态，之后再生成反向箭
function snapshotArrow(projectile) {
	if (!projectile?.isValid || !matchesFamily(projectile, REFLECT_PROJECTILE_FAMILY)) return undefined;
	const velocity = projectile.getVelocity();
	return {
		typeId: projectile.typeId,
		dimension: projectile.dimension,
		velocity: { x: velocity.x, y: velocity.y, z: velocity.z }
	};
}
function reflectArrow(player, shot) {
	if (!shot || !player?.isValid) return;
	const v = shot.velocity;
	const speed = Math.hypot(v.x, v.y, v.z);
	if (speed < 0.01) return;

	const dir = { x: -v.x / speed, y: -v.y / speed, z: -v.z / speed };
	const head = player.getHeadLocation();
	const arrow = shot.dimension.spawnEntity(shot.typeId, {
		x: head.x + dir.x * 0.8,
		y: head.y + dir.y * 0.8,
		z: head.z + dir.z * 0.8
	});
	const projectile = arrow.getComponent(EntityComponentTypes.Projectile);
	if (!projectile) return;
	projectile.owner = player;
	//回射速度在原速上加强，避免反弹后飞不远
	projectile.shoot({ x: -v.x * 1.6, y: -v.y * 1.6, z: -v.z * 1.6 });
}
//眩晕：触发劫掠兽原版眩晕事件（定身 + 眩晕动作）
function stunEntity(entity) {
	try {
		entity.triggerEvent("minecraft:become_stunned");
	} catch {
	}
}
//判断实体是否属于某个 family（先校验有效性，避免 InvalidEntityError）
function matchesFamily(entity, family) {
	try {
		return !!entity && entity.isValid && entity.matches(family);
	} catch {
		return false;
	}
}
function holdsAxe(entity) {
	try {
		const item = entity
			.getComponent(EntityComponentTypes.Equippable)
			?.getEquipment(EquipmentSlot.Mainhand);
		if (!item) return false;
		const tags = item.getTags ? item.getTags() : [];
		if (tags.includes("minecraft:is_axe")) return true;
		//兑底：部分原版物品的 is_axe 标签在多语言包下取不到，用 id 后缀判断
		return String(item.typeId).endsWith("_axe");
	} catch {
		return false;
	}
}
//是否需要禁用盾牌：持斧生物的近战、监守者的近战
function shouldDisableShield(attacker, cause) {
	if (!attacker) return false;
	if (cause !== "entityAttack" && cause !== "mobAttack") return false;
	if (DISABLE_FOR_MELEE_MOBS.has(attacker.typeId)) return true;
	return holdsAxe(attacker);
}
function disableShield(player) {
	try {
		stopRaising(player);
		disableUntil.set(player.id, nowTick() + 100);
		player.playSound("random.break");
	} catch {
	}
}
//反伤值来自组件参数 thorns，未填则用默认值
function readThorns(shield) {
	const value = Number(shield?.params?.thorns);
	return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : DEFAULT_THORNS;
}
function subscribeOnce() {
	if (subscribed) return;
	subscribed = true;
	//攻击中：挥手即标记
	world.afterEvents.playerSwingStart.subscribe(({ player }) => {
		if (!player) return;
		//挥手会打断举盾
		stopRaising(player);
		markBusy(player);
	});
	//攻击中：命中实体再标记一次
	world.afterEvents.entityHitEntity.subscribe(({ damagingEntity }) => {
		if (damagingEntity?.typeId === "minecraft:player") markBusy(damagingEntity);
	});
	//使用物品中：按开始/结束事件追踪，吃长时长食物期间同样无法格挡
	world.afterEvents.itemStartUse.subscribe(({ source, itemStack }) => {
		if (source?.typeId !== "minecraft:player") return;
		//用盾要算举盾而不是“使用物品中”，否则一举起就被自己判成忙
		if (isShieldItem(itemStack)) {
			startRaising(source);
			return;
		}
		startUsing(source);
	});
	world.afterEvents.itemStopUse.subscribe(({ source, itemStack }) => {
		if (source?.typeId !== "minecraft:player") return;
		if (isShieldItem(itemStack)) stopRaising(source);
		else stopUsing(source);
		markBusy(source, 4);
	});
	world.afterEvents.itemCompleteUse.subscribe(({ source, itemStack }) => {
		if (source?.typeId !== "minecraft:player") return;
		if (isShieldItem(itemStack)) stopRaising(source);
		else stopUsing(source);
		markBusy(source, 4);
	});
	//切换快捷栏 / 上线 / 离开：清掉使用状态，避免卡在"使用中"
	world.afterEvents.playerHotbarSelectedSlotChange.subscribe(({ player }) => {
		if (!player) return;
		stopUsing(player);
		stopRaising(player);
	});
	world.afterEvents.playerSpawn.subscribe(({ player }) => {
		if (!player) return;
		stopUsing(player);
		stopRaising(player);
	});
	world.afterEvents.playerLeave.subscribe(({ playerId }) => {
		if (!playerId) return;
		usingItem.delete(playerId);
		raising.delete(playerId);
	});
	//对方块交互后短时间同样不允许格挡
	world.afterEvents.playerInteractWithBlock.subscribe(({ player }) => {
		if (player) markBusy(player);
	});
	//格挡主逻辑
	world.beforeEvents.entityHurt.subscribe((event) => {
		const player = event.hurtEntity;
		if (!player || player.typeId !== "minecraft:player") return;
		if (!canBlock(player, event)) return;
		const shield = getShield(player);
		if (!shield) return;
		const attacker = event.damageSource?.damagingEntity;
		const cause = event.damageSource?.cause;
		const damage = Number(event.damage) || 0;
		//盾牌损耗按攻击来源的原始伤害算，不随护甲/韧性/抗性/保护变化
		const rawDamage = recoverPreMitigationDamage(player, damage, cause);
		const thorns = readThorns(shield);
		const disable = shouldDisableShield(attacker, cause);
		//投射物状态要在取消伤害前缓存：原箭随后会被引擎移除，读不到了
		const shot = snapshotArrow(event.damageSource?.damagingProjectile);
		event.cancel = true;
		system.run(() => {
			if (!player.isValid) return;
			try {
				player.playSound("item.shield.block");
			} catch {
			}
			//格挡后熄灭玩家身上的火。点燃可能发生在受击事件之前，也可能之后，
			//所以同刻先试一次、下一拍再补一次，把"被烧一下"压到最短。
			const canIgnite = cause === "projectile" || cause === "entityAttack"
				|| cause === "mobAttack" || cause === "entityExplosion";
			if (canIgnite) {
				player.extinguishFire(false);
				system.runTimeout(() => {
					if (!player.isValid) return;
					const fire = player.getComponent(EntityComponentTypes.OnFire);
					if (fire && fire.onFireTicksRemaining > 0) player.extinguishFire(false);
				}, 1);
			}
			//原版按取整后的伤害算（2.5 记作 3）：不足 3 点不消耗，3 点及以上消耗 伤害+1
			const blocked = Math.round(rawDamage);
			const durabilityCost = blocked < 3 ? 0 : blocked + 1;
			if (durabilityCost > 0) damageShield(player, shield, durabilityCost);
			if (shot) reflectArrow(player, shot);
			if (attacker?.isValid) {
				knockbackAttacker(player, attacker);
				if (matchesFamily(attacker, STUN_FAMILY) && Math.random() < 0.5) stunEntity(attacker);
				if (thorns > 0) {
					try {
						attacker.applyDamage(thorns, { cause: "thorns", damagingEntity: player });
					} catch {
					}
				}
			}
			if (disable) disableShield(player);
		});
	});
}
export class ShieldRegistry {
	constructor() {
		this.registered = false;
	}
	//注册一个盾牌组件名，物品声明该组件即被视为盾牌
	addComponent(componentId) {
		if (typeof componentId === "string" && componentId) shieldComponents.add(componentId);
		return this;
	}
	register() {
		if (this.registered) return this;
		this.registered = true;
		const ids = [...shieldComponents];
		if (ids.length > 0) {
			try {
				system.beforeEvents.startup.subscribe((event) => {
					const registry = event?.itemComponentRegistry;
					if (!registry) return;
					for (const id of ids) {
						try {
							registry.registerCustomComponent(id, {});
						} catch (error) {
							console.error(`[StoneAPI] register shield component ${id} failed:`, error);
						}
					}
				});
			} catch (error) {
				console.error("[StoneAPI] shield startup hook failed:", error);
			}
		}
		subscribeOnce();
		return this;
	}
}
//查询某玩家当前是否处于盾牌禁用中
export function isShieldDisabled(player) {
	return isDisabled(player);
}
//已注册的盾牌组件名
export function getShieldComponents() {
	return [...shieldComponents];
}