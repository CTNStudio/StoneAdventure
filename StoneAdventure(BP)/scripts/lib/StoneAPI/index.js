//StoneAPI 统一出口：加载并汇总全部模块的导出。
//可以 import { X } from ".../StoneAPI/index.js"，也可以直接 import { X } from ".../StoneAPI/shield.js"，
//两条路拿到的是同一个模块实例，不会重复注册。
//模块里新增或改名导出后要同步下面两行（import 列表 + export 列表）；漏登记会在导入方报 "does not provide an export named"。
//这里刻意用「import + 本地 export」而不是 export ... from，只是为了不依赖引擎对再导出语法的支持。
import {
  meetsTier,
  OreBlock,
  InteractableBlock,
  BlockRegistry,
  getRegisteredBlockComponents,
  onInteractBlockPos,
} from "./blocks.js";
export {
  meetsTier,
  OreBlock,
  InteractableBlock,
  BlockRegistry,
  getRegisteredBlockComponents,
  onInteractBlockPos,
};

import {
  getStripSound,
  TOOL_TYPES,
  StoneToolRegistry,
  getRegisteredToolTypes,
} from "./custom_tool.js";
export {
  getStripSound,
  TOOL_TYPES,
  StoneToolRegistry,
  getRegisteredToolTypes,
};

import {
  AttackerInFront,
  canBlock,
  ShieldRegistry,
  isShieldDisabled,
  getShieldComponents,
  getRaisingStartTick,
} from "./shield.js";
export {
  AttackerInFront,
  canBlock,
  ShieldRegistry,
  isShieldDisabled,
  getShieldComponents,
  getRaisingStartTick,
};

import { ShootersEffects } from "./shooters_effects.js";
export { ShootersEffects };

import EntityUtil from "./EntityUtil.js";
export { EntityUtil };

import InventoryUtil from "./InventoryUtil.js";
export { InventoryUtil };

import HasItems from "./find_items.js";
export { HasItems };

import { WorldDay } from "./worldDay.js";
export { WorldDay };