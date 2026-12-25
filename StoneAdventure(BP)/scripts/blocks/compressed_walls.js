import { system, world } from "@minecraft/server";

const wallPostState = "stonecraft:wall_post";
const wallDirections = ["north", "south", "east", "west"];
const oppositeDirection = { north: "south", south: "north", east: "west", west: "east" };
const vanillaStairFacings = ["east", "west", "south", "north"];
const refreshOffsets = [
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 1, z: 0 },
  { x: 0, y: -1, z: 0 },
  { x: 1, y: 0, z: 0 },
  { x: -1, y: 0, z: 0 },
  { x: 0, y: 0, z: 1 },
  { x: 0, y: 0, z: -1 },
];

function blockAt(block, dx, dy, dz) {
  const { x, y, z } = block.location;
  // 直接查坐标，避免 above()/north() 在世界上限或区块边界抛越界错误
  return block.dimension.getBlock({ x: x + dx, y: y + dy, z: z + dz });
}

function isCompressedWall(typeId) {
  return typeId.includes("_wall_lv");
}

function findState(states, suffix, fallback) {
  const key = Object.keys(states).find((name) => name === suffix || name.endsWith(`:${suffix}`));
  return key === undefined ? fallback : states[key];
}

function hasState(states, suffix) {
  return Object.keys(states).some((name) => name === suffix || name.endsWith(`:${suffix}`));
}

function readWallStates(block) {
  const empty = { isWall: false, post: false, north: "none", south: "none", east: "none", west: "none" };
  if (!block) return empty;
  const states = block.permutation.getAllStates();
  // 同时兼容本包墙和原版墙，便于判断上方墙柱、高臂
  if (!hasState(states, "wall_post") && !hasState(states, "wall_post_bit")) return empty;
  const wall = { isWall: true, post: false, north: "none", south: "none", east: "none", west: "none" };
  wall.post = findState(states, "wall_post", findState(states, "wall_post_bit", false));
  for (const direction of wallDirections) {
    wall[direction] = findState(
      states,
      `wall_${direction}`,
      findState(states, `wall_connection_type_${direction}`, "none")
    );
  }
  return wall;
}

function stairFacing(block) {
  const states = block.permutation.getAllStates();
  if (states["minecraft:cardinal_direction"] !== undefined) return states["minecraft:cardinal_direction"];
  if (states["weirdo_direction"] !== undefined) return vanillaStairFacings[states["weirdo_direction"]];
  return undefined;
}

function canConnect(neighbor, direction) {
  if (!neighbor || neighbor.isAir) return false;
  const typeId = neighbor.typeId;
  if (typeId.endsWith("_stairs")) {
    // 原版墙只连向梯面朝着自己的楼梯
    return stairFacing(neighbor) === oppositeDirection[direction];
  }
  if (isCompressedWall(typeId) || typeId.endsWith("_wall")) return true;
  if (typeId.includes("fence")) return false;
  if (typeId.endsWith("_pane") || typeId === "minecraft:iron_bars") return true;
  if (typeId.includes("_double_slab_lv")) return true;
  if (typeId.includes("_slab_lv") || typeId.endsWith("_slab")) return false;
  return neighbor.isSolid === true;
}

function isSolidAbove(block) {
  if (!block || block.isAir) return false;
  const typeId = block.typeId;
  if (typeId.endsWith("_pane") || typeId === "minecraft:iron_bars") return false;
  if (typeId.includes("_double_slab_lv")) return true;
  if (typeId.includes("_slab_lv") || typeId.endsWith("_slab")) return false;
  return block.isSolid === true;
}

function straightAxis(connections) {
  if (connections.length !== 2) return undefined;
  if (connections.includes("north") && connections.includes("south")) return "ns";
  if (connections.includes("east") && connections.includes("west")) return "ew";
  return undefined;
}

function applyWallStates(block, states) {
  let permutation = block.permutation.withState(wallPostState, states.post);
  for (const direction of wallDirections) {
    permutation = permutation.withState(`stonecraft:wall_${direction}`, states[direction]);
  }
  block.setPermutation(permutation);
}

function updateWall(block) {
  if (!block || !isCompressedWall(block.typeId)) return;
  const states = readWallStates(block);
  const neighbors = {
    north: blockAt(block, 0, 0, -1),
    south: blockAt(block, 0, 0, 1),
    east: blockAt(block, 1, 0, 0),
    west: blockAt(block, -1, 0, 0),
  };
  const connections = [];
  for (const direction of wallDirections) {
    if (canConnect(neighbors[direction], direction)) {
      states[direction] = "short";
      connections.push(direction);
    } else {
      states[direction] = "none";
    }
  }

  if (connections.length === 0) {
    states.post = true;
    applyWallStates(block, states);
    return;
  }

  const currentAxis = straightAxis(connections);
  // 直墙段不立柱，由几何体整条显示
  states.post = currentAxis === undefined;

  const above = blockAt(block, 0, 1, 0);
  const aboveStates = readWallStates(above);
  if (aboveStates.isWall) {
    const aboveConnections = wallDirections.filter((direction) => aboveStates[direction] !== "none");
    const aboveAxis = straightAxis(aboveConnections);
    if (currentAxis !== undefined && currentAxis === aboveAxis) {
      for (const direction of connections) states[direction] = "tall";
    }
    if (currentAxis !== undefined && aboveStates.post) states.post = true;
    for (const direction of connections) {
      if (aboveConnections.includes(direction)) states[direction] = "tall";
    }
  } else if (isSolidAbove(above)) {
    for (const direction of connections) states[direction] = "tall";
  }

  applyWallStates(block, states);
}

function refreshAround(block) {
  for (const offset of refreshOffsets) {
    const target = blockAt(block, offset.x, offset.y, offset.z);
    if (target && isCompressedWall(target.typeId)) updateWall(target);
  }
}

const wallConnectionsComponent = {
  onTick: ({ block }) => updateWall(block),
};

system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
  blockComponentRegistry.registerCustomComponent("stonecraft:wall_connections", wallConnectionsComponent);
});

world.afterEvents.playerPlaceBlock.subscribe(({ block }) => refreshAround(block));
world.afterEvents.playerBreakBlock.subscribe(({ block }) => refreshAround(block));
