import * as THREE from "three";
import { terrainHeight } from "./map.js";
import { CHERRY_FORK_HEIGHT, SPRING_POOL, SPRING_REST_ROCK, SPRING_TREES, springWaterSample } from "./spring-layout.js";

const { smoothstep, lerp, euclideanModulo, clamp } = THREE.MathUtils;
export const SPRING_GUST = { rise: 7, ease: 12, end: 18, x: .985, z: .174 };

export function springGustStrength(age) {
  return smoothstep(age, 0, SPRING_GUST.rise) * (1 - smoothstep(age, SPRING_GUST.ease, SPRING_GUST.end));
}

// The integral of the same envelope makes the whole stream accelerate and coast to a stop.
function advection(age) {
  const integral = t => t * t * t * (1 - t * .5);
  const { rise, ease, end } = SPRING_GUST;
  if (age <= rise) return rise * integral(clamp(age / rise, 0, 1));
  if (age <= ease) return rise * .5 + age - rise;
  const t = clamp((age - ease) / (end - ease), 0, 1);
  return ease - rise * .5 + (end - ease) * (t - integral(t));
}

export function createSpringWindPetals(parent, geometry, material, random, reduced) {
  // Together with the unchanged falling pool this gives about 26 / 44 / 20 / 10 at peak.
  const capacity = reduced ? 145 : 238;
  const particles = new THREE.InstancedMesh(geometry, material, capacity);
  particles.name = "Spring wind · river, eddies and water";
  particles.userData.ignoreTouchOcclusion = true;
  particles.frustumCulled = false;
  particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  particles.visible = false;
  particles.count = 0;
  parent.add(particles);
  const pose = new THREE.Object3D(), color = new THREE.Color();
  const sight = new THREE.Vector3(), toPetal = new THREE.Vector3();
  const stone = SPRING_REST_ROCK;
  const stoneY = terrainHeight(stone.x, stone.z) + stone.height;
  const sourceTrees = SPRING_TREES.filter(tree => tree.x < stone.x - 3 && tree.x > stone.x - 23);
  const sources = sourceTrees.map(tree => ({ x: tree.x, z: tree.z, y: terrainHeight(tree.x, tree.z) + tree.size * (CHERRY_FORK_HEIGHT + .5) }));
  const seeds = Array.from({ length: capacity }, (_, i) => {
    particles.setColorAt(i, color.setHex([0xf5bfd4, 0xfbd7e3, 0xffe8ed, 0xfff2f4, 0xf1d0df][i % 5]));
    const kind = (i * 37 % 100) / 100;
    return {
      offset: random(), phase: random() * Math.PI * 2, spread: random() * 2 - 1,
      speed: .78 + random() * .44, size: .74 + random() * .58, spin: .85 + random() * 1.75,
      mode: kind < .60 ? "wave" : kind < .87 ? "eddy" : "pass",
      skims: i % 13 === 1, tree: i % 4 === 0 ? sources[i % sources.length] : undefined,
    };
  });
  let nextAt = 0;
  return {
    clear() {
      particles.visible = false;
      particles.count = nextAt = 0;
    },
    update(player, camera, time, wind) {
      const force = wind.strength;
      particles.visible = force > .003;
      if (!particles.visible) {
        particles.count = 0;
        return;
      }
      if (time < nextAt) return;
      nextAt = time + (reduced ? .046 : .034);
      const age = wind.age;
      const flow = advection(age);
      const visible = Math.ceil(capacity * force);
      particles.count = visible;
      sight.set(player.x, player.y + .85, player.z).sub(camera.position);
      const sightLength = sight.lengthSq();
      for (let i = 0; i < visible; i++) {
        const petal = seeds[i];
        const phase = petal.phase + flow * (.52 + petal.speed * .43);
        const fast = petal.mode === "pass";
        const swirling = petal.mode === "eddy";
        const speed = fast ? 6.1 : swirling ? 2.65 : 4.3;
        const length = fast ? 26 : swirling ? 20 : 32;
        const progress = euclideanModulo(petal.offset + flow * speed * petal.speed / length, 1);
        const along = (progress - .56) * length;
        const rise = smoothstep(progress, .11, .48);
        const release = smoothstep(progress, .49, .89);
        const wave = Math.sin(phase + along * .24) + .39 * Math.sin(phase * 1.71 - along * .45);
        let lateral = fast ? -2.15 + petal.spread * 3.1 : -3.6 + petal.spread * 6.8;
        let height = stoneY + (fast ? 1.6 : 2.8) + petal.spread * (fast ? .72 : 1.75);
        if (swirling) {
          const turn = petal.phase + progress * Math.PI * (2.3 + petal.speed * .6);
          const radius = (1 + petal.offset * 1.35) * rise * (1 - release * .85);
          lateral = -2.65 + petal.spread * 3.3 + Math.sin(turn) * radius;
          height = stoneY + .7 + rise * (2.7 + petal.offset) - release * 1.8 + Math.cos(turn) * radius * .42;
        } else {
          lateral += wave * (fast ? .54 : 1.26);
          height += wave * (fast ? .36 : .73);
        }
        const downwind = along + (swirling ? Math.cos(phase) * rise * (1 - release) : 0);
        const { x: wx, z: wz } = SPRING_GUST;
        let x = stone.x + downwind * wx - lateral * wz;
        let z = stone.z + downwind * wz + lateral * wx;
        if (petal.tree && !fast && !swirling && !petal.skims) {
          // Some groups start among the blossoms, then join the lower gust across the bank.
          const join = smoothstep(progress, 0, .66);
          x = lerp(petal.tree.x + (along + length * .56) * wx, x, join);
          z = lerp(petal.tree.z + petal.spread * 1.1 + (along + length * .56) * wz, z, join);
          height = lerp(petal.tree.y + petal.spread * .65, height, join);
        }
        if (petal.skims && !fast && !swirling) {
          x = SPRING_POOL.x + (progress - .5) * 11.5;
          z = SPRING_POOL.z + petal.spread * 4.4 + (x - SPRING_POOL.x) * wz + wave * .28;
          height = springWaterSample(x, z).height + .17 + .13 * (wave + 1.4);
        }
        pose.position.set(x, Math.max(terrainHeight(x, z) + .14, height), z);
        const spin = petal.phase + flow * petal.spin;
        pose.rotation.set(Math.sin(spin) * 1.23, spin * (fast ? 1.35 : .89), spin * .71 + wave * .35);
        toPetal.subVectors(pose.position, camera.position);
        const toward = sightLength ? toPetal.dot(sight) / sightLength : 0;
        const near = smoothstep(toPetal.lengthSq(), .72, 4.2);
        const faceClear = toward > 0 && toward < 1.14
          ? smoothstep(toPetal.addScaledVector(sight, -toward).lengthSq(), .22, .90) : 1;
        const slotFade = smoothstep(capacity * force - i, 0, 9);
        const edgeFade = smoothstep(progress, 0, .13) * (1 - smoothstep(progress, .82, 1));
        const size = fast ? .23 : swirling ? .27 : .30;
        pose.scale.setScalar(size * petal.size * slotFade * edgeFade * near * faceClear);
        pose.updateMatrix();
        particles.setMatrixAt(i, pose.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;
    },
  };
}
