import * as THREE from "three";
import { CYCLE_LENGTH, DAY_LENGTH, normalizeWorldTime } from "./day-night.js";
import { seeded } from "./map.js";
import { part } from "./models.js";
import { createPool } from "./summer-effects.js";
import { surface } from "./summer-geometry.js";
import { summerHaloMap } from "./summer-glow.js";
import { islandHeight, POND } from "./summer-layout.js";
import { createPondKoi } from "./summer-pond-koi.js";

const { lerp, smoothstep } = THREE.MathUtils;
const tau = Math.PI * 2;
const sites = [
  [-3.03, -.75, .92, .1], [2.55, 1.34, .86, .4], [-1.26, 2.38, 1.14, 0],
  [2.65, -1.68, 1.05, .8], [-.48, -1.19, .77, .6], [.96, .18, .90, .25],
];
const petalPalette = [0xffb3d0, 0xffeddd, 0xdddfff, 0xffccdd, 0xffe3ee, 0xc9dbff];

function createLilies(parent) {
  const holder = new THREE.Group();
  const point = new THREE.Object3D();
  const layer = new THREE.Group();
  holder.add(layer);
  layer.add(point);
  const petal = surface(new THREE.Group(), 9, 6, (u, v) => {
    const width = .159 * Math.sin(Math.PI * u) ** .75;
    return [(v * 2 - 1) * width, .075 * u ** 2 + .11 * (v * 2 - 1) ** 2 * Math.sin(Math.PI * u), .59 * u];
  }, undefined, (u, v) => {
    const edge = Math.abs(v * 2 - 1);
    return new THREE.Color().setScalar(lerp(.69, 1, smoothstep(u + edge * .24, .05, .94)));
  }).geometry;
  const leaf = new THREE.Shape();
  leaf.moveTo(0, 0);
  for (let i = 0; i <= 32; i++) {
    const angle = .30 + (tau - .54) * i / 32;
    const r = .55 * (1 + .055 * Math.sin(angle * 3.1));
    leaf.lineTo(Math.cos(angle) * r, Math.sin(angle) * r * .84);
  }
  leaf.closePath();
  const pad = new THREE.ShapeGeometry(leaf).rotateX(-Math.PI / 2);
  const padMaterial = new THREE.MeshStandardMaterial({ color: 0x4a8553, side: THREE.DoubleSide, roughness: .48 });
  const haloGeometry = new THREE.PlaneGeometry(1.8, 1.8).rotateX(-Math.PI / 2);
  const pollen = new THREE.IcosahedronGeometry(1, 1);
  return sites.map(([dx, dz, scale, delay], i) => {
    const group = new THREE.Group();
    group.name = "Pond water lily " + (i + 1);
    group.position.set(POND.x + dx, POND.y + .035, POND.z + dz);
    group.rotation.y = i * 2.39;
    group.scale.setScalar(scale);
    parent.add(group);

    for (const [index, x, z, size] of [[0, -.34, .07, 1], [1, .58, -.25, .74]]) {
      const leaf = new THREE.Mesh(pad, padMaterial);
      leaf.position.set(x, 0, z);
      leaf.rotation.y = index * 2.2 + i * 1.3;
      leaf.scale.setScalar(size);
      group.add(leaf);
    }
    const color = petalPalette[i];
    const bud = new THREE.Color(i % 2 ? 0xffe9d9 : 0xf4bccc);
    const bloom = new THREE.Color(color);
    const material = new THREE.MeshStandardMaterial({ color, vertexColors: true, side: THREE.DoubleSide,
      roughness: .66, emissive: color });
    const petals = new THREE.InstancedMesh(petal, material, 19);
    petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    petals.frustumCulled = false;
    group.add(petals);
    const coreMaterial = new THREE.MeshStandardMaterial({ color: 0xffd382, emissive: 0xffb45b,
      emissiveIntensity: 0, roughness: .63 });
    const core = new THREE.InstancedMesh(pollen, coreMaterial, 9);
    group.add(core);
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4;
      const r = Math.sqrt(k / 8) * .105;
      holder.position.set(Math.cos(a) * r, .116 + .04 * (1 - k / 9), Math.sin(a) * r);
      holder.scale.set(.027, .043, .027);
      holder.updateMatrix();
      core.setMatrixAt(k, holder.matrix);
    }
    core.instanceMatrix.needsUpdate = true;
    const glow = new THREE.Mesh(haloGeometry, new THREE.MeshBasicMaterial({
      color, map: summerHaloMap, transparent: true, depthWrite: false, toneMapped: false,
    }));
    glow.position.y = -.010;
    glow.renderOrder = 4;
    group.add(glow);
    let lastOpen = -1;

    return (time, worldTime, night) => {
      const wrapped = worldTime === undefined ? undefined : normalizeWorldTime(worldTime);
      const dawn = wrapped === undefined ? 0 : normalizeWorldTime(wrapped + CYCLE_LENGTH / 2) - CYCLE_LENGTH / 2;
      const afterDusk = wrapped === undefined ? night : smoothstep(
        wrapped < CYCLE_LENGTH / 2 ? wrapped + CYCLE_LENGTH : wrapped,
        DAY_LENGTH - 4 + delay * 2.7, DAY_LENGTH + 3.5 + delay * 4,
      );
      const open = wrapped === undefined ? night : Math.min(afterDusk, 1 - smoothstep(dawn, -5 + delay * 2, 3 + delay));
      const shine = smoothstep(open, .60, 1) * night;
      group.position.y = POND.y + .037 + .012 * Math.sin(time * 1.31 + i);
      group.rotation.x = .022 * Math.sin(time * 1.12 + i * 2);
      group.rotation.z = .018 * Math.cos(time * 1.04 + i);
      material.emissiveIntensity = .29 * shine;
      coreMaterial.emissiveIntensity = .76 * shine;
      core.visible = open > .37;
      glow.visible = shine > .01;
      glow.material.opacity = .26 * shine;
      if (Math.abs(open - lastOpen) < .002 && open !== 0 && open !== 1) return;
      if (open === lastOpen) return;
      lastOpen = open;
      material.color.copy(bud).lerp(bloom, smoothstep(open, .15, .90));
      let matrix = 0;
      holder.position.set(0, 0, 0);
      holder.scale.setScalar(1);
      for (const [ring, count, size, closed, spread] of [
        [0, 8, 1.00, -1.30, -.22], [1, 7, .82, -1.43, -.58], [2, 4, .64, -1.53, -.99],
      ]) {
        const unfold = smoothstep(open, ring * .08, .90 + ring * .05);
        for (let k = 0; k < count; k++) {
          layer.rotation.y = tau * (k + ring * .53) / count;
          point.position.set(0, .051 + ring * .018, .043 + unfold * (.065 - ring * .012));
          point.rotation.x = lerp(closed, spread, unfold) + .04 * Math.cos(k * 2.4 + i);
          point.scale.set(size * lerp(.82, 1, unfold), size, size * lerp(.73, 1, unfold));
          holder.updateMatrixWorld(true);
          petals.setMatrixAt(matrix++, point.matrixWorld);
        }
      }
      petals.instanceMatrix.needsUpdate = true;
    };
  });
}

