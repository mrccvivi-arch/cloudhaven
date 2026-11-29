// Spring is a continuous part of the forest. Keep its original western approach.
export const SPRING_OFFSET = Object.freeze({ x: -104, z: -50 });

export function springPoint(x, z) {
  return { x: x + SPRING_OFFSET.x, z: z + SPRING_OFFSET.z };
}

export const SPRING_POOL = { ...springPoint(65, -5), radiusX: 8.65, radiusZ: 8.75, y: .17 };
export const SPRING_FALLS = { ...springPoint(65, -12.35), lip: 10.65 };
export const SPRING_REST_ROCK = { ...springPoint(71.6, 3.2), sx: 1.63, sz: 1.12, height: .56, yaw: -.22 };
export const SPRING_MEADOW = springPoint(58, 10);
export const SPRING_PATH = [
  [40, 14.3], [45, 14], [49, 13.8], [52, 12.55], [54.8, 10.3],
  [58.3, 8.5], [63.2, 7.5], [67.8, 6.1], [71.2, 5],
].map(([x, z]) => [x + SPRING_OFFSET.x, z + SPRING_OFFSET.z]);

export const SPRING_TREES = [
  [41, 10.8, 1.05], [44.5, 17.8, 1.02], [46.7, 10.1, 1.10], [50.3, 16.5, .95],
  [53.5, 6.0, 1.02], [55.6, 14.3, .95], [61.8, 16.8, 1.09], [69.5, 12.6, .95],
  [38.5, 5.8, .87], [42.8, 3.3, 1.05], [47.7, 4.9, .96], [50, .25, 1.07],
  [39.6, -1.8, .95], [44.3, -3.4, 1.08], [48.3, -5.8, 1.02], [40.8, -9.5, .91],
  [46, -10.9, 1.13], [51.8, -8.5, .94], [54.8, -13.7, .92], [58.4, -18.5, 1.09],
  [70.4, -19, 1.12], [77.3, -15.3, 1.06], [80.6, -10.4, .99], [82.3, -3.2, 1.1],
  [80, 3.3, .98], [78, 8.0, 1.03], [77, 15.1, .92], [71.9, 18.5, 1.08],
  [57.1, -1.8, .67, .1], [75.3, -6.2, .7, 3.05], [76.2, .3, .71, -2.5],
].map(([x, z, size, overhang]) => ({ ...springPoint(x, z), size, overhang }));

export const CHERRY_FORK_HEIGHT = 6.05;
export const CHERRY_TRUNK_RADIUS = .32;

export const SPRING_BOULDERS = [
  // A short spur screens the falls from the approach and opens onto the meadow.
  [50.9, 8.1, 2.15, 7.6, 2.0, -.28], [53.1, 5.4, 2.35, 9.0, 2.35, .29],
  [54.9, 2.7, 2.2, 8.7, 2.1, -.18], [51.9, 1.05, 2.6, 9.1, 2.1, -.1], [47, 7.9, 1.35, 3.2, 1.3, .31],
  [36.5, .2, 2.7, 5.2, 3.6, -.22], [37.4, -8.3, 2.8, 7.4, 3.8, -.28],
  [41.5, -15.5, 3.5, 7.0, 2.55, .29], [48.9, -16.6, 3.3, 6.8, 2.75, .37],
  [55, -20.1, 3.2, 8.7, 2.8, .15], [73.5, -19.1, 3.4, 8.6, 3.3, -.15],
  [79, -18, 3.6, 7.8, 3.0, -.25], [85, -9.6, 2.9, 5.9, 3.7, .36],
  [86.7, 2.4, 3.0, 5.7, 3.6, -.28], [84.2, 11.6, 3.1, 5.7, 3.6, .16],
  [81.3, 17.8, 2.75, 4.2, 3.3, -.16], [68.9, 21, 3.5, 3.8, 1.95, .09],
  [56.8, 21.1, 3.1, 4.1, 2.25, -.22], [51.9, 21.7, 2.1, 3.7, 2.2, .24],
  // Reuse the waterfall rock composition at the back of the basin.
  [59.2, -14.2, 2.65, 10.9, 2.9, -.18], [62.15, -15.3, 2.6, 11.5, 2.8, -.34],
  [67.65, -15.15, 2.65, 11.25, 2.75, .24], [70.4, -14.2, 2.8, 10.0, 2.7, .24],
  [62.65, -12.75, 1.58, 8.35, 1.73, -.10], [67.35, -12.85, 1.65, 9.5, 1.7, .19],
  [65, -13.6, 1.74, 10.6, 1.1, 0],
].map(([x, z, sx, height, sz, yaw]) => ({ ...springPoint(x, z), sx, height, sz, yaw }));

