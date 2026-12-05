import { WINTER } from "./winter-layout.js";
import { createWinterGate } from "./winter-gate.js";
import { createWinterWorld } from "./winter-world.js";
import { SUMMER } from "./summer-layout.js";
import { createForestRainbow, createSummerIsland } from "./summer-island.js";
import { addTutorialGlow } from "./object-touch.js";
import { FOREST_CREEK_LEVEL, SPRING_RIVER_COLUMNS, forestCreekX, forestCreekHalfWidth, springGrassBlend, springLightBlend, springPathBlend } from "./spring-layout.js";
import { createSpringGrove } from "./spring-grove.js";
import * as THREE from "three";
import { BORDER_ROCKS, BRIDGE_RAMPS, SPRING_TERRAIN_PATCH, springTerrainVertex, DAILY_WORLD, FOREST_BRIDGE_TRAILS, FOREST_DECOR, GROVE_PATH, GROUND_DECKS, LEGACY_FOREST_TRAILS_VISIBLE, PLATFORMS, ROCK_SCALE, ROUTE, SKY_TREES, TREES, creekZ, railPositions, rampHeight, rawHeight, seeded, terrainHeight } from "./map.js";
import { createGinkgo } from "./ginkgo.js";
import { createPianoModel } from "./piano-model.js";
import { createCloudHabitat } from "./cloud-house.js";
import { lookoutCloud } from "./lookout-cloud.js";
import { createLookout } from "./lookout.js";
import { gateOpenings } from "./sky-gate.js";
import { createConstructionModels } from "./construction-models.js";
import { createMaterialModels } from "./material-models.js";
import { part } from "./models.js";
import { trail } from "./summer-geometry.js";

import { createEnergyAltar } from "./energy-altar.js";
import { LEGACY_ALTAR } from "./energy-altar-layout.js";
import { moonlightMask } from "./moonlight.js";
import { retreatEffects } from "./moon-retreat-effects.js";
import { RETREAT_SEAM_X, retreatPoint, RETREAT_TREES } from "./moon-retreat-layout.js";
import { createRetreatTerrain } from "./moon-retreat-terrain.js";

const wood = 0x916344;
const plank = 0xbd8e61;
const soil = 0x907458;
const grass = 0x83ae70;
const cream = 0xffdfaa;
const stone = 0x9ba7a0;

function batch(parent) {
  parent.updateMatrixWorld(true);
  const groups = new Map();
  parent.traverse((mesh) => {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.material.transparent) return;
    const key = mesh.geometry.uuid + mesh.material.uuid;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(mesh);
  });
  for (const meshes of groups.values()) {
    if (meshes.length < 2) continue;
    const { geometry, material } = meshes[0];
    const instances = new THREE.InstancedMesh(geometry, material, meshes.length);
    meshes.forEach((mesh, index) => {
      instances.setMatrixAt(index, mesh.matrixWorld);
      mesh.removeFromParent();
    });
    instances.instanceMatrix.needsUpdate = true;
    parent.add(instances);
  }
}

const canopyColors = [
  [0x4e815e, 0x64966b, 0x4e855c, 0x7eaa63],
  [0x668e61, 0x93b777, 0x54883e, 0x8fba5a],
  [0x54877d, 0x75a89b, 0x4c8475, 0x77a98c],
  [0x7d9e59, 0xa0bd74, 0x628d46, 0xa0b963],
];

function tree(parent, x, z, size, style, y = terrainHeight(x, z), forestMaterials) {
  const [low, high] = canopyColors[style];
  function foliage(shape, tint, ...transform) {
    const piece = part(parent, shape, tint, ...transform);
    if (forestMaterials) piece.material = forestMaterials.get(tint).material;
    return piece;
  }
  part(parent, "log", wood, x, y + 1.14 * size, z, .24 * size, 2.4 * size, .24 * size);
  if (style % 2) {
    foliage("rock", low, x, y + 2.62 * size, z, 1.16 * size, 1.35 * size, 1.09 * size);
    foliage("rock", high, x + .43 * size, y + 3.23 * size, z, .85 * size, 1.02 * size, .82 * size);
  } else {
    for (let i = 0; i < 3; i++) {
      const radius = size * (1.45 - i * .32);
      foliage("cone", i === 2 ? high : low, x, y + size * (2.36 + i * .75), z, radius, size * 1.9, radius).rotation.y = i * .42;
    }
  }
}

function flower(parent, x, bloomY, z, color, scale = 1) {
  part(parent, "log", 0x608858, x, bloomY - .17 * scale, z, .035 * scale, .45 * scale, .035 * scale);
  return part(parent, "rock", color, x, bloomY, z, .125 * scale, .087 * scale, .126 * scale);
}

