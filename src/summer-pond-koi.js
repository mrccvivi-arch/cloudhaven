import * as THREE from "three";
import { POND } from "./summer-layout.js";
import { part } from "./models.js";
import { surface } from "./summer-geometry.js";

const tau = Math.PI * 2;
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const palettes = [
  [0xfff4dd, 0xe4ceda, 0xffeadc],
  [0xffeadd, 0xd84a33, 0xffbdae],
  [0xf7bd63, 0xffe6a4, 0xffdc9a],
  [0xaad3ea, 0x7088b1, 0xb8e4f1],
];
const markings = new THREE.Color();

function createKoi(parent, index) {
  const group = new THREE.Group();
  group.name = "Pond longfin koi " + (index + 1);
  parent.add(group);
  const scale = [.99, 1.04, .86, 1.12, .94, 1.02][index];
  group.scale.setScalar(scale);
  const tailLength = [.78, .87, .71, .90, .67, .81][index];
  const [bodyHex, patchHex, finHex] = palettes[[0, 1, 2, 3, 1, 0][index]];
  const base = new THREE.Color(bodyHex), patch = new THREE.Color(patchHex);
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, emissive: bodyHex });
  const silk = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide,
    transparent: true, forceSinglePass: true, opacity: .88, depthWrite: false, roughness: .50, emissive: finHex });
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
  const beat = 1.05 + .08 * index;
  return {
    group, tailTip,
    animate(time, night, turn) {
      const shift = (z) => {
        const reach = Math.max(0, (z + .46) / (1 + tailLength));
        return reach * (.095 + .13 * reach) * Math.sin(time * 7.2 * beat + index - 5.8 * reach) +
          reach ** 2 * turn * .15;
      };
      skin.emissiveIntensity = night * .37;
      silk.emissiveIntensity = night * .31;
      silk.opacity = lerp(.88, .73, night);
      for (const { position, rest, fin } of deform) {
        for (let i = 0; i < rest.length; i += 3) {
          const z = rest[i + 2];
          const wave = fin ? .028 * Math.sin(time * 5.2 - 7 * z + index) * Math.abs(rest[i]) / .38 : 0;
          position.setXYZ(i / 3, rest[i] + shift(z), rest[i + 1] + wave, z);
        }
        position.needsUpdate = true;
      }
      const z = .465 + tailLength;
      group.localToWorld(tailTip.set(shift(z), 0, z));
    },
  };
}

export function createPondKoi(parent) {
  const fish = Array.from({ length: 6 }, (_, index) => createKoi(parent, index));
  const center = new THREE.Vector2();
  const target = new THREE.Vector2();
  const rates = [.39, .48, .37, .52, .41, .46];
  let clock = 0;
  return (dt, night, player, distance, trail, ripple) => {
    clock += dt;
    const approach = player?.grounded && player.y < POND.y + 2.4
      ? 1 - smoothstep(distance, 5.0, 10.4) : 0;
    target.set(approach ? player.x - POND.x : 0, approach ? player.z - POND.z : 0)
      .normalize().multiplyScalar(approach * .97);
    center.lerp(target, 1 - Math.exp(-.38 * dt));
    for (const [index, koi] of fish.entries()) {
      // Adjacent pairs occasionally close the gap, while retaining separate lanes and depths.
      const pair = Math.floor(index / 2);
      const gather = smoothstep(Math.sin(clock * .29 + pair * 2.5), .13, .94);
      const angle = clock * .36 + index * tau / fish.length +
        .125 * Math.sin(clock * rates[index] + index) + (index % 2 ? -1 : 1) * .10 * gather;
      const radius = .36 + (index % 2 ? .070 : -.027) + .022 * Math.sin(clock * .53 + index);
      const curiosity = index % 2 ? 1 : .39;
      const x = POND.x + Math.cos(angle) * POND.rx * radius + center.x * curiosity;
      const z = POND.z + Math.sin(angle) * POND.rz * radius + center.y * curiosity;
      const depth = [.19, .29, .26, .206, .29, .241][index];
      const y = POND.y - depth + .025 * Math.sin(clock * .89 + index * 1.6);
      const { group } = koi;
      const seen = koi.initialized;
      const desired = seen && (x !== group.position.x || z !== group.position.z)
        ? Math.atan2(group.position.x - x, group.position.z - z)
        : Math.atan2(POND.rx * Math.sin(angle), -POND.rz * Math.cos(angle));
      const turn = seen ? Math.atan2(Math.sin(desired - group.rotation.y), Math.cos(desired - group.rotation.y)) : 0;
      group.rotation.y = seen ? group.rotation.y + clamp(turn * (1 - Math.exp(-6 * dt)), -1.7 * dt, 1.7 * dt) : desired;
      group.position.set(x, y, z);
      koi.animate(clock, night, turn);
      koi.initialized = true;
      const trailStep = Math.floor((clock + index * .064) / .23);
      if (night > .21 && distance < 22 && seen && trailStep !== koi.trailStep) trail(koi.tailTip, index, night);
      koi.trailStep = trailStep;
      const rippleStep = Math.floor((clock + index * 1.54) / 6.1);
      if (y > POND.y - .182 && distance < 22 && seen && rippleStep !== koi.rippleStep) ripple(x, z);
      if (y > POND.y - .182) koi.rippleStep = rippleStep;
    }
  };
}
