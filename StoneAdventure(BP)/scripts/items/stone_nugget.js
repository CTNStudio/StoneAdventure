import { world, system, ItemStack} from "@minecraft/server";

const ballEffects = {
    
    "stonecraft:thrown_stone_nugget": {
        sound: "dig.stone",
        volume: 30,
        pitch: 0.8,
        particle: "stonecraft:thrown_stone_nugget_destruct"
    }
};

const removedProjectiles = new Set();

function safeRemoveProjectile(entity) {
    if (!entity) return;

    const id = entity.id;

    if (removedProjectiles.has(id)) return;

    removedProjectiles.add(id);

    try {
        if (entity.isValid) {
            const typeId = entity.typeId;
            const dimension = entity.dimension;
            const location = entity.location;

            if (typeId === "stonecraft:thrown_stone_nugget" && Math.random() < 0.3) { //概率
                dimension.spawnItem(
                    new ItemStack("stonecraft:stone_nugget", 1),
                    location
                );
            }

            entity.remove();
        }
    } catch (e) {}

    system.runTimeout(() => {
        removedProjectiles.delete(id);
    }, 40);
}

function handleBallHit(dimension, location, typeId) {

    const data = ballEffects[typeId];

    if (!data) return;

    try {
        dimension.playSound(
            data.sound,
            location,
            {
                volume: data.volume,
                pitch: data.pitch
            }
        );
    } catch (e) {}

    try {
        dimension.spawnParticle(
            data.particle,
            location
        );
    } catch (e) {}
}

function isBall(typeId) {
    return ballEffects[typeId] !== undefined;
}

world.afterEvents.projectileHitEntity.subscribe((event)=>{

    const projectile = event.projectile;

    if (!projectile || !projectile.isValid) return;

    const typeId = projectile.typeId;

    if (!isBall(typeId)) return;

    handleBallHit(
        event.dimension,
        event.location,
        typeId
    );

    const data = ballEffects[typeId];

    if (!data.noRemove) {
        safeRemoveProjectile(projectile);
    }

});

world.afterEvents.projectileHitBlock.subscribe((event)=>{

    const projectile = event.projectile;

    if (!projectile || !projectile.isValid) return;

    const typeId = projectile.typeId;

    if (!isBall(typeId)) return;

    handleBallHit(
        event.dimension,
        event.location,
        typeId
    );

    const data = ballEffects[typeId];

    if (!data.noRemove) {

        safeRemoveProjectile(projectile);

    }

});