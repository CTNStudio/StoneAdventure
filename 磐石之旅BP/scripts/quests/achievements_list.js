/**
 * 成就章节（独立维护）
 * quests.js 会把它拼进 CHAPTERS，成就系统也从这里取数据
 * 新增成就：在本文件的 quests 数组里追加任务即可，无需改动 quests.js
 */
export const ACHIEVEMENTS_CHAPTER = {
    id: "sc_achievements",
    title: { translate: "sc.achievements.title" },
    description: { 
        translate: "sc.achievements.description" },
    iconPath: "textures/ui/quest/sc_achievements",
    quests: [
        {
            id: "stone_ach",
            title: { translate: "sc.ach.stone.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.stone.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                breakBlock: {
                    blockType: "minecraft:stone",
                    amount: 1,
                    name: { translate: "tile.stone.stone.name" }
                }
            },
            award: {
                 exp: 10,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "minecraft:cobblestone",
                        amount: 9,
                        name: {
                            translate: "tile.cobblestone.name"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/stone"
        },
        {
            id: "cobblestone_ach",
            title: { translate: "sc.ach.cobblestone.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.cobblestone.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:cobblestone",
                    amount: 1,
                    name: {
                        translate: "tile.cobblestone.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 2,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/cobblestone"
        },
        {
            id: "andesite_ach",
            title: { translate: "sc.ach.andesite.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.andesite.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:andesite",
                    amount: 1,
                    name: {
                        translate: "tile.stone.andesite.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/andesite_ach"
        },
        {
            id: "diorite_ach",
            title: { translate: "sc.ach.diorite.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.diorite.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:diorite",
                    amount: 1,
                    name: {
                        translate: "tile.stone.diorite.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/diorite_ach"
        },
        {
            id: "tuff_ach",
            title: { translate: "sc.ach.tuff.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.tuff.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:tuff",
                    amount: 1,
                    name: {
                        translate: "tile.tuff.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/tuff_ach"
        },
        {
            id: "calcite_ach",
            title: { translate: "sc.ach.calcite.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.calcite.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:calcite",
                    amount: 1,
                    name: {
                        translate: "tile.calcite.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/calcite_ach"
        },
        {
            id: "cobbled_deepslate_ach",
            title: { translate: "sc.ach.cobbled_deepslate.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.cobbled_deepslate.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:cobbled_deepslate",
                    amount: 1,
                    name: {
                        translate: "tile.cobbled_deepslate.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/cobbled_deepslate_ach"
        },
        {
            id: "obsidian_ach",
            title: { translate: "sc.ach.obsidian.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.obsidian.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:obsidian",
                    amount: 1,
                    name: {
                        translate: "tile.obsidian.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/obsidian_ach"
        },
        {
            id: "end_stone_ach",
            title: { translate: "sc.ach.end_stone.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.end_stone.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:end_stone",
                    amount: 1,
                    name: {
                        translate: "tile.end_stone.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/end_stone_ach"
        },
        {
            id: "netherrack_ach",
            title: { translate: "sc.ach.netherrack.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.netherrack.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:netherrack",
                    amount: 1,
                    name: {
                        translate: "tile.netherrack.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/netherrack_ach"
        },
        {
            id: "blackstone_ach",
            title: { translate: "sc.ach.blackstone.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.blackstone.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:blackstone",
                    amount: 1,
                    name: {
                        translate: "tile.blackstone.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/blackstone_ach"
        },
        {
            id: "mossy_cobblestone_ach",
            title: { translate: "sc.ach.mossy_cobblestone.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.mossy_cobblestone.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:mossy_cobblestone",
                    amount: 1,
                    name: {
                        translate: "tile.stone.mossycobblestone.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/mossy_cobblestone_ach"
        },
        {
            id: "granite_ach",
            title: { translate: "sc.ach.granite.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.granite.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:granite",
                    amount: 1,
                    name: {
                        translate: "tile.stone.granite.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/granite_ach"
        },
        {
            id: "we_three_ach",
            title: { translate: "sc.ach.we_three.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.we_three.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                allItems: [
                    {
                        itemId: "minecraft:andesite",
                        amount: 1,
                        name: { translate: "tile.stone.andesite.name" }
                    },
                    {
                        itemId: "minecraft:diorite",
                        amount: 1,
                        name: { translate: "tile.stone.diorite.name" }
                    },
                    {
                        itemId: "minecraft:granite",
                        amount: 1,
                        name: { translate: "tile.stone.granite.name" }
                    }
                ]
            },
            award: {
                 exp: 50,
                 stonePoint: 5,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 10,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/we_three_ach"
        },
        {
            id: "flint_ach",
            title: { translate: "sc.ach.flint.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.flint.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:flint",
                    amount: 1,
                    name: {
                        translate: "item.flint.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/items/flint"
        },
        {
            id: "redstone_ach",
            title: { translate: "sc.ach.redstone.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.redstone.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:redstone",
                    amount: 1,
                    name: {
                        translate: "item.redstone.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/items/redstone_dust"
        },
        {
            id: "glowstone_ach",
            title: { translate: "sc.ach.glowstone.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.glowstone.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                item: {
                    itemId: "minecraft:glowstone",
                    amount: 1,
                    name: {
                        translate: "tile.lightgem.name"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/glowstone_ach"
        },
        {
            id: "stone_guard_ach",
            title: { translate: "sc.ach.stone_guard.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.stone_guard.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                killEntity: {
                    entityType: "stonecraft:stone_guard",
                    amount: 50,
                    name: { translate: "entity.stonecraft:stone_guard.name" }
                }
            },
            award: {
                 exp: 50,
                 stonePoint: 5,
                 items: [
                    {
                        itemId: "stonecraft:lv3stone",
                        amount: 3,
                        name: {
                            translate: "tile.stonecraft:lv3stone.name"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/entities/stone_guard"
        },
        {
            id: "stone_shooter_ach",
            title: { translate: "sc.ach.stone_shooter.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.stone_shooter.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                killEntity: {
                    entityType: "stonecraft:stone_shooter",
                    amount: 50,
                    name: { translate: "entity.stonecraft:stone_shooter.name" }
                }
            },
            award: {
                 exp: 50,
                 stonePoint: 5,
                 items: [
                    {
                        itemId: "stonecraft:lv3stone",
                        amount: 4,
                        name: {
                            translate: "tile.stonecraft:lv3stone.name"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/entities/stone_shooter"
        },
        {
            id: "spire_remnant_ach",
            title: { translate: "sc.ach.spire_remnant.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.spire_remnant.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                killEntity: {
                    entityType: "stonecraft:spire_remnant",
                    amount: 10,
                    name: { translate: "entity.stonecraft:spire_remnant.name" }
                }
            },
            award: {
                 exp: 50,
                 stonePoint: 50,
                 items: [
                    {
                        itemId: "stonecraft:stone_heart",
                        amount: 1,
                        name: {
                            translate: "stonecraft.item.stone_heart"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/entities/spire_remnant"
        },
        {
            id: "hit_with_arrow_ach",
            title: { translate: "sc.ach.hit_with_arrow.title" },
            description: { translate: "sc.ach.hit_with_arrow.body" },
            condition: {
                hitEntityWithItem: {
                    itemId: "stonecraft:stone_arrow",
                    amount: 640,
                    name: { translate: "stonecraft.item.stone_arrow" }
                }
            },
            award: {
                stonePoint: 50,
                exp: 500,
                items: [
                    { 
                        itemId: "stonecraft:stone_coin", 
                        amount: 100, 
                        name: { translate: "stonecraft.item.stone_coin" } 
                    },
                    {
                        itemId: "stonecraft:stone_arrow",
                        amount: 64,
                        name: { translate: "stonecraft.item.stone_arrow" }
                    }
                ]
            },
            iconPath: "textures/items/stone_arrow",
            autoComplete: true,
            manualReward: true
        },
        {
            id: "stone_food_ach",
            title: { translate: "sc.ach.stone_food.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.stone_food.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                 useTag: {
                    tag: "stonecraft:stone_food",
                    amount: 1,
                    name: {
                        translate: "stonecraft.tag.stone_food"
                    }
                }
            },
            award: {
                 exp: 20,
                 stonePoint: 1,
                 items: [
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 5,
                        name: {
                            translate: "stonecraft.item.stone_coin"
                        }
                    }
                ]
            },
            iconPath: "textures/items/foods/stone_bread"
        },
        {
            id: "stone_baguette_ach",
            title: { translate: "sc.ach.stone_baguette.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.stone_baguette.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                useItem: {
                    itemId: "stonecraft:stone_bread",
                    amount: 100,
                    name: {
                        translate: "stonecraft.item.stone_bread"
                    }
                }
            },
            award: {
                 exp: 100,
                 stonePoint: 10,
                 items: [
                    {
                        itemId: "stonecraft:stone_bread",
                        amount: 64,
                        name: {
                            translate: "stonecraft.item.stone_bread"
                        }
                    }
                ]
            },
            iconPath: "textures/items/foods/stone_bread"
        },
        {
            id: "stone_food_collector_ach",
            title: { translate: "sc.ach.stone_food_collector.title" },
            description: { translate: "sc.ach.stone_food_collector.body" },
            autoComplete: true,
            manualReward: true,
            condition: {
                useEachItem: {
                    items: [
                        { itemId: "stonecraft:stone_bread", amount: 1, name: { translate: "stonecraft.item.stone_bread" } },
                        { itemId: "stonecraft:stone_cookie", amount: 1, name: { translate: "stonecraft.item.stone_cookie" } },
                        { itemId: "stonecraft:stone_hodgepodge", amount: 1, name: { translate: "stonecraft.item.stone_hodgepodge" } },
                        { itemId: "stonecraft:stone_apple", amount: 1, name: { translate: "stonecraft.item.stone_apple" } },
                        { itemId: "stonecraft:stone_carrot", amount: 1, name: { translate: "stonecraft.item.stone_carrot" } },
                        { itemId: "stonecraft:stone_kelp", amount: 1, name: { translate: "stonecraft.item.stone_kelp" } },
                        { itemId: "stonecraft:stone_melon", amount: 1, name: { translate: "stonecraft.item.stone_melon" } },
                        { itemId: "stonecraft:stone_potato", amount: 1, name: { translate: "stonecraft.item.stone_potato" } },
                        { itemId: "stonecraft:stone_cooked_cod", amount: 1, name: { translate: "stonecraft.item.stone_cooked_cod" } },
                        { itemId: "stonecraft:stone_glow_berries", amount: 1, name: { translate: "stonecraft.item.stone_glow_berries" } },
                        { itemId: "stonecraft:stone_sweet_berries", amount: 1, name: { translate: "stonecraft.item.stone_sweet_berries" } },
                        { itemId: "stonecraft:stone_cooked_beef", amount: 1, name: { translate: "stonecraft.item.stone_cooked_beef" } },
                        { itemId: "stonecraft:stonickers", amount: 1, name: { translate: "stonecraft.item.stonickers" } },
                        { itemId: "stonecraft:compressed_stonickers_lv1", amount: 1, name: { translate: "stonecraft.item.compressed_stonickers_lv1" } },
                        { itemId: "stonecraft:compressed_stonickers_lv2", amount: 1, name: { translate: "stonecraft.item.compressed_stonickers_lv2" } },
                        { itemId: "stonecraft:compressed_stonickers_lv3", amount: 1, name: { translate: "stonecraft.item.compressed_stonickers_lv3" } },
                        { itemId: "stonecraft:compressed_stonickers_lv4", amount: 1, name: { translate: "stonecraft.item.compressed_stonickers_lv4" } },
                        { itemId: "stonecraft:compressed_stonickers_lv5", amount: 1, name: { translate: "stonecraft.item.compressed_stonickers_lv5" } },
                    ],
                    displayName: { translate: "stonecraft.item.stone_coin" }
                }
            },
            award: {
                exp: 200,
                stonePoint: 200,
                items: [
                    {
                        itemId: "stonecraft:stone_bread",
                        amount: 128,
                        name: {
                            translate: "stonecraft.item.stone_bread"
                        }
                    }
                ]
            },
            iconPath: "textures/items/foods/stone_bread"
        },
        {
            id: "stone_totem_ach",
            title: { translate: "sc.ach.stone_totem.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.stone_totem.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                killEntity: {
                    entityType: "stonecraft:ancient_stone_totem",
                    amount: 1,
                    name: { translate: "entity.stonecraft:ancient_stone_totem.name" }
                }
            },
            award: {
                 exp: 200,
                 stonePoint: 100,
                 items: [
                    {
                        itemId: "stonecraft:inlaid_essence_bead_combo",
                        amount: 1,
                        name: {
                            translate: "stonecraft.item.stone_essence_crystal.combo"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/entities/ancient_stone_totem"
        },
        {
            id: "pale_martyr_ach",
            title: { translate: "sc.ach.pale_martyr.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.pale_martyr.body"  }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                killEntity: {
                    entityType: "stonecraft:pale_martyr",
                    amount: 1,
                    name: { translate: "entity.stonecraft:pale_martyr.name" }
                }
            },
            award: {
                 exp: 250,
                 stonePoint: 200,
                 items: [
                    {
                        itemId: "stonecraft:inlaid_essence_bead_veil",
                        amount: 1,
                        name: {
                            translate: "stonecraft.item.stone_essence_crystal.veil"
                        }
                    }
                ]
            },
            iconPath: "textures/ui/quest/entities/pale_martyr"
        },
        {
            id: "seven_curses_seal_ach",
            title: { translate: "sc.ach.seven_curses_seal.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.seven_curses_seal.body" }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                playerTag: {
                    tag: "stonecraft:seven_seal",
                    name: { translate: "sc.ach.seven_curses_seal.condition" }
                }
            },
            award: {
                exp: 1000,
                stonePoint: 100,
                items: [
                    {
                        itemId: "stonecraft:lv5stone",
                        amount: 8,
                        name: { translate: "tile.stonecraft:lv5stone.name" }
                    }
                ]
            },
            iconPath: "textures/items/treasures/septem_seal_stone"
        },
        {
            id: "lv5stone_armors_ach",
            title: { translate: "sc.ach.lv5stone_armors.title" },
            description: {
                rawtext: [
                    { translate: "sc.ach.lv5stone_armors.body" }
                ]
            },
            autoComplete: true,
            manualReward: true,
            condition: {
                allItems: [
                    {
                        itemId: "stonecraft:lv5stone_helmet",
                        amount: 1,
                        name: { translate: "stonecraft.item.helmet.lv5" }
                    },
                    {
                        itemId: "stonecraft:lv5stone_chestplate",
                        amount: 1,
                        name: { translate: "stonecraft.item.chestplate.lv5" }
                    },
                    {
                        itemId: "stonecraft:lv5stone_leggings",
                        amount: 1,
                        name: { translate: "stonecraft.item.leggings.lv5" }
                    },
                    {
                        itemId: "stonecraft:lv5stone_boots",
                        amount: 1,
                        name: { translate: "stonecraft.item.boots.lv5" }
                    }
                ]
            },
            award: {
                exp: 1000,
                stonePoint: 500,
                items: [
                    {
                        itemId: "stonecraft:stone_star",
                        amount: 1,
                        name: { translate: "stonecraft.item.stone_star" }
                    },
                    {
                        itemId: "minecraft:iron_ingot",
                        amount: 64,
                        name: { translate: "item.iron_ingot.name" }
                    },
                    {
                        itemId: "stonecraft:stone_coin",
                        amount: 128,
                        name: { translate: "stonecraft.item.stone_coin" }
                    },
                    {
                        itemId: "minecraft:diamond",
                        amount: 32,
                        name: { translate: "item.diamond.name" }
                    },
                    {
                        itemId: "minecraft:netherite_ingot",
                        amount: 4,
                        name: { translate: "item.netherite_ingot.name" }
                    }
                ]
            },
            iconPath: "textures/items/armors/chestplates/lv5"
        },
    ]
    };
