import * as T from "three";

export const RETREAT_ORIGIN = { x: 109, y: 1.65, z: 49 };
export const RETREAT_SEAM_X = 80;

const stations = [
  [-29, -2, 9, .25], [-23, -2, 9.4, .4], [-18, -1, 7.4, .85],
  [-13, .6, 6.5, 1.65], [-8, 1.1, 10.7, 2.05], [-2, 1.5, 11.6, 2.05],
  [4, .7, 9.2, 2.08], [8, -.2, 5.1, 2.9], [12, -1.5, 6.6, 4.05],
  [18, -1.7, 8.3, 4.25], [23, -1, 6.1, 4.24], [26, -.1, 1.75, 4.15],
];
const profile = new T.CatmullRomCurve3(stations.map(([x, z, w]) => new T.Vector3(x, z, w)), false, "catmullrom", .36);
export const RETREAT_START = stations[0][0], RETREAT_END = stations.at(-1)[0];
const elevation = new T.CatmullRomCurve3(stations.map(([x,,, y]) => new T.Vector3(x, y, 0)), false, "catmullrom", .36);

const sample = new T.Vector3();

export function crossSection(x) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 18; i++) {
    const t = (lo + hi) / 2;
    if (profile.getPoint(t, sample).x < x) lo = t;
    else hi = t;
  }
  const t = (lo + hi) / 2, { y: mid, z: width } = profile.getPoint(t, sample);
  return { mid, width, height: elevation.getPoint(t, sample).y };
}

export function retreatHeight(x, z) {
  const { mid, width, height } = crossSection(x);
  const side = (z - mid) / width;
  return height - .23 * Math.abs(side) ** 5 + Math.sin(z * .25 + x * .13) * .042;
}

export function retreatLocalWalkable(x, z, margin = .78) {
  if (x < RETREAT_START || x > RETREAT_END - margin) return false;
  const { mid, width } = crossSection(x);
  return Math.abs(z - mid) <= width - margin + 1e-7;
}

export const retreatPoint = (x, z) => ({ x: x + RETREAT_ORIGIN.x, z: z + RETREAT_ORIGIN.z });

export const RETREAT_ALTAR = retreatPoint(18.6, -2.5);
export const RETREAT_DIARY = retreatPoint(2.45, 6.1);
export const RETREAT_HABITAT = retreatPoint(-7.3, -2.9);
export const RETREAT_ALTAR_BASE = RETREAT_ORIGIN.y + retreatHeight(18.6, -2.5);
export const RETREAT_HABITAT_BASE = RETREAT_ORIGIN.y + retreatHeight(-7.3, -2.9);

export const RETREAT_TREES = [
  [-27,-6,1.50,2], [-27,3.8,1.72,1], [-24,-1.9,1.55,0], [-23,5.55,1.45,3],
  [-21,-6.25,1.65,1], [-20,3.8,1.82,2], [-17,-4.7,1.68,3], [-16,4.7,1.36,0],
  [-13,-4,1.40,0], [-10,7.5,1.37,1], [-8,-6.4,1.65,2], [1,-7.1,1.22,3],
  [5,-5.55,1.13,1], [13,-6,1.14,2],
].map(([x,z,size,style]) => ({ ...retreatPoint(x,z), size, style, radius: .24*size }));

export function retreatWalkable(x, z, margin) {
  if (x < 77) return false;
  return retreatLocalWalkable(Math.max(RETREAT_START, x - RETREAT_ORIGIN.x), z - RETREAT_ORIGIN.z, margin);
}

export function retreatWorldHeight(x, z, forestHeight) {
  const localX = x - RETREAT_ORIGIN.x, localZ = z - RETREAT_ORIGIN.z;
  const weight = T.MathUtils.smoothstep(localX, RETREAT_START, RETREAT_START + 6);
  return T.MathUtils.lerp(forestHeight(RETREAT_SEAM_X, z),
    RETREAT_ORIGIN.y + retreatHeight(localX, localZ), weight);
}
