//激活summoner
import { world, BlockPermutation, system } from '@minecraft/server';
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
    const { player, block, itemStack } = event;
    if (!player || !block || block.typeId !== SUMMONER_ID) return;

    //event.itemStack 就是这次交互实际用到的物品（26.70 起引擎会自己从副手回落）
    if (itemStack?.typeId !== KEY_ID) return;

    const slot = InventoryUtil.resolveUsedSlot(player, KEY_ID);
    if (!slot) return;

    activateSummoner(player, block, slot);
});
