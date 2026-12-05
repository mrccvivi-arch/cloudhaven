import { SNOW_GATE, WINTER, WINTER_GATE, WINTER_TREE, winterCanopy } from "./winter-layout.js";
import { FOREST_BRIDGE, SUMMER, SUMMER_MARKERS, TOWER, TOWER_LANDING, towerRadiusAt } from "./summer-layout.js";
import { forestCreekCenter, forestCreekHalfWidth, insideSpringClearing, insideSpringWestRidge, springGroundHeight } from "./spring-layout.js";
import { LEGACY_MOON_STORAGE, MOON_STORAGE, canReachMoon } from "./cloud-house-layout.js";
import { RETREAT_DIARY, RETREAT_SEAM_X, RETREAT_TREES, retreatWalkable, retreatWorldHeight } from "./moon-retreat-layout.js";

export const WORLD_LIMIT = 77;
export const HOME = { x: -43, z: 35.5, layer: "ground" };
export const skyStartPoint = Object.freeze({ x: 0, z: 13, layer: "sky" });
export const SKY = skyStartPoint;
export const SKY_GATE = { x: 24, z: -43 };
export const GOLDEN_GINKGO = { x: 65, z: 32, trunkRadius: .58, canopyRadius: 6.4 };

export function underGoldenGinkgo({ layer, x, y, z }) {
  return layer === "ground" && Math.hypot(x - GOLDEN_GINKGO.x, z - GOLDEN_GINKGO.z) <= GOLDEN_GINKGO.canopyRadius &&
    y < terrainHeight(GOLDEN_GINKGO.x, GOLDEN_GINKGO.z) + 4.5;
}

export const ROUTE = [
  [-43, 32], [-31, 33], [-20, 29], [-8, 24], [5, 15], [14, 4], [23, -10], [24, -23], [24, -43],
];

export const GROVE_PATH = [[14, 4], [8, 1], [2, -5], [-5, -11], [-12, -12]];

export const PLATFORMS = [
  { id: "arrival", x: 0, z: 12, w: 13, d: 10, y: 29, checkpoint: skyStartPoint },
  { id: "bridge", x: 0, z: 4.5, w: 3.4, d: 5, y: 29 },
  { id: "landing", x: 0, z: -2, w: 11, d: 8, y: 29, checkpoint: { x: 0, z: -1, layer: "sky" } },
  { id: "drift", x: 1.5, z: -13, w: 8, d: 8, y: 29.65, checkpoint: { x: 1.5, z: -12, layer: "sky" } },
  { id: "overlook", x: -.8, z: -23.7, w: 10, d: 8, y: 30.4, checkpoint: { x: -.8, z: -23, layer: "sky" } },
];

// Keep tree placement stable after removing the old practice ledges.
const FORMER_LEDGE_CLEARINGS = [{ x: 4, z: 6 }, { x: 3, z: 1.6 }];

export const PIANO = { id: "piano", layer: "ground", x: 9, z: 19, radius: 1.57, label: "月光演奏区 · 点击开始演奏", range: 3.5 };
export const LEGACY_DAILY_WORLD = { x: -39, z: 34.7 };
export const DAILY_WORLD = { id: "daily-world", layer: "ground", ...RETREAT_DIARY, name: "人间手记", tapOnly: true, range: 3.4 };

export function canReadDailyWorld(player) {
  return player.layer === DAILY_WORLD.layer &&
    Math.hypot(player.x - DAILY_WORLD.x, player.z - DAILY_WORLD.z) < DAILY_WORLD.range;
}

export const PIANO_APPROACH = [ROUTE[4], [PIANO.x - 1.9, PIANO.z - 1.9]];

export const cloudActivationPoint = Object.freeze({
  id: "end", layer: "sky", x: -.8, z: -25, label: "点亮观景台", range: 3.6,
});

// Retain the original tree clearings so existing forest scenery stays in place.
export const FOREST_CLEARINGS = [{ x: -5, z: 22 }, { x: 12.5, z: 8.5 },
  { x: 24.5, z: -13 }, { x: -3.5, z: -12 }];

