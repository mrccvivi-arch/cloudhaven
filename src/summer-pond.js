import * as THREE from "three";
import { CYCLE_LENGTH, DAY_LENGTH, normalizeWorldTime } from "./day-night.js";
import { seeded } from "./map.js";
import { part } from "./models.js";
import { createLocalGlow } from "./local-glow.js";
import { createPool } from "./summer-effects.js";
import { surface } from "./summer-geometry.js";
import { islandHeight, POND, POND_SHORE, pondPoint } from "./summer-layout.js";
import { createPondTailTrails, lilyWaterGlow, setPondEdgeMask, shadePondEdges } from "./summer-pond-glow.js";
import { createPondKoi, pondKoiLeapsEnabled } from "./summer-pond-koi.js";

const { lerp, smoothstep } = THREE.MathUtils;
const tau = Math.PI * 2;
const sites = [
  [-4.75, -.16, .92, .1], [4.95, 1.45, .86, .4], [-4.12, 1.85, 1.14, 0],
  [4.60, -1.66, 1.05, .8], [-4.65, -1.95, .77, .6], [5.55, -.22, .90, .25],
];
const petalPalette = [0xffb3d0, 0xffeddd, 0xdddfff, 0xffccdd, 0xffe3ee, 0xc9dbff];

const lilyGlowPresets = {
  A: { color: 0xffd9e5, coreColor: 0xffeed9, size: 1.24, coreSize: .44, intensity: .84, opacity: .53,
    coreOpacity: .48, waterSize: 1.40, waterOpacity: .45, breathHz: .16, dustEvery: 3.8, petal: 1.12, core: 1.70 },
  B: { color: 0xff8dc8, coreColor: 0xfff0df, size: 2.25, coreSize: .63, intensity: 1, opacity: .79,
    coreOpacity: .68, waterSize: 2.65, waterOpacity: .72, breathHz: .20, dustEvery: 2.4, dustPerBurst: 2, petal: 1.55, core: 2.3 },
  C: { color: 0xb79bff, coreColor: 0xe6edff, waterColor: 0xa997ff, size: 3.45, coreSize: .94, intensity: 1.28, opacity: .77,
    coreOpacity: .76, waterSize: 3.80, waterOpacity: .77, breathHz: .23, breathAmount: .12, dustEvery: 1.7, dustPerBurst: 3, petal: 2.02, core: 3.1 },
};
const experimentLily = 1; // The path-side lily on the east bank.

