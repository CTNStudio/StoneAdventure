import {
  world,
  EquipmentSlot,
  EntityComponentTypes,
  system
} from "@minecraft/server";
import { StoneToolRegistry } from "../lib/StoneAPI/index.js";

// 可被潜行转换为土径的方块
const pathConvertibleBlocks = [
  "minecraft:dirt",
  "minecraft:grass_block",
  "minecraft:coarse_dirt",
  "minecraft:dirt_with_roots",
  "minecraft:rooted_dirt",
  "minecraft:podzol",
  "minecraft:mycelium"
];

//菌丝，灰化土只能被锹转化为草径，砂土被锹直接转为草径，被锄转为耕，缠根泥土被锹转为草径，被锄转为泥土

world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
  const { player, block } = event;
  if (!player || !block) return;

  //检查方块是否在可转换列表中
  if (!pathConvertibleBlocks.includes(block.typeId)) return;

  //右键优先主手，副手只在主手空着时接手，避免抢掉主手的放置/使用
  const equippable = player.getComponent(EntityComponentTypes.Equippable);
  const hand = equippable?.getEquipment(EquipmentSlot.Mainhand) ?? equippable?.getEquipment(EquipmentSlot.Offhand);
  if (!hand?.hasTag("stonecraft:versatile")) return;

  //检查玩家是否处于潜行状态
  if (!player.isSneaking) return;

  //取消原版交互，土径由脚本替换（beforeEvents 中不能直接改方块，延迟一 tick）
  event.cancel = true;
  const dimension = block.dimension;
  const { x, y, z } = block;
  system.run(() => {
    dimension.getBlock({ x, y, z })?.setType("minecraft:grass_path");
  });
});

const stoneTool = new StoneToolRegistry();
stoneTool.addComponent("stonecraft:custom_tool");
stoneTool.register();
