// 词条 id 必须带命名空间；kind 决定用群系搜索还是结构命令
// structure 是要 /structure load 的文件名（放在 BP 的 structures/ 下）
// stonePoint 是单次寻迹的石源消耗，cooldownTicks 是单次冷却的刻数
export const locatorEntries = [
    { kind: "biome", id: "stonecraft:barren_stone_fields", stonePoint: 60, cooldownTicks: 6000 },
    { kind: "biome", id: "stonecraft:stone_hoodoo_fields", stonePoint: 120, cooldownTicks: 6000 },
    { kind: "structure", id: "stonecraft:ancient_stone_altar", structure: "mystructure:find_ancient_stone_altar", stonePoint: 200, cooldownTicks: 6000 },
    { kind: "structure", id: "stonecraft:snatcher_camp", structure: "mystructure:find_snatcher_camp", stonePoint: 30, cooldownTicks: 6000 },
    { kind: "structure", id: "stonecraft:stone_battle_tower", structure: "mystructure:find_stone_battle_tower", stonePoint: 80, cooldownTicks: 6000 },
    { kind: "structure", id: "stonecraft:stone_sacrifice_land", structure: "mystructure:find_stone_sacrifice_land", stonePoint: 300, cooldownTicks: 6000 },
    { kind: "structure", id: "stonecraft:sunken_stone_altar", structure: "mystructure:find_sunken_stone_altar", stonePoint: 250, cooldownTicks: 6000 }
];