function retreatGarden(parent) {
  const petals = new THREE.MeshLambertMaterial({
    color: 0xfff5e4, emissive: 0xffe0b4, emissiveIntensity: 0, flatShading: true,
  });
  if (retreatEffects.moonFlowers) {
    for (const [x, z, count] of [[-8.5, -1.25, 3], [-6.3, -4.8, 3], [16.1, -4.8, 4], [20.5, -.15, 3]]) {
      for (let i = 0; i < count; i++) {
        const angle = i * 2.399 + x;
        const spread = .18 + i * .16;
        const point = retreatPoint(x + Math.cos(angle) * spread, z + Math.sin(angle) * spread);
        const scale = .75 + (i % 3) * .14;
        const bloom = flower(parent, point.x, terrainHeight(point.x, point.z) + .24 * scale, point.z, 0xfff5e4, scale);
        bloom.material = petals;
      }
    }
  }

  if (!retreatEffects.woodlandStars) return (night) => { petals.emissiveIntensity = night * .35; };
  const sites = [0, 1, 3, 5, 7, 9, 10, 11, 12, 13].map((tree, i) => {
    const { x, z } = RETREAT_TREES[tree];
    const px = x + (i % 2 ? -.9 : 1.13), pz = z + (i % 2 ? -1.05 : .82);
    return { x: px, y: terrainHeight(px, pz) + .62 + (i % 4) * .49, z: pz };
  });
  const map = new THREE.DataTexture(moonlightMask("glow"), 64, 64);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const positions = new THREE.Float32BufferAttribute(new Float32Array(sites.length * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.Float32BufferAttribute(new Float32Array(sites.length * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry().setAttribute("position", positions).setAttribute("color", colors);
  const stars = new THREE.Points(geometry, new THREE.PointsMaterial({
    map, size: .38, transparent: true, depthWrite: false, vertexColors: true, toneMapped: false,
    blending: THREE.AdditiveBlending,
  }));
  stars.name = "Retreat woodland stars";
  stars.frustumCulled = false;
  stars.visible = false;
  stars.raycast = () => {};
  parent.add(stars);
  const gold = new THREE.Color(0xffd994), cream = new THREE.Color(0xfff6e7);
  return (night, seconds = 0) => {
    petals.emissiveIntensity = night * .35;
    const opacity = THREE.MathUtils.smoothstep(night, .28, .90);
    stars.visible = opacity > .01;
    if (!stars.visible) return;
    for (const [i, { x, y, z }] of sites.entries()) {
      const drift = seconds * (.28 + i * .016) + i * 2.399;
      const fade = .16 + .84 * (.5 + .5 * Math.sin(seconds * (.51 + i * .03) + i * 1.72)) ** 2;
      const color = i % 3 ? gold : cream;
      positions.setXYZ(i, x + .32 * Math.sin(drift), y + .26 * Math.cos(drift * .87), z + .29 * Math.cos(drift));
      colors.setXYZW(i, color.r, color.g, color.b, opacity * fade);
    }
    positions.needsUpdate = colors.needsUpdate = true;
  };
}

function flowers(parent, x, y, z, palette = [0xf2b086, 0xffdc87, 0xf1e9bb]) {
  for (let i = 0; i < 5; i++) {
    const px = x + Math.cos(i * 2.399) * .74;
    const pz = z + Math.sin(i * 2.399) * .74;
    flower(parent, px, y + .22 + (i % 3) * .085, pz, palette[i % palette.length]);
  }
}

function arch(parent, x, y, z, palette) {
  for (const offset of [-1.65, 1.65]) {
    part(parent, "box", wood, x + offset, y + 1.8, z, .34, 3.6, .42);
    part(parent, "rock", palette, x + offset, y + 3.65, z, .35, .39, .35);
  }
  part(parent, "box", plank, x, y + 3.47, z, 3.75, .3, .45);
  part(parent, "ring", palette, x, y + 3.46, z + .25, .55, .55, .36);
}

function createGateMist(parent, { x, y, z, halfWidth, height }) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 openingUv;
      void main() {
        openingUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      varying vec2 openingUv;
      void main() {
        vec2 p = openingUv;
        vec2 edge = smoothstep(vec2(0.0), vec2(0.23), min(p, 1.0 - p));
        float drift = sin(p.y * 17.0 - time + sin(p.x * 6.0 + time * 0.6));
        float wisps = sin(p.x * 10.0 + p.y * 9.0 - time * 0.75 + drift);
        float opacity = edge.x * edge.y * (0.027 + 0.081 * smoothstep(-0.45, 0.95, wisps));
        gl_FragColor = vec4(0.96, 0.92, 1.0, opacity);
      }
    `,
  });
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(halfWidth * 2, height), material);
  mist.position.set(x, y + height / 2, z);
  parent.add(mist);
  return (time) => { material.uniforms.time.value = time * .001; };
}

function deck(parent, platform, rail = false) {
  const { x, y, z, w, d } = platform;
  const count = Math.ceil(d / .55);
  for (let i = 0; i < count; i++) {
    const depth = d / count;
    part(parent, "box", i % 3 === 0 ? 0xcea376 : plank,
      x, y - .095, z - d / 2 + depth * (i + .5), w, .19, depth * .96);
  }
  if (rail) {
    for (const rail of railPositions(platform)) {
      part(parent, "box", wood, rail.x, y + .68, z, .12, .12, d);
      for (const pos of [-.43, -.12, .19, .43]) {
        part(parent, "box", wood, rail.x, y + .36, z + pos * d, .16, .74, .16);
      }
    }
  }
}

function drawBridgeRamp(parent, { xs, heights, y, bridgeZ, landZ }, surfaceColor) {
  const surface = [];
  const sides = [];
  for (let i = 0; i < xs.length - 1; i++) {
    const a = [xs[i], y, bridgeZ], b = [xs[i + 1], y, bridgeZ];
    const c = [xs[i], heights[i], landZ], d = [xs[i + 1], heights[i + 1], landZ];
    surface.push(...a, ...b, ...c, ...b, ...d, ...c);
  }
  for (const index of [0, xs.length - 1]) {
    const x = xs[index];
    const high = [x, y, bridgeZ];
    const low = [x, heights[index], landZ];
    // Extend the skirt into the irregular bank so the approach looks supported.
    const footer = [x, terrainHeight(x, bridgeZ) - .08, bridgeZ];
    const toe = [x, heights[index] - .08, landZ];
    sides.push(...high, ...footer, ...low, ...footer, ...toe, ...low);
  }
  for (const [positions, color] of [[surface, surfaceColor], [sides, soil]]) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    parent.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({
      color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    })));
  }
}

function forestFloor() {
  const positions = [], indices = [];
  const { left, right, back, front } = SPRING_TERRAIN_PATCH;
  function grid(xMin, zMin, xMax, zMax, step, skipPatch, height) {
    const offset = positions.length / 3, stride = (xMax - xMin) / step + 1;
    for (let z = zMin; z <= zMax; z += step) {
      for (let x = xMin; x <= xMax; x += step) positions.push(x, height(x, z), z);
    }
    for (let z = zMin; z < zMax; z += step) {
      for (let x = xMin; x < xMax; x += step) {
        if (skipPatch && x >= left && x < right && z >= back && z < front) continue;
        const a = offset + (z - zMin) / step * stride + (x - xMin) / step;
        const b = a + stride;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  grid(-80, -80, 80, 80, 2, true, rawHeight);
  grid(left, back, right, front, 1, false, springTerrainVertex);
  // Continue the forest's east edge under the ginkgo ridge, short of the retreat cliffs.
  // The skirt is scenery outside WORLD_LIMIT; the walkable boundary stays on solid ground.
  grid(80, 18, 98, 38, 2, false, rawHeight);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry;
}

function addForestCreek(parent) {
  const positions = [], colors = [], indices = [];
  const deep = new THREE.Color(0x77b8bc), shallow = new THREE.Color(0xa3cdb4), tint = new THREE.Color();
  const sides = [-1, -.63, 0, .63, 1];
  for (let i = 0; i <= 192; i++) {
    const x = forestCreekX(i);
    const springReach = Math.max(0, 1 - Math.abs(x + 39) / 19);
    for (const side of sides) {
      positions.push(x, FOREST_CREEK_LEVEL, creekZ(x) + side * forestCreekHalfWidth(x));
      tint.copy(deep).lerp(shallow, springReach * Math.abs(side) ** 2 * .8);
      colors.push(tint.r, tint.g, tint.b);
    }
    if (i === 0 || (i > SPRING_RIVER_COLUMNS[0] && i <= SPRING_RIVER_COLUMNS[1])) continue;
    const a = i * sides.length;
    for (let side = 0; side < sides.length - 1; side++) {
      const b = a + side, c = b - sides.length;
      indices.push(c, c + 1, b, c + 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const creek = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
  creek.name = "Forest creek";
  creek.userData.ignoreTouchOcclusion = true;
  parent.add(creek);
}

function createGround(parent) {
  const ground = forestFloor();
  const p = ground.attributes.position;
  const nightColors = new Float32Array(p.count * 3);
  const dayColors = new Float32Array(p.count * 3);
  const color = new THREE.Color();
  const meadow = new THREE.Color(0xb3d68e);
  const deepGrass = new THREE.Color(0x9ec782);
  const sunlitGrass = new THREE.Color(0xc5de99);
  const springSun = new THREE.Color(0xe8e9a5);
  const springGrass = new THREE.Color(0xb7dc91);
  const springTrail = new THREE.Color(0xbab88b);
  const springTrailNight = new THREE.Color(0x7a8468);
  const springNight = new THREE.Color(0x5b805d);
  const canopyShadows = TREES.map(({ x, z, size }) => ({ x, z: z + size * .8, radius: size * 2.25 }));

  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    color.setHSL(.25 + .015 * Math.sin(x * .1 + z * .06), .26, .46 + .07 * Math.sin(z * .115) * Math.cos(x * .05));
    const spring = springGrassBlend(x, z);
    const trail = spring ? .55 * springPathBlend(x, z) : 0;
    color.lerp(springNight, spring * .72).lerp(springTrailNight, trail * .28);
    color.toArray(nightColors, i * 3);
    const variation = .5 + .22 * Math.sin(x * .107 + z * .14) + .21 * Math.cos(x * .19 - z * .078);
    const sunlight = THREE.MathUtils.smoothstep(Math.sin(x * .163 + z * .11) * Math.cos(z * .138), .65, .97);
    let shade = 0;
    for (const shadow of canopyShadows) {
      const dz = (z - shadow.z) * .75;
      const dx = x - shadow.x;
      if (Math.abs(dx) >= shadow.radius || Math.abs(dz) >= shadow.radius) continue;
      shade = Math.max(shade, 1 - THREE.MathUtils.smoothstep(Math.hypot(dx, dz) / shadow.radius, 0, 1));
    }
    color.copy(deepGrass).lerp(meadow, variation)
      .lerp(sunlitGrass, sunlight * .65 * (1 - shade)).multiplyScalar(1 - shade * .22);
    color.lerp(springGrass, spring * .72).lerp(springTrail, trail * .38);
    if (spring) color.lerp(springSun, springLightBlend(x, z) * .24);
    color.toArray(dayColors, i * 3);
  }
  const terrainColors = new THREE.BufferAttribute(dayColors.slice(), 3).setUsage(THREE.DynamicDrawUsage);
  ground.setAttribute("color", terrainColors);
  ground.computeVertexNormals();
  parent.add(new THREE.Mesh(ground, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
  const trailTone = 0xc9b88a;
  const grassTone = meadow.getHex();
  const feather = { feather: true, color: grassTone };
  if (LEGACY_FOREST_TRAILS_VISIBLE) {
    trail(parent, ROUTE, 2.5, terrainHeight, trailTone, .065, {
      ...feather, length: 1.6, end: 1.2,
    }).name = "Forest main trail";
    trail(parent, GROVE_PATH, 1.05, terrainHeight, trailTone, .065, { ...feather, length: .6, end: 2.6 }).name = "Forest grove trail";
  } else {
    const subduedDirt = new THREE.Color(trailTone).lerp(meadow, .56);
    for (const [index, { id, points }] of FOREST_BRIDGE_TRAILS.entries()) {
      const ramp = BRIDGE_RAMPS[index];
      const height = (x, z) => (z - ramp.bridgeZ) * (z - ramp.landZ) <= .001
        ? rampHeight(ramp, x, z) : terrainHeight(x, z);
      trail(parent, points, 1.25, height, subduedDirt, .065, {
        ...feather, length: 1.35, end: 3.4,
      }).name = "Forest bridge trail " + id;
    }
  }
  addForestCreek(parent);
  const edgeIndices = new Map();
  for (let i = 0; i < p.count; i++) if (p.getX(i) === RETREAT_SEAM_X) edgeIndices.set(p.getZ(i), i);
  const nextEdge = new THREE.Color();
  const retreat = createRetreatTerrain(terrainHeight, (z, target) => {
    const lower = Math.floor(z / 2) * 2;
    return target.fromBufferAttribute(terrainColors, edgeIndices.get(lower))
      .lerp(nextEdge.fromBufferAttribute(terrainColors, edgeIndices.get(lower + 2)), (z - lower) / 2);
  });
  retreat.update(0);
  parent.add(retreat.terrain);

  const foliage = new Map();
  for (const [low, high, dayLow, dayHigh] of canopyColors) {
    for (const [original, daylight] of [[low, dayLow], [high, dayHigh]]) {
      foliage.set(original, {
        material: new THREE.MeshLambertMaterial({ color: daylight, flatShading: true }),
        original: new THREE.Color(original), daylight: new THREE.Color(daylight),
      });
    }
  }
  TREES.forEach(({ x, z, size, style }) => tree(parent, x, z, size, style, terrainHeight(x, z), foliage));
  for (const { x, y, z, kind } of FOREST_DECOR) {
    if (kind === "flower") flowers(parent, x, y, z);
    else if (kind === "rock") part(parent, "rock", stone, x, y + .23, z, ROCK_SCALE.x, ROCK_SCALE.y, ROCK_SCALE.z).rotation.y = x;
    else {
      part(parent, "log", cream, x, y + .19, z, .09, .39, .09);
      part(parent, "ball", 0xbb6655, x, y + .39, z, .28, .12, .29);
    }
  }
  const ridges = [];
  for (const { x, y, z, sx, sy, sz, yaw, color } of BORDER_ROCKS) {
    const rock = part(parent, "rock", color, x, y, z, sx, sy, sz);
    rock.rotation.y = yaw;
    rock.material = rock.material.clone();
    if (retreatEffects.softenBackdrop && x > 0 && z >= 25) {
      rock.material.color.lerp(new THREE.Color(0x899fab), .55);
      rock.material.emissive.setHex(0x687c93);
      rock.material.emissiveIntensity = .19;
    }
    const original = rock.material.color.clone();
    const distance = THREE.MathUtils.smoothstep(Math.hypot(x, z), 83, 122);
    const tint = new THREE.Color(0x82aeba).lerp(new THREE.Color(0xa6c8df), distance);
    const daylight = original.clone().lerp(tint, .73);
    rock.material.color.copy(daylight);
    ridges.push({ material: rock.material, daylight, original });
  }
  if (LEGACY_FOREST_TRAILS_VISIBLE) ROUTE.slice(1).forEach(([x, z]) => {
    if (Math.abs(z - creekZ(x)) < 7) return;
    const y = terrainHeight(x + 1.8, z);
    part(parent, "log", wood, x + 1.8, y + .6, z, .11, 1.2, .11);
    part(parent, "rock", 0xffd98d, x + 1.8, y + 1.22, z, .24, .24, .24);
  });
  for (const platform of GROUND_DECKS) deck(parent, platform, true);
  for (const ramp of BRIDGE_RAMPS) drawBridgeRamp(parent, ramp, LEGACY_FOREST_TRAILS_VISIBLE ? trailTone : grassTone);
  for (const x of [-50.5, -36]) flowers(parent, x, 0, 28.8);
  const gate = gateOpenings.ground;
  arch(parent, gate.x, gate.y, gate.z, 0xc3b5f0);

  const flowerRandom = seeded(9174);
  const flowerColors = [0xfffbef, 0xffeac2, 0xf0d599];
  const flowerPatches = [[-4.8, 3.55, 9, 1.23], [-3.4, 5.1, 5, .74], [-5.6, -.8, 10, 1.08],
    [-4.9, -3.5, 8, .98], [-2.2, -5.92, 6, .77], [1.7, -5.5, 8, .99],
    [4.7, 3.8, 9, 1.12], [2.3, 5.65, 5, .69], [.4, 6.38, 3, .45]];
  for (const [dx, dz, count, spread] of flowerPatches) {
    const x = LEGACY_ALTAR.x + dx, z = LEGACY_ALTAR.z + dz;
    for (let i = 0; i < count; i++) {
      const angle = flowerRandom() * Math.PI * 2;
      const radius = spread * Math.sqrt(flowerRandom());
      const px = x + Math.cos(angle) * radius * 1.35;
      const pz = z + Math.sin(angle) * radius * .78;
      const scale = .72 + .73 * flowerRandom();
      const base = terrainHeight(px, pz);
      flower(parent, px, base + (.19 + .16 * flowerRandom()) * scale, pz,
        flowerColors[Math.floor(flowerRandom() * flowerColors.length)], scale);
    }
    for (let i = 0; i < 3; i++) {
      const px = x + (flowerRandom() - .5) * spread;
      const pz = z + (flowerRandom() - .5) * spread;
      part(parent, "rock", 0x8ca66b, px, terrainHeight(px, pz) + .09, pz,
        .064, .21 + .08 * flowerRandom(), .067).rotation.z = (flowerRandom() - .5) * .65;
    }
  }
  const luminousPetals = new THREE.MeshLambertMaterial({
    color: 0xfff1d8, emissive: 0xffce91, emissiveIntensity: .18, flatShading: true,
  });
  for (const [dx, dz, count] of [[4.82, 3.63, 4], [3.76, -5.04, 5], [-5.94, 1.81, 3]]) {
    for (let i = 0; i < count; i++) {
      const x = LEGACY_ALTAR.x + dx + (flowerRandom() - .5) * 1.05;
      const z = LEGACY_ALTAR.z + dz + (flowerRandom() - .5) * .67;
      const scale = .58 + flowerRandom() * .28;
      const head = flower(parent, x, terrainHeight(x, z) + .24 * scale, z, 0xfff1d8, scale);
      head.material = luminousPetals;
    }
  }
  const updateRetreatGarden = retreatGarden(parent);
  batch(parent);
  let lastBlend = 0;
  return (night, seconds) => {
    updateRetreatGarden(night, seconds);
    const blend = Math.round(night * 32) / 32;
    if (blend === lastBlend) return;
    lastBlend = blend;
    for (let i = 0; i < terrainColors.array.length; i++) {
      terrainColors.array[i] = THREE.MathUtils.lerp(dayColors[i], nightColors[i], blend);
    }
    terrainColors.needsUpdate = true;
    retreat.update(blend);
    for (const { material, daylight, original } of foliage.values()) {
      material.color.copy(daylight).lerp(original, blend);
    }
    for (const { material, daylight, original } of ridges) {
      material.color.copy(daylight).lerp(original, blend);
    }
  };
}

function createSky(parent) {
  for (const platform of PLATFORMS) {
    const { x, z, y, w, d } = platform;
    if (platform.id === "bridge") {
      deck(parent, platform, true);
      continue;
    }
    part(parent, "box", grass, x, y - .36, z, w, .72, d);
    part(parent, "box", 0xa98b72, x, y - .94, z, w * .91, .54, d * .92);
    part(parent, "rock", 0x9e8a8d, x, y - 2.6, z, w * .49, 2.72, d * .49).rotation.y = x;
    part(parent, "ring", 0xe9d4a8, x, y + .027, z + .4, 1.25, 1.25, .21).rotation.x = -Math.PI / 2;
    flowers(parent, x + w * .3, y, z + .78, [0xbaa3da, 0xe1bddb, 0xf6e6ba]);
    flowers(parent, x - w * .29, y, z - .85, [0xb8c0e4, 0xf1c1c4, 0xf6e6ba]);
  }
  for (const { x, y, z, size, style } of SKY_TREES) tree(parent, x, z, size, style, y);
  const gate = gateOpenings.sky;
  arch(parent, gate.x, gate.y, gate.z, 0xe4c98e);
  const lookoutGate = gateOpenings.lookout;
  arch(parent, lookoutGate.x, lookoutGate.y, lookoutGate.z, 0xcabcf1);
  const random = seeded(195);
  const gray = [0x94a7c1, 0xa1b1ca, 0x8e9fba];
  const clouds = [0xa9e1ff, 0xc1adf2, 0xffd998].map((color, index) => {
    const mesh = new THREE.Group();
    const material = new THREE.MeshLambertMaterial({ color: gray[index], flatShading: true });
    parent.add(mesh);
    return { mesh, material, tint: new THREE.Color(color) };
  });
  function cloud(x, y, z, index) {
    const { mesh, material } = clouds[index % clouds.length];
    for (const offset of [-1, 0, 1]) {
      const lobe = part(mesh, "ball", 0xffffff, x + offset * 3.1, y - Math.abs(offset), z, 4.8, 1.8, 3);
      lobe.material = material;
    }
  }
  for (let i = 0; i < 65; i++) {
    const x = random() * 120 - 60;
    const z = random() * 105 - 70;
    cloud(x, 15 + random() * 10, z, i);
  }
  // The higher banks sit beyond the lookout where they clear the platform's silhouette.
  const banks = [[-18, 26, -50], [-4, 25, -48], [12, 26.5, -51], [24, 25, -57],
    [-28, 25, -64], [-10, 26.5, -65], [5, 26, -64], [19, 27, -69]];
  banks.forEach(([x, y, z], i) => cloud(x, y, z, i));
  for (const { mesh } of clouds) batch(mesh);
  batch(parent);
  for (const { material } of clouds) {
    material.transparent = true;
    material.opacity = .94;
  }
  const outline = new THREE.Shape(lookoutCloud.outline.map(([x, z]) => new THREE.Vector2(x, -z)));
  const depth = .48;
  const bevel = .16;
  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4,
  });
  const material = new THREE.MeshLambertMaterial({
    color: 0xfff5e7, emissive: 0xe5edff, emissiveIntensity: .18,
    // The cloud overlaps the lookout at the same height; keep its top behind the grass.
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
  });
  const cloudLanding = new THREE.Mesh(geometry, material);
  cloudLanding.rotation.x = -Math.PI / 2;
  cloudLanding.position.y = lookoutCloud.y - depth - bevel;
  parent.add(cloudLanding);
  const switchTarget = new THREE.Group();
  switchTarget.name = "Lookout switch";
  parent.add(switchTarget);
  part(switchTarget, "log", 0xe3c895, -.8, 31.12, -25, .26, 1.45, .26);
  const lamp = part(switchTarget, "rock", 0xe8cc9c, -.8, 32.18, -25, .49, .55, .49);
  const teach = addTutorialGlow(lamp, 1.16);
  return Object.assign(createLookout(parent, lamp, clouds), { switchTarget, switchGem: lamp.position, teach });
}

export function createDiaryHeart(parent) {
  const board = new THREE.Group();
  board.position.set(DAILY_WORLD.x, terrainHeight(DAILY_WORLD.x, DAILY_WORLD.z), DAILY_WORLD.z);
  board.rotation.y = -.32;
  parent.add(board);
  const profile = new THREE.Path();
  profile.moveTo(0, .58);
  profile.bezierCurveTo(-.055, .58, -.09, .63, -.15, .68);
  profile.bezierCurveTo(-.58, 1, -1.17, 1.36, -1.17, 1.94);
  profile.bezierCurveTo(-1.17, 2.58, -.52, 2.73, -.09, 2.24);
  profile.quadraticCurveTo(0, 2.14, .09, 2.24);
  profile.bezierCurveTo(.52, 2.73, 1.17, 2.58, 1.17, 1.94);
  profile.bezierCurveTo(1.17, 1.36, .58, 1, .15, .68);
  profile.bezierCurveTo(.09, .63, .055, .58, 0, .58);

  // A single closed surface bulges from both poles to the heart-shaped equator.
  const segments = 96, bands = 24, middle = 1.63, thickness = .60;
  const outline = profile.getSpacedPoints(segments).slice(0, -1);
  const vertices = [0, middle, thickness];
  const indices = [];
  for (let band = 1; band < bands; band++) {
    const angle = Math.PI * band / bands;
    const radius = Math.sin(angle);
    for (const { x, y } of outline) {
      const fullness = 1 + .06 * Math.min(1, Math.abs(x) * 1.6) * Math.max(0, y - middle);
      vertices.push(x * radius, middle + (y - middle) * radius, thickness * Math.cos(angle) * fullness);
    }
  }
  const back = vertices.length / 3;
  vertices.push(0, middle, -thickness);
  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments;
    indices.push(0, 1 + next, 1 + i);
    for (let band = 0; band < bands - 2; band++) {
      const row = 1 + band * segments;
      indices.push(row + i, row + next, row + i + segments,
        row + next, row + next + segments, row + i + segments);
    }
    const last = 1 + (bands - 2) * segments;
    indices.push(back, last + i, last + next);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const surface = new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: { tint: { value: new THREE.Color(0xafe4df) }, glow: { value: 0 } },
    vertexShader: `
      varying vec3 softNormal;
      void main() {
        softNormal = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 softNormal;
      uniform vec3 tint;
      uniform float glow;
      void main() {
        vec3 n = normalize(softNormal);
        float diffuse = dot(n, normalize(vec3(-0.28, 0.90, 0.34))) * 0.5 + 0.5;
        float softLight = glow * (0.04 + 0.04 * diffuse);
        gl_FragColor = vec4(tint * (0.83 + 0.17 * diffuse) + tint * softLight, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const cloud = new THREE.Mesh(geometry, surface);
  cloud.name = "Diary heart";
  board.add(cloud);
  const touchArea = new THREE.Mesh(geometry, surface);
  touchArea.visible = false;
  board.add(touchArea);
  const baseHeight = board.position.y;
  let proximity = 0;
  let pressedAt;

  return {
    board,
    hit(ray) {
      board.updateMatrixWorld(true);
      return ray.intersectObject(cloud, false)[0] ?? ray.intersectObject(touchArea, false)[0];
    },
    press(time) {
      pressedAt ??= time;
    },
    cancel() {
      pressedAt = undefined;
    },
    update(time, elapsed, near, canOpen) {
      const target = near ? 1 : 0;
      proximity = THREE.MathUtils.damp(proximity, target, 12, elapsed);
      if (Math.abs(proximity - target) < .001) proximity = target;
      surface.uniforms.glow.value = proximity;

      if (!canOpen) pressedAt = undefined;
      const progress = pressedAt === undefined ? 0 : (time - pressedAt) / 200;
      const finished = progress >= 1;
      const pulse = progress < 1 ? -.065 * Math.sin(progress * Math.PI * 2) * (1 - progress) : 0;
      const scale = (1 + proximity * .05) * (1 + pulse);
      board.position.y = baseHeight + Math.sin(time * .00085) * .055;
      cloud.scale.setScalar(scale);
      cloud.position.y = middle * (1 - scale);
      touchArea.scale.set(scale * 1.14, scale * 1.14, scale);
      touchArea.position.y = middle * (1 - touchArea.scale.y);
      if (finished) pressedAt = undefined;
      return finished;
    },
  };
}

export function createWorld(scene, reducedEcology = false) {
  const ground = new THREE.Group(), sky = new THREE.Group();
  const updateForestPalette = createGround(ground);
  const groundGateMist = createGateMist(ground, gateOpenings.ground);
  const updateForestRainbow = createForestRainbow(ground);
  const altar = createEnergyAltar(ground);
  const forestWinterGate = createWinterGate(ground, "ground");
  let summer, winter;
  const habitat = createCloudHabitat(ground);
  const diaryHeart = createDiaryHeart(ground);
  const { board: newsBoard } = diaryHeart;
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI / 2 + i * Math.PI / 5;
    const radius = i % 2 ? .095 : .23;
    starShape[i ? "lineTo" : "moveTo"](Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  const diaryStar = new THREE.Mesh(new THREE.ShapeGeometry(starShape), new THREE.MeshBasicMaterial({
    color: 0xf8d77c, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  }));
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(.76, .76), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    uniforms: { tint: { value: new THREE.Color(0xf8d77c) }, strength: { value: .18 } },
    vertexShader: `
      varying vec2 point;
      void main() { point = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      varying vec2 point;
      uniform vec3 tint;
      uniform float strength;
      void main() {
        float fade = 1.0 - smoothstep(0.10, 0.5, distance(point, vec2(0.5)));
        gl_FragColor = vec4(tint, fade * fade * strength);
        #include <colorspace_fragment>
      }
    `,
  }));
  halo.position.z = -.018;
  diaryStar.add(halo);
  diaryStar.name = "Unread diary star";
  const boardHeight = newsBoard.position.y;
  const starHeight = boardHeight + 2.43;
  diaryStar.position.set(newsBoard.position.x + 1.43, starHeight, newsBoard.position.z + .19);
  diaryStar.visible = false;
  ground.add(diaryStar);

  const ginkgo = createGinkgo(ground);
  const spring = createSpringGrove(ground, reducedEcology);
  const piano = createPianoModel(ground);
  const lookout = createSky(sky);
  const skyGateMist = createGateMist(sky, gateOpenings.sky);
  const lookoutGateMist = createGateMist(sky, gateOpenings.lookout);
  scene.add(ground, sky);
  const opaque = Object.fromEntries(Object.entries({ ground, sky }).map(([layer, group]) => {
    const meshes = [];
    group.traverse((object) => {
      if (object.isMesh && !object.userData.ignoreTouchOcclusion && [object.material].flat().every((material) => !material.transparent)) meshes.push(object);
    });
    return [layer, meshes];
  }));
  const construction = createConstructionModels(ground, batch);
  opaque.ground.push(...construction.occluders);
  return {
    altar, construction, ground, piano, habitat, diaryHeart, lookout, ginkgo, spring, updateForestPalette,
    materials: createMaterialModels(ground),
    updateDiaryStar(unread, time) {
      diaryStar.visible = unread;
      if (!unread) return;
      const breath = Math.sin(time * .00135);
      diaryStar.material.opacity = .94 + breath * .06;
      diaryStar.position.y = starHeight + Math.sin(time * .00105) * .09;
      halo.material.uniforms.strength.value = .17 + breath * .055;
    },
    updateGateMist(layer, time, night = 0) {
      if (layer === "ground") {
        groundGateMist(time);
        forestWinterGate(time / 1000, night);
        updateForestRainbow(time / 1000, night);
      }
      if (layer === "sky") {
        skyGateMist(time);
        lookoutGateMist(time);
      }
    },
    occludes(ray, layer, distance, ignoredGroup) {
      const far = ray.far;
      ray.far = distance - .02;
      try {
        return ray.intersectObjects(opaque[layer] ?? (layer === WINTER ? winter?.occluders : summer?.occluders) ?? [], false).some(({ object }) => {
          for (let parent = object; parent; parent = parent.parent) {
            if (!parent.visible || parent === ignoredGroup) return false;
          }
          return true;
        });
      } finally {
        ray.far = far;
      }
    },
    get winter() { return winter; },
    get summerSwing() { return summer?.swing; },
    get summerFireworkMarker() { return summer?.fireworkMarker; },
    get summerFireworksActive() { return summer?.fireworksActive ?? false; },
    get summerBeacon() { return summer?.beacon; },
    updateSummer(time, night, dt = 0, step, play) {
      summer?.update(time, night, dt, step, play);
    },
    showLayer(layer) {
      ground.visible = layer === "ground";
      sky.visible = layer === "sky";
      if (layer !== WINTER && winter?.root.parent) {
        winter.leave();
        winter.root.removeFromParent();
      }
      if (layer !== SUMMER && summer?.root.parent) {
        summer.effects.clear();
        summer.pause();
        summer.root.removeFromParent();
      }
      if (layer === WINTER) {
        winter ??= createWinterWorld(reducedEcology);
        scene.remove(ground, sky);
        scene.add(winter.root);
      } else if (layer === SUMMER) {
        summer ??= createSummerIsland(batch);
        scene.remove(ground, sky);
        scene.add(summer.root);
      } else {
        if (!ground.parent) scene.add(ground, sky);
      }
    },
  };
}
