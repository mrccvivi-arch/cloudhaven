import * as THREE from "three";
import { PIER, SUMMER, TOWER, pierLocal, pierPoint, pierWidth } from "./summer-layout.js";
export const summerFireworkPlacement = { scale: 1.18, lift: 16, depth: -18 };
export const summerMiracleGalaxy = [78, -96];

export function chooseMoonFirework(moonDirection) {
  const coasts = [[-63, -74], [26, -91], [-92, 19], [83, -53]];
  const viewpoints = [[0, 0], [16, -23], [-8, 43], [-39, 0], [37, 1], [0, -40]];
  return coasts.reduce((best, point) => separation(point) < separation(best) ? point : best);
  function separation([x, z]) {
    return Math.max(...viewpoints.map(([px, pz]) =>
      ((x - px) * moonDirection.x + (z - pz) * moonDirection.z) / Math.hypot(x - px, z - pz)));
  }
}

export function atFireworkLookout(player) {
  if (player.layer !== SUMMER || !player.grounded || Math.abs(player.y - PIER.y) > .25) return false;
  const { across, along } = pierLocal(player.x, player.z);
  return along >= PIER.length - 5 && along <= PIER.length && Math.abs(across) < pierWidth(along) / 2;
}

export function createFireworkView() {
  const eye = new THREE.Vector3(), aim = new THREE.Vector3();
  const startingEye = new THREE.Vector3(), startingRotation = new THREE.Quaternion();
  const facing = new THREE.Vector3(), drag = new THREE.Euler(0, 0, 0, "YXZ");
  const dragRotation = new THREE.Quaternion(), targetCamera = new THREE.PerspectiveCamera();
  let active = false, progress, startingFov, targetFov;
  return {
    get active() { return active; },
    get settled() { return active && progress === 1; },
    stop() { active = false; },
    look(dx, dy) {
      drag.y -= dx * .006;
      drag.x = THREE.MathUtils.clamp(drag.x - dy * .005, -.96, .64);
    },
    start(player, camera, moonDirection) {
      drag.set(0, 0, 0);
      const { scale, lift, depth } = summerFireworkPlacement;
      const [mx, mz] = chooseMoonFirework(moonDirection);
      const [gx, gz] = summerMiracleGalaxy;
      aim.set((mx + gx) * scale / 2, 64 * scale + lift, (mz + gz) * scale / 2 + depth);
      facing.set(aim.x - player.x, 0, aim.z - player.z).normalize();
      eye.set(player.x, PIER.y + 4.35, player.z).addScaledVector(facing, -16.8);
      // The lowered sight line keeps Moon and the tower beneath the fireworks.
      aim.y = THREE.MathUtils.lerp(aim.y, TOWER.y + 23, .50);
      if (camera.aspect < 1) aim.y -= 8;
      targetCamera.position.copy(eye);
      targetCamera.lookAt(aim);
      startingEye.copy(camera.position);
      startingRotation.copy(camera.quaternion);
      startingFov = camera.fov;
      targetFov = THREE.MathUtils.clamp(65 / Math.sqrt(camera.aspect), 60, 96);
      progress = 0;
      active = true;
    },
    update(camera, avatar, dt) {
      progress = Math.min(1, progress + dt / 1.75);
      const blend = THREE.MathUtils.smoothstep(progress, 0, 1);
      camera.position.lerpVectors(startingEye, eye, blend);
      camera.position.y = Math.max(PIER.y + .38, camera.position.y);
      dragRotation.setFromEuler(drag).premultiply(targetCamera.quaternion);
      camera.quaternion.slerpQuaternions(startingRotation, dragRotation, blend);
      camera.fov = THREE.MathUtils.lerp(startingFov, targetFov, blend);
      camera.updateProjectionMatrix();
      const turn = Math.atan2(-facing.x, -facing.z) - avatar.rotation.y;
      avatar.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-5 * dt));
    },
  };
}

export const fireworkLookout = pierPoint(0, PIER.length - 2.6);
