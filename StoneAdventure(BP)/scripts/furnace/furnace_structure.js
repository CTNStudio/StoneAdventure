import { AIR, CONVERT_TABLE, SHELL } from "./furnace_config.js";

const AXES = [
    { x: 1, y: 0, z: 0 },
    { x: -1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
    { x: 0, y: -1, z: 0 },
    { x: 0, y: 0, z: 1 },
    { x: 0, y: 0, z: -1 }
];

function perpendicular(d) {
    if (d.x !== 0) return [{ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }];
    if (d.y !== 0) return [{ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }];
    return [{ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }];
}

function at(origin, d, u, v, c, a, b) {
    return {
        x: origin.x + d.x * c + u.x * a + v.x * b,
        y: origin.y + d.y * c + u.y * a + v.y * b,
        z: origin.z + d.z * c + u.z * a + v.z * b
    };
}

// start=0 核心嵌在面上（齐平），start=1 核心贴在面外（凸出）
function shellValid(dimension, origin, d, start) {
    const [u, v] = perpendicular(d);
    const centerC = start + 1;

    for (let c = start; c <= start + 2; c++) {
        for (let a = -1; a <= 1; a++) {
            for (let b = -1; b <= 1; b++) {
                if (start === 0 && c === 0 && a === 0 && b === 0) continue;   // 核心自身
                const block = dimension.getBlock(at(origin, d, u, v, c, a, b));
                if (!block) return false;
                if (c === centerC && a === 0 && b === 0) {
                    if (block.typeId !== AIR) return false;
                } else if (block.typeId !== SHELL) {
                    return false;
                }
            }
        }
    }

    const center = at(origin, d, u, v, centerC, 0, 0);
    const outsides = [
        { x: center.x + d.x * 2, y: center.y + d.y * 2, z: center.z + d.z * 2 },
        { x: center.x + u.x * 2, y: center.y + u.y * 2, z: center.z + u.z * 2 },
        { x: center.x - u.x * 2, y: center.y - u.y * 2, z: center.z - u.z * 2 },
        { x: center.x + v.x * 2, y: center.y + v.y * 2, z: center.z + v.z * 2 },
        { x: center.x - v.x * 2, y: center.y - v.y * 2, z: center.z - v.z * 2 }
    ];

    for (const pos of outsides) {
        const block = dimension.getBlock(pos);
        if (!block) return false;
        if (block.typeId === CONVERT_TABLE) return false;   // 另一个面已贴核心
    }

    return true;
}

export function detectStructure(coreBlock) {
    const dimension = coreBlock.dimension;
    const origin = coreBlock.location;
    let hit = null;
    let hits = 0;

    for (const d of AXES) {
        let start = -1;
        if (shellValid(dimension, origin, d, 0)) start = 0;
        else if (shellValid(dimension, origin, d, 1)) start = 1;
        if (start < 0) continue;
        hits++;
        hit = { dir: d, centerC: start + 1 };
    }

    return hits === 1 ? hit : null;
}