const TREE_CLEARINGS = [LEGACY_MOON_STORAGE, LEGACY_DAILY_WORLD, WINTER_GATE, ...FOREST_CLEARINGS];

export const POIS = [
  PIANO,
  MOON_STORAGE,
  DAILY_WORLD,
  cloudActivationPoint,
];

export const MAP_FACILITIES = [
  { id: PIANO.id, name: "月光演奏区", icon: "♫", layer: PIANO.layer, position: PIANO },
  { id: "lookout", name: "天空观景台", icon: "✨", layer: "sky", position: cloudActivationPoint },
  { id: "summer-entry", name: "夏日秘境 · 彩虹桥", icon: "🌈", layer: "ground",
    position: { x: FOREST_BRIDGE.x, z: FOREST_BRIDGE.start } },
  { id: "winter-entry", name: "冬日秘境 · 冰雪拱门", icon: "❄", layer: "ground", position: WINTER_GATE },
  { id: "winter-return", name: "返回森林", icon: "↩", layer: WINTER, position: SNOW_GATE },
  { id: "winter-tree", name: "收藏冬天的树", icon: "✧", layer: WINTER, position: WINTER_TREE },
  ...SUMMER_MARKERS.map((marker) => ({ ...marker, layer: SUMMER })),
].map((facility) => ({
  ...facility,
  visibleOn: (layer) => layer === facility.layer,
}));

export function creekZ(x) {
  return forestCreekCenter(x);
}

function naturalHeight(x, z) {
  const home = Math.min(1, Math.max(0, (Math.hypot(x + 41, z - 29) - 21) / 13));
  const river = Math.abs(z - creekZ(x));
  const bank = Math.min(1, Math.max(0, (river - forestCreekHalfWidth(x) - .15) / 4));
  const hill = 1.55 + 1.38 * Math.sin(x * .083) * Math.cos(z * .088) + .65 * Math.sin((x + z) * .11);
  return home * (hill * bank - (1 - bank) * 1.15);
}

export function rawHeight(x, z) {
  return springGroundHeight(x, z, naturalHeight(x, z));
}

// Only spring and its confluence need finer ground samples.
export const SPRING_TERRAIN_PATCH = { left: -72, right: -14, back: -74, front: -20 };
export function springTerrainVertex(x, z) {
  const { left, right, back, front } = SPRING_TERRAIN_PATCH;
  if ((x === left || x === right) && z % 2 !== 0) return (rawHeight(x, z - 1) + rawHeight(x, z + 1)) / 2;
  if ((z === back || z === front) && x % 2 !== 0) return (rawHeight(x - 1, z) + rawHeight(x + 1, z)) / 2;
  return rawHeight(x, z);
}

export function terrainHeight(x, z) {
  return x >= RETREAT_SEAM_X && retreatWalkable(x, z, 0)
    ? retreatWorldHeight(x, z, forestHeight)
    : forestHeight(x, z);
}

export function withinWorld(layer, x, z, margin = 0) {
  return Math.max(Math.abs(x), Math.abs(z)) <= WORLD_LIMIT ||
    (layer === "ground" && retreatWalkable(x, z, margin));
}

function forestHeight(x, z) {
  const { left, right, back, front } = SPRING_TERRAIN_PATCH;
  const fine = x >= left && x < right && z >= back && z < front;
  const step = fine ? 1 : 2;
  const sample = fine ? springTerrainVertex : rawHeight;
  const ix = Math.floor(x / step) * step;
  const iz = Math.floor(z / step) * step;
  const u = (x - ix) / step;
  const v = (z - iz) / step;
  const b = sample(ix, iz + step);
  const d = sample(ix + step, iz);
  return u + v <= 1
    ? sample(ix, iz) * (1 - u - v) + b * v + d * u
    : sample(ix + step, iz + step) * (u + v - 1) + b * (1 - u) + d * (1 - v);
}

