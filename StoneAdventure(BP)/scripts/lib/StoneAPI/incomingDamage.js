// 还原被原版护甲/韧性/抗性/保护削减前的伤害（与 XueYuesArmorToughness 的护甲公式一致）
import { EquipmentSlot } from "@minecraft/server";

function reverseArmor(dAfterArmor, armor, toughness) {
	const k = 0.5 + 0.0625 * toughness;
	const rTheory = 0.04 * armor;
	const rMin = 0.008 * armor;
	const rMax = 0.8;

	const upperBound = (rTheory - rMax) * 100 * k;
	if (rTheory > rMax && upperBound >= 0) {
		const d0Try = dAfterArmor / (1 - rMax);
		if (d0Try <= upperBound + 1e-7) return d0Try;
	}

	const lowerBound = (rTheory - rMin) * 100 * k;
	if (lowerBound >= 0) {
		const d0Try = dAfterArmor / (1 - rMin);
		if (d0Try >= lowerBound - 1e-7) return d0Try;
	}

	const A = 1 / (100 * k);
	const B = 1 - rTheory;
	const C = -dAfterArmor;
	const discriminant = B * B - 4 * A * C;
	if (discriminant < 0) return dAfterArmor / (1 - (rTheory + rMin) / 2);
	const sqrtD = Math.sqrt(discriminant);
	let d0 = (-B + sqrtD) / (2 * A);
	if (d0 < 0) d0 = (-B - sqrtD) / (2 * A);
	const lower = (rTheory - rMax) * 100 * k;
	const upper = (rTheory - rMin) * 100 * k;
	if (d0 > lower - 1e-5 && d0 < upper + 1e-5) return d0;
	if (d0 <= lower) return dAfterArmor / (1 - rMax);
	if (d0 >= upper) return dAfterArmor / (1 - rMin);
	return d0;
}

function getArmorStats(player) {
	const equippable = player.getComponent("equippable");
	return {
		armor: equippable?.totalArmor || 0,
		toughness: equippable?.totalToughness || 0,
		equippable,
	};
}

function getResistanceLevel(player) {
	const effect = player.getEffect("resistance");
	return effect ? effect.amplifier + 1 : 0;
}

function getProtectionReduction(player, damageCause) {
	let total = 0;
	const equippable = player.getComponent("equippable");
	if (!equippable) return 0;
	for (const slot of [EquipmentSlot.Head, EquipmentSlot.Chest, EquipmentSlot.Legs, EquipmentSlot.Feet]) {
		const item = equippable.getEquipment(slot);
		if (!item) continue;
		const enchantable = item.getComponent("enchantable");
		const enchantments = enchantable?.getEnchantments?.() || [];
		for (const ench of enchantments) {
			const id = ench.type.id;
			const level = ench.level;
			if (id === "protection") total += level * 0.04;
			else if (damageCause === "projectile" && id === "projectile_protection") total += level * 0.08;
			else if ((damageCause === "entityExplosion" || damageCause === "blockExplosion") && id === "blast_protection") total += level * 0.08;
		}
	}
	return Math.min(total, 0.8);
}

export function recoverPreMitigationDamage(player, damage, cause) {
	if (!(damage > 0)) return 0;
	try {
		const resistanceLvl = getResistanceLevel(player);
		let afterResistance = damage;
		if (resistanceLvl > 0) {
			const resistFactor = 1 - 0.2 * resistanceLvl;
			if (resistFactor <= 0) return damage;
			afterResistance /= resistFactor;
		}
		const enchReduction = getProtectionReduction(player, cause);
		if (enchReduction >= 1) return damage;
		const afterEnchant = afterResistance / (1 - enchReduction);
		const { armor, toughness } = getArmorStats(player);
		return reverseArmor(afterEnchant, armor, toughness);
	} catch {
		return damage;
	}
}
