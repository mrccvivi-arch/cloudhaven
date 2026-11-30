import * as THREE from "three";
import { SPRING_OUTLET_RANGE, SPRING_POOL, springOutlet, springWaterSample } from "./spring-layout.js";

const { smoothstep, lerp, euclideanModulo } = THREE.MathUtils;
const groups = [[-48, -56, 6.8], [-41, -49.5, 5.5], [-33.5, -55, 7.2]];

export function createSpringWindPetals(parent, geometry, material, random, reduced) {
  const high = reduced ? 72 : 117, middle = reduced ? 28 : 46, water = reduced ? 13 : 20;
  const particles = new THREE.InstancedMesh(geometry, material, high + middle + water);
  particles.name = "Spring wind · river, eddies and water";
  particles.userData.ignoreTouchOcclusion = true;
  particles.frustumCulled = false;
  particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  particles.visible = false;
  parent.add(particles);
  const pose = new THREE.Object3D();
  const color = new THREE.Color();
  const seeds = Array.from({ length: particles.count }, (_, i) => {
    particles.setColorAt(i, color.setHex([0xf5bfd4, 0xfbd7e3, 0xffe8ed, 0xfff2f4, 0xf1d0df][i % 5]));
    return { offset: random(), phase: random() * Math.PI * 2, spread: random() * 2 - 1,
      speed: .72 + random() * .52, size: .78 + random() * .55 };
  });
  let nextAt = 0;
  return {
    clear() {
      particles.visible = false;
      nextAt = 0;
    },
    update(camera, time, wind) {
      particles.visible = wind.age >= 0 && wind.age < 25;
      if (!particles.visible || time < nextAt) return;
      nextAt = time + (reduced ? .045 : .032);
      const age = wind.age;
      const river = smoothstep(age, 3.0, 10.0) * (1 - smoothstep(age, 18.0, 24.6));
      const eddies = smoothstep(age, 4.0, 9.0) * (1 - smoothstep(age, 17.0, 23.8));
      const drift = smoothstep(age, 7.8, 13) * (1 - smoothstep(age, 19.2, 25));
      for (const [i, petal] of seeds.entries()) {
        const phase = petal.phase + age * (.45 + .18 * petal.speed);
        let fade, size;
        if (i < high) {
          const across = euclideanModulo(petal.offset + age * .039 * petal.speed, 1);
          const x = lerp(-66, -21.5, across);
          const bend = Math.sin(across * 5.2 + age * .11);
          const spread = .65 + .55 * Math.sin(across * 9.3 + petal.phase);
          const z = -59.4 + bend * 3.5 + petal.spread * (2.0 + spread) + .48 * Math.sin(phase);
          const y = 12.2 + 1.30 * bend + .57 * Math.sin(phase) + petal.spread * 1.15;
          pose.position.set(x, y, z);
          const bank = .72 + .28 * Math.sin(across * 19 - age * .32);
          fade = river * smoothstep(across, 0, .13) * (1 - smoothstep(across, .87, 1)) * bank;
          size = .46;
        } else if (i < high + middle) {
          const group = groups[(i - high) % groups.length];
          const radius = .75 + 2.7 * petal.offset;
          const merge = i % 4 === 0 ? smoothstep(age, 10, 19) : 0;
          const x = group[0] + Math.cos(phase) * radius + age * .12 * petal.speed;
          const z = group[1] + Math.sin(phase * .76 + petal.phase) * radius * .68;
          const y = group[2] + Math.sin(phase * .78) * .9 + petal.spread;
          pose.position.set(x + merge * 2, lerp(y, 11.8, merge), lerp(z, -58, merge * .74));
          fade = eddies * (.8 + .2 * Math.sin(phase));
          size = .29;
        } else {
          const progress = euclideanModulo(petal.offset * .84 + Math.max(0, age - 6) * .05 * petal.speed, 1);
          const [start, end] = SPRING_OUTLET_RANGE;
          const z = lerp(SPRING_POOL.z - 2.5, end, progress);
          const channel = springOutlet(Math.max(start, z));
          const converge = smoothstep(z, SPRING_POOL.z + .6, start);
          const x = lerp(SPRING_POOL.x + petal.spread * 3.7, channel.x, converge) +
            petal.spread * channel.halfWidth * .36 * converge + Math.sin(phase) * .1;
          const surface = springWaterSample(x, z);
          pose.position.set(x, surface.height + .039, z);
          fade = drift * smoothstep(progress, 0, .13) * (1 - smoothstep(progress, .80, 1));
          size = .21;
        }
        if (i >= high + middle) pose.rotation.set(-Math.PI / 2, 0, phase * .23);
        else pose.rotation.set(Math.sin(phase) * 1.1, phase * .72, phase * .84);
        const clearance = smoothstep(pose.position.distanceToSquared(camera.position), .7, 3.3);
        pose.scale.setScalar(size * petal.size * fade * clearance);
        pose.updateMatrix();
        particles.setMatrixAt(i, pose.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;
    },
  };
}
