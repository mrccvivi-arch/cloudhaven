import { createDreamFlightEvents } from "./dream-flight-events.js";
import * as THREE from "three";
import { BODY_RADIUS } from "./cotton-candy.js";
import { islandHeight, PIER, pierHeight, pierLocal, pierWidth, SUMMER, SUMMER_WATER, TOWER, TOWER_LANDING } from "./summer-layout.js";
import { WINTER, WINTER_TREE, winterHeight } from "./winter-layout.js";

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

const orbitPitchLimit = THREE.MathUtils.degToRad(80);
const winterTreeBase = winterHeight(WINTER_TREE.x, WINTER_TREE.z);

function flightCameraBlocked(layer, x, y, z) {
  if (layer === WINTER) {
    if (y < winterHeight(x, z) + .65) return true;
    const canopyRadius = Math.hypot(x - WINTER_TREE.x, z - WINTER_TREE.z);
    return canopyRadius < 22 && (canopyRadius / 22) ** 2 + ((y - winterTreeBase - 16) / 12) ** 2 < 1;
  }
  if (y < Math.max(SUMMER_WATER, islandHeight(x, z)) + .65) return true;
  const towerRadius = y < TOWER_LANDING + 1 ? TOWER.gallery + .55 : 3.7;
  if (y >= TOWER.y - .65 && y <= TOWER_LANDING + 8 &&
      Math.hypot(x - TOWER.x, z - TOWER.z) < towerRadius) return true;
  if (y > PIER.y + 2.3) return false;
  const { across, along } = pierLocal(x, z);
  return along >= -.5 && along <= PIER.length + .5 &&
    Math.abs(across) < pierWidth(along) / 2 + .65 && y < pierHeight(along) + 1.4;
}

function flightCameraClearance(layer, target, ray, distance) {
  const steps = Math.ceil(distance / .45);
  for (let step = 1; step <= steps; step++) {
    const length = distance * step / steps;
    if (flightCameraBlocked(layer, target.x + ray.x * length, target.y + ray.y * length, target.z + ray.z * length)) {
      return Math.max(.6, length - .65);
    }
  }
  return distance;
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
  const paperMesh = new THREE.Mesh(geometry, paper);
  root.add(paperMesh);
  const events = createDreamFlightEvents(root, paperMesh);

  const target = new THREE.Vector3(), direction = new THREE.Vector3(), ahead = new THREE.Vector3();
  const seat = new THREE.Vector3(0, .205, .15);
  const viewRay = new THREE.Vector3();
  let route, layer, time, yaw, orbit, pitch, viewOrbit, viewPitch, distance, clearDistance;
  function samplePath(seconds, position, tangent) {
    const progress = ((time + seconds) / route.duration) % 1;
    route.curve.getPointAt(progress, position);
    route.curve.getTangentAt(progress, tangent);
  }

  return {
    root, events,
    start(destination) {
      layer = destination;
      route = dreamFlightRoute(layer);
      time = orbit = viewOrbit = 0;
      yaw = undefined;
      pitch = viewPitch = .39;
      distance = clearDistance = 13.5;
      paper.opacity = 1;
      paper.transparent = false;
      paper.depthWrite = true;
    },
    stop() {
      events.stop();
      root.removeFromParent();
      route = undefined;
    },
    look(dx, dy) {
      orbit -= dx * .007;
      pitch = THREE.MathUtils.clamp(pitch + dy * .005, -orbitPitchLimit, orbitPitchLimit);
    },
    zoom(amount) { distance = THREE.MathUtils.clamp(distance * Math.exp(amount), 9, 17); },
    fade(opacity) {
      opacity = events.present(opacity);
      paper.transparent = opacity < 1;
      paper.depthWrite = opacity >= 1;
      paper.opacity = opacity;
    },
    update(dt, camera, avatar, speed = 1, active = false) {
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
      const finished = active && events.update(dt, samplePath);
      const preferred = heading + .62;
      yaw ??= preferred;
      const delta = preferred - yaw;
      yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 4.6));
      const inputBlend = 1 - Math.exp(-dt * 22);
      viewOrbit = THREE.MathUtils.lerp(viewOrbit, orbit, inputBlend);
      viewPitch = THREE.MathUtils.lerp(viewPitch, pitch, inputBlend);
      target.copy(avatar.position).y += .90;
      const angle = yaw + viewOrbit;
      const horizontal = Math.cos(viewPitch);
      viewRay.set(Math.sin(angle) * horizontal, Math.sin(viewPitch), Math.cos(angle) * horizontal);
      const limit = flightCameraClearance(layer, target, viewRay, distance);
      clearDistance = Math.min(limit, THREE.MathUtils.lerp(clearDistance, limit, 1 - Math.exp(-dt * 7)));
      camera.position.copy(target).addScaledVector(viewRay, clearDistance);
      camera.lookAt(target);
      avatar.position.y += events.seatLift;
      return finished;
    },
  };
}