export function springPoolDistance(x, z) {
  return Math.hypot((x - SPRING_POOL.x) / SPRING_POOL.radiusX, (z - SPRING_POOL.z) / SPRING_POOL.radiusZ);
}

export function springWaterDepth(x, y, z) {
  return springPoolDistance(x, z) < 1 ? Math.max(0, SPRING_POOL.y - y) : 0;
}

function smoothEdge(value) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

function valleyDistance(x, z) {
  return Math.hypot((x - (60 + SPRING_OFFSET.x)) / 28, (z - (1 + SPRING_OFFSET.z)) / 24);
}

export function springGroundHeight(x, z, naturalHeight) {
  const edge = valleyDistance(x, z);
  if (edge >= 1.15) return naturalHeight;
  const localX = x - SPRING_OFFSET.x, localZ = z - SPRING_OFFSET.z;
  const weight = 1 - smoothEdge((edge - .78) / .37);
  const berm = Math.exp(-(((localX - 44) / 10) ** 2 + ((localZ + 6) / 12) ** 2));
  const floor = .83 + .42 * Math.sin(localX * .14 + localZ * .06) +
    .37 * Math.cos(localZ * .19 - localX * .095) + 1.22 * berm;
  const ground = naturalHeight + (floor - naturalHeight) * weight;

  const distance = springPoolDistance(x, z);
  if (distance >= 1.32) return ground;
  const shore = smoothEdge((distance - .69) / .34);
  const basin = SPRING_POOL.y - .24 + shore * .80;
  return basin + (ground - basin) * smoothEdge((distance - 1.02) / .30);
}

export function insideSpringClearing(x, z, padding = 0) {
  return valleyDistance(x, z) < .92 + padding ||
    Math.hypot((x - (47 + SPRING_OFFSET.x)) / 9, (z - (14 + SPRING_OFFSET.z)) / 4.5) < 1 + padding;
}

export function springGrassBlend(x, z) {
  return 1 - smoothEdge((valleyDistance(x, z) - .22) / .88);
}

const grassLight = [[51, 12.7, 3.7], [58, 11, 5.5], [68, 7.7, 3.8], [76, 3.2, 3.3]];

export function springLightBlend(x, z) {
  x -= SPRING_OFFSET.x;
  z -= SPRING_OFFSET.z;
  return Math.max(...grassLight.map(([cx, cz, radius]) => 1 - smoothEdge(Math.hypot(x - cx, z - cz) / radius)));
}

export function springPathBlend(x, z) {
  let blend = 0;
  for (let i = 1; i < SPRING_PATH.length; i++) {
    const [ax, az] = SPRING_PATH[i - 1], [bx, bz] = SPRING_PATH[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const edge = Math.min(1, Math.hypot(x - ax - dx * t, z - az - dz * t) / 2.35);
    const progress = (i - 1 + t) / (SPRING_PATH.length - 1);
    blend = Math.max(blend, (1 - edge * edge) ** 2 * Math.min(1, progress * 5, (1 - progress) * 5));
  }
  return blend;
}
