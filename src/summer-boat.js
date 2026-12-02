import * as THREE from "three";
import { BODY_RADIUS } from "./cotton-candy.js";
import { part } from "./models.js";
import { surface } from "./summer-geometry.js";
import { addSummerHalo } from "./summer-glow.js";
import { PIER, SUMMER_WATER, pierPoint } from "./summer-layout.js";

export function createMooredSummerBoat(parent) {
  const boat = new THREE.Group();
  boat.name = "Summer moored rowboat";
  const oak = new THREE.MeshLambertMaterial({ color: 0xc69663, side: THREE.DoubleSide });
  const honey = new THREE.MeshLambertMaterial({ color: 0xe4bb87, side: THREE.DoubleSide });
  const cream = new THREE.MeshLambertMaterial({ color: 0xffe9c7, side: THREE.DoubleSide });
  const join = new THREE.MeshLambertMaterial({ color: 0xaf8057, side: THREE.DoubleSide });
  // Leave clearance above the sea and its ripple decals at the lowest tilted pose.
  const footwellY = .21;
  const keelY = -.32;
  const halfBeam = BODY_RADIUS * 2.41;
  const { lerp } = THREE.MathUtils;

  const outline = (t) => {
    const angle = t * Math.PI * 2;
    const tip = Math.abs(Math.cos(angle));
    return [Math.sin(angle) * (1 - .30 * tip ** 2) * halfBeam, .62 + .48 * tip ** 4, Math.cos(angle) * 3.23];
  };
  const hull = (t, u, interior) => {
    const [x, lip, z] = outline(t);
    const width = interior ? lerp(.936, .56, u) : lerp(1, .30, u);
    const length = interior ? lerp(.97, .65, u) : lerp(1, .52, u);
    const y = interior ? lerp(lip + .045, footwellY, u) : lerp(lip, keelY, u);
    return [x * width, y, z * length];
  };
  surface(boat, 36, 7, (t, u) => hull(t, u, false), oak).name = "Summer boat outer hull";
  surface(boat, 36, 1, (t, u) => {
    const [x, , z] = hull(t, 1, false);
    return [x * (1 - u), keelY, z * (1 - u)];
  }, oak).name = "Summer boat keel cap";
  surface(boat, 36, 6, (t, u) => hull(t, u, true), honey);
  surface(boat, 36, 1, (t, u) => {
    const [x, , z] = hull(t, 1, true);
    return [x * u, footwellY, z * u];
  }, honey).name = "Summer boat footwell";
  surface(boat, 36, 1, (t, u) => {
    const [x, y, z] = outline(t);
    return [x * (1 - u * .064), y + .045 * u, z * (1 - u * .03)];
  }, cream);

  for (const level of [2 / 7, 4 / 7]) {
    surface(boat, 36, 1, (t, u) => {
      const [x, y, z] = hull(t, level + u * .015, false);
      return [x * 1.007, y, z * 1.007];
    }, join);
  }
  part(boat, "box", 0xe5b884, 0, .43, -1.19, 2.24, .12, .46).name = "Summer boat stern bench";

  const frame = 0x8d654c;
  const lanternZ = 2.82;
  part(boat, "box", frame, 0, 1.06, lanternZ, .27, .14, .28);
  const glass = part(boat, "box", 0xd6aa71, 0, 1.25, lanternZ, .19, .27, .20);
  glass.name = "Summer boat lantern";
  glass.material = new THREE.MeshLambertMaterial({ color: 0xd6aa71, emissive: 0xffbe62, emissiveIntensity: 0 });
  part(boat, "cone", frame, 0, 1.43, lanternZ, .155, .16, .155).rotation.y = Math.PI / 4;
  const handle = part(boat, "ring", frame, 0, 1.54, lanternZ, .062, .062, .062);
  handle.rotation.y = Math.PI / 2;
  const halo = addSummerHalo(boat, [0, 1.25, lanternZ], 0xffbf66, .66);
  halo.name = "Summer boat lantern halo";
  halo.visible = false;

  const { x, z } = pierPoint(5.5, PIER.length - 5.5);
  const base = SUMMER_WATER - .035;
  boat.position.set(x, base, z);
  boat.rotation.order = "YXZ";
  boat.rotation.y = PIER.yaw + .13;
  parent.add(boat);

  return (time, night) => {
    boat.position.y = base + .052 * Math.sin(time * .94) + .013 * Math.sin(time * 1.63 + 1.2);
    boat.rotation.x = .017 * Math.sin(time * .79 + .8);
    boat.rotation.z = .034 * Math.sin(time * 1.06 - .3);
    const glow = THREE.MathUtils.smoothstep(night, .15, .83);
    glass.material.emissiveIntensity = 1.13 * glow;
    halo.material.opacity = .42 * glow;
    halo.visible = glow > .01;
  };
}
