import * as THREE from "three";
import { onTowerGallery } from "./summer-layout.js";
import { chooseMoonFirework, summerFireworkPlacement, summerMiracleGalaxy } from "./summer-firework-view.js";

export function atTowerLookout(player) {
  return player.grounded && onTowerGallery(player);
}

export function createTowerView() {
  const anchor = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3();
  const target = new THREE.PerspectiveCamera();
  let active = false, progress = 0, yaw = 0, elevation = 0;
  return {
    get active() { return active; },
    start(player, moonDirection) {
      anchor.set(player.x, player.y, player.z);
      const [mx, mz] = chooseMoonFirework(moonDirection);
      const [gx, gz] = summerMiracleGalaxy;
      const { scale, depth } = summerFireworkPlacement;
      yaw = Math.atan2((mx + gx) * scale * .5 - player.x, (mz + gz) * scale * .5 + depth - player.z);
      elevation = .145;
      active = true;
    },
    stop(immediate = false) {
      active = false;
      if (immediate) progress = 0;
    },
    look(dx, dy) {
      yaw -= dx * .006;
      elevation = THREE.MathUtils.clamp(elevation + dy * .0045, -.19, .37);
    },
    update(camera, dt) {
      const duration = active ? 1.35 : .86;
      progress = THREE.MathUtils.clamp(progress + (active ? dt : -dt) / duration, 0, 1);
      if (!progress) return;
      const blend = THREE.MathUtils.smoothstep(progress, 0, 1);
      const dx = Math.sin(yaw), dz = Math.cos(yaw);
      eye.set(anchor.x - dx * 24, anchor.y + 8.3, anchor.z - dz * 24);
      aim.set(eye.x + dx * 65, eye.y + Math.tan(elevation) * 65, eye.z + dz * 65);
      target.position.copy(eye);
      target.lookAt(aim);
      camera.position.lerp(eye, blend);
      camera.quaternion.slerp(target.quaternion, blend);
      const fov = THREE.MathUtils.clamp(70 / Math.sqrt(camera.aspect), 70, 97);
      camera.fov = THREE.MathUtils.lerp(camera.fov, fov, blend);
      camera.updateProjectionMatrix();
    },
  };
}
