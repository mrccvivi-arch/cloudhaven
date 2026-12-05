import { RETREAT_ALTAR, RETREAT_ALTAR_BASE } from "./moon-retreat-layout.js";

export const LEGACY_ALTAR = { x: -55, z: 40 };
export const ENERGY_ALTAR = { id: "energy-altar", ...RETREAT_ALTAR, layer: "ground" };
export const ALTAR_BASE = RETREAT_ALTAR_BASE;
export const ALTAR_PATH = [[-43, 32], [-50.45, 39]];
export const ALTAR_YAW = 1.82;
export const ALTAR_FLOOR = .63;
export const ALTAR_MOON_STYLE = "hollow";
const BASE_SCALE = .65;
export const ALTAR_BOOK_LIFT = .76;

export function altarEdge(angle) {
  return BASE_SCALE * (5.8 + .25 * Math.cos(angle * 2 + .9) + .13 * Math.sin(angle * 3 - .4));
}

function altarObject(localX, localZ, shape) {
  const cos = Math.cos(ALTAR_YAW), sin = Math.sin(ALTAR_YAW);
  return {
    localX, localZ,
    x: ENERGY_ALTAR.x + localX * cos + localZ * sin,
    z: ENERGY_ALTAR.z - localX * sin + localZ * cos,
    ...shape,
  };
}

export const ALTAR_PLINTH = altarObject(-.18, .55, {});
export const ALTAR_STELE = altarObject(1.42, 1.40, { w: 1.76, d: 1.06, height: .35 });
export const ALTAR_SCULPTURE = altarObject(-.65, -1.94, { w: 3.35, d: .96, height: 2.45 });

export function onAltarFloor(x, z, margin = 0) {
  const dx = x - ENERGY_ALTAR.x, dz = z - ENERGY_ALTAR.z;
  if (Math.abs(dx) > 6.2 + margin || Math.abs(dz) > 6.2 + margin) return false;
  return Math.hypot(dx, dz) <= altarEdge(Math.atan2(dz, dx) + ALTAR_YAW) + margin;
}

export function nearAltar(player, range, target = ENERGY_ALTAR) {
  return player.layer === ENERGY_ALTAR.layer && Math.hypot(player.x - target.x, player.z - target.z) <= range;
}