function createLilies(parent, localGlow) {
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
  setPondEdgeMask(petal, 9, 6, (u, v) => Math.max(
    smoothstep(Math.abs(v * 2 - 1), .68, 1) * smoothstep(u, .04, .49),
    smoothstep(u, .81, 1),
  ));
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
    shadePondEdges(material);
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
      color, map: lilyWaterGlow, transparent: true, depthWrite: false, toneMapped: false,
    }));
    glow.position.set(.06, .009, -.05);
    glow.scale.set(1.18, 1, .88);
    glow.renderOrder = 4;
    group.add(glow);
    let lastOpen = -1, lastDust = -1;
    const seed = new THREE.Vector3();

    return (time, worldTime, night, dust, elapsed, presetKey) => {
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
      const preset = i === experimentLily && Object.hasOwn(lilyGlowPresets, presetKey) ? lilyGlowPresets[presetKey] : undefined;
      if (i === experimentLily) {
        seed.copy(group.position).y += .16;
        localGlow.update(time, elapsed, seed, shine, preset);
      }
      material.emissiveIntensity = (preset?.petal ?? .86) * shine;
      coreMaterial.emissiveIntensity = (preset?.core ?? 1.22) * shine;
      core.visible = open > .37;
      glow.visible = !preset && shine > .01;
      glow.material.opacity = .37 * shine;
      const dustStep = Math.floor((time + i * 1.51) / (7.3 + i * .41));
      if (!preset && shine > .67 && dustStep !== lastDust && dust) {
        lastDust = dustStep;
        dust(seed.copy(group.position).setY(group.position.y + .22), i, shine, true, .17);
      }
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

export function createSummerPond(parent, shoreRandom, waterLight) {
  const group = new THREE.Group();
  group.name = "Summer pond ecology";
  parent.add(group);
  const water = new THREE.MeshBasicMaterial({ color: 0x79c5bf, transparent: true,
    opacity: .26, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  water.onBeforeCompile = shader => {
    shader.uniforms.pondLight = waterLight;
    shader.vertexShader = "varying vec2 pondSurface;\n" + shader.vertexShader
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n pondSurface = position.xz;");
    shader.fragmentShader = "uniform vec2 pondLight; varying vec2 pondSurface;\n" + shader.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 p = pondSurface;
        float wave = sin(p.x * 3.2 + sin(p.y * 2.2 + pondLight.x * .57) - pondLight.x)
          + sin(p.y * 2.8 - p.x * 1.48 + pondLight.x * .73);
        float shimmer = smoothstep(1.45, 1.96, wave);
        diffuseColor.rgb += vec3(.10,.20,.23) * shimmer * mix(1., .08, pondLight.y);
        diffuseColor.a += shimmer * mix(.055, .004, pondLight.y);`);
  };
  const waterMesh = surface(group, 68, 2, (t, u) => {
    const [x, z] = pondPoint(t * tau, u * (POND_SHORE + .13));
    return [x, POND.y, z];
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
  const localGlow = createLocalGlow(group, { waterY: POND.y, waterMap: lilyWaterGlow });
  const lilies = createLilies(group, localGlow);
  const updateKoi = createPondKoi(group, sites);
  const tails = createPondTailTrails(group);
  const dustPool = createPool(group, 48, new THREE.OctahedronGeometry(1), { color: 0xc7eaff }, 1);
  const airDust = createPool(group, 36, new THREE.OctahedronGeometry(1), { color: 0xe0dcff }, 4);
  const droplets = pondKoiLeapsEnabled ? createPool(group, 36, new THREE.IcosahedronGeometry(1, 0), { color: 0xc2faff }, 4) : undefined;
  const ripplePool = createPool(group, 6, new THREE.RingGeometry(.86, 1, 30).rotateX(-Math.PI / 2),
    { color: 0xd9fff4, side: THREE.DoubleSide, forceSinglePass: true }, 3);
  const day = new THREE.Color(0x53c7be), dark = new THREE.Color(0x082f64);
  const pearl = new THREE.Color(), sun = new THREE.Color(0x9ee8e5), moon = new THREE.Color(0xd1e4ff);
  let accumulated = 0, initialized = false;
  function trail(point, index, night, airborne = false, driftY = airborne ? -.13 : .036) {
    const entry = (airborne ? airDust : dustPool).add(.70 + random() * .60);
    Object.assign(entry, { x: point.x, y: point.y, z: point.z, dx: (random() - .5) * .19,
      size: .017 + random() * .034, intensity: night * (.55 + random() * .42), spin: index * .84, airborne, driftY });
  }
  function ripple(x, z, power = .55) {
    Object.assign(ripplePool.add(power > .65 ? 1.65 : 1.25), { x, z, power });
  }
  function splash(x, z, power, night) {
    ripple(x, z, power);
    for (let i = 0; i < Math.round(15 * power); i++) {
      const angle = i * 2.4;
      const speed = .65 + random() * .91;
      Object.assign(droplets.add(.48 + random() * .30), {
        x, z, dx: Math.cos(angle) * speed, dz: Math.sin(angle) * speed,
        height: .26 + random() * .38 * power, size: .025 + random() * .04,
        opacity: .52 + night * .27,
      });
    }
  }
  return {
    pause() {
      accumulated = 0;
      dustPool.clear();
      ripplePool.clear();
      droplets?.clear();
      tails.draw(0);
      localGlow.clear();
      airDust.clear();
    },
    update(time, worldTime, night, dt, player, pixels, lilyGlowPreset) {
      accumulated += dt;
      const distance = player ? Math.hypot(POND.x - player.x, POND.z - player.z, player.y - POND.y) : 0;
      const interval = distance > 34 ? .16 : distance > 20 ? .064 : 0;
      if (initialized && dt > 0 && accumulated < interval) return;
      const elapsed = accumulated;
      accumulated = 0;
      initialized = true;
      water.color.copy(day).lerp(dark, night);
      water.opacity = lerp(.27, .34, night);
      waterLight.value.set(time, night);
      for (const lily of lilies) lily(time, worldTime, night, distance < 24 ? trail : undefined, elapsed, distance < 35 ? lilyGlowPreset : undefined);
      tails.advance(elapsed);
      updateKoi(elapsed, night, player, distance, trail, ripple, splash, tails.record);
      tails.draw(distance < 24 ? smoothstep(night, .025, .74) : 0, pixels);
      droplets?.setColor(pearl.copy(sun).lerp(moon, night));
      droplets?.update(elapsed, (entry, pose) => {
        const t = entry.age / entry.life;
        pose.position.set(entry.x + entry.dx * t, POND.y + .018 + entry.height * 4 * t * (1 - t), entry.z + entry.dz * t);
        pose.scale.setScalar(entry.size * (1 - t * .65));
        return entry.opacity * (1 - t);
      });
      function sampleDust(entry, pose) {
        const fade = 1 - smoothstep(entry.age, 0, entry.life);
        pose.position.set(entry.x + entry.dx * entry.age, entry.airborne ? entry.y + entry.age * entry.driftY : Math.min(POND.y - .01, entry.y + entry.age * entry.driftY), entry.z);
        pose.rotation.set(0, entry.spin + entry.age, .6);
        pose.scale.setScalar(entry.size * Math.sqrt(fade));
        return entry.intensity * fade * smoothstep(night, .015, .68);
      }
      dustPool.update(elapsed, sampleDust);
      airDust.update(elapsed, sampleDust);
      ripplePool.setColor(pearl.copy(sun).lerp(moon, night));
      ripplePool.update(elapsed, (entry, pose) => {
        const progress = entry.age / entry.life;
        pose.position.set(entry.x, POND.y + .009, entry.z);
        pose.scale.setScalar(.12 + entry.power * (.18 + .92 * progress));
        return (.36 + .23 * night) * entry.power * smoothstep(progress, 0, .12) * (1 - progress) ** 2;
      });
    },
  };
}
