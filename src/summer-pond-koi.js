import * as THREE from "three";
import { islandHeight, POND, pondDistance } from "./summer-layout.js";
import { part } from "./models.js";
import { setPondEdgeMask, shadePondEdges } from "./summer-pond-glow.js";
import { surface } from "./summer-geometry.js";

export const pondKoiLeapsEnabled = false;
const tau = Math.PI * 2;
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const palettes = [
  [0xfff8eb, 0xe5dbe6, 0xfff3e5],
  [0xfff0e2, 0xf13d25, 0xffaea5],
  [0xffb541, 0xffdc72, 0xffd77f],
  [0x9cdaff, 0x5688b2, 0xb3eaff],
];
const markings = new THREE.Color();

function createKoi(parent, index) {
  const group = new THREE.Group();
  group.name = "Pond longfin koi " + (index + 1);
  parent.add(group);
  const scale = [.99, 1.04, .86, 1.12, .94, 1.02][index];
  group.scale.setScalar(scale * 1.12);
  const tailLength = [.78, .87, .71, .90, .67, .81][index];
  const [bodyHex, patchHex, finHex] = palettes[[0, 1, 2, 3, 1, 0][index]];
  const base = new THREE.Color(bodyHex), patch = new THREE.Color(patchHex);
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, emissive: bodyHex });
  const silk = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide,
    transparent: true, forceSinglePass: true, opacity: .88, depthWrite: false, roughness: .50, emissive: finHex });
  shadePondEdges(silk);
  const body = surface(group, 16, 14, (u, v) => {
    const angle = tau * v;
    const width = Math.sin(Math.PI * u ** .72) ** .65;
    return [.183 * width * Math.cos(angle), -.022 * u + .101 * width * Math.sin(angle), u - .50];
  }, skin, (u, v) => {
    const angle = tau * v;
    const islands = Math.cos(u * 20 - index * .82 + 1.3 * Math.cos(angle * 2 + u * 5)) +
      .55 * Math.sin(angle * 3 + u * 21);
    const weight = smoothstep(islands, .35, .80) * smoothstep(Math.sin(angle), -.75, -.08);
    return markings.copy(base).lerp(patch, weight).multiplyScalar(.83 + .17 * smoothstep(Math.sin(angle), -.6, .8));
  });
  const finBase = new THREE.Color(finHex);
  const fin = (rows, columns, shape) => {
    const mesh = surface(group, rows, columns, shape, silk, (u, v) =>
      markings.copy(finBase).multiplyScalar(.78 + .22 * smoothstep(u, .22, .95) - .06 * Math.cos(v * 21)));
    setPondEdgeMask(mesh.geometry, rows, columns, (u, v) =>
      (.38 + .62 * smoothstep(u, .12, .88)) * smoothstep(Math.abs(v * 2 - 1), .68, 1));
    mesh.renderOrder = 1;
    return mesh;
  };
  // Both forks broaden away from the tail root, then narrow into uneven silk tips.
  const meshParts = [body];
  for (const side of [-1, 1]) {
    meshParts.push(fin(13, 6, (u, v) => {
      const width = Math.sin(Math.PI * u) ** .7 * (.065 + .048 * u);
      return [side * (.18 * u ** 1.08 + width * (v * 2 - 1)),
        side * .043 * u + .033 * Math.sin(u * 3.6) * (v - .35),
        .465 + tailLength * u * (1 - .19 * v)];
    }));
    meshParts.push(fin(9, 5, (u, v) => [
      side * (.112 + .285 * Math.sin(u * 1.55) + .14 * Math.sin(Math.PI * u) * (v - .45)),
      -.046 - .018 * u + .035 * Math.sin(u * Math.PI) * (v - .65),
      -.225 + .41 * u + .17 * v * (1 - u),
    ]));
    const eye = part(group, "ball", 0x2d3545, side * .115, .040, -.307, .023, .020, .022);
    meshParts.push(eye);
  }
  meshParts.push(fin(11, 4, (u, v) => [
    .013 * Math.sin(u * Math.PI) * v,
    .065 + .075 * Math.sin(Math.PI * u) * v,
    -.19 + .56 * u + v * .09,
  ]));
  const deform = meshParts.filter(mesh => mesh.geometry.attributes.color).map(mesh => {
    const position = mesh.geometry.attributes.position;
    const rest = position.array.slice();
    position.setUsage(THREE.DynamicDrawUsage);
    mesh.geometry.computeBoundingSphere();
    mesh.geometry.boundingSphere.radius += .22;
    return { position, rest, fin: mesh !== body };
  });
  const tailTip = new THREE.Vector3();
  const tailPosition = meshParts[1].geometry.attributes.position;
  const tailEdge = 13 * 7;
  const beat = 1.05 + .08 * index;
  return {
    group, tailTip,
    animate(time, night, turn, arch, aboveWater) {
      const shift = (z) => {
        const reach = Math.max(0, (z + .46) / (1 + tailLength));
        return reach * (.095 + .13 * reach) * Math.sin(time * 7.2 * beat + index - 5.8 * reach) +
          reach ** 2 * turn * .15;
      };
      for (const mesh of meshParts) {
        if (mesh.material === silk) mesh.renderOrder = aboveWater ? 3 : 1;
      }
      skin.emissiveIntensity = night * .37;
      skin.roughness = lerp(.38, .29, night);
      silk.emissiveIntensity = night * .96;
      silk.opacity = lerp(.88, .73, night);
      for (const { position, rest, fin } of deform) {
        for (let i = 0; i < rest.length; i += 3) {
          const z = rest[i + 2];
          const wave = fin ? .028 * Math.sin(time * 5.2 - 7 * z + index) * Math.abs(rest[i]) / .38 : 0;
          position.setXYZ(i / 3, rest[i] + shift(z), rest[i + 1] + wave - arch * z * z, z);
        }
        position.needsUpdate = true;
      }
      group.localToWorld(tailTip.fromBufferAttribute(tailPosition, tailEdge));
    },
  };
}

