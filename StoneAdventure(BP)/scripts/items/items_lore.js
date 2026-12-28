import { world, system } from '@minecraft/server';

const ITEM_LORE_CONFIG = {
    'stonecraft:septem_seal_stone': [
        { translate: 'stonecraft.septem_seal_line_1' },
        { text: ' ' },
        { translate: 'stonecraft.septem_seal_line_2' },
        { translate: 'stonecraft.septem_seal_line_3' },
        { translate: 'stonecraft.septem_seal_line_4' },
        { translate: 'stonecraft.septem_seal_line_5' },
        { translate: 'stonecraft.septem_seal_line_6' },
        { translate: 'stonecraft.septem_seal_line_7' },
        { translate: 'stonecraft.septem_seal_line_8' },
        { translate: 'stonecraft.septem_seal_line_9' },
        { text: ' ' },
        { translate: 'stonecraft.septem_seal_line_10' },
        { translate: 'stonecraft.septem_seal_line_11' },
        { translate: 'stonecraft.septem_seal_line_12' },
        { translate: 'stonecraft.septem_seal_line_13' },
        { translate: 'stonecraft.septem_seal_line_14' },
        { translate: 'stonecraft.septem_seal_line_15' },
        { translate: 'stonecraft.septem_seal_line_16' },
        { translate: 'stonecraft.septem_seal_line_17' }
    ],
    'stonecraft:expansion_slab': [
        { translate: 'stonecraft.expansion_slab' },
        { translate: 'stonecraft.expansion_slab_lore' }
    ],
    'stonecraft:inlaid_essence_bead_battle_fury': [
        { translate: 'stonecraft.weapon_only' },
        { translate: 'stonecraft.battle_fury_lore' }
    ],
    'stonecraft:inlaid_essence_bead_blindness': [
        { translate: 'stonecraft.weapon_only' },
        { translate: 'stonecraft.blindness_lore' }
    ],
    'stonecraft:inlaid_essence_bead_cleansing': [
        { translate: 'stonecraft.weapon_only' },
        { translate: 'stonecraft.cleansing_lore' }
    ],
    'stonecraft:inlaid_essence_bead_concuss': [
        { translate: 'stonecraft.hammer_only' },
        { translate: 'stonecraft.concuss_lore' }
    ],
    'stonecraft:inlaid_essence_bead_health_boost': [
        { translate: 'stonecraft.armor_only' },
        { translate: 'stonecraft.health_boost_lore' }
    ],
    'stonecraft:inlaid_essence_bead_night_vision': [
        { translate: 'stonecraft.helmets_only' },
        { translate: 'stonecraft.night_vision_lore' }
    ],
    'stonecraft:inlaid_essence_bead_regeneration': [
        { translate: 'stonecraft.weapon_only' },
        { translate: 'stonecraft.regeneration_lore' }
    ],
    'stonecraft:inlaid_essence_bead_resistance': [
        { translate: 'stonecraft.armor_only' },
        { translate: 'stonecraft.resistance_lore' }
    ],
    'stonecraft:inlaid_essence_bead_stun': [
        { translate: 'stonecraft.weapon_only' },
        { translate: 'stonecraft.stun_lore' }
    ],
    'stonecraft:inlaid_essence_bead_wither': [
        { translate: 'stonecraft.weapon_only' },
        { translate: 'stonecraft.wither_lore' }
    ],
    'stonecraft:inlaid_essence_bead_bleeding': [
        { translate: 'stonecraft.sword_only' },
        { translate: 'stonecraft.bleeding_lore' }
    ],
    'stonecraft:blindness_potion': [
        { translate: 'stonecraft.blindness_potion' }
    ],
    'stonecraft:longer_blindness_potion': [
        { translate: 'stonecraft.longer_blindness_potion' }
    ],
    'stonecraft:potion_of_growth': [
        { translate: 'stonecraft.potion_of_growth1' },
        { translate: 'stonecraft.potion_of_growth2' }
    ],
    'stonecraft:potion_of_corruption': [
        { translate: 'stonecraft.potion_of_corruption1' },
        { translate: 'stonecraft.potion_of_corruption2' }
    ],
    'stonecraft:inlaid_essence_bead_fire_resistance': [
        { translate: 'stonecraft.leggings_only' },
        { translate: 'stonecraft.fire_resistance_lore' }
    ],
    'stonecraft:inlaid_essence_bead_dash': [
        { translate: 'stonecraft.spear_only' },
        { translate: 'stonecraft.dash_lore' }
    ],
    'stonecraft:inlaid_essence_bead_bulwark': [
        { translate: 'stonecraft.armor_only' },
        { translate: 'stonecraft.bulwark_lore' }
    ],
    'stonecraft:inlaid_essence_bead_accumulate': [
        { translate: 'stonecraft.sword_only' },
        { translate: 'stonecraft.accumulate_lore' }
    ],
    'stonecraft:inlaid_essence_bead_combo': [
        { translate: 'stonecraft.sword_only' },
        { translate: 'stonecraft.combo_lore' }
    ],
    'stonecraft:inlaid_essence_bead_speed': [
        { translate: 'stonecraft.boots_only' },
        { translate: 'stonecraft.speed_lore' }
    ],
    'stonecraft:inlaid_essence_bead_return_blade': [
        { translate: 'stonecraft.weapon_only' },
        { translate: 'stonecraft.return_blade_lore' }
    ],
    'stonecraft:inlaid_essence_bead_coagulate_armor': [
        { translate: 'stonecraft.armor_only' },
        { translate: 'stonecraft.coagulate_armor_lore' }
    ],
    'stonecraft:inlaid_essence_bead_keen': [
        { translate: 'stonecraft.weapon_only' },
        { translate: 'stonecraft.keen_lore' }
    ],
    'stonecraft:inlaid_essence_bead_execute': [
        { translate: 'stonecraft.sword_only' },
        { translate: 'stonecraft.execute_lore' }
    ],
    'stonecraft:inlaid_essence_bead_sunder': [
        { translate: 'stonecraft.axe_only' },
        { translate: 'stonecraft.sunder_lore' }
    ],
    'stonecraft:inlaid_essence_bead_sonic': [
        { translate: 'stonecraft.weapon_only' },
        { translate: 'stonecraft.sonic_lore' }
    ],
    'stonecraft:inlaid_essence_bead_veil': [
        { translate: 'stonecraft.armor_only' },
        { translate: 'stonecraft.veil_lore' }
    ],
    'stonecraft:inlaid_essence_bead_parry': [
        { translate: 'stonecraft.shield_only' },
        { translate: 'stonecraft.parry_lore' }
    ],
    'stonecraft:inlaid_essence_bead_petrification': [
        { translate: 'stonecraft.sword_only' },
        { translate: 'stonecraft.petrification_lore' }
    ],
    'stonecraft:inlaid_essence_bead_unpetrified': [
        { translate: 'stonecraft.armor_only' },
        { translate: 'stonecraft.unpetrified_lore' }
    ],
    'stonecraft:inlaid_essence_bead_stonebane': [
        { translate: 'stonecraft.weapon_only' },
        { translate: 'stonecraft.stonebane_lore' }
    ],
    'stonecraft:inlaid_essence_bead_gaze': [
        { translate: 'stonecraft.sword_only' },
        { translate: 'stonecraft.gaze_lore' }
    ]
};

