export const PETAL_DREAM = "petal-dream";
export const DREAM_ENTRY = { x: 0, z: 23, layer: PETAL_DREAM };
export const DREAM_RADII = { x: 44, z: 43 };
export const DREAM_BLOOMS = [
  [-13,14,9.2,2.56,-.75,0], [13,13,12.6,3.0,.8,2],
  [-24,5,8.2,1.83,.35,1], [-12,1,13.4,2.72,-.8,2], [17,0,11.5,2.52,.7,1],
  [26,-5,6.9,1.8,1.5,0], [-21,-14,14.2,2.85,-.7,3], [-10,-17,9.1,1.62,1.6,0],
  [9,-15,13.8,3.02,-1.3,2], [24,-22,8.2,1.50,1.1,1],
  [-17,-26,4,.85,-.2,2], [-31,15,4.1,.85,.5,0], [27,18,3.6,.72,2,3],
  [-6,-11,3,.73,-1,1], [15,-21,4.9,1.17,1.4,2], [-32,-8,8.4,1.62,-.5,3],
  [34,-14,10.5,2.30,.1,0], [-30,26,8.8,1.70,-1.4,2], [30,26,11.2,2.28,2.0,1],
  [-35,-29,16,2.5,.6,1], [32,-31,14.8,2.5,-.1,0], [12,-43,17.5,2.88,.5,2],
];

export function dreamDistance(x,z) {
  return Math.hypot(x / DREAM_RADII.x, (z+2) / DREAM_RADII.z);
}

const ease = t => { t = Math.max(0,Math.min(1,t)); return t*t*(3-2*t); };

export function dreamHeight(x,z) {
  const rim = 4.3 * ease((dreamDistance(x,z)-.78)/.25);
  const hill = 1.55 * Math.exp(-((x/9)**2 + ((z-23)/9)**2));
  const hollow = .84 * Math.exp(-(((x-29)/11)**2 + ((z+20)/12)**2));
  return .43 + .46*Math.sin(x*.16+z*.1) + .24*Math.cos(z*.21-x*.09) + rim + hill - hollow;
}

export function dreamWalkable(x,z) {
  return dreamDistance(x,z) < .995;
}
