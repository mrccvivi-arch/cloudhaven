// Spring is a continuous part of the forest. Keep its original western approach.
export const SPRING_OFFSET = Object.freeze({ x: -104, z: -50 });

export function springPoint(x, z) {
  return { x: x + SPRING_OFFSET.x, z: z + SPRING_OFFSET.z };
}

export const SPRING_POOL = { ...springPoint(66.8, -3.9), radiusX: 10.65, radiusZ: 10.9, y: .17 };
export const SPRING_FALLS = { ...springPoint(65, -12.35), lip: 10.65 };
export const SPRING_REST_ROCK = { ...springPoint(74.1, 6.0), sx: 1.63, sz: 1.12, height: .56, yaw: -.22 };
export const SPRING_MEADOW = springPoint(58, 10);
export const SPRING_PATH = [
  [40, 14.3], [45, 14], [49, 13.8], [52, 12.55], [54.8, 10.3],
  [58.3, 8.5], [63.2, 7.5], [67.8, 8.9], [72.5, 8.1], [74.1, 8.15],
].map(([x, z]) => [x + SPRING_OFFSET.x, z + SPRING_OFFSET.z]);

export const SPRING_TREES = [
  [41, 10.8, 1.05], [44.5, 17.8, 1.02], [46.7, 10.1, 1.10], [50.3, 16.5, .95],
  [53.5, 6.0, 1.02], [55.6, 14.3, .95], [61.8, 16.8, 1.09], [69.5, 12.6, .80],
  [38.5, 5.8, .87], [42.8, 3.3, 1.05], [47.7, 4.9, .96], [50, .25, 1.07],
  [39.6, -1.8, .95], [44.3, -3.4, 1.08], [48.3, -5.8, 1.02], [40.8, -9.5, .91],
  [46, -10.9, 1.13], [51.8, -8.5, .94], [54.8, -13.7, .92], [58.4, -18.5, 1.09],
  [70.4, -19, 1.12], [77.3, -15.3, 1.06], [80.6, -10.4, .99], [82.3, -3.2, 1.1],
  [80, 3.3, .79], [81.1, 9.1, .69], [74.5, 17.9, .65], [71.9, 18.5, 1.08],
  [55.9, -4.5, 1.04, .1], [79.0, -6.2, .7, 3.05], [79.1, 1.8, .58, -2.5],
].map(([x, z, size, overhang]) => ({ ...springPoint(x, z), size, overhang }));

export const CHERRY_FORK_HEIGHT = 6.05;
export const CHERRY_TRUNK_RADIUS = .32;

