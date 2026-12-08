export const CONVERT_TABLE = "stonecraft:stone_convert_table";
export const SHELL = "stonecraft:lv3stone";
export const AIR = "minecraft:air";

export const RECIPES = [
    { input: "stonecraft:lv3stone", output: "stonecraft:lv4stone", energy: 128, marrow: 6, ticks: 600 },   // 512 石源 / 1 石髓 / 30 秒
    { input: "stonecraft:lv4stone", output: "stonecraft:lv5stone", energy: 256, marrow: 12, ticks: 1800 }  // 1024 石源 / 3 石髓 / 90 秒
];

export const QUEUE_LIMIT = 8;   // 队列上限
export const STEP = 20;         // 每 20 tick 推进一次
