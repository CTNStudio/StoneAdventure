import { Direction, EquipmentSlot, system, world } from "@minecraft/server";

const halfState = "minecraft:vertical_half";

const faceOffsets = {
  [Direction.Up]: { x: 0, y: 1, z: 0 },
  [Direction.Down]: { x: 0, y: -1, z: 0 },
  [Direction.North]: { x: 0, y: 0, z: -1 },
  [Direction.South]: { x: 0, y: 0, z: 1 },
  [Direction.East]: { x: 1, y: 0, z: 0 },
  [Direction.West]: { x: -1, y: 0, z: 0 },
};

function isSlab(typeId) {
  return typeId.includes("_slab_lv") && !typeId.includes("_double_slab_lv");
}

function isCreative(player) {
  return String(player.getGameMode()).toLowerCase() === "creative";
}

function consumeHeld(player) {
  if (isCreative(player)) return;
  const equippable = player.getComponent("minecraft:equippable");
  if (!equippable) return;
  const held = equippable.getEquipment(EquipmentSlot.Mainhand);
  if (!held) return;
  if (held.amount <= 1) {
    equippable.setEquipment(EquipmentSlot.Mainhand, undefined);
    return;
  }
  held.amount -= 1;
  equippable.setEquipment(EquipmentSlot.Mainhand, held);
}

function mergeTarget(block, face, slabId) {
  if (block.typeId === slabId) {
    const half = block.permutation.getState(halfState);
    if (half === "bottom" && face === Direction.Up) return block;
    if (half === "top" && face === Direction.Down) return block;
  }
  const offset = faceOffsets[face];
  if (!offset) return undefined;
  const adjacent = block.offset(offset);
  if (!adjacent || adjacent.typeId !== slabId) return undefined;
  // 目标格子里已有上半砖，补下半砖就是合并
  if (adjacent.permutation.getState(halfState) !== "top") return undefined;
  return adjacent;
}

world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
  if (!event.isFirstEvent) return;
  const item = event.itemStack;
  if (!item || !isSlab(item.typeId)) return;

  const target = mergeTarget(event.block, event.blockFace, item.typeId);
  if (!target) return;

  const slabId = item.typeId;
  const doubleId = slabId.replace("_slab_lv", "_double_slab_lv");
  event.cancel = true;
  const player = event.player;
  system.run(() => {
    // 连点时第二次触发会看到已经换过的方块，直接跳过
    if (target.typeId !== slabId) return;
    target.setType(doubleId);
    consumeHeld(player);
    player.playSound("use.stone");
  });
});