// The filled western strip also excludes forest decoration embedded in the wall.
export function insideSpringWestRidge(x, z) {
  return x <= -69.5 && z >= -72 && z <= -37;
}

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
  // Offset foothills overlap on the perimeter. Leave the west, south and east walking gaps clear.
  [35, 5.8, 2.7, 7.0, 4.0, .1], [34.9, -3.9, 3.0, 8.1, 4.1, -.14],
  [35.8, -12.1, 3.6, 8.5, 4.0, .27], [44.6, -17.4, 4.3, 8.9, 3.1, -.17],
  [51.5, -19.7, 3.9, 9.4, 2.8, .3], [59.6, -20.6, 4.3, 10.8, 3.1, -.24],
  [66.4, -21.7, 4.6, 9.4, 3.6, .18], [70.7, -18.9, 4.2, 10.7, 2.7, .37],
  [82.4, -14.0, 3.8, 8.3, 4.0, -.2], [86.3, -4.6, 3.3, 8.1, 4.5, .15],
  [87.8, -1.2, 2.8, 6.1, 3.4, -.2], [86.5, 10.1, 2.6, 6.8, 2.8, .22],
  [85.1, 16.3, 3.2, 7.1, 4.2, -.21], [78.0, 20.5, 4.5, 6.9, 2.7, .1],
  [73.9, 21.8, 3.2, 7.6, 2.8, -.2], [70.3, 22.8, 3.1, 6.3, 2.3, .26],
  [65.20, 21.5, .87, 2.15, 1.26, .14], [66.8, 21.6, 2.0, 2.9, 1.32, -.24, 1.02],
  [52.4, 23, 3.1, 6.3, 2.4, -.15], [47.0, 21.3, 3.5, 6.0, 2.5, .2],
  [42.2, 20.2, 3.4, 6.9, 2.4, -.27], [37.2, 17.9, 2.6, 5.7, 2.0, .32],
  [34.4, 11.1, 2.6, 5.8, 2.6, -.08],
  // Fill the entire space between the west map edge and the spring cliff. The
  // staggered slabs overlap through their bases, while the crest varies in height.
  [27.5, -18.8, 7.4, 7.6, 4.9, .06],
  [35.0, -16.6, 3.8, 6.7, 3.05, -.17],
  [27.2, -12.7, 7.2, 8.6, 4.9, -.08],
  [27.1, -6.7, 7.0, 7.0, 4.8, .06],
  [27.7, -.6, 7.0, 8.9, 4.9, -.09],
  [27.3, 5.4, 7.4, 7.4, 4.8, .10],
  [27, 10.6, 7.55, 6.6, 3.9, -.025],
  // Reuse the waterfall rock composition at the back of the basin.
  [59.2, -14.2, 2.65, 10.9, 2.9, -.18], [62.15, -15.3, 2.6, 11.5, 2.8, -.34],
  [67.65, -15.15, 2.65, 11.25, 2.75, .24], [70.4, -14.2, 2.8, 10.0, 2.7, .24],
  [62.65, -12.75, 1.58, 8.35, 1.73, -.10], [67.35, -12.85, 1.65, 9.5, 1.7, .19],
  [65, -13.6, 1.74, 10.6, 1.1, 0],
].map(([x, z, sx, height, sz, yaw, lift = 0]) => ({ ...springPoint(x, z), sx, height, sz, yaw, lift }));

export function poolEdgeScale(angle) {
  return 1 + .09 * Math.sin(3 * angle + .5) + .055 * Math.cos(5 * angle - .7) + .035 * Math.sin(2 * angle);
}

export function springPoolDistance(x, z) {
  const px = (x - SPRING_POOL.x) / SPRING_POOL.radiusX;
  const pz = (z - SPRING_POOL.z) / SPRING_POOL.radiusZ;
  return Math.hypot(px, pz) / poolEdgeScale(Math.atan2(pz, px));
}

export const FOREST_CREEK_LEVEL = -.43;
// Exact columns shared with the existing forest river strip.
export const SPRING_RIVER_COLUMNS = [26, 72];
export const forestCreekX = (column) => -79.2 + column * .825;
export function forestCreekCenter(x) {
  const local = Math.max(0, 1 - Math.abs(x + 39) / 20);
  return -24 + 1.8 * Math.sin((x - 24) / 12) + .87 * local * local * Math.sin((x + 39) * .29);
}
export function forestCreekHalfWidth(x) {
  return 2.15 + .35 * Math.max(0, 1 - Math.abs(x + 39) / 15) ** 2;
}

const outletStart = springPoint(65, 4).z;
const outletEndX = springPoint(68.15, 0).x;
const outletEnd = forestCreekCenter(outletEndX) + .35;

export function springOutlet(z) {
  if (z < outletStart || z > outletEnd) return;
  const t = (z - outletStart) / (outletEnd - outletStart);
  const x = springPoint(65, 0).x + 3.15 * t + 1.42 * Math.sin(t * Math.PI * 2) + .48 * Math.sin(t * Math.PI * 4);
  const y = SPRING_POOL.y + (FOREST_CREEK_LEVEL - SPRING_POOL.y) * smoothEdge((t - .10) / .70);
  const mouth = 1.15 * Math.exp(-((t / .14) ** 2));
  const shallows = .43 * Math.exp(-(((t - .46) / .14) ** 2));
  const pinch = .27 * Math.exp(-(((t - .74) / .105) ** 2));
  const confluence = .67 * smoothEdge((t - .79) / .21);
  return { x, y, halfWidth: 1.24 + mouth + shallows - pinch + confluence, t };
}

