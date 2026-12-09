import { EquipmentSlot, GameMode,  system } from "@minecraft/server";

const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const BlockGrowableComponent = {
    onRandomTick({ block }, { params }) {
        const minLightLevel = params.min_light_level;

        const lightLevel = block.getLightLevel();
        if (lightLevel < minLightLevel) return;

        const growthState = params.growth_state;
        const growthChance = params.growth_chance / 100;
        let maxGrowth = params.max_growth;

        if (Math.random() > growthChance) return;

        const growth = block.permutation.getState(growthState);
        
        if (growth >= maxGrowth) return;
        block.setPermutation(block.permutation.withState(growthState, Math.min(growth + 1, maxGrowth)));
    },
    onPlayerInteract({ block, dimension, player }, { params }) {
        const growthState = params.growth_state;
        const maxGrowth = params.max_growth;

        if (!player) return;
        const equippable = player.getComponent("minecraft:equippable");
        if (!equippable) return;

        //右键优先主手，主手没拿骨粉再看副手
        const boneMeal = [EquipmentSlot.Mainhand, EquipmentSlot.Offhand]
            .map((slot) => equippable.getEquipmentSlot(slot))
            .find((hand) => hand.hasItem() && hand.typeId === "minecraft:bone_meal");

        if (!boneMeal) return;

        if (player.getGameMode() === GameMode.Creative) {
            block.setPermutation(block.permutation.withState(growthState, maxGrowth));
        } else {
            let growth = block.permutation.getState(growthState);

            growth += randomInt(1, maxGrowth - growth);
            block.setPermutation(block.permutation.withState(growthState, growth));

            if (boneMeal.amount > 1) boneMeal.amount--;
            else boneMeal.setItem(undefined);
        }

        const effectLocation = block.center();
        try {
            dimension.playSound("item.bone_meal.use", effectLocation);
            dimension.spawnParticle("minecraft:crop_growth_emitter", effectLocation);
        } catch {
        }
    }
};

system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    blockComponentRegistry.registerCustomComponent("stonecraft:growable", BlockGrowableComponent);
});
