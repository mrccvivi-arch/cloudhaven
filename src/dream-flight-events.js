import * as THREE from "three";
import { createSkyButterfly } from "./dream-life-models.js";
import { bubbleTexture } from "./summer-bubbles.js";
import { createWinterAurora } from "./winter-aurora.js";
import { createFeatherModel } from "./winter-feather.js";
import { createWhale } from "../previews/snow-whale/whale.js";
import { SUMMER } from "./summer-layout.js";
import { winterHeight } from "./winter-layout.js";

const ease = (value, from = 0, to = 1) => THREE.MathUtils.smoothstep(value, from, to);
const mix = THREE.MathUtils.lerp;
const durations = { bubbles: 7, whale: 12, aurora: 8, feathers: 8, planes: 11 };
const pools = { summer: ["bubbles", "planes"], winter: ["whale", "aurora", "feathers", "planes"] };

export function createFlightSchedule(summer, completions, random = Math.random) {
  const scripted = completions < 2;
  const representative = summer ? "bubbles" : "aurora";
  const pool = pools[summer ? "summer" : "winter"];
  let bag = [], last, next = scripted ? 5 : 8 + random() * 4;
  let butterflyAt = scripted ? 10.3 : random() < .30 ? 15 + random() * 18 : Infinity;
  return (time, busy) => {
    if (busy) return;
    if (time >= butterflyAt) {
      butterflyAt = Infinity;
      next = time + 8 + 15 + random() * 15;
      return "butterfly";
    }
    if (time < next) return;
    if (!bag.length) bag = pool.slice();
    const choices = bag.filter(name => name !== last);
    const name = scripted && !last ? representative : choices[Math.floor(random() * choices.length)] ?? bag[0];
    bag.splice(bag.indexOf(name), 1);
    last = name;
    const duration = scripted && next === 5 ? 5 : durations[name];
    next = time + duration + 15 + random() * 15;
    return { name, duration };
  };
}

export function sampleButterflyTransfer(age) {
  return {
    approach: ease(age, 0, 2.1),
    align: ease(age, 5.6, 7.45),
    transfer: ease(age, 5.65, 7.45),
    done: age >= 7.45,
  };
}

function butterflyModel(summer) {
  const { root, left, right } = createSkyButterfly();
  const pivot = new THREE.Group();
  root.rotation.y = Math.PI;
  root.scale.setScalar(1.37);
  pivot.add(root);
  const materials = new Map();
  let visibleOpacity = 0;
  root.traverse(child => {
    if (!child.isMesh) return;
    if (!materials.has(child.material)) {
      const material = child.material.clone();
      const wing = material.vertexColors;
      if (wing) material.color.setHex(summer ? 0xfff3f2 : 0xdbeaff);
      material.transparent = true;
      material.depthWrite = false;
      materials.set(child.material, [material, wing ? .83 : 1]);
    }
    child.material = materials.get(child.material)[0];
  });
  return {
    root: pivot,
    pose(time, opacity) {
      visibleOpacity = opacity;
      const glide = .44 + .56 * ease(Math.sin(time * .7), -.75, .55);
      for (const [side, half] of [[-1, left], [1, right]]) {
        for (let i = 0; i < half.children.length; i++) {
          half.children[i].rotation.z = side * (.14 + .51 * Math.sin(time * 4.15 - i * .29) * glide);
        }
      }
      root.position.y = .038 * Math.sin(time * 4.15);
      for (const [material, base] of materials.values()) material.opacity = opacity * base;
      pivot.visible = opacity > .002;
    },
    get opacity() { return visibleOpacity; },
    dispose() {
      for (const [material] of materials.values()) material.dispose();
      for (const wing of right.children) wing.geometry.dispose();
      // Antenna tubes belong to this instance; the body spheres are shared.
      for (const child of root.children) {
        if (child.geometry?.type === "TubeGeometry") child.geometry.dispose();
      }
      for (const material of materials.keys()) if (material.isMeshPhongMaterial) material.dispose();
    },
  };
}

