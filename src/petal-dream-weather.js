import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { dreamHeight, dreamWalkable } from "./petal-dream-layout.js";

const TYPES = ["candy", "rain", "cloud", "stars"];
const TAU = 2 * Math.PI;
const { smoothstep } = THREE.MathUtils;

function starGeometry() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 ? .50 : 1;
    shape[i ? "lineTo" : "moveTo"](Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: .17, bevelSize: .07, bevelThickness: .06, bevelSegments: 1, steps: 1 });
}

export function cloudGeometry() {
  const puffs = [[0,0,0,.95,.56,.59],[-.6,-.02,0,.60,.47,.51],[.66,-.07,.1,.61,.43,.46],[.18,.33,-.11,.55,.48,.49]];
  const parts = puffs.map(([x,y,z,sx,sy,sz]) => new THREE.SphereGeometry(1, 10, 6).scale(sx,sy,sz).translate(x,y,z));
  const cloud = mergeGeometries(parts);
  parts.forEach(part => part.dispose());
  return cloud;
}

function bowGeometry() {
  const parts = [-1, 1].map(side => new THREE.SphereGeometry(1, 9, 6)
    .scale(.73, .43, .26).rotateZ(side * .28).translate(side * .54, .08, 0));
  parts.push(new THREE.SphereGeometry(.30, 9, 6));
  const bow = mergeGeometries(parts);
  parts.forEach(part => part.dispose());
  return bow;
}

function waterGeometry() {
  const drop = new THREE.SphereGeometry(1, 12, 9);
  const p = drop.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const taper = 1 - .57 * Math.max(0, y);
    p.setXYZ(i, p.getX(i) * taper, y * (y > 0 ? 1.32 : .75), p.getZ(i) * taper);
  }
  drop.computeVertexNormals();
  return drop;
}

