import { retreatEffects } from "./moon-retreat-effects.js";
import { RETREAT_HABITAT, RETREAT_HABITAT_BASE } from "./moon-retreat-layout.js";

export const LEGACY_HABITAT = { x: -43, z: 25.85 };
export const LEGACY_MOON_STORAGE = { x: -46.15, z: 25.21 };
export const HABITAT_BASE = RETREAT_HABITAT_BASE;
export const HABITAT_SCALE = .60;
export const HABITAT_LIFT = 1.07 + (retreatEffects.bed.enabled ? retreatEffects.bed.extraLift : 0);
export const HABITAT_YAW = -Math.PI / 2;
export const HABITAT = { id: "habitat-cloud", ...RETREAT_HABITAT, rx: 5.68, rz: 3.66 };
export const MOON_STORAGE = {
  id: "chest", layer: "ground", x: HABITAT.x + .64 * HABITAT_SCALE, z: HABITAT.z - 3.15 * HABITAT_SCALE,
  label: "打开月牙储物舱", range: 2.65,
};

export function cloudRadius(angle) {
  return .93 + .15 * lobe(angle, .82, .085) + .17 * lobe(angle, 2.23, .09) +
    .13 * lobe(angle, -1.4, .14) + .09 * lobe(angle, -2.98, .12) + .07 * lobe(angle, -.17, .10);
}

export function cloudFloat(seconds) {
  const { enabled, period, amplitude } = retreatEffects.bed;
  return enabled ? amplitude * Math.sin(seconds * 2 * Math.PI / period) : .047 * Math.sin(seconds * .39);
}

function lobe(angle, center, width) {
  return Math.exp((Math.cos(angle - center) - 1) / width);
}

export function cloudRimHeight(radius, angle = 0) {
  const rise = Math.max(0, Math.min(1, (radius - .48) / .35));
  const rim = rise * rise * (3 - 2 * rise);
  const crown = 1.95 * lobe(angle, -1.4, .14) + .89 * lobe(angle, -2.29, .08) +
    .85 * lobe(angle, -.48, .08) + .55 * lobe(angle, .82, .095) + .64 * lobe(angle, 2.23, .085);
  const shoulder = 1 - .12 * Math.max(0, (radius - .83) / .08);
  return 1.49 + rim * (.10 + crown * shoulder);
}

export function cloudFootprint(x, z) {
  const dx = (z - HABITAT.z) / (HABITAT.rx * HABITAT_SCALE), dz = (HABITAT.x - x) / (HABITAT.rz * HABITAT_SCALE);
  return Math.hypot(dx, dz) / cloudRadius(Math.atan2(dz, dx));
}

export function cloudFloor(x, z, offset = 0) {
  const radius = cloudFootprint(x, z);
  const angle = Math.atan2((HABITAT.x - x) / (HABITAT.rz * HABITAT_SCALE), (z - HABITAT.z) / (HABITAT.rx * HABITAT_SCALE));
  return radius <= .91 ? HABITAT_BASE + HABITAT_LIFT + cloudRimHeight(radius, angle) * HABITAT_SCALE + offset : -Infinity;
}

export function canReachMoon(player) {
  return player.layer === "ground" && player.y >= HABITAT_BASE - .32 &&
    Math.hypot(player.x - MOON_STORAGE.x, player.z - MOON_STORAGE.z) < MOON_STORAGE.range;
}
