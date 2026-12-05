import { PETAL_DREAM, DREAM_BLOOMS, dreamHeight, dreamStemRadius } from "./petal-dream-layout.js";
import { WINTER, WINTER_TREE, winterHeight } from "./winter-layout.js";
import { CAPE_ROCKS, COAST_TREES, LANTERN_BASE_RADIUS, PIER_SUPPORTS, SUMMER, SWING, TOWER, TOWER_WALL_THICKNESS,
  TOWER_INNER_GUARD_RADIUS, TOWER_LANDING, islandHeight, pierHeight, towerAngle, towerInteriorLimit, towerPoint, towerShaftRadius, towerShellAt } from "./summer-layout.js";
import { CHERRY_FORK_HEIGHT, CHERRY_TRUNK_RADIUS, SPRING_BOULDERS, SPRING_REST_ROCK, SPRING_TREES } from "./spring-layout.js";
import { BORDER_ROCKS, CREEK_BRIDGE, FOREST_DECOR,
  GOLDEN_GINKGO, PIANO, PLATFORMS, RETREAT_ENTRANCE_ROCK, ROCK_SCALE, SKY_TREES, TREES, railPositions, terrainHeight } from "./map.js";

import { ALTAR_BASE, ALTAR_FLOOR, ALTAR_PLINTH, ALTAR_SCULPTURE, ALTAR_STELE, ALTAR_YAW } from "./energy-altar-layout.js";

export const PLAYER_RADIUS = .44;
export const PLAYER_HEIGHT = .95;
const CELL = 4;

function circle(kind, { x, z }, radius, bottom, top) {
  return { kind, x, z, radius, bottom, top };
}

function box(kind, { x, y, z, w, h, d }, yaw = 0) {
  return { kind, x, z, w, d, yaw, cos: Math.cos(yaw), sin: Math.sin(yaw), bottom: y - h / 2, top: y + h / 2 };
}

function borderRock(rock) {
  return box("rock", { ...rock, w: rock.sx * 1.54, d: rock.sz * 1.54, h: rock.sy * 1.8 }, rock.yaw);
}

// Material slots keep their previous clearance so saved pickup keys keep their positions.
export const LEGACY_GATHERING_SOLIDS = [borderRock(RETREAT_ENTRANCE_ROCK)];

function railColliders(deck) {
  return railPositions(deck).map(({ x, y, z, d }) =>
    box("rail", { x, y: y + .34, z, w: .16, d, h: .8 }));
}


const winterTreeY = winterHeight(WINTER_TREE.x, WINTER_TREE.z);
const layers = {
  [PETAL_DREAM]: DREAM_BLOOMS.filter(site => site[6]).map(([x, z, height, size]) => {
    const y = dreamHeight(x, z);
    return circle("dream-stem", { x, z }, dreamStemRadius(size), y - .15, y + Math.min(4, height));
  }),
  [WINTER]: [circle("winter-trunk", WINTER_TREE, WINTER_TREE.trunk, winterTreeY - .1, winterTreeY + 4.5)],
  ground: [
    circle("altar-plinth", ALTAR_PLINTH, ALTAR_PLINTH.radius, ALTAR_BASE + ALTAR_FLOOR, ALTAR_BASE + ALTAR_FLOOR + ALTAR_PLINTH.height),
    ...[ALTAR_STELE, ALTAR_SCULPTURE].map((stone, index) =>
      box(index ? "altar-sculpture" : "altar-stele",
        { ...stone, y: ALTAR_BASE + ALTAR_FLOOR + stone.height / 2, h: stone.height }, ALTAR_YAW)),
    circle("ginkgo-trunk", GOLDEN_GINKGO, GOLDEN_GINKGO.trunkRadius,
      terrainHeight(GOLDEN_GINKGO.x, GOLDEN_GINKGO.z) - .12, terrainHeight(GOLDEN_GINKGO.x, GOLDEN_GINKGO.z) + 7),
    ...TREES.map((tree) => circle("tree", tree, tree.radius,
      terrainHeight(tree.x, tree.z) - .1, terrainHeight(tree.x, tree.z) + tree.size * 2.34)),
    ...FOREST_DECOR.filter(({ kind }) => kind === "rock").map((rock) =>
      box("rock", { ...rock, y: rock.y + .23, w: ROCK_SCALE.x * 1.56, d: ROCK_SCALE.z * 1.56, h: .85 }, rock.x)),
    ...BORDER_ROCKS.map(borderRock),
    ...SPRING_TREES.map((tree) => {
      const y = terrainHeight(tree.x, tree.z);
      return circle("cherry-trunk", tree, tree.size * CHERRY_TRUNK_RADIUS, y - .18, y + tree.size * CHERRY_FORK_HEIGHT);
    }),
    ...[...SPRING_BOULDERS, SPRING_REST_ROCK].map((rock) => {
      const y = terrainHeight(rock.x, rock.z) - .16 + (rock.lift ?? 0);
      return box("rock", { ...rock, y: y + rock.height / 2, w: rock.sx * 1.63,
        d: rock.sz * 1.63, h: rock.height }, rock.yaw);
    }),
    ...railColliders(CREEK_BRIDGE),
    circle("piano", PIANO, PIANO.radius, -Infinity, Infinity),
  ],
  [SUMMER]: [
    ...PIER_SUPPORTS.map((post) => circle("pier-post", post, .20, -1.33, pierHeight(post.along) + .36)),
    ...CAPE_ROCKS.map(({ x, y, z, w, h, d, yaw }) =>
      box("cape-rock", { x, y, z, w: 1.65 * w, h: 1.78 * h, d: 1.62 * d }, yaw)),
    circle("lantern-room", TOWER, LANTERN_BASE_RADIUS, TOWER_LANDING, TOWER_LANDING + 7.2),
    circle("tower-core", TOWER, TOWER_INNER_GUARD_RADIUS, TOWER.y - .3, TOWER_LANDING),
    ...COAST_TREES.map((tree) => {
      const y = islandHeight(tree.x, tree.z);
      return circle("coastal-tree", tree, tree.size * .42, y - .2, y + 3.5 * tree.size);
    }),
    ...[-1, 1].flatMap((side) => [-1, 1].map((foot) => {
      const x = SWING.x + Math.cos(SWING.yaw) * side * 2.28 + Math.sin(SWING.yaw) * foot * 1.24;
      const z = SWING.z - Math.sin(SWING.yaw) * side * 2.28 + Math.cos(SWING.yaw) * foot * 1.24;
      return circle("swing-leg", { x, z }, .20, islandHeight(x, z) - .1, islandHeight(x, z) + 4.5);
    })),
  ],
  sky: [
    ...SKY_TREES.map((tree) => circle("tree", tree, tree.size * .24, tree.y - .1, tree.y + tree.size * 2.34)),
    ...railColliders(PLATFORMS.find(({ id }) => id === "bridge")),
  ],
};

