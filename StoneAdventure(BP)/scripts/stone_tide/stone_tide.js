import { world, system } from "@minecraft/server";
import { STONE_TIDE_CONFIG } from "./stone_tide_config.js";
import { displayMessage, messageChannels } from "../messageManager.js";
import { WorldDay } from "../lib/StoneAPI/worldDay.js";

const BOSS_KILLED_KEY = `stonecraft:totem_defeated`;
const TIDE_ACTIVE_KEY = `stonecraft:tide_active`;
const FOG_ID = `stonecraft:fog_stone_tide`;

const NIGHT_START = 13000;
const NIGHT_END = 23000;

let tideActive = false;
let tideSpawnInterval = null;
let lastRolledNight = null;

const mobWeightTable = (() => {
    const list = STONE_TIDE_CONFIG.mobTypes;
    if (!list || list.length === 0) return [];
    const table = [];
    let total = 0;
    for (const entry of list) {
        total += Math.max(0, entry.weight ?? 1);
        table.push({ typeId: entry.typeId, cumulative: total });
    }
    return { table, total };
})();

function pickMobType() {
    const { table, total } = mobWeightTable;
    if (!table || total <= 0) return null;
    const roll = Math.random() * total;
    for (const entry of table) {
        if (roll < entry.cumulative) return entry.typeId;
    }
    return table[table.length - 1].typeId;
}

function isNight() {
    return WorldDay.isBetween(NIGHT_START, NIGHT_END);
}

// 每个可触发的夜晚只掷一次骰子
function tryTriggerTide() {
    if (tideActive || world.getDynamicProperty(TIDE_ACTIVE_KEY) === true) return;
    if (!(world.getDynamicProperty(BOSS_KILLED_KEY) ?? false)) return;
    if (!isNight() || !WorldDay.isWeekend()) return;
    const nightKey = WorldDay.day;
    if (lastRolledNight === nightKey) return;
    lastRolledNight = nightKey;
    if (Math.random() < STONE_TIDE_CONFIG.triggerChance) startStoneTide();
}

function getSurfaceHeight(dimension, x, z) {
    try {
        for (let y = 320; y > -64; y--) {
            const block = dimension.getBlock({ x, y, z });
            if (block && block.typeId !== "minecraft:air") {
                return y + 1;
            }
        }
    } catch (_) {}
    return undefined;
}
function getGroundBlockId(dimension, x, y, z) {
    for (let dy = 1; dy <= 4; dy++) {
        try {
            const block = dimension.getBlock({ x, y: y - dy, z });
            if (block && block.typeId !== "minecraft:air") {
                return block.typeId;
            }
        } catch (_) {}
    }
    return "minecraft:air";
}

function spawnMobsAroundPlayers() {
    const players = world.getAllPlayers();
    if (players.length === 0) return;
    const dimension = world.getDimension("overworld");
    const { spawnRadius, minSpawnRadius, spawnCountPerPlayer } = STONE_TIDE_CONFIG;

    for (const player of players) {
        if (!player.isValid) continue;
        const pos = player.location;
        const minDist = Math.max(0, minSpawnRadius);
        const maxDist = Math.max(minDist + 1, spawnRadius);

        for (let i = 0; i < spawnCountPerPlayer; i++) {
            const angle = Math.random() * 2 * Math.PI;
            const dist = minDist + Math.random() * (maxDist - minDist);
            const x = pos.x + Math.cos(angle) * dist;
            const z = pos.z + Math.sin(angle) * dist;

            const y = getSpawnY(dimension, x, z, pos.y);
            if (y === null) continue;
            const type = pickMobType();
            if (!type) continue;
            try {
                dimension.spawnEntity(type, { x, y, z });
            } catch (error) {
                console.error("[Tide] spawn failed:", error);
            }
        }
    }
}

//睡眠阻止：订阅只注册一次，用 tideActive 控制是否生效
world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
    if (!tideActive) return;
    const player = event.player;
    if (!player?.isValid) return;
    const block = event.block;
    if (!block) return;
    //孩子们bedrock也是bed
    const id = String(block.typeId);
    if (id !== "minecraft:bed" && !id.endsWith("_bed")) return;
    try {
        event.cancel = true;
    } catch {
    }
    system.run(() => {
        try {
            if (player.isValid) {
                displayMessage(player, { translate: "sc.tide.sleep_blocked" }, { channel: messageChannels.actionbar });
            }
        } catch {
        }
    });
});

function applyTideFog(player) {
    try {
        player.fogSettings.remove(FOG_ID);
        player.fogSettings.push(FOG_ID, FOG_ID);
    } catch (error) {
        console.warn("[Tide] fog push failed:", error);
    }
}

function clearTideFog(player) {
    try {
        player.fogSettings.remove(FOG_ID);
    } catch (error) {
        console.warn("[Tide] fog remove failed:", error);
    }
}

function tideIsActive() {
    return tideActive || world.getDynamicProperty(TIDE_ACTIVE_KEY) === true;
}