export const SPRING_OUTLET_RANGE = [outletStart, outletEnd];

export function springWaterDepth(x, y, z) {
  const outlet = springOutlet(z);
  const inPool = springPoolDistance(x, z) < 1;
  const inOutlet = outlet && Math.abs(x - outlet.x) <= outlet.halfWidth;
  if (!inPool && !inOutlet) return 0;
  const level = inOutlet ? springWaterLevel(x, z, outlet) : SPRING_POOL.y;
  return Math.max(0, level - y);
}

export function springWaterLevel(x, z, outlet) {
  if (!outlet) return springPoolDistance(x, z) < 1.12 ? SPRING_POOL.y : FOREST_CREEK_LEVEL;
  const shore = smoothEdge((springPoolDistance(x, z) - .93) / .24);
  const channel = 1 - smoothEdge((Math.abs(x - outlet.x) / outlet.halfWidth - 1.35) / .65);
  return outlet.y + (SPRING_POOL.y - outlet.y) * (1 - shore * channel)
    * (1 - smoothEdge((outlet.t - .45) / .22));
}

export function springWaterSample(x, z) {
  const outlet = springOutlet(z);
  const pond = (1.14 - springPoolDistance(x, z)) * 9;
  const stream = outlet ? outlet.halfWidth * 1.43 - Math.abs(x - outlet.x) : -10;
  const river = forestCreekHalfWidth(x) - Math.abs(z - forestCreekCenter(x));
  return {
    height: springWaterLevel(x, z, outlet),
    // Terrain masks the pond and channel margins. This outer footprint keeps
    // water below the surrounding ground and matches the legacy river at both ends.
    coverage: Math.max(pond, stream, river),
    flow: outlet ? outlet.t * (SPRING_OUTLET_RANGE[1] - SPRING_OUTLET_RANGE[0]) : 0,
    stream: outlet ? smoothEdge(outlet.t / .20) * (1 - smoothEdge((outlet.t - .83) / .17)) : 0,
  };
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
  const outlet = springOutlet(z);
  if (edge >= 1.15 && (!outlet || Math.abs(x - outlet.x) > outlet.halfWidth * 2.05)) return naturalHeight;
  const localX = x - SPRING_OFFSET.x, localZ = z - SPRING_OFFSET.z;
  const weight = 1 - smoothEdge((edge - .78) / .37);
  const berm = Math.exp(-(((localX - 44) / 10) ** 2 + ((localZ + 6) / 12) ** 2));
  const foothill = .95 * smoothEdge((edge - .58) / .40);
  const floor = .78 + .48 * Math.sin(localX * .14 + localZ * .06) +
    .42 * Math.cos(localZ * .19 - localX * .095) + 1.22 * berm + foothill;
  let ground = naturalHeight + (floor - naturalHeight) * weight;

  const distance = springPoolDistance(x, z);
  if (distance < 1.32) {
    const shore = smoothEdge((distance - .72) / .27);
    const basin = SPRING_POOL.y - .24 + shore * .76;
    ground = basin + (ground - basin) * smoothEdge((distance - .99) / .33);
  }
  if (outlet) {
    const bank = Math.abs(x - outlet.x) / outlet.halfWidth;
    const depth = .21 - .07 * Math.exp(-(((outlet.t - .46) / .16) ** 2));
    const bed = outlet.y - depth + .57 * smoothEdge((bank - .50) / .62);
    const weight = 1 - smoothEdge((bank - .82) / 1.18);
    ground = Math.min(ground, ground + (bed - ground) * weight);
  }
  const hill = Math.hypot((x - SPRING_REST_ROCK.x) / 6.3, (z - SPRING_REST_ROCK.z) / 6.8);
  const dryBank = smoothEdge((distance - .85) / .17);
  return ground + 1.78 * (1 - smoothEdge((hill - .18) / .82)) * dryBank;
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
