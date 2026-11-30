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
  return new THREE.ExtrudeGeometry(shape, { depth: .29, bevelSize: .105, bevelThickness: .09, bevelSegments: 2, steps: 1 });
}

export function cloudGeometry() {
  const puffs = [[0,0,0,.95,.56,.59],[-.6,-.02,0,.60,.47,.51],[.66,-.07,.1,.61,.43,.46],[.18,.33,-.11,.55,.48,.49],[-.29,.25,.21,.47,.39,.37],[.46,.13,.29,.40,.36,.36]];
  const parts = puffs.map(([x,y,z,sx,sy,sz]) => new THREE.SphereGeometry(1, 10, 6).scale(sx,sy,sz).translate(x,y,z));
  const cloud = mergeGeometries(parts);
  parts.forEach(part => part.dispose());
  return cloud;
}

function bowGeometry() {
  const parts = [-1, 1].map(side => new THREE.SphereGeometry(1, 9, 6)
    .scale(.73, .43, .26).rotateZ(side * .28).translate(side * .54, .08, 0));
  parts.push(new THREE.SphereGeometry(1, 12, 8).scale(.68,.48,.42));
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

function candySwirl() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const wave = Math.sin(TAU * (x / size * 5 + .90 * Math.sin(y / size * Math.PI)));
    const stripe = .36 + .64 * smoothstep(wave, -.16, .15);
    data.set([255 * stripe, 255 * stripe, 255 * stripe, 255], (y * size + x) * 4);
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function createRainbow() {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { strength: { value: 0 } },
    vertexShader: `varying vec2 arc;
      void main() { arc = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 arc;
      uniform float strength;
      void main() {
        float band = clamp((length(arc) - 21.5) / 4.5, 0.0, 1.0);
        vec3 hue = mix(vec3(.68,.48,1.0), vec3(.27,.86,.91), smoothstep(0.0,.46,band));
        hue = mix(hue, vec3(1.0,.89,.39), smoothstep(.42,.72,band));
        hue = mix(hue, vec3(1.0,.44,.52), smoothstep(.70,1.0,band));
        float edge = smoothstep(0.,.16,band) * (1.0-smoothstep(.85,1.,band));
        gl_FragColor = vec4(hue, edge * smoothstep(0.,5.,arc.y) * strength * .54);
        #include <colorspace_fragment>
      }`,
  });
  const rainbow = new THREE.Mesh(new THREE.RingGeometry(21.5,26,64,3,0,Math.PI), material);
  rainbow.visible = false;
  rainbow.name = "Sunshower rainbow";
  return rainbow;
}