function isLoreEqual(currentLore, expectedLore) {
    if (currentLore.length !== expectedLore.length) {
        return false;
    }
    for (let i = 0; i < expectedLore.length; i++) {

        if ( JSON.stringify(currentLore[i]) !== JSON.stringify(expectedLore[i]) ) {
            return false;
        }

    }
    return true;
}

function updateItemLore(item) {

    if (!item) {
        return false;
    }
    const expectedLore = ITEM_LORE_CONFIG[item.typeId];
    if (!expectedLore) {
        return false;
    }
    const currentLore = item.getLore();
    if (isLoreEqual(currentLore, expectedLore)) {
        return false;
    }
    item.setLore(expectedLore);
    return true;
}

function updateInventory(player) {
    const inventory = player.getComponent('minecraft:inventory')?.container;
    if (!inventory) {
        return;
    }
    for (let slot = 0; slot < inventory.size; slot++) {
        const item = inventory.getItem(slot);
        if (!item) {
            continue;
        }
        if (!updateItemLore(item)) {
            continue;
        }
        inventory.setItem(slot, item);
    }
}

function updateEquipment(player) {

    const equippable =
        player.getComponent('minecraft:equippable');

    if (!equippable) {
        return;
    }

    const slots = [ 'Head', 'Chest', 'Legs', 'Feet', 'Offhand' ];

    for (const slot of slots) {

        const item = equippable.getEquipment(slot);

        if (!item) {
            continue;
        }

        if (!updateItemLore(item)) {
            continue;
        }

        equippable.setEquipment(slot, item);
    }
}

function updatePlayerItems(player) {

    if (!player) {
        return;
    }

    updateInventory(player);
    updateEquipment(player);
}

world.afterEvents.playerSpawn.subscribe(({ player }) => {

    system.run(() => {
        updatePlayerItems(player);
    });

});

if (world.afterEvents.playerInventoryItemChange?.subscribe) {

    world.afterEvents.playerInventoryItemChange.subscribe(({ player }) => {

        updateInventory(player);

    });

}
if (world.afterEvents.entityItemPickup?.subscribe) {

    world.afterEvents.entityItemPickup.subscribe(({ player, itemStack }) => {

        if (!player || !itemStack) {
            return;
        }
        if (!ITEM_LORE_CONFIG[itemStack.typeId]) {
            return;
        }
        system.run(() => {
            updateInventory(player);
        });

    });

}