function startSpawnLoop() {
    if (tideSpawnInterval !== null) return;
    tideSpawnInterval = system.runInterval(() => {
        if (!tideActive) {
            system.clearRun(tideSpawnInterval);
            tideSpawnInterval = null;
            return;
        }
        if (isNight()) spawnMobsAroundPlayers();
        else stopStoneTide();
    }, 100);
}

export function startStoneTide() {
    if (tideActive) return;
    tideActive = true;
    world.setDynamicProperty(TIDE_ACTIVE_KEY, true);
    world.sendMessage({ translate: "sc.tide.tide_begins" });
    //world.getDimension("overworld").runCommand("fog @a push stonecraft:fog_stone_tide");
    for (const player of world.getAllPlayers()) {
        applyTideFog(player);
    }
    startSpawnLoop();
}

export function stopStoneTide() {
    if (!tideIsActive()) return;
    tideActive = false;
    world.setDynamicProperty(TIDE_ACTIVE_KEY, false);
    world.sendMessage({ translate: "sc.tide.tide_ends" });
    if (tideSpawnInterval !== null) {
        system.clearRun(tideSpawnInterval);
        tideSpawnInterval = null;
    }
    for (const player of world.getAllPlayers()) {
        clearTideFog(player);
    }
}

world.afterEvents.entityDie.subscribe(({ deadEntity }) => {
    if (deadEntity.typeId === "stonecraft:ancient_stone_totem") {
        //首次击杀才提示；后续击杀只维持世界标记，不重复播报
        const alreadyKilled = world.getDynamicProperty(BOSS_KILLED_KEY) ?? false;
        world.setDynamicProperty(BOSS_KILLED_KEY, true);
        if (!alreadyKilled) {
            world.sendMessage({ translate: "sc.tide.totem_died" });
        }
        tryTriggerTide();   // 击杀时正好是周末夜晚则当场判定
    }
});

// 每天入夜时刻判定一次，不再常驻轮询
WorldDay.scheduleDaily(NIGHT_START, tryTriggerTide);
// 中途读档时若已在夜晚窗口内，补一次判定
system.run(tryTriggerTide);

function getSpawnY(dimension, x, z, playerY) {
    const { avoidBlockTypes } = STONE_TIDE_CONFIG;

    // 获取该 XZ 的最高方块
    let topBlock;
    try {
        topBlock = dimension.getTopmostBlock({ x, z });
    } catch (_) {
        return null;
    }
    if (!topBlock) return null;

    const surfaceY = topBlock.y;
    const isUnderground = playerY < surfaceY - 1;

    if (isUnderground) {
        // 玩家在地下：从玩家所在高度向下搜索可站立位置
        for (let y = Math.floor(playerY); y >= Math.floor(playerY) - 16; y--) {
            const ground = tryGetBlock(dimension, x, y - 1, z);
            if (!ground) continue;
            if (avoidBlockTypes.includes(ground.typeId)) continue;
            if (STONE_TIDE_CONFIG.avoidBlockTypes.includes(ground.typeId)) continue;
            if (isAirOrPassable(dimension, x, y, z) && isAirOrPassable(dimension, x, y + 1, z)) {
                return y;
            }
        }
        return null;
    }

    // 玩家在地面或以上：从地表向下搜索第一个"可站立"的地面
    for (let y = surfaceY; y >= surfaceY - 4; y--) {
        const ground = tryGetBlock(dimension, x, y, z);
        if (!ground) continue;
        if (avoidBlockTypes.includes(ground.typeId)) continue;   // 栅栏/作物等，继续向下找
        // 确认上方两格都是可穿过的
        if (isAirOrPassable(dimension, x, y + 1, z) && isAirOrPassable(dimension, x, y + 2, z)) {
            return y + 1;
        }
    }
    return null;
}

function isAirOrPassable(dimension, x, y, z) {
    const block = tryGetBlock(dimension, x, y, z);
    if (!block) return false;
    const id = block.typeId;
    if (id === "minecraft:air") return true;
    // 可以视作"可穿过"的方块（植物、草、花等）
    return id.includes("grass") || id.includes("flower") || id === "minecraft:short_grass";
}

function tryGetBlock(dimension, x, y, z) {
    try {
        return dimension.getBlock({ x, y, z });
    } catch (_) {
        return undefined;
    }
}

export { tideActive };

// 迷雾栈只存在于当前会话，退出重进或中途加入都不会继承，必须按状态补推
world.afterEvents.playerSpawn.subscribe(({ player }) => {
    if (!tideIsActive()) return;
    system.run(() => {
        if (player.isValid) applyTideFog(player);
    });
});

system.run(() => {
    if (!tideIsActive()) return;
    tideActive = true;   // 读档时世界标记还亮着，把生成循环一并接上
    startSpawnLoop();
    for (const player of world.getAllPlayers()) applyTideFog(player);
});