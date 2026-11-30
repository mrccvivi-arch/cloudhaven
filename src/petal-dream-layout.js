export const PETAL_DREAM = "petal-dream";
export const DREAM_ENTRY = { x: 0, z: 23, layer: PETAL_DREAM };
export const DREAM_FIELD = { x: 93, z: -2, rx: 74, rz: 54 };
export const DREAM_VIEW_DISTANCE = 205;
export const DREAM_RADII = { x: 44, z: 43 };
const bloomSites = [
  [-19,11,9.2,2.56,-.75,0], [22,9,13.6,3.0,.8,2],
  [-24,5,8.2,1.83,.35,1], [-20,1,13.4,2.72,-.8,2], [22,-5,10.5,2.07,.7,1],
  [26,-5,6.9,1.8,1.5,0], [-21,-14,14.2,2.85,-.7,3], [-14,-9,6.6,1.23,1.6,0],
  [9,-15,13.8,3.02,-1.3,2], [24,-22,8.2,1.50,1.1,1],
  [-17,-26,4,.85,-.2,2], [-31,15,4.1,.85,.5,0], [27,18,3.6,.72,2,3],
  [-7,-21,3,.73,-1,1], [17,-18,4.9,1.17,1.4,2], [-32,-8,8.4,1.62,-.5,3],
  [34,-14,10.5,2.30,.1,0], [-30,26,8.8,1.70,-1.4,2], [30,26,11.2,2.28,2.0,1],
  [-35,-29,16,2.5,.6,1], [32,-31,14.8,2.5,-.1,0], [12,-43,17.5,2.88,.5,2],
];

const rootedSites = new Set([0, 4, 6, 15, 18]);
export const DREAM_BLOOMS = [0, 2, 4, 6, 7, 8, 9, 10, 11, 13, 14, 15, 18, 19, 21]
  .map(index => [...bloomSites[index], rootedSites.has(index)]);
export const dreamStemRadius = size => .045 + size * .042;

export function dreamDistance(x,z) {
  const grove = Math.hypot(x / DREAM_RADII.x, (z+2) / DREAM_RADII.z);
  const field = Math.hypot((x - DREAM_FIELD.x) / DREAM_FIELD.rx, (z - DREAM_FIELD.z) / DREAM_FIELD.rz);
  const overlap = Math.max(0, .18 - Math.abs(grove - field));
  return Math.min(grove, field) - overlap * overlap / .72;
}

const ease = t => { t = Math.max(0,Math.min(1,t)); return t*t*(3-2*t); };

export function dreamHeight(x,z) {
  const rim = 4.3 * ease((dreamDistance(x,z)-.78)/.25);
  const hill = 1.55 * Math.exp(-((x/9)**2 + ((z-23)/9)**2));
  const hollow = .84 * Math.exp(-(((x-29)/11)**2 + ((z+20)/12)**2));
  const slopes = .88 * Math.exp(-(((x+24)/14)**2 + ((z-7)/15)**2))
    + .67 * Math.exp(-(((x-22)/15)**2 + ((z-10)/12)**2));
  const field = dreamFieldBlend(x);
  const waves = .46*Math.sin(x*.16+z*.1) + .24*Math.cos(z*.21-x*.09);
  const rolls = .65 * Math.sin(x*.063 + z*.071) + .29 * Math.cos(z*.12-x*.041);
  return slopes + .43 + waves * (1 - field) + rolls * field + rim + hill - hollow;
}

export function dreamWalkable(x,z) {
  return dreamDistance(x,z) < .995;
}

export function dreamFieldBlend(x) { return ease((x - 33) / 29); }