export function createPondKoi(parent, lilySites, random = Math.random) {
  const fish = Array.from({ length: 6 }, (_, index) => createKoi(parent, index));
  const center = new THREE.Vector2(), target = new THREE.Vector2();
  const start = new THREE.Vector3(), end = new THREE.Vector3(), point = new THREE.Vector3(), nose = new THREE.Vector3();
  const rates = [.39, .48, .37, .52, .41, .46];
  const depths = [.21, .31, .27, .22, .31, .265];
  const leapTime = 1.78;
  let clock = 0, nextLeap = pondKoiLeapsEnabled ? 8 + 7 * random() : Infinity, last, leap, followUp = false;

  function swim(index, time, origin, output) {
    const beat = time * rates[index] + index;
    const gather = smoothstep(Math.sin(time * .33 + Math.floor(index / 2) * 2.5), .23, .95);
    const angle = time * .49 + index * tau / fish.length + .105 * Math.sin(beat)
      + .052 * Math.sin(beat * 2.1) + (index % 2 ? -1 : 1) * .08 * gather;
    const radius = .35 + (index % 2 ? .067 : -.032) + .041 * Math.sin(time * .48 + index * 1.65);
    const curiosity = index % 2 ? 1 : .36;
    return output.set(POND.x + Math.cos(angle) * POND.rx * radius + origin.x * curiosity,
      POND.y - depths[index] + .021 * Math.sin(time * .89 + index * 1.6),
      POND.z + Math.sin(angle) * POND.rz * radius + origin.y * curiosity);
  }

  function planLeap(index) {
    const origin = center.clone();
    swim(index, clock, origin, start);
    swim(index, clock + leapTime, origin, end);
    const travel = Math.hypot(end.x - start.x, end.z - start.z);
    if (travel < 1.5 || travel > 4.5) return;
    for (let step = 0; step <= 10; step++) {
      const t = step / 10;
      point.lerpVectors(start, end, t);
      if (pondDistance(point.x, point.z) > .64 ||
          lilySites.some(([x, z]) => Math.hypot(POND.x + x - point.x, POND.z + z - point.z) < 1.50)) return;
      // The water crossing and the approach need clearance from fish over the whole chord.
      if ((t < .23 || t > .75) && fish.some((_, other) => other !== index &&
          swim(other, clock + leapTime * t, origin, check).distanceTo(point) < 1.28)) return;
    }
    return { index, origin, start: start.clone(), end: end.clone(), time: clock,
      height: 1.85 + .43 * random(), heading: Math.atan2(start.x - end.x, start.z - end.z), travel, splash: 0 };
  }

  const check = new THREE.Vector3();
  function chooseLeap() {
    const order = fish.map((_, i) => i).filter(i => i !== last);
    while (order.length) {
      const index = order.splice(Math.floor(random() * order.length), 1)[0];
      const planned = planLeap(index);
      if (planned) return planned;
    }
  }

  return (dt, night, player, distance, trail, ripple, splash, traceTail) => {
    clock += dt;
    const approach = player?.grounded && player.y < POND.y + 2.4
      ? 1 - smoothstep(distance, 6, 13) : 0;
    target.set(approach ? player.x - POND.x : 0, approach ? player.z - POND.z : 0)
      .normalize().multiplyScalar(approach * .80);
    center.lerp(target, 1 - Math.exp(-.38 * dt));

    if (!leap && clock >= nextLeap && distance < 32) {
      leap = chooseLeap();
      nextLeap = clock + (leap ? 8 + 7 * random() : .65);
      if (leap) {
        last = leap.index;
        if (!followUp && random() < .17) {
          followUp = true;
          nextLeap = clock + leapTime + .85;
        } else followUp = false;
      }
    }

    for (const [index, koi] of fish.entries()) {
      const { group } = koi;
      const seen = koi.initialized;
      let pitch = 0, arch = 0, airborne = false;
      let desired, speed, progress;
      const action = leap?.index === index ? leap : undefined;
      if (action) {
        const t = progress = Math.min(1, (clock - action.time) / leapTime);
        const travel = t + .19 * t * (1 - t) * (2 * t - 1);
        point.lerpVectors(leap.start, leap.end, travel);
        // Ease into the launch underwater, then use a ballistic arc.
        const raw = clamp((t - .10) / .82, 0, 1);
        const blend = .13;
        const fly = raw < blend ? raw * raw / (2 * blend) :
          raw > 1 - blend ? 1 - blend - (1 - raw) ** 2 / (2 * blend) : raw - blend / 2;
        const phase = fly / (1 - blend);
        const lift = leap.height * 4 * phase * (1 - phase);
        point.y += lift;
        const slope = leap.height * 4 * (1 - 2 * phase) / leap.travel;
        pitch = Math.atan(slope) * smoothstep(t, 0, .15) * (1 - smoothstep(t, .89, 1));
        arch = smoothstep(lift, .34, 1.5) * (.12 + .08 * Math.cos(t * 6));
        desired = leap.heading;
        speed = 1.8;
        airborne = t > .10 && t < .96;
        if (t === 1) {
          koi.returnOffset ??= new THREE.Vector3();
          koi.returnOffset.copy(point).sub(swim(index, clock, center, check));
          leap = undefined;
        }
      } else {
        swim(index, clock, center, point);
        if (koi.returnOffset) {
          point.add(koi.returnOffset);
          koi.returnOffset.multiplyScalar(Math.exp(-4 * dt));
        }
        const dx = group.position.x - point.x, dz = group.position.z - point.z;
        if (seen && Math.hypot(dx, dz) > .00001) desired = Math.atan2(dx, dz);
        else {
          swim(index, clock + .04, center, check);
          desired = Math.atan2(point.x - check.x, point.z - check.z);
        }
        speed = seen && dt > 0 ? Math.hypot(dx, dz) / dt : 1.4;
      }
      const turn = seen ? Math.atan2(Math.sin(desired - group.rotation.y), Math.cos(desired - group.rotation.y)) : 0;
      const turnLimit = airborne ? 3.0 : 2.15;
      const heading = seen ? group.rotation.y + clamp(turn * (1 - Math.exp(-7 * dt)),
        -turnLimit * dt, turnLimit * dt) : desired;
      if (pitch !== 0) {
        // Only let the fish pitch as far as its long trailing fins can clear the bed.
        const reach = pitch > 0 ? 1.53 * group.scale.x : .54 * group.scale.x;
        const side = Math.sign(pitch);
        let floor = islandHeight(point.x, point.z);
        for (const fraction of [.45, .75, 1]) {
          floor = Math.max(floor, islandHeight(point.x + Math.sin(heading) * reach * fraction * side,
            point.z + Math.cos(heading) * reach * fraction * side));
        }
        const clearance = point.y - floor - .14 - (pitch > 0 ? arch * 1.85 * group.scale.x : 0);
        const maximum = Math.asin(clamp(clearance / reach, 0, 1));
        pitch = clamp(pitch, -maximum, maximum);
      }
      group.rotation.set(pitch, heading, 0, "YXZ");
      group.position.copy(point);
      koi.beat = (koi.beat ?? 0) + dt * clamp(.86 + speed * .20, .93, 1.83);
      koi.animate(koi.beat, night, turn, arch, point.y > POND.y + .23);
      koi.initialized = true;
      if (action) {
        group.localToWorld(nose.set(0, 0, -.48));
        if (action.splash === 0 && nose.y >= POND.y) {
          splash(nose.x, nose.z, .65, night);
          action.splash = 1;
        } else if (action.splash === 1 && progress > .5 && nose.y <= POND.y) {
          splash(nose.x, nose.z, 1, night);
          action.splash = 2;
        }
      }
      if (night > .045 && distance < 24 && seen && !airborne) traceTail?.(koi.tailTip, index, night);
      const trailStep = Math.floor((clock + index * .287) / (airborne ? .095 : 1.21));
      if (night > .21 && distance < 24 && seen && trailStep !== koi.trailStep) trail(koi.tailTip, index, night, airborne);
      koi.trailStep = trailStep;
      const rippleStep = Math.floor((clock + index * 1.54) / 6.1);
      if (!airborne && point.y > POND.y - .20 && distance < 24 && seen && rippleStep !== koi.rippleStep) ripple(point.x, point.z);
      if (point.y > POND.y - .20) koi.rippleStep = rippleStep;
    }
  };
}
