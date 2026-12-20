import { showQuestBook, giveItem } from "./quests/quests_core.js";
import { world, system, ItemStack, CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus } from "@minecraft/server";
import { setStoneHeartMax, getStoneHeart, getStoneHeartMax } from "./stone_heart/stone_heart_core.js";
import { addStonePoint }  from "./stone_point.js";
import { forceRefreshWeekly, getWeeklyQuests } from "./quests/weekly_routine.js";
import { readArgs, setPercent, percentOf } from "./petrification/petrify.js";
import { startStoneTide } from "./stone_tide/stone_tide.js";
system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
    customCommandRegistry.registerCommand(
        {
            name: "sa:sab",
            description: "打开磐石大典",
            permissionLevel: CommandPermissionLevel.Any,
            cheatsRequired: false,
        },
        (origin) => {
            const player = origin.sourceEntity;
            
            system.run(() => {
                showQuestBook(player);
            });
        }
    );
    customCommandRegistry.registerCommand(
        {
            name: "sa:wwssadadbabastonefree",
            description: "你发现了彩蛋",
            permissionLevel: CommandPermissionLevel.Any,
            cheatsRequired: true,
        },
        (origin) => {
            const player = origin.sourceEntity;
            const cheatItem = new ItemStack('stonecraft:uc_stone_sword', 1);
            system.run(() => {
                giveItem(player, cheatItem);
            });
        }
    );
    customCommandRegistry.registerCommand(
        {
            name: "sa:clearstoneheart",
            description: "清除石心",
            permissionLevel: CommandPermissionLevel.Any,
            cheatsRequired: true,
        },
        (origin) => {
            const players = world.getAllPlayers();
            for (const player of players) {
                setStoneHeartMax(player, 0);
            }
            const executor = origin.sourceEntity;
            if (executor) {
                executor.sendMessage({ translate: "stonecraft.command.clear_stone_heart" });
            }
        }
    );
    customCommandRegistry.registerCommand(
        {
            name: "sa:showstoneheart",
            description: "显示石心",
            permissionLevel: CommandPermissionLevel.Any,
            cheatsRequired: false,
        },
        (origin) => {
            const players = world.getAllPlayers();
            const executor = origin.sourceEntity;
            for (const player of players) {
                const stoneHeart = getStoneHeart(player);
                const stoneHeartMax = getStoneHeartMax(player, 0);
                if (executor) {
                    executor.sendMessage(`§a${player.name}: ${stoneHeart}/${stoneHeartMax}`);
                }
            }
            if (executor) {
                executor.sendMessage({ translate: "stonecraft.command.show_stone_heart" });
            }
        }
    );
    customCommandRegistry.registerCommand(
        {
            name: "sa:addstonepoint",
            description: "增加石源",
            permissionLevel: CommandPermissionLevel.Any,
            mandatoryParameters: [
                { name: "amount", type: CustomCommandParamType.Integer }
            ],
            cheatsRequired: true,
        },
        (origin, amount) => {
            const player = origin.sourceEntity;
            addStonePoint(player, amount);
            // CustomCommandResult.message 只接受 string，翻译文本必须自己发
            player?.sendMessage({
                translate: "stonecraft.command.add_stone_point",
                with: [String(amount)]
            });
            return { status: CustomCommandStatus.Success };
        }
    );
    customCommandRegistry.registerCommand(
        {
            name: "sa:refreshweekly",
            description: "手动刷新周常任务",
            permissionLevel: CommandPermissionLevel.Any,
            cheatsRequired: true,
        },
        (origin) => {
            forceRefreshWeekly();
            const player = origin.sourceEntity;
            player?.sendMessage({ translate: "stonecraft.command.refresh_weekly" });
            return { status: CustomCommandStatus.Success };
        }
    );
    customCommandRegistry.registerCommand(
        {
            name: "sa:petrify",
            description: "设置石化值",
            permissionLevel: CommandPermissionLevel.Any,
            cheatsRequired: true,
            mandatoryParameters: [{ name: "value", type: CustomCommandParamType.Integer }],
            optionalParameters: [{ name: "target", type: CustomCommandParamType.EntitySelector }]
        },
        // 指令参数可能是展开成多个实参传进来的
        (origin, ...received) => {
            const { value: rawValue, targets } = readArgs(received);
            const value = Number(rawValue);
            if (!Number.isFinite(value)) return { status: CustomCommandStatus.Failure, message: "数值无效" };

            const entities = targets ?? [origin.sourceEntity ?? origin.initiator];
            if (entities.length === 0 || entities.some((entity) => !entity)) {
                return { status: CustomCommandStatus.Failure, message: "找不到执行者" };
            }

            system.run(() => {
                //延后一 tick 执行，选择器里的实体可能已失效，跳过失效项避免中断后续循环
                for (const entity of entities) {
                    if (entity.isValid) setPercent(entity, value);
                }
            });
        }
    );
    customCommandRegistry.registerCommand(
        {
            name: "sa:showpetrify",
            description: "显示石化值",
            permissionLevel: CommandPermissionLevel.Any,
            cheatsRequired: false,
        },
        (origin) => {
            const executor = origin.sourceEntity;
            if (!executor) return;
            for (const player of world.getAllPlayers()) {
                executor.sendMessage({
                    translate: "stonecraft.command.show_petrify_line",
                    with: { rawtext: [{ text: player.name }, { text: `${percentOf(player)}%` }] }
                });
            }
            executor.sendMessage({ translate: "stonecraft.command.show_petrify" });
        }
    );
    customCommandRegistry.registerCommand(
        {
            name: "sa:tidetrigger",
            description: "强制触发石潮",
            permissionLevel: CommandPermissionLevel.Any,
            cheatsRequired: true,
        },
        (origin) => {
            system.run(() => {
                world.setTimeOfDay(14000);   // 跳到入夜时段，石潮只在 13000~23000 维持
                startStoneTide();
            });
            return { status: CustomCommandStatus.Success };
        }
    );
});