export function staticColliders(layer) { return layers[layer] ?? []; }

const grids = Object.fromEntries(Object.entries(layers).map(([layer, solids]) => {
  const grid = new Map();
  for (const solid of solids) {
    const rx = (solid.radius ?? (Math.abs(solid.cos) * solid.w + Math.abs(solid.sin) * solid.d) / 2) + PLAYER_RADIUS;
    const rz = (solid.radius ?? (Math.abs(solid.sin) * solid.w + Math.abs(solid.cos) * solid.d) / 2) + PLAYER_RADIUS;
    for (let x = Math.floor((solid.x - rx) / CELL); x <= Math.floor((solid.x + rx) / CELL); x++) {
      for (let z = Math.floor((solid.z - rz) / CELL); z <= Math.floor((solid.z + rz) / CELL); z++) {
        const key = x + "," + z;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(solid);
      }
    }
  }
  return [layer, grid];
}));

export function blockingSolid(layer, x, y, z, extraSolids = []) {
  if (layer === SUMMER && towerShellAt(x, y, z, PLAYER_RADIUS, PLAYER_HEIGHT)) {
    return { kind: "tower-wall", x: TOWER.x, z: TOWER.z,
      radius: towerShaftRadius(y, towerAngle(x, z)) + TOWER_WALL_THICKNESS / 2 };
  }
  const candidates = grids[layer]?.get(Math.floor(x / CELL) + "," + Math.floor(z / CELL));
  function overlaps(solid) {
    if (y >= solid.top || y + PLAYER_HEIGHT <= solid.bottom) return false;
    const dx = x - solid.x, dz = z - solid.z;
    if (solid.radius !== undefined) return dx * dx + dz * dz < (solid.radius + PLAYER_RADIUS) ** 2;
    const localX = Math.max(0, Math.abs(dx * solid.cos - dz * solid.sin) - solid.w / 2);
    const localZ = Math.max(0, Math.abs(dx * solid.sin + dz * solid.cos) - solid.d / 2);
    return localX * localX + localZ * localZ < PLAYER_RADIUS ** 2;
  }
  return candidates?.find(overlaps) ?? (layer === "ground" ? extraSolids.find(overlaps) : undefined);
}

export function constrainTowerWall(player, x, y, z) {
  if (player.layer !== SUMMER || y >= TOWER_LANDING) return undefined;
  const previousAngle = towerAngle(player.x, player.z);
  if (Math.hypot(player.x - TOWER.x, player.z - TOWER.z) >= towerShaftRadius(player.y, previousAngle) ||
      !towerShellAt(x, y, z, PLAYER_RADIUS, PLAYER_HEIGHT)) return undefined;
  const angle = towerAngle(x, z);
  return towerPoint(towerInteriorLimit(y, angle, PLAYER_RADIUS + .0001, PLAYER_HEIGHT), angle);
}

export function contactNormal(solid, x, z) {
  let dx = x - solid.x, dz = z - solid.z;
  if (solid.radius === undefined) {
    const lx = dx * solid.cos - dz * solid.sin;
    const lz = dx * solid.sin + dz * solid.cos;
    const cx = lx - Math.max(-solid.w / 2, Math.min(solid.w / 2, lx));
    const cz = lz - Math.max(-solid.d / 2, Math.min(solid.d / 2, lz));
    dx = cx * solid.cos + cz * solid.sin;
    dz = -cx * solid.sin + cz * solid.cos;
  }
  const length = Math.hypot(dx, dz);
  const sign = solid.kind === "tower-wall" && length < solid.radius ? -1 : 1;
  return length ? [sign * dx / length, sign * dz / length] : [0, 0];
}