export function createDreamWeather(scene, reduced, cloud, random = Math.random) {
  const capacity = reduced ? 22 : 34;
  const root = new THREE.Group();
  root.name = "Dream weather";
  scene.add(root);
  const basic = options => new THREE.MeshBasicMaterial(options);
  const satin = options => new THREE.MeshPhongMaterial({ shininess: 45, ...options });
  const star = starGeometry();
  const variants = [
    [new THREE.IcosahedronGeometry(1, 0), satin({ transparent: true, opacity: .74, depthWrite: false })],
    [star, satin({ color: 0xffdc8e })],
    [bowGeometry(), satin({ color: 0xf5a9c4 })],
    [new THREE.SphereGeometry(1, 10, 7), satin({})],
    [waterGeometry(), satin({ transparent: true, opacity: .59, depthWrite: false, specular: 0xffffff, emissive: 0x376b85 })],
    [cloud, basic({ color: 0xfffafa, transparent: true, opacity: .88, depthWrite: false })],
    [star, basic({ color: 0xffdd8c })],
    [new THREE.SphereGeometry(1, 6, 4), basic({ color: 0xffe7a8, transparent: true, opacity: .53, depthWrite: false })],
    [new THREE.RingGeometry(.75, 1, 16).rotateX(-Math.PI / 2), basic({ color: 0xdbfaff, transparent: true, opacity: .58, depthWrite: false, side: THREE.DoubleSide })],
    [new THREE.IcosahedronGeometry(1, 0), basic({})],
  ];
  const meshes = variants.map(([geometry, material]) => {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity * (material === variants[9][1] ? 3 : 1));
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    root.add(mesh);
    return mesh;
  });
  const slots = Array.from({ length: capacity }, () => ({ active: false }));
  const pose = new THREE.Object3D();
  const color = new THREE.Color();
  const candy = [0xf3b3cf, 0xffe4a6, 0xa9deef, 0xd8c0f4];
  const water = [0xbaedff, 0xb2eaff, 0xe2cefa, 0xa9f5e2];
  let bag = [], last, kind, remaining, nextDrop;
  const between = (min, max) => min + (max - min) * random();

  function clear() {
    root.visible = false;
    for (const slot of slots) slot.active = false;
    for (const mesh of meshes) mesh.count = 0;
  }

  function choose() {
    if (!bag.length) {
      bag = [...TYPES];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.at(-1) === last) [bag[0], bag[3]] = [bag[3], bag[0]];
    }
    kind = last = bag.pop();
    remaining = between(15, 25);
    nextDrop = 0;
    root.visible = true;
  }

  function put(index, x, y, z, scale, pitch, yaw, roll, tint, height = scale) {
    const mesh = meshes[index];
    pose.position.set(x,y,z);
    pose.rotation.set(pitch,yaw,roll);
    pose.scale.set(scale,height,scale);
    pose.updateMatrix();
    mesh.setMatrixAt(mesh.count, pose.matrix);
    if (tint !== undefined) mesh.setColorAt(mesh.count, color.setHex(tint));
    mesh.count++;
  }

  function spawn(player) {
    const slot = slots.find(s => !s.active);
    if (!slot) return;
    const angle = between(0, TAU);
    const radius = random() < .72 ? between(3, 12) : between(13, 29);
    const x = player.x + Math.cos(angle) * radius;
    const z = player.z + Math.sin(angle) * radius;
    if (!dreamWalkable(x,z)) return;
    const variant = Math.floor(random() * 4);
    Object.assign(slot, { active: true, x, z, ground: dreamHeight(x,z), age: 0, phase: angle,
      top: between(6, 12), fall: kind === "rain" ? between(2, 3.2) : between(3.1, 5.2),
      scale: kind === "cloud" ? between(.50, 1.10) : between(.20, .52), variant });
  }

  return {
    get kind() { return kind; },
    reset() { clear(); kind = undefined; remaining = between(20, 35); },
    stop() { clear(); kind = undefined; remaining = Infinity; },
    update(dt, player) {
      if (dt <= 0) return;
      remaining -= dt;
      if (!kind) {
        if (remaining > 0) return;
        choose();
      } else if (remaining <= 0) {
        clear(); kind = undefined; remaining = between(45, 90); return;
      }

      nextDrop -= dt;
      if (nextDrop <= 0 && remaining > 2) {
        spawn(player);
        nextDrop = kind === "cloud" ? .64 : reduced ? .28 : .19;
      }
      for (const mesh of meshes) mesh.count = 0;
      for (const slot of slots) {
        if (!slot.active) continue;
        slot.age += dt;
        const { ground, age, scale, fall, phase, variant, top } = slot;
        const land = age - fall;
        const fade = smoothstep(age, 0, .4) * smoothstep(remaining, 0, 1.45);
        const x = slot.x + .6 * Math.sin(age * .7 + phase);
        const z = slot.z + .28 * age;
        const y = ground + .16 + top * Math.max(0, 1 - age / fall);
        if (kind === "cloud" && land < 3.6) {
          const rise = smoothstep(land, .65, 3.6);
          put(5, x, y + .3 + rise * 7, z, scale * fade * (1 - rise), 0, phase + age * .16, .12 * Math.sin(age));
        } else if (land < 0) {
          const type = kind === "candy" ? variant : kind === "rain" ? 4 : 6;
          const tint = type === 4 ? water[variant] : type === 0 || type === 3 ? candy[variant] : undefined;
          put(type,x,y,z,scale * fade, kind === "rain" ? -.18 : age * .43, phase + age * .74, age * .33,tint);
          if (kind === "stars" && variant < 2) put(7,x,y + .44,z,scale * .25 * fade,0,0,0,undefined,scale * 1.9 * fade);
        } else if (kind === "candy" && land < .74) {
          const bounce = Math.abs(Math.sin(land * 8.5)) * .63 * (1 - land / .74);
          put(variant,x,y + bounce,z,scale * fade,age * .43,phase,age * .33,candy[variant]);
        } else if (kind !== "cloud" && land < (kind === "candy" ? 1.38 : .66)) {
          const life = kind === "candy" ? (land - .74) / .64 : land / .66;
          if (kind === "rain") put(8,x,ground + .045,z,(.18 + life * .76) * fade * (1 - life),0,0,0);
          for (let i = 0; i < 3; i++) {
            const radial = phase + i * TAU / 3;
            put(9, x + Math.cos(radial) * life * .85, ground + .16 + .48 * Math.sin(Math.PI * life),
              z + Math.sin(radial) * life * .85, .10 * (1 - life) * fade, 0, 0, 0, kind === "rain" ? 0xc9f8ff : 0xffe796);
          }
        } else slot.active = false;
      }
      for (const mesh of meshes) {
        if (!mesh.count) continue;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}
