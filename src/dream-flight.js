import * as THREE from "three";
import { BODY_RADIUS } from "./cotton-candy.js";
import { SUMMER } from "./summer-layout.js";
import { WINTER } from "./winter-layout.js";

const routes = {
  [SUMMER]: { duration: 20, points: [
    [5, 7, 44], [27, 9, 42], [44, 6, 26], [51, 5, 3],
    [45, 17, -20], [33, 30, -39], [14, 43, -43], [-8, 40, -33],
    [-29, 26, -20], [-42, 19, 4], [-34, 13, 29], [-15, 9, 43],
  ] },
  [WINTER]: { duration: 20, points: [
    [5, 15, 34], [31, 23, 17], [37, 34, -25], [16, 44, -61],
    [-26, 48, -79], [-70, 41, -66], [-94, 29, -33], [-90, 18, 15],
    [-66, 14, 50], [-33, 15, 62], [-9, 16, 54],
  ] },
};

export function dreamFlightRoute(layer) {
  const { points, duration } = routes[layer];
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)), true);
  curve.arcLengthDivisions = 4096;
  return { curve, duration };
}

export function chooseDreamFlight(lastDream, random = Math.random) {
  if (lastDream === SUMMER) return WINTER;
  if (lastDream === WINTER) return SUMMER;
  return random() < .5 ? SUMMER : WINTER;
}

export function createDreamFlight() {
  const root = new THREE.Group();
  root.name = "Paper plane patrol";
  const nose = [0, .18, -3.25], fold = [0, .22, 1.92], keel = [0, -.69, 1.32];
  const vertices = [], colors = [];
  function panel(a, b, c, tint) {
    vertices.push(...a, ...b, ...c);
    const color = new THREE.Color(tint);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  }
  for (const side of [-1, 1]) {
    const inner = [side * .52, .17, 1.96], tip = [side * BODY_RADIUS * 3.55, .03, 2.34];
    panel(nose, inner, tip, side < 0 ? 0xfff4ec : 0xfffbf0);
    panel(nose, fold, inner, 0xf4dce5);
    panel(fold, keel, inner, 0xf0dde4);
  }
  panel(nose, keel, fold, 0xe3ccd9);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const paper = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: .94,
    emissive: 0xffe4f2, emissiveIntensity: .20,
  });
  root.add(new THREE.Mesh(geometry, paper));

  const target = new THREE.Vector3(), direction = new THREE.Vector3(), ahead = new THREE.Vector3();
  const seat = new THREE.Vector3(0, .205, .15);
  let route, time, yaw, orbit, pitch, distance, idle;
  return {
    root,
    start(layer) {
      route = dreamFlightRoute(layer);
      time = yaw = orbit = idle = 0;
      pitch = .39;
      distance = 13.5;
      paper.opacity = 1;
      paper.transparent = false;
      paper.depthWrite = true;
    },
    stop() {
      root.removeFromParent();
      route = undefined;
    },
    look(dx, dy) {
      orbit -= dx * .007;
      pitch = THREE.MathUtils.clamp(pitch + dy * .005, .10, 1.03);
      idle = 0;
    },
    zoom(amount) { distance = THREE.MathUtils.clamp(distance * Math.exp(amount), 9, 17); },
    fade(opacity) {
      paper.transparent = opacity < 1;
      paper.depthWrite = opacity >= 1;
      paper.opacity = opacity;
    },
    update(dt, camera, avatar, speed = 1) {
      time += dt * speed;
      const u = (time / route.duration) % 1;
      route.curve.getPointAt(u, root.position);
      route.curve.getTangentAt(u, direction);
      route.curve.getTangentAt((u + .022) % 1, ahead);
      const heading = Math.atan2(-direction.x, -direction.z);
      const turn = direction.z * ahead.x - direction.x * ahead.z;
      root.rotation.set(Math.asin(direction.y), heading, THREE.MathUtils.clamp(-turn * .52, -.23, .23), "YXZ");
      avatar.position.copy(seat).applyQuaternion(root.quaternion).add(root.position);
      avatar.quaternion.copy(root.quaternion);
      idle += dt;
      if (idle > 3) {
        orbit = Math.atan2(Math.sin(orbit), Math.cos(orbit)) * Math.exp(-dt * .38);
        pitch = THREE.MathUtils.lerp(pitch, .39, 1 - Math.exp(-dt * .38));
      }
      const preferred = heading + .62;
      const delta = preferred - yaw;
      yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * (dt ? 1 - Math.exp(-dt * 4.6) : 1);
      target.copy(avatar.position).y += .90;
      const angle = yaw + orbit;
      const range = distance * Math.cos(pitch);
      camera.position.set(target.x + Math.sin(angle) * range, target.y + distance * Math.sin(pitch),
        target.z + Math.cos(angle) * range);
      camera.lookAt(target);
    },
  };
}