export function createSummerPond(parent, shoreRandom) {
  const group = new THREE.Group();
  group.name = "Summer pond ecology";
  parent.add(group);
  const water = new THREE.MeshBasicMaterial({ color: 0x79c5bf, transparent: true,
    opacity: .24, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const waterMesh = surface(group, 68, 2, (t, u) => {
    const angle = t * tau;
    const r = u * (1 + .13 * Math.sin(angle * 3 + .6));
    return [POND.x + Math.cos(angle) * POND.rx * r, POND.y, POND.z + Math.sin(angle) * POND.rz * r];
  }, water);
  waterMesh.renderOrder = 2;

  // Preserve the old shoreline accents and the shared island random sequence.
  for (let i = 0; i < 14; i++) {
    const angle = shoreRandom() * tau;
    if (i % 4 === 0) {
      const x = POND.x + Math.cos(angle) * POND.rx * .72;
      const z = POND.z + Math.sin(angle) * POND.rz * .72;
      part(group, "rock", 0xf4e2df, x, POND.y + .16, z, .12, .15, .13);
    }
  }
  const random = seeded(893);
  for (let i = 0; i < 15; i++) {
    const a = random() * tau, r = .53 * Math.sqrt(random());
    const x = POND.x + Math.cos(a) * POND.rx * r;
    const z = POND.z + Math.sin(a) * POND.rz * r;
    const y = islandHeight(x, z);
    const size = .06 + random() * .09;
    part(group, "rock", [0x848f83, 0xb6ae94, 0x979c96][i % 3], x, y + .014, z, size, size * .47, size * .8);
    if (i % 4 === 1) for (let blade = 0; blade < 3; blade++) {
      const tuft = part(group, "ball", 0x547b53, x + (blade - 1) * .05, y + .065, z, .024, .083, .017);
      tuft.rotation.z = (blade - 1) * .36;
    }
  }
  const lilies = createLilies(group);
  const updateKoi = createPondKoi(group);
  const dustPool = createPool(group, 36, new THREE.OctahedronGeometry(1), { color: 0xc7eaff }, 1);
  const ripplePool = createPool(group, 6, new THREE.RingGeometry(.86, 1, 30).rotateX(-Math.PI / 2),
    { color: 0xd9fff4, side: THREE.DoubleSide, forceSinglePass: true }, 3);
  const day = new THREE.Color(0x58bcb9), dark = new THREE.Color(0x143d68);
  let accumulated = 0, initialized = false;
  function trail(point, index, night) {
    const entry = dustPool.add(.70 + random() * .60);
    Object.assign(entry, { x: point.x, y: point.y, z: point.z, dx: (random() - .5) * .19,
      size: .015 + random() * .031, intensity: night * (.5 + random() * .40), spin: index * .84 });
  }
  function ripple(x, z) {
    Object.assign(ripplePool.add(1.25), { x, z });
  }
  return {
    pause() {
      accumulated = 0;
      dustPool.clear();
      ripplePool.clear();
    },
    update(time, worldTime, night, dt, player) {
      accumulated += dt;
      const distance = player ? Math.hypot(POND.x - player.x, POND.z - player.z, player.y - POND.y) : 0;
      const interval = distance > 34 ? .16 : distance > 20 ? .064 : 0;
      if (initialized && dt > 0 && accumulated < interval) return;
      const elapsed = accumulated;
      accumulated = 0;
      initialized = true;
      water.color.copy(day).lerp(dark, night);
      water.opacity = lerp(.34, .38, night);
      for (const lily of lilies) lily(time, worldTime, night);
      updateKoi(elapsed, night, player, distance, trail, ripple);
      dustPool.update(elapsed, (entry, pose) => {
        const fade = 1 - smoothstep(entry.age, 0, entry.life);
        pose.position.set(entry.x + entry.dx * entry.age, Math.min(POND.y - .01, entry.y + entry.age * .036), entry.z);
        pose.rotation.set(0, entry.spin + entry.age, .6);
        pose.scale.setScalar(entry.size * Math.sqrt(fade));
        return entry.intensity * fade;
      });
      ripplePool.update(elapsed, (entry, pose) => {
        const progress = entry.age / entry.life;
        pose.position.set(entry.x, POND.y + .009, entry.z);
        pose.scale.setScalar(.16 + .45 * progress);
        return (.43 + .20 * night) * smoothstep(progress, 0, .12) * (1 - progress) ** 2;
      });
    },
  };
}
