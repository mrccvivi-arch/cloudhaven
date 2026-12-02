import * as THREE from "three";
import { part } from "./models.js";
import { beam } from "./summer-geometry.js";
import { SUMMER, SWING, islandHeight } from "./summer-layout.js";

const WOOD = 0x976749;
const period = 3.65;
const amplitude = THREE.MathUtils.degToRad(29);
const { lerp, clamp, smoothstep } = THREE.MathUtils;

export function createSummerSwing(parent) {
  const frame = new THREE.Group();
  frame.name = "Seaside swing";
  parent.add(frame);
  const { x, z, yaw } = SWING;
  const y = islandHeight(x, z);
  const p = (across, height, depth) => [x + Math.cos(yaw) * across + Math.sin(yaw) * depth, height,
    z - Math.sin(yaw) * across + Math.cos(yaw) * depth];
  for (const side of [-1, 1]) {
    for (const foot of [-1, 1]) {
      const [fx, , fz] = p(side * 2.28, 0, foot * 1.24);
      beam(frame, "log", WOOD, [fx, islandHeight(fx, fz) - .12, fz], p(side * 1.99, y + 4.02, 0), .22);
    }
    beam(frame, "log", 0xab7953, p(side * 2.13, y + 1.92, -.69), p(side * 2.13, y + 1.92, .69), .12);
    part(frame, "ring", 0x74685e, ...p(side * .93, y + 3.98, 0), .15, .19, .15);
  }
  beam(frame, "log", WOOD, p(-2.34, y + 4.05, 0), p(2.34, y + 4.05, 0), .24);
  const pivot = new THREE.Group();
  pivot.position.set(x, y + 3.94, z);
  pivot.rotation.order = "YXZ";
  pivot.rotation.y = yaw;
  frame.add(pivot);
  for (const side of [-1, 1]) {
    beam(pivot, "log", 0xc7aa7f, [side * .93, 0, 0], [side * .93, -2.81, .09], .054);
  }
  const seat = part(pivot, "box", 0xc69968, 0, -2.86, .09, 2.30, .16, .78);
  seat.material = seat.material.clone();
  seat.material.emissive.setHex(0xffd29b);
  seat.material.emissiveIntensity = 0;
  const seatTop = new THREE.Vector3(0, -2.78, .09);
  const neutral = new THREE.Vector3(...p(0, y + 1.16, .09));
  const [exitX, , exitZ] = p(0, 0, -2.45);
  const landing = { x: exitX, y: islandHeight(exitX, exitZ), z: exitZ, layer: SUMMER };
  return { frame, pivot, seatTop, neutral, landing, material: seat.material };
}

export function canReachSummerSwing(player) {
  return player.layer === SUMMER && player.grounded &&
    Math.hypot(player.x - SWING.x, player.z - SWING.z) < 3.75 &&
    Math.abs(player.y - islandHeight(SWING.x, SWING.z)) < 1.35;
}

export function createSummerSwingRide() {
  let model, bank, phase, elapsed, brakeAngle, brakeSpeed;
  let state = "idle", tilt = 0, sitAmount = 0;
  const seatPosition = new THREE.Vector3();
  const cameraAnchor = new THREE.Vector3();

  function clear() {
    if (model) model.pivot.rotation.x = 0;
    model = bank = undefined;
    state = "idle";
    tilt = sitAmount = 0;
  }

  return {
    get active() { return state !== "idle"; },
    get poseForSave() { return bank; },
    get sitAmount() { return sitAmount; },
    get tilt() { return tilt; },
    get facing() { return SWING.yaw; },
    get cameraAnchor() { return model ? cameraAnchor : undefined; },
    mount(player, swing) {
      if (model || !swing || !canReachSummerSwing(player)) return false;
      model = swing;
      bank = { x: player.x, y: player.y, z: player.z, layer: player.layer };
      cameraAnchor.set(player.x, player.y, player.z);
      elapsed = phase = 0;
      state = "mount";
      return true;
    },
    dismount() {
      if (state !== "mount" && state !== "ride") return;
      if (state === "mount") {
        // Complete the approach before stepping off the stationary seat.
        state = "mount-exit";
        return;
      }
      brakeAngle = tilt;
      const omega = 2 * Math.PI / period;
      const ramp = smoothstep(phase, 0, 2.4);
      const rampTime = clamp(phase / 2.4, 0, 1);
      const rampSpeed = 6 * rampTime * (1 - rampTime) / 2.4;
      brakeSpeed = amplitude * (Math.cos(phase * omega) * omega * ramp +
        Math.sin(phase * omega) * rampSpeed);
      elapsed = 0;
      state = "brake";
    },
    clear,
    update(player, dt) {
      if (!model) return;
      elapsed += dt;
      if (state === "mount" || state === "mount-exit") {
        const approach = smoothstep(elapsed, 0, .72);
        player.x = lerp(bank.x, model.neutral.x, approach);
        player.z = lerp(bank.z, model.neutral.z, approach);
        player.y = lerp(bank.y, model.neutral.y, smoothstep(elapsed, 0, .48)) + .18 * Math.sin(approach * Math.PI);
        sitAmount = smoothstep(elapsed, .35, .72);
        if (elapsed >= .72) {
          state = state === "mount" ? "ride" : "exit";
          elapsed = 0;
        }
      } else if (state === "exit") {
        const step = smoothstep(elapsed, 0, .70);
        const { neutral, landing } = model;
        player.x = lerp(neutral.x, landing.x, step);
        player.z = lerp(neutral.z, landing.z, step);
        player.y = lerp(neutral.y, landing.y, smoothstep(elapsed, .25, .70)) + .14 * Math.sin(step * Math.PI);
        sitAmount = 1 - smoothstep(elapsed, 0, .35);
        if (elapsed >= .70) {
          player.vy = 0;
          player.grounded = true;
          clear();
          return;
        }
      } else {
        if (state === "ride") {
          phase += dt;
          tilt = amplitude * smoothstep(phase, 0, 2.4) * Math.sin(phase * 2 * Math.PI / period);
        } else {
          const t = clamp(elapsed / .95, 0, 1);
          const remaining = 1 - t;
          // Match the current angle and velocity, then come to rest at the bottom.
          tilt = clamp(remaining ** 2 * ((1 + 2 * t) * brakeAngle + .95 * t * brakeSpeed),
            -amplitude, amplitude);
          if (t === 1) {
            elapsed = 0;
            state = "exit";
          }
        }
        model.pivot.rotation.x = tilt;
        model.pivot.localToWorld(seatPosition.copy(model.seatTop));
        player.x = seatPosition.x;
        player.y = seatPosition.y;
        player.z = seatPosition.z;
      }
      player.vy = 0;
      player.grounded = true;
      if (state === "ride" || state === "brake") {
        cameraAnchor.set(player.x, player.y, player.z).lerp(model.neutral, .86);
      } else {
        cameraAnchor.set(player.x, player.y, player.z);
      }
    },
  };
}