export const CREEK_BRIDGE = { id: "creek-bridge", x: 24, z: -24, w: 4.8, d: 12, y: 1.92 };
export const BRIDGE_RAMPS = [-1, 1].map((side) => {
  const bridgeZ = CREEK_BRIDGE.z + side * CREEK_BRIDGE.d / 2;
  const landZ = side < 0 ? -36 : -16;
  const { x, w, y } = CREEK_BRIDGE;
  const xs = [x - w / 2, x - 2, x, x + 2, x + w / 2];
  return { id: side < 0 ? "north-ramp" : "south-ramp", x, w, y, bridgeZ, landZ,
    xs, heights: xs.map((px) => terrainHeight(px, landZ)) };
});

// Keep the original route for placement and saved pickup keys.
export const LEGACY_FOREST_TRAILS_VISIBLE = false;
export const FOREST_BRIDGE_TRAILS = BRIDGE_RAMPS.map(({ id, x, bridgeZ, landZ }) => {
  const direction = Math.sign(landZ - bridgeZ);
  return { id, points: [[x, bridgeZ], [x, landZ], [x - .4, landZ + direction * 3],
    [x - 1.05, landZ + direction * 5.5]] };
});

// Use the same diagonal as the rendered ramp triangles.
export function rampHeight(ramp, x, z) {
  const { xs, heights, y, bridgeZ, landZ } = ramp;
  const index = xs.findIndex((edge) => x <= edge);
  const i = Math.min(xs.length - 2, Math.max(0, index < 0 ? xs.length - 2 : index - 1));
  const u = Math.max(0, Math.min(1, (x - xs[i]) / (xs[i + 1] - xs[i])));
  const v = (z - bridgeZ) / (landZ - bridgeZ);
  return u + v <= 1 ? y * (1 - v) + heights[i] * v
    : heights[i + 1] * (u + v - 1) + heights[i] * (1 - u) + y * (1 - v);
}

export const GROUND_DECKS = [CREEK_BRIDGE];

export function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const random = seeded(511);
const forestTrees = [];
for (let i = 0; i < 320; i++) {
  const x = random() * 152 - 76;
  const z = random() * 152 - 76;
  const size = .7 + random() * 1.55;
  if (Math.hypot(x + 41, z - 29) < 24 || Math.abs(z - creekZ(x)) < 5.5 ||
      ROUTE.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < 9) ||
      TREE_CLEARINGS.some((spot) => Math.hypot(x - spot.x, z - spot.z) < 4.5) ||
      FORMER_LEDGE_CLEARINGS.some((ledge) => Math.hypot(x - ledge.x, z - ledge.z) < 4) ||
      forestTrees.some((tree) => Math.hypot(x - tree.x, z - tree.z) < 3.0)) continue;
  forestTrees.push({ x, z, size, style: i % 4, radius: .24 * size });
}

const ginkgoViewTrees = [
  [55.5723, 30.6590, 55.1, 26.9, 1],
  [57.2327, 41.2493, 56.1, 43.1, 1],
  [69.1154, 39.7441, 72.2, 39.3, .88],
];
const originalForestTrees = forestTrees.filter(({ x, z }) => !insideSpringClearing(x, z) && !insideSpringWestRidge(x, z)).map((tree) => {
  if (Math.abs(tree.x + 70.7344) < .001 && Math.abs(tree.z - 37.1520) < .001) return { ...tree, x: -73.2, z: 27.6 };
  if (Math.abs(tree.x + 58.1721) < .001 && Math.abs(tree.z - 45.8638) < .001) return { ...tree, x: -62.6, z: 52.8 };
  const placement = ginkgoViewTrees.find(([x, z]) => Math.hypot(tree.x - x, tree.z - z) < .001);
  if (!placement) return tree;
  const [, , x, z, scale] = placement;
  return { ...tree, x, z, size: tree.size * scale, radius: tree.radius * scale };
});

export const TREES = [...originalForestTrees, ...RETREAT_TREES];

