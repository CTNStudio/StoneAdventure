//激活summoner
import { world, BlockPermutation, system, EntityComponentTypes, EquipmentSlot } from '@minecraft/server';
import InventoryUtil from '../lib/StoneAPI/InventoryUtil.js';

const KEY_ID = 'stonecraft:blood_offering_vial';
const SUMMONER_ID = 'stonecraft:stone_summoner';
const ACTIVATED_ID = 'stonecraft:stone_summoner_activated';

function activateSummoner(player, block, slot) {
    const dimension = block.dimension;
    const blockLocation = block.location;

    system.run(() => {
        const currentBlock = dimension.getBlock(blockLocation);
        if (!currentBlock || currentBlock.typeId !== SUMMONER_ID) return;
        if (!InventoryUtil.consumeHandItem(player, slot, KEY_ID)) return;

        const direction = currentBlock.permutation.getState('minecraft:cardinal_direction');
        currentBlock.setPermutation(BlockPermutation.resolve(ACTIVATED_ID, {
            'minecraft:cardinal_direction': direction
        }));
        player.playSound('stonecraft.sacrificial_blood_infusion');
    });
}

world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
    const { player, block } = event;
    if (!player || !block || block.typeId !== SUMMONER_ID) return;

    const equippable = player.getComponent(EntityComponentTypes.Equippable);
    const mainhand = equippable?.getEquipment(EquipmentSlot.Mainhand);
    const hand = mainhand ?? equippable?.getEquipment(EquipmentSlot.Offhand); //副手只在主手空着时接手
    if (hand?.typeId !== KEY_ID) return;

    activateSummoner(player, block, mainhand ? EquipmentSlot.Mainhand : EquipmentSlot.Offhand);
});