export function createDreamWeather(scene, reduced, cloud, random = Math.random) {
  const capacity = reduced ? 52 : 79;
  const root = new THREE.Group();
  root.name = "Dream weather";
  scene.add(root);
  const basic = options => new THREE.MeshBasicMaterial(options);
  const satin = options => new THREE.MeshPhongMaterial({ shininess: 45, ...options });
  const star = starGeometry();
  const glossy = options => satin({ shininess: 105, specular: 0xffffff,
    color: 0xffffff, emissive: 0x553548, emissiveIntensity: .19, ...options });
  const variants = [
    [new THREE.IcosahedronGeometry(1, 1), glossy({ transparent: true, opacity: .84, depthWrite: false })],
    [star, glossy({})],
    [bowGeometry(), glossy({})],
    [new THREE.SphereGeometry(1, 16, 10).scale(1,.76,1), glossy({ transparent: true, opacity: .88, depthWrite: false })],
    [waterGeometry(), satin({ shininess: 140, transparent: true, opacity: .31, depthWrite: false,
      specular: 0xffffff, emissive: 0xbfe9ff, emissiveIntensity: .18 })],
    [cloud, new THREE.MeshLambertMaterial({ color: 0xfffbff, emissive: 0xc5cefa, emissiveIntensity: .31 })],
    [star, satin({ color: 0xffdf8b, emissive: 0xffba56, emissiveIntensity: .67, shininess: 62 })],
    [new THREE.SphereGeometry(1, 8, 6), basic({ color: 0xffe7a8, transparent: true, opacity: .30, depthWrite: false })],
    [new THREE.RingGeometry(.78, 1, 24).rotateX(-Math.PI / 2), basic({ color: 0xe9fdff, transparent: true, opacity: .70, depthWrite: false, side: THREE.DoubleSide })],
    [new THREE.IcosahedronGeometry(1, 0), basic({})],
    [new THREE.SphereGeometry(1, 18, 12), glossy({ map: candySwirl() })],
    [new THREE.SphereGeometry(1, 8, 6), basic({ color: 0xffffff, transparent: true, opacity: .79, depthWrite: false })],
  ];
  const meshes = variants.map(([geometry, material], index) => {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity * (index === 9 || index === 7 ? 4 : 1) + 36);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    root.add(mesh);
    return mesh;
  });
  const slots = Array.from({ length: capacity }, () => ({ active: false }));
  const pose = new THREE.Object3D();
  const color = new THREE.Color();
  const candy = [0xf05a78, 0xffd45a, 0xff9b55, 0xa77ae8, 0x55d9b1, 0x63bdeb];
  const rainbow = createRainbow();
  scene.add(rainbow);
  const landmark = new THREE.Vector3();
  let climate = 0;
  const water = [0xbaedff, 0xb2eaff, 0xe2cefa, 0xa9f5e2];
  let bag = [], last, kind, remaining, nextDrop;
  const between = (min, max) => min + (max - min) * random();

  function clear() {
    root.visible = false;
    rainbow.visible = false;
    for (const slot of slots) slot.active = false;
    for (const mesh of meshes) mesh.count = 0;
  }

  function choose(player) {
    if (!bag.length) {
      bag = [...TYPES];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.at(-1) === last) [bag[0], bag[3]] = [bag[3], bag[0]];
    }
    kind = last = bag.pop();
    remaining = 25;
    const x = Math.max(55, Math.min(141, player.x + (player.x > 110 ? -29 : 31)));
    const z = THREE.MathUtils.clamp(player.z - 29, -36, 27);
    landmark.set(x, dreamHeight(x,z), z);
    rainbow.position.set(Math.max(63, x), landmark.y + 2, z);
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
    const zone = random();
    const radius = zone < .51 ? between(3, 13) : zone < .80 ? between(13, 26) : between(26, 48);
    const x = player.x + Math.cos(angle) * radius;
    const z = player.z + Math.sin(angle) * radius;
    if (!dreamWalkable(x,z)) return;
    const variant = Math.floor(random() * 20);
    Object.assign(slot, { active: true, x, z, ground: dreamHeight(x,z), age: 0, phase: angle,
      top: between(9, 19) + radius * .13, fall: kind === "rain" ? between(2, 3.2) : between(3.1, 5.2),
      scale: kind === "cloud" ? between(.43, 1.54) : between(.22, .59), variant });
  }

  return {
    get kind() { return kind; },
    get strength() { return climate; },
    reset() { clear(); climate = 0; kind = undefined; remaining = between(8, 12); },
    stop() { clear(); climate = 0; kind = undefined; remaining = Infinity; },
    update(dt, player) {
      if (dt <= 0) return;
      remaining -= dt;
      if (!kind) {
        if (remaining > 0) return;
        choose(player);
      } else if (remaining <= 0) {
        clear(); climate = 0; kind = undefined; remaining = between(3, 5); return;
      }

      const age = 25 - remaining;
      climate = smoothstep(age, 0, 5) * smoothstep(remaining, 0, 5);
      nextDrop -= dt;
      if (remaining > 1.6) {
        const interval = (kind === "cloud" ? .26 : reduced ? .113 : .077) / (.18 + .82 * climate);
        for (let i = 0; i < 3 && nextDrop <= 0; i++) { spawn(player); nextDrop += interval; }
        nextDrop = Math.max(0, nextDrop);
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
        const candyType = [3,2,10,1,0][variant % 5];
        const candyColor = candy[variant % candy.length];
        if (kind === "cloud" && land < 3.6) {
          const rise = smoothstep(land, .65, 3.6);
          put(5, x, y + .3 + rise * 7, z, scale * fade * (1 - rise) * (1 + .065 * Math.sin(age * 2 + phase)), 0, phase + age * .16, .12 * Math.sin(age));
        } else if (land < 0) {
          const type = kind === "candy" ? candyType : kind === "rain" ? 4 : 6;
          const tint = type === 4 ? water[variant % water.length] : kind === "candy" ? candyColor : 0xffe0a3;
          const size = scale * fade * (kind === "stars" ? .89 + .11 * Math.sin(age * 3 + phase) : 1);
          put(type,x,y,z,size, kind === "rain" ? -.18 : age * .43, phase + age * .74,
            kind === "rain" ? .10 : age * .33,tint,kind === "rain" ? size * (1.17 + .12 * Math.sin(age * 4)) : size);
          if (kind === "rain") put(11,x - size * .24,y + size * .34,z + size * .54,size * .13,0,0,-.24,undefined,size * .33);
          if (kind === "stars" && variant % 3 === 0) {
            for (let j = 0; j < 3; j++) put(7,x - .05*j,y + scale * (1 + .95*j),z - j*.065,
              scale * (.23 - j * .061) * fade,0,0,0,undefined,scale * (.92 - j * .25) * fade);
          }
        } else if (kind === "candy" && land < .74) {
          const bounce = Math.abs(Math.sin(land * 8.5)) * .63 * (1 - land / .74);
          put(candyType,x,y + bounce,z,scale * fade,age * .43,phase,age * .33,candyColor);
        } else if (kind !== "cloud" && land < (kind === "candy" ? 1.38 : .66)) {
          const life = kind === "candy" ? (land - .74) / .64 : land / .66;
          if (kind === "rain") put(8,x,ground + .045,z,(.18 + life * .76) * fade * (1 - life),0,0,0);
          for (let i = 0; i < 3; i++) {
            const radial = phase + i * TAU / 3;
            put(9, x + Math.cos(radial) * life * .85, ground + .16 + .48 * Math.sin(Math.PI * life),
              z + Math.sin(radial) * life * .85, .10 * (1 - life) * fade, 0, 0, 0, kind === "rain" ? 0xc9f8ff : kind === "candy" ? candyColor : 0xffe796);
          }
        } else slot.active = false;
      }
      if (kind === "rain") {
        rainbow.visible = climate > .01;
        rainbow.material.uniforms.strength.value = climate;
        rainbow.rotation.y = Math.atan2(player.x - rainbow.position.x, player.z - rainbow.position.z);
      }
      if (kind === "cloud" && age >= 5 && age < 22) {
        const passage = (age - 5) / 17;
        const rise = smoothstep(passage, .60, 1);
        put(5, landmark.x + 7 * passage, landmark.y + 2.7 + 20 * (1 - smoothstep(passage, 0, .59)) + 20 * rise,
          landmark.z, 3.0 * climate * (1 + .055 * Math.sin(age * 1.8)), 0, age * .15, .12 * Math.sin(age));
      }
      if (kind === "stars" && age >= 5 && age < 21) {
        const fall = smoothstep(age, 5, 15);
        const x = landmark.x + 5 * fall, y = landmark.y + 4 + 21 * (1 - fall), z = landmark.z;
        const dissolve = smoothstep(age, 14, 16);
        if (dissolve < 1) {
          const size = (1.8 + fall * .6) * climate * (1 - dissolve);
          put(6,x,y,z,size,.16,age * .61,age * .16,0xffebaa);
          put(7,x,y + size * 1.35,z,size * .38,0,0,0,undefined,size * 2.2);
        }
        if (age >= 14) {
          const burst = smoothstep(age, 14, 21);
          const fade = smoothstep(age, 14, 15) * (1 - burst);
          for (let i = 0; i < 30; i++) {
            const turn = i * 2.399;
            const r = (1.7 + i % 7 * .65) * burst;
            put(i % 4 ? 9 : 6, x + r * Math.cos(turn), y + Math.sin(i * 3.1) * r + burst * 2,
              z + r * Math.sin(turn), (i % 4 ? .14 : .31) * fade, turn, age, i, 0xffdc80);
          }
        }
      }
      for (const mesh of meshes) {
        if (!mesh.count) continue;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}