export const FOREST_DECOR = [];
const decorRandom = seeded(778);
for (let i = 0; i < 105; i++) {
  const x = decorRandom() * 148 - 74;
  const z = decorRandom() * 148 - 74;
  if (Math.hypot(x + 41, z - 29) < 20 || Math.abs(z - creekZ(x)) < 3.5 || insideSpringClearing(x, z) || insideSpringWestRidge(x, z)) continue;
  FOREST_DECOR.push({ x, z, y: terrainHeight(x, z), kind: i % 4 === 0 ? "flower" : i % 3 === 0 ? "rock" : "mushroom" });
}

const originalBorderRocks = [-1, 1].flatMap((edge) => Array.from({ length: 8 }, (_, i) => ({
  x: edge * (83 + (i % 3) * 7), y: 0, z: i * 22 - 79, sx: 17, sy: 6 + i % 3 * 4, sz: 14,
  yaw: i, color: i % 2 ? 0x9caf9c : 0x96ada6,
})));
export const RETREAT_ENTRANCE_ROCK = originalBorderRocks.find(({ x, z }) => x === 83 && z === 53);
export const BORDER_ROCKS = originalBorderRocks.filter(rock => rock !== RETREAT_ENTRANCE_ROCK);
export const ROCK_SCALE = { x: .81, y: .44, z: .65 };
export const SKY_TREES = PLATFORMS.filter(({ id }) => id === "arrival" || id === "overlook")
  .map(({ x, y, z, w }) => ({ x: x - w * .31, y, z, size: 1.1, style: 2 }));

export function railPositions({ x, y, z, w, d }) {
  return [-1, 1].map((side) => ({ x: x + side * w * .49, y, z, d }));
}

export function regionFor(player) {
  if (player.layer === SUMMER || player.layer === WINTER) return player.layer;
  if (player.layer === "sky") return "sky";
  return (player.x >= RETREAT_SEAM_X && retreatWalkable(player.x, player.z, 0)) ||
    Math.hypot(player.x + 41, player.z - 29) < 25 ? "home" : "forest";
}

export function availableSpot(player) {
  let closest;
  let nearest = Infinity;
  for (const spot of POIS) {
    if (spot.layer !== player.layer || spot.tapOnly) continue;
    if (spot === MOON_STORAGE && !canReachMoon(player)) continue;
    const distance = Math.hypot(spot.x - player.x, spot.z - player.z);
    if (distance < (spot.range ?? 2.6) && distance < nearest) {
      closest = spot;
      nearest = distance;
    }
  }
  return closest;
}

// Vertical footprints approximate cover without touching the movement colliders.
export function hasMoonlight({ layer, x, y, z }) {
  if (layer === WINTER) return winterCanopy(x, z) < .70;
  if (layer === SUMMER) return y >= TOWER_LANDING || Math.hypot(x - TOWER.x, z - TOWER.z) > towerRadiusAt(y);
  if (layer === "sky") {
    return !PLATFORMS.some(({ id, x: px, y: py, z: pz, w }) =>
      (id === "arrival" || id === "overlook") &&
      underCanopy(x, y, z, px - w * .31, py, pz, 1.1, 2));
  }
  return !underGoldenGinkgo({ layer, x, y, z }) && !TREES.some((tree) => {
    const size = tree.size;
    if (Math.abs(x - tree.x) > size * 1.5 || Math.abs(z - tree.z) > size * 1.5) return false;
    return underCanopy(x, y, z, tree.x, terrainHeight(tree.x, tree.z), tree.z, size, tree.style);
  });
}

function underCanopy(x, y, z, tx, ty, tz, size, style) {
  const dx = (x - tx) / size;
  const dz = (z - tz) / size;
  const height = (y + 1 - ty) / size;
  if (style % 2 === 0) {
    const distance = dx * dx + dz * dz;
    for (let i = 0; i < 3; i++) {
      const top = 3.31 + i * .75;
      const radius = (1.45 - i * .32) * Math.max(0, Math.min(1, (top - height) / 1.9));
      if (distance < radius * radius) return true;
    }
    return false;
  }
  return (height < 3.85 && (dx / 1.16) ** 2 + (dz / 1.09) ** 2 < 1) ||
    (height < 4.2 && ((dx - .43) / .85) ** 2 + (dz / .82) ** 2 < 1);
}
