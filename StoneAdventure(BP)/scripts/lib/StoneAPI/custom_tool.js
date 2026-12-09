//StoneAPI —— 工具与方块交互库
// scripts/items/my_tool.js
/*
若要写自己的组件：
import { StoneToolRegistry } from "../lib/StoneAPI/index.js";

const anyName = new StoneToolRegistry();
anyName.addComponent("namespace:example");   // ← 名字在这里定义
anyName.register();                               // ← 必须调用
*/
import { world, system, EntityComponentTypes, EquipmentSlot, GameMode, ItemStack } from "@minecraft/server";

//去皮音效
export function getStripSound(strippedTypeId) {
  if (strippedTypeId.includes("crimson") || strippedTypeId.includes("warped")) return "step.stem";
  if (strippedTypeId.includes("cherry")) return "step.cherry_wood";
  return "use.wood";
}

const ROOTED_DIRT_IDS = ["minecraft:dirt_with_roots", "minecraft:rooted_dirt"]; // 缠根泥土，1.26 用的是旧 id

export const TOOL_TYPES = {
  axe: {
    sound: (typeId) => getStripSound(typeId),
    matches: (typeId) => typeId.includes("stripped"),
  },
  shovel: {
    sound: "use.grass",
    matches: (typeId) => typeId === "minecraft:grass_path" || typeId === "minecraft:dirt_path",
  },
  hoe: {
    sound: "step.gravel",
    matches: (typeId) => typeId === "minecraft:farmland",
  },
  versatile: {
    sound: (typeId) => {
      if (typeId.includes("stripped")) return getStripSound(typeId);
      if (typeId === "minecraft:farmland") return "step.gravel";
      return "use.grass";
    },
    matches: (typeId) =>
      typeId.includes("stripped") ||
      typeId === "minecraft:grass_path" ||
      typeId === "minecraft:dirt_path" ||
      typeId === "minecraft:farmland",
  },
};

const registries = [];
let interactionSubscribed = false;

function readComponentType(item, componentId) {
  try {
    const component = item.getComponent(componentId);
    const params = component?.customComponentParameters?.params;
    return typeof params?.type === "string" ? params.type : undefined;
  } catch {
    return undefined;
  }
}

function consumeDurability(player, slot) {
  if (player.getGameMode() === GameMode.Creative) return;
  try {
    const equippable = player.getComponent(EntityComponentTypes.Equippable);
    const item = equippable?.getEquipment(slot);
    const durability = item?.getComponent("minecraft:durability");
    if (!durability || durability.damage >= durability.maxDurability) return;
    durability.damage += 1;
    equippable.setEquipment(slot, item);
  } catch {}
}

function handTools(player) {
  const equippable = player.getComponent(EntityComponentTypes.Equippable);
  const tools = [];
  let mainhandEmpty = true;
  for (const slot of [EquipmentSlot.Mainhand, EquipmentSlot.Offhand]) {
    const item = equippable?.getEquipment(slot);
    if (slot === EquipmentSlot.Mainhand && item) mainhandEmpty = false;
    if (!item) continue;
    const { type, registry } = resolveType(item);
    const def = type ? TOOL_TYPES[type] : undefined;
    if (def && registry) tools.push({ slot, item, type, def, registry });
  }
  return { tools, mainhandEmpty };
}

//右键优先主手：副手只在主手空着时才接手，锹仍交给原版铲平
function pickTiller(tools, isSneaking, mainhandEmpty) {
  for (const tool of tools) {
    if (tool.slot === EquipmentSlot.Offhand && !mainhandEmpty) return undefined;
    if (tool.type === "shovel") return undefined;
    if (tool.type === "hoe") return tool;
    if (tool.type === "versatile") return isSneaking ? undefined : tool;
  }
  return undefined;
}

