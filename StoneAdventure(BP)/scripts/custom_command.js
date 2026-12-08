import { showQuestBook, giveItem } from "./quests/quests_core.js";
import { world, system, ItemStack, CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus } from "@minecraft/server";
import { setStoneHeartMax, getStoneHeart, getStoneHeartMax } from "./stone_heart/stone_heart_core.js";
import { addStonePoint }  from "./stone_point.js";
import { forceRefreshWeekly, getWeeklyQuests } from "./quests/weekly_routine.js";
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
});