export function createDreamFlightEvents(carrier, paperMesh, random = Math.random) {
  const world = new THREE.Group();
  world.name = "Dream flight encounters";
  const mount = new THREE.Group();
  carrier.add(mount);
  const light = new THREE.PointLight(0xadf6f4, 0, 12, 2);
  light.position.set(1.8, 2.9, -.8);
  mount.add(light);
  const localAurora = new THREE.Group();
  localAurora.scale.setScalar(.12);
  const drawAurora = createWinterAurora(localAurora);
  world.add(localAurora);
  const origin = new THREE.Vector3(), tangent = new THREE.Vector3(), cross = new THREE.Vector3();
  const tail = new THREE.Vector3(), local = new THREE.Vector3();
  const trailGeometry = new THREE.BufferGeometry();
  const trailPositions = new THREE.BufferAttribute(new Float32Array(12 * 3), 3);
  trailGeometry.setAttribute("position", trailPositions);
  const trailAlpha = new THREE.BufferAttribute(new Float32Array(12), 1);
  trailGeometry.setAttribute("fade", trailAlpha);
  const trailMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tint: { value: new THREE.Color() } },
    vertexShader: `
      attribute float fade;
      varying float alpha;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(37. / max(1., -view.z), 1., 4.);
        alpha = fade;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float alpha;
      void main() {
        float glow = 1. - smoothstep(.06, .5, length(gl_PointCoord - .5));
        gl_FragColor = vec4(tint, glow * alpha * .45);
        #include <colorspace_fragment>
      }`,
  });
  const trail = new THREE.Points(trailGeometry, trailMaterial);
  trail.frustumCulled = false;
  world.add(trail);
  const sparks = Array.from({ length: 12 }, () => ({ position: new THREE.Vector3(), age: 2 }));
  const dustMaterial = new THREE.MeshBasicMaterial({ color: 0xffedbf, transparent: true, depthWrite: false });
  const dustGeometry = new THREE.IcosahedronGeometry(.1, 0);
  const dust = new THREE.InstancedMesh(dustGeometry, dustMaterial, 14);
  dust.frustumCulled = false;
  dust.visible = false;
  mount.add(dust);
  const dummy = new THREE.Object3D();
  const assets = new Map();
  let schedule, current, butterfly, mounted, transfer, summer, clock, trailTime, trailIndex, cancelled, wakeOpacity;

  function getAssets(name) {
    if (assets.has(name)) return assets.get(name);
    const group = new THREE.Group();
    const count = name === "bubbles" ? 21 : name === "feathers" ? 28 : 4;
    if (name === "whale") {
      const whale = createWhale(random, { underside: true, pearlIce: true });
      whale.light(1);
      group.add(whale.group);
      const result = { group, whale };
      assets.set(name, result);
      return result;
    }
    const feather = name === "feathers" ? createFeatherModel() : undefined;
    const texture = name === "bubbles" ? bubbleTexture() : undefined;
    const bubbleMaterial = texture && new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
    const items = Array.from({ length: count }, (_, i) => {
      let node;
      if (name === "planes") {
        const material = paperMesh.material.clone();
        material.color.setHex([0xfff6db, 0xffc9df, 0xbce0ff, 0xffe4a7][i]);
        material.transparent = true;
        material.depthWrite = false;
        node = new THREE.Mesh(paperMesh.geometry, material);
      } else {
        node = feather ? feather.clone() : new THREE.Sprite(bubbleMaterial.clone());
      }
      group.add(node);
      return { node, base: new THREE.Vector3(), scale: .45 + random() * .65, start: 0, pop: -1 };
    });
    const result = { group, items };
    assets.set(name, result);
    return result;
  }

  function clearOrdinary() {
    current?.group?.removeFromParent();
    drawAurora(0, 0);
    light.intensity = 0;
    current = undefined;
  }

  function startEvent(event, samplePath) {
    if (event === "butterfly") {
      butterfly = butterflyModel(summer);
      mount.add(butterfly.root);
      current = { name: event, started: clock };
      return;
    }
    const { name, duration } = event;
    current = { ...event, started: clock };
    if (name === "aurora") {
      samplePath(duration * .49, origin, tangent);
      localAurora.position.copy(origin).addScaledVector(tangent, -16);
      localAurora.position.y -= 8.3;
      localAurora.rotation.y = Math.atan2(-tangent.x, -tangent.z);
      return;
    }
    const pack = getAssets(name);
    Object.assign(current, pack);
    world.add(pack.group);
    if (name !== "bubbles" && name !== "feathers") return;
    pack.items.forEach((item, i) => {
      item.start = .7 + (i / pack.items.length) * (duration - 1.1);
      item.pop = -1;
      samplePath(item.start, origin, tangent);
      cross.set(-tangent.z, 0, tangent.x).normalize();
      const lateral = i % 5 === 0 ? (i % 2 ? -1 : 1) * 2.45 : (random() - .5) * 18;
      const height = name === "feathers" ? 1.4 + random() * 5 : (random() - .5) * 7;
      item.base.copy(origin).addScaledVector(cross, lateral);
      item.base.y += height;
    });
  }

  function updateOrdinary(age) {
    const { name, duration, group, items, whale } = current;
    const envelope = ease(age, 0, .75) * (1 - ease(age, duration - 1.1, duration));
    if (age >= duration) { clearOrdinary(); return; }
    if (name === "aurora") {
      drawAurora(age + 31, envelope * .85);
      light.intensity = envelope * 13;
    } else if (name === "whale") {
      local.set(20 + 15 * (1 - ease(age, 0, 2.1)), 4 + 16 * ease(age, duration - 2, duration), -11 - 12 * ease(age, duration - 2, duration));
      group.position.copy(local.applyQuaternion(carrier.quaternion).add(carrier.position));
      group.position.y = Math.max(group.position.y, winterHeight(group.position.x, group.position.z) + 9);
      group.quaternion.copy(carrier.quaternion);
      whale.group.rotation.y = -Math.PI / 2;
      whale.reveal(envelope);
      whale.swim(age);
    } else if (name === "planes") {
      group.position.copy(carrier.position);
      group.quaternion.copy(carrier.quaternion);
      items.forEach(({ node, scale }, i) => {
        const side = i % 2 ? 1 : -1;
        const spread = 1 + (1 - ease(age, 0, 2.2)) + 1.65 * ease(age, duration - 2.6, duration);
        node.position.set(side * (6.5 + i * 1.55) * spread, 2 + i * .7 + Math.sin(age * 1.4 + i) * .85,
          -8 - i * 2.8 + Math.cos(age * 1.2 + i) * 1.55);
        node.rotation.set(.1 * Math.cos(age + i), .08 * side, .2 * Math.sin(age * 1.15 + i));
        node.scale.setScalar(.4 + scale * .3);
        node.material.opacity = envelope;
      });
    } else {
      items.forEach(({ node, scale, base, start, pop }, i) => {
        const near = age - start;
        node.position.copy(base);
        node.position.y += (name === "bubbles" ? .41 : -.72) * near + .25 * Math.sin(age * 2 + i);
        if (name === "bubbles") {
          if (pop < 0 && i % 5 === 0 && Math.abs(near) < .23 && node.position.distanceTo(carrier.position) < 3.6) items[i].pop = age;
          const burst = items[i].pop < 0 ? 0 : ease(age - items[i].pop, 0, .37);
          node.scale.setScalar(scale * (1 + burst * .62));
          node.material.opacity = envelope * (1 - burst) * .82;
        } else {
          node.rotation.set(age * .59 + i, age * .46 + i * .25, .45 * Math.sin(age * 1.4 + i));
          node.scale.setScalar(scale * ease(envelope));
        }
      });
    }
  }

  function updateTrail(dt) {
    trailTime += dt;
    if (trailTime >= .105) {
      trailTime %= .105;
      const spark = sparks[trailIndex++ % sparks.length];
      tail.set((trailIndex % 2 ? -.52 : .52), -.12, 2.20);
      spark.position.copy(tail.applyQuaternion(carrier.quaternion).add(carrier.position));
      spark.age = 0;
    }
    let count = 0;
    for (const spark of sparks) {
      spark.age += dt;
      if (spark.age > .8) continue;
      trailPositions.setXYZ(count, spark.position.x, spark.position.y + spark.age * .17, spark.position.z);
      trailAlpha.setX(count++, (1 - spark.age / .8) ** 2);
    }
    trailGeometry.setDrawRange(0, count);
    trailPositions.needsUpdate = trailAlpha.needsUpdate = true;
  }

  function butterflyPose(age) {
    const { approach, align, transfer: blend, done } = sampleButterflyTransfer(age);
    transfer = blend;
    butterfly.root.position.set(mix(-mix(25, 9.8, approach), 0, align),
      mix(mix(5, .9, approach), -.14, align), mix(-mix(34, 8, approach), 0, align));
    butterfly.root.rotation.set(.08 * (1 - align), -.13 * (1 - align), .10 * (1 - align));
    butterfly.pose(clock, ease(age, 0, 1.1));
    const sparkle = ease(age, 5.4, 6) * (1 - ease(age, 7.3, 7.8));
    dust.visible = sparkle > .001;
    if (dust.visible) {
      dustMaterial.opacity = sparkle * .7;
      for (let i = 0; i < dust.count; i++) {
        const angle = i * 2.399;
        const radius = (.65 + i % 4 * .32) * (1 + align * .66);
        dummy.position.set(Math.cos(angle) * radius, .08 + Math.sin(i * 2) * .28, Math.sin(angle) * radius + align * 2.2);
        dummy.scale.setScalar(.36 + i % 4 * .19);
        dummy.updateMatrix();
        dust.setMatrixAt(i, dummy.matrix);
      }
      dust.instanceMatrix.needsUpdate = true;
    }
    if (done) { mounted = true; current = undefined; }
    return done;
  }

  return {
    start(scene, layer, completions) {
      summer = layer === SUMMER;
      schedule = createFlightSchedule(summer, completions, random);
      clock = trailIndex = trailTime = transfer = 0;
      mounted = cancelled = false;
      trailMaterial.uniforms.tint.value.setHex(summer ? 0xffecdc : 0xceebff);
      for (const spark of sparks) spark.age = 2;
      trailGeometry.setDrawRange(0, 0);
      scene.add(world);
    },
    update(dt, samplePath) {
      if (cancelled) return false;
      clock += dt;
      updateTrail(dt);
      const event = schedule(clock, Boolean(current));
      if (event) startEvent(event, samplePath);
      if (current?.name === "butterfly") return butterflyPose(clock - current.started);
      if (current) updateOrdinary(clock - current.started);
      if (mounted) butterfly.pose(clock, 1);
      dust.visible = false;
      return false;
    },
    suspend() {
      if (!cancelled) wakeOpacity = butterfly?.opacity ?? 0;
      cancelled = true;
      clearOrdinary();
      world.removeFromParent();
      dust.visible = false;
    },
    present(opacity) {
      if (cancelled && butterfly) butterfly.pose(clock, opacity * wakeOpacity);
      paperMesh.material.emissiveIntensity = .20 + (mounted || cancelled ? 0 : 1.1 * Math.sin(transfer * Math.PI));
      paperMesh.visible = transfer < .999;
      return opacity * (1 - transfer);
    },
    get seatLift() { return transfer * .08; },
    stop() {
      this.suspend();
      if (butterfly) {
        butterfly.root.removeFromParent();
        butterfly.dispose();
        butterfly = undefined;
      }
      transfer = 0;
      paperMesh.visible = true;
    },
  };
}