function resolveType(item) {
  for (const registry of registries) {
    const fromComponent = registry.resolveComponentType(item);
    if (fromComponent) return { type: fromComponent, registry };
    const fromTag = registry.resolveTagType(item);
    if (fromTag) return { type: fromTag, registry };
  }
  return {};
}

function subscribeInteraction() {
  if (interactionSubscribed) return;
  interactionSubscribed = true;

  world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
    const { player, block } = event;
    if (!player || !block) return;

    const { tools, mainhandEmpty } = handTools(player);
    if (!tools.length) return;

    const beforeTypeId = block.typeId;
    const dimension = block.dimension;
    const { x, y, z } = block;

    const tiller = ROOTED_DIRT_IDS.includes(beforeTypeId) ? pickTiller(tools, player.isSneaking, mainhandEmpty) : undefined;
    if (tiller) {
      event.cancel = true;
      system.run(() => {
        const current = dimension.getBlock({ x, y, z });
        if (!current) return;
        if (ROOTED_DIRT_IDS.includes(current.typeId)) current.setType("minecraft:dirt");
        dimension.spawnItem(new ItemStack("minecraft:hanging_roots", 1), current.center()); // 原版锄缠根泥土固定掉1个垂根
        dimension.playSound(TOOL_TYPES.hoe.sound, { x, y, z });
        consumeDurability(player, tiller.slot);
        tiller.registry.getHook(tiller.type)?.(player, block, "minecraft:dirt");
      });
      return;
    }

    system.run(() => {
      const afterTypeId = dimension.getBlock({ x, y, z })?.typeId;
      if (!afterTypeId || afterTypeId === beforeTypeId) return;

      const used = tools.find((tool) => tool.def.matches(afterTypeId));
      if (!used) return;

      const sound = typeof used.def.sound === "function" ? used.def.sound(afterTypeId) : used.def.sound;
      dimension.playSound(sound, { x, y, z });
      consumeDurability(player, used.slot);

      const hook = used.registry.getHook(used.type);
      if (hook) {
        try {
          hook(player, block, afterTypeId);
        } catch (error) {
          console.error("[StoneAPI] tool hook failed:", error);
        }
      }
    });
  });
}

export class StoneToolRegistry {
  constructor() {
    this.componentIds = new Set();
    this.tagTypes = new Map();
    this.hooks = {};
    this.registered = false;
  }

  addComponent(componentId) {
    if (typeof componentId === "string" && componentId) this.componentIds.add(componentId);
    return this;
  }

  addTag(tag, type) {
    if (typeof tag === "string" && typeof type === "string") this.tagTypes.set(tag, type);
    return this;
  }

  on(type, hook) {
    if (typeof type === "string" && typeof hook === "function") this.hooks[type] = hook;
    return this;
  }

  getHook(type) {
    return this.hooks[type];
  }

  resolveComponentType(item) {
    for (const componentId of this.componentIds) {
      const type = readComponentType(item, componentId);
      if (type) return type;
    }
    return undefined;
  }

  resolveTagType(item) {
    for (const [tag, type] of this.tagTypes) {
      try {
        if (item.hasTag(tag)) return type;
      } catch {}
    }
    return undefined;
  }

  register() {
    if (this.registered) return this;
    this.registered = true;
    registries.push(this);

    if (this.componentIds.size > 0) {
      const ids = [...this.componentIds];
      try {
        system.beforeEvents.startup.subscribe((event) => {
          const itemRegistry = event?.itemComponentRegistry;
          if (!itemRegistry) return;
          for (const componentId of ids) {
            try {
              itemRegistry.registerCustomComponent(componentId, {});
            } catch (error) {
              console.error(`[StoneAPI] register ${componentId} failed:`, error);
            }
          }
        });
      } catch (error) {
        console.error("[StoneAPI] startup hook failed:", error);
      }
    }

    subscribeInteraction();
    return this;
  }
}

export function getRegisteredToolTypes() {
  return Object.keys(TOOL_TYPES);
}
