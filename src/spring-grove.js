import { addTutorialGlow } from "./object-touch.js";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { insideSpring } from "./spring-interaction.js";
import { SPRING_GUST, createSpringWindPetals, springGustStrength } from "./spring-wind-petals.js";
import { createFallingFoliage } from "./falling-foliage.js";
import { seeded, terrainHeight } from "./map.js";
import { CHERRY_FORK_HEIGHT, CHERRY_TRUNK_RADIUS, SPRING_BOULDERS, SPRING_FALLS, SPRING_MEADOW, SPRING_OUTLET_RANGE, SPRING_POOL, SPRING_RIVER_COLUMNS, SPRING_REST_ROCK, SPRING_TREES, forestCreekX, poolEdgeScale, springOutlet, springPoint, springWaterDepth, springWaterSample } from "./spring-layout.js";

const blossomColors = [0xeb9fba, 0xf4aec6, 0xf9bfd2, 0xfbd1df, 0xffe2e9, 0xffefe9];
const canopyColors = [0xf1b7cc, 0xf4bfd4, 0xf5c5d8, 0xf7cbdd, 0xfaddE8, 0xffe9f0];
const stoneColors = [0x8c9d99, 0x99aca4, 0xa4b1ac, 0x92a5a2, 0x839695, 0x768c8b];
const greenColors = [0x71965d, 0x87a86b, 0x96ad70, 0xa5bc78];
const up = new THREE.Vector3(0, 1, 0);
const pose = new THREE.Object3D();
const instanceColor = new THREE.Color();

function batch(root, geometry, material, colors, parts) {
  const mesh = new THREE.InstancedMesh(geometry, material, parts.length);
  parts.forEach(({ at, scale, rotation, direction, tint }, i) => {
    pose.position.fromArray(at);
    pose.scale.fromArray(scale);
    if (direction) pose.quaternion.setFromUnitVectors(up, direction);
    else pose.rotation.set(...rotation);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    mesh.setColorAt(i, instanceColor.setHex(colors[tint % colors.length]));
  });
  root.add(mesh);
  return mesh;
}

function groveTrees(root, random, reduced) {
  const branches = [], blossoms = [], accents = [];
  const barkColors = [0x8b796e, 0x938077, 0x9b897e];
  const curvedBranch = (from, bend, to, width, tipWidth, tint, segments = 4) => {
    const curve = new THREE.QuadraticBezierCurve3(from, bend, to);
    const sides = 6;
    const tube = new THREE.TubeGeometry(curve, segments, 1, sides);
    const vertices = tube.attributes.position;
    const colors = new Float32Array(vertices.count * 3);
    const color = instanceColor.setHex(barkColors[tint % barkColors.length]);
    for (let row = 0; row <= segments; row++) {
      const progress = row / segments;
      const center = curve.getPointAt(progress);
      const radius = THREE.MathUtils.lerp(width, tipWidth, progress ** .85);
      for (let side = 0; side <= sides; side++) {
        const index = row * (sides + 1) + side;
        vertices.setXYZ(index, center.x + (vertices.getX(index) - center.x) * radius,
          center.y + (vertices.getY(index) - center.y) * radius,
          center.z + (vertices.getZ(index) - center.z) * radius);
        color.toArray(colors, index * 3);
      }
    }
    tube.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    branches.push(tube);
    return curve;
  };
  const crown = (at, width, tint, spread = 1) => {
    const count = 8;
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4 + random() * .8;
      const radius = i === 0 ? 0 : width * (.28 + random() * .56);
      const size = width * (i === 0 ? .72 : .36 + random() * .23);
      const center = [at.x + Math.cos(angle) * radius * spread * 1.05,
        at.y + width * (random() * .62 - .28), at.z + Math.sin(angle) * radius * 1.04];
      blossoms.push({ at: center,
        scale: [size * (i % 3 === 0 ? 1.46 : 1.21), size * (.59 + random() * .23), size * (i % 2 === 0 ? 1.09 : .93)],
        rotation: [random() * .24, angle, random() * .4], tint: (tint + i) % canopyColors.length });
      const fleck = size * .42;
      const cluster = { at: [center[0] + Math.cos(angle) * size * .6, center[1] - size * .32,
        center[2] + Math.sin(angle) * size * .62], scale: [fleck, fleck * .74, fleck],
        rotation: [.12, angle, .24], tint: 2 + i % 4 };
      if (!reduced || i % 2 === 0) accents.push(cluster);
    }
  };
  for (const [i, { x, z, size, overhang }] of SPRING_TREES.entries()) {
    const y = terrainHeight(x, z);
    const angle = overhang ?? random() * 6.28;
    const heading = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const base = new THREE.Vector3(x, y - .18, z);
    const kink = base.clone().addScaledVector(heading, .29);
    kink.y += size * (2.7 + random() * .5);
    const fork = kink.clone().addScaledVector(heading, .53);
    fork.y = y + size * CHERRY_FORK_HEIGHT;
    if (overhang !== undefined) {
      fork.addScaledVector(heading, .65);
      kink.addScaledVector(heading, -.58);
      fork.y -= .55;
    }
    const trunk = curvedBranch(base, kink, fork, size * CHERRY_TRUNK_RADIUS, size * .115, i, 7);
    for (let j = 0; j < 5; j++) {
      const reaching = overhang !== undefined && j === 0;
      const azimuth = angle + j * 1.24 + (random() - .5) * .85;
      const span = reaching ? 3.45 + random() * .4 : size * (1.73 + random() * 2.08);
      const rise = reaching ? .77 : size * (.85 + random() * 2.2);
      const origin = trunk.getPoint(.71 + random() * .28);
      const tip = origin.clone().add(new THREE.Vector3(Math.cos(azimuth) * span, rise, Math.sin(azimuth) * span));
      const elbow = origin.clone().lerp(tip, .56);
      elbow.y += size * (.2 + random() * .85);
      elbow.x += Math.sin(azimuth) * (random() - .35) * size;
      elbow.z -= Math.cos(azimuth) * (random() - .35) * size;
      const limb = curvedBranch(origin, elbow, tip, size * .145, size * .027, i, 5);
      crown(tip, reaching ? 1.58 : size * (.9 + random() * .55), i + j + 1, reaching ? 1.37 : 1.12);
      const twig = limb.getPoint(.56);
      const shoot = twig.clone().add(new THREE.Vector3(Math.cos(azimuth + .9) * size * 1.18,
        size * (1.0 + random()), Math.sin(azimuth + .9) * size * 1.18));
      if (j % 2 === 0) {
        const bend = twig.clone().lerp(shoot, .55).addScaledVector(heading, .19);
        curvedBranch(twig, bend, shoot, size * .058, size * .012, i + 2, 3);
        crown(shoot, size * .74, i + j + 2);
      }
    }
    const leader = fork.clone().add(new THREE.Vector3(-heading.x * .36, size * (3.3 + random() * .9), -heading.z * .36));
    curvedBranch(fork, fork.clone().lerp(leader, .47).addScaledVector(heading, .4), leader, size * .116, size * .021, i + 1, 5);
    crown(leader, size * 1.27, i + 3);
  }
  const bark = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xffffff });
  const branchGeometry = mergeGeometries(branches);
  for (const branch of branches) branch.dispose();
  root.add(new THREE.Mesh(branchGeometry, bark));
  const petals = new THREE.MeshLambertMaterial({ emissive: 0xffd3e3, emissiveIntensity: .075 });
  const blossomGeometry = reduced ? new THREE.SphereGeometry(1, 8, 4) : new THREE.SphereGeometry(1, 9, 5);
  const canopyMesh = batch(root, blossomGeometry, petals, canopyColors, [...blossoms, ...accents]);
  canopyMesh.name = "Spring cherry canopy";
  canopyMesh.userData.ignoreTouchOcclusion = true;
  return { bark, canopy: petals };
}

function rockGeometry(ridge = false) {
  const vertices = [], indices = [];
  const outline = [[-.88, -.38], [-.45, -.88], [.44, -.92], [.93, -.43],
    [.82, .51], [.34, .87], [-.53, .83], [-.97, .3]];
  const strata = ridge
    ? [[-.06, .91, 0], [.17, 1.05, .1], [.37, .93, .12], [.53, 1.02, .09],
      [.72, .85, .12], [.86, .91, .10], [1, .61, .045]]
    : [[0, .69, 0], [.21, 1, .1], [.78, .91, .15], [1, .69, .025]];
  for (const [y, scale, slope] of strata) {
    outline.forEach(([x, z], i) => {
      const shift = ridge ? Math.sin(y * 7) * .13 : 0;
      vertices.push(x * scale + shift, y + Math.sin(i * 2.3) * slope, z * scale);
    });
  }
  for (let layer = 0; layer < strata.length - 1; layer++) {
    for (let i = 0; i < 8; i++) {
      const a = layer * 8 + i, b = layer * 8 + (i + 1) % 8;
      indices.push(a, a + 8, b, b, a + 8, b + 8);
    }
  }
  const cap = (strata.length - 1) * 8;
  for (let i = cap + 1; i < cap + 7; i++) indices.push(cap, i + 1, i);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function viewingStoneGeometry() {
  const outline = [1, .91, 1.05, .96, 1.01, .91, .98, 1.04, .92, 1.02, .95, .92];
  const rings = [[0, .7], [.23, .93], [.56, 1], [.82, .88], [1, .67]];
  const vertices = [], indices = [];
  for (const [y, width] of rings) {
    for (const [i, edge] of outline.entries()) {
      const angle = i * Math.PI * 2 / outline.length;
      const radius = width * edge;
      vertices.push(Math.cos(angle) * radius + y * .025,
        y + Math.sin(i * 1.71) * (y === 1 ? .023 : .04), Math.sin(angle) * radius);
    }
  }
  const sides = outline.length;
  for (let ring = 1; ring < rings.length; ring++) {
    for (let i = 0; i < sides; i++) {
      const a = (ring - 1) * sides + i, b = (ring - 1) * sides + (i + 1) % sides;
      indices.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const cap = (rings.length - 1) * sides;
  const center = vertices.length / 3;
  vertices.push(.02, 1.005, 0);
  for (let i = 0; i < sides; i++) indices.push(center, cap + (i + 1) % sides, cap + i);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function shoreline(root, random) {
  const boulders = [], ridges = [], moss = [], flowers = [], blades = [], litter = [], vines = [], leaves = [], mossVertices = [], mossColors = [];
  const lowRock = rockGeometry(), highRock = rockGeometry(true);
  const probe = new THREE.Mesh(highRock);
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const normalMatrix = new THREE.Matrix3();

  function mossPatch(hit, width, tint) {
    const n = hit.face.normal.clone().applyNormalMatrix(normalMatrix);
    const axis = new THREE.Vector3(1, 0, 0);
    if (Math.abs(n.x) > .8) axis.set(0, 0, 1);
    const u = axis.cross(n).normalize(), v = n.clone().cross(u);
    const center = hit.point.clone().addScaledVector(n, .024);
    const rim = Array.from({ length: 8 }, (_, i) => {
      const angle = i * Math.PI / 4;
      const radius = width * (.56 + random() * .44);
      const point = hit.point.clone().addScaledVector(u, Math.cos(angle) * radius)
        .addScaledVector(v, Math.sin(angle) * radius * .62);
      ray.set(point.addScaledVector(n, .25), n.clone().negate());
      const edge = ray.intersectObject(probe, false)[0];
      return edge?.distance < .47 ? edge.point.addScaledVector(n, .024) : undefined;
    });
    for (let i = 0; i < rim.length; i++) {
      const a = rim[i], b = rim[(i + 1) % rim.length];
      if (!a || !b) continue;
      instanceColor.setHex(greenColors[(tint + i % 3) % greenColors.length]);
      for (const p of [center, a, b]) {
        mossVertices.push(p.x, p.y, p.z);
        mossColors.push(instanceColor.r, instanceColor.g, instanceColor.b);
      }
    }
  }

  function dressRock(x, y, z, sx, height, sz, yaw, tint) {
    probe.geometry = height > 3 ? highRock : lowRock;
    probe.position.set(x, y, z);
    probe.scale.set(sx, height, sz);
    probe.rotation.y = yaw;
    probe.updateMatrixWorld();
    normalMatrix.getNormalMatrix(probe.matrixWorld);

    for (let k = 0; k < (height > 3 ? 12 : 4); k++) {
      const angle = k * 2.4, distance = .12 + Math.sqrt(random()) * .53;
      const point = new THREE.Vector3(Math.cos(angle) * distance, 1.2, Math.sin(angle) * distance);
      ray.set(probe.localToWorld(point), down);
      const hit = ray.intersectObject(probe, false)[0];
      if (hit) mossPatch(hit, .22 + random() * sx * .33, tint + k);
    }
    if (height <= 3) return;

    const facing = Math.atan2(SPRING_POOL.z - z, SPRING_POOL.x - x);
    for (let k = 0; k < 3; k++) {
      const angle = facing + (k - 1) * .53;
      const outward = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
      let above;
      const length = (tint + k) % 3 === 0 ? 5 : 1;
      for (let step = 0; step < length; step++) {
        const level = y + height * (.79 - k * .14) - step * .29;
        const origin = new THREE.Vector3(x, level, z).addScaledVector(outward, Math.max(sx, sz) * 1.6);
        origin.addScaledVector(new THREE.Vector3(-outward.z, 0, outward.x), Math.sin(step * .8 + tint) * .16);
        ray.set(origin, outward.clone().negate());
        const hit = ray.intersectObject(probe, false)[0];
        if (!hit) continue;
        if (step === 0) mossPatch(hit, .36 + random() * .4, tint + k);
        const end = hit.point.clone().addScaledVector(outward, .045);
        if (length > 1) {
          const side = step % 2 === 0 ? 1 : -1;
          const leaf = end.clone().addScaledVector(new THREE.Vector3(-outward.z, 0, outward.x), side * .075);
          leaves.push({ at: leaf.toArray(), scale: [.09, .026, .14],
            direction: outward.clone().addScaledVector(up, .26 * side).normalize(), tint: tint + step });
        }
        if (above) {
          const axis = above.clone().sub(end);
          vines.push({ at: above.clone().lerp(end, .5).toArray(), scale: [.014, axis.length() + .025, .014],
            direction: axis.normalize(), tint: tint + k });
        }
        above = end;
      }
      const footX = x + outward.x * sx * .91, footZ = z + outward.z * sz * .91;
      if (springWaterDepth(footX, terrainHeight(footX, footZ), footZ) === 0) {
        moss.push({ at: [footX, terrainHeight(footX, footZ) + .06, footZ], scale: [.46, .21, .38],
          rotation: [0, angle, 0], tint: tint + k });
      }
    }
  }
  for (const [i, { x, z, sx, sz, height, yaw, lift = 0 }] of [...SPRING_BOULDERS, SPRING_REST_ROCK].entries()) {
    const y = terrainHeight(x, z) - .16 + lift;
    (height > 3 ? ridges : boulders).push({ at: [x, y, z], scale: [sx, height, sz], rotation: [0, yaw, 0], tint: height >= 8 && z < SPRING_FALLS.z + 1 && Math.abs(x - SPRING_FALLS.x) < 8 ? 5 : i % 5 });
    if (i >= SPRING_BOULDERS.length) continue;
    dressRock(x, y, z, sx, height, sz, yaw, i);
  }
  const seatPart = boulders.pop();
  probe.material.dispose();
  for (let i = 0; i < 106; i++) {
    const theta = i * 2.39996, radius = .96 + random() * .25;
    const tree = SPRING_TREES[i % SPRING_TREES.length];
    const center = i < 66 ? SPRING_POOL : tree;
    const reach = i < 66 ? radius : .85 + random() * 2.6;
    const x = center.x + Math.cos(theta) * reach * (i < 66 ? SPRING_POOL.radiusX : 1);
    const z = center.z + Math.sin(theta) * reach * (i < 66 ? SPRING_POOL.radiusZ : 1);
    const y = terrainHeight(x, z);
    if (springWaterDepth(x, y, z) > 0 || (i < 66 && z < SPRING_FALLS.z - .05)) continue;
    for (let j = 0; j < 3; j++) {
      const height = .2 + random() * .33;
      blades.push({ at: [x + (j - 1) * .17, y + height * .34, z + random() * .15],
        scale: [.075, height, .066], rotation: [.18, theta, (j - 1) * .36], tint: i + j });
    }
    if (i % 2 === 0) {
      litter.push({ at: [x, y + .022, z], scale: [.085, .05, 1],
        rotation: [-Math.PI / 2, 0, theta], tint: i % 6 });
    }
    if (i % 3 === 0 || Math.hypot(x - SPRING_REST_ROCK.x, z - SPRING_REST_ROCK.z) < 2.5) {
      for (let j = 0; j < 3; j++) {
        const fx = x + .19 * Math.cos(theta + j * 2.4), fz = z + .19 * Math.sin(theta + j * 2.4);
        const fy = terrainHeight(fx, fz);
        flowers.push({ at: [fx, fy + .12 + .04 * j, fz], scale: [.086, .047, .085],
          rotation: [0, theta, 0], tint: j });
        blades.push({ at: [fx, fy + .055, fz], scale: [.027, .16 + .04 * j, .037],
          rotation: [.04, theta, .08], tint: 2 });
      }
    }
  }
  const [outletStart, outletEnd] = SPRING_OUTLET_RANGE;
  const bankRandom = seeded(61523);
  const ferns = [];
  const tuft = (x, z, size, tint) => {
    const y = terrainHeight(x, z);
    if (springWaterDepth(x, y, z) > .02) return;
    for (let j = 0; j < 5; j++) {
      const angle = j * 2.4 + bankRandom() * .4;
      ferns.push({ at: [x + Math.cos(angle) * size * .14, y + size * .13, z + Math.sin(angle) * size * .14],
        scale: [size * .13, size * .66, size * .05], rotation: [.68 + bankRandom() * .45, angle, 0], tint: tint + j });
    }
  };
  for (const [i, [progress, side, count]] of [
    [.13, -1, 3], [.26, 1, 4], [.40, -1, 4], [.52, 1, 3],
    [.63, -1, 3], [.89, 1, 4], [.94, -1, 3],
  ].entries()) {
    for (let j = 0; j < count; j++) {
      const z = outletStart + (outletEnd - outletStart) * progress + (bankRandom() - .5) * 2.4;
      const outlet = springOutlet(z);
      const x = outlet.x + side * (outlet.halfWidth * (.98 + bankRandom() * .36));
      const y = terrainHeight(x, z);
      const size = .16 + bankRandom() ** 1.7 * .52;
      boulders.push({ at: [x, y - size * .10, z], scale: [size, size * .48, size * (.72 + bankRandom() * .31)],
        rotation: [0, bankRandom() * Math.PI, 0], tint: i % 5 });
      if (j % 2 === 0) {
        const fx = x + side * .47, fz = z + .38;
        tuft(fx, fz, .45 + bankRandom() * .28, i);
        if (i % 3 === 1) flowers.push({ at: [fx, terrainHeight(fx, fz) + .12, fz + .08],
          scale: [.079, .039, .07], rotation: [0, i, 0], tint: 0 });
      }
    }
  }
  // Local footstones interrupt the cliff bases irregularly, away from the three walking gaps.
  for (const [i, [cx, cz, yaw]] of [
    [37.9, -7.9, .25], [40.4, -13.2, -.35], [50.7, -15.4, .8],
    [74.7, -15.2, .35], [82.1, -3.4, -.6], [81.5, 14.3, .1],
    [52.7, 18.9, .36], [69.9, 18.2, .68],
  ].entries()) {
    for (let j = 0; j < 2 + i % 3; j++) {
      const point = springPoint(cx + (bankRandom() - .5) * 2.5, cz + (bankRandom() - .5) * 1.7);
      const { x, z } = point;
      const y = terrainHeight(x, z);
      if (springWaterDepth(x, y, z) > 0) continue;
      const size = .28 + bankRandom() ** 1.7 * .64;
      boulders.push({ at: [x, y - .08, z], scale: [size, size * (.56 + bankRandom() * .72), size * .74],
        rotation: [0, yaw + j * .27, 0], tint: i % 5 });
      if (j === 0) {
        const fx = x + .48, fz = z + .44;
        const fy = terrainHeight(fx, fz);
        moss.push({ at: [fx, fy + .028, fz], scale: [.34, .092, .26], rotation: [0, yaw, 0], tint: i });
        tuft(fx, fz, .61, i);
      }
    }
  }
  // Sparse patches leave open ground between the path and the eastern bank.
  for (let i = 0; i < 38; i++) {
    const angle = i * 2.39996, spread = Math.sqrt(random());
    const x = SPRING_MEADOW.x + Math.cos(angle) * spread * 10;
    const z = SPRING_MEADOW.z + Math.sin(angle) * spread * 7;
    const y = terrainHeight(x, z);
    if (springWaterDepth(x, y, z) > 0) continue;
    const size = .055 + random() * .045;
    litter.push({ at: [x, y + .022, z], scale: [size * 1.5, size, 1],
      rotation: [-Math.PI / 2, 0, angle], tint: i });
    if (i % 3 === 0) {
      flowers.push({ at: [x, y + .14, z], scale: [.09, .05, .09], rotation: [0, angle, 0], tint: i });
      blades.push({ at: [x, y + .055, z], scale: [.027, .17, .04], rotation: [0, angle, 0], tint: i });
    }
  }
  for (const [i, tree] of SPRING_TREES.entries()) {
    for (let j = 0; j < 22; j++) {
      const angle = i * 1.64 + (random() - .5) * 3.8;
      const distance = .63 + random() ** 1.35 * 2.45;
      const x = tree.x + Math.cos(angle) * distance;
      const z = tree.z + Math.sin(angle) * distance;
      const y = terrainHeight(x, z);
      if (springWaterDepth(x, y, z) > 0) continue;
      const size = .043 + random() * .075;
      litter.push({ at: [x, y + .025, z], scale: [size * 1.6, size, 1],
        rotation: [-Math.PI / 2, 0, angle], tint: 1 + j % 5 });
    }
  }
  const mossGeometry = new THREE.BufferGeometry();
  mossGeometry.setAttribute("position", new THREE.Float32BufferAttribute(mossVertices, 3));
  mossGeometry.setAttribute("color", new THREE.Float32BufferAttribute(mossColors, 3));
  mossGeometry.computeVertexNormals();
  const attachedMoss = new THREE.Mesh(mossGeometry, new THREE.MeshLambertMaterial({
    vertexColors: true, side: THREE.DoubleSide,
  }));
  attachedMoss.userData.ignoreTouchOcclusion = true;
  root.add(attachedMoss);
  const groundMaterial = new THREE.MeshLambertMaterial({ flatShading: true });
  if (boulders.length) batch(root, lowRock, groundMaterial, stoneColors, boulders);
  const stoneMaterial = new THREE.MeshLambertMaterial({ color: 0xb9b7b6 });
  const restRock = new THREE.Mesh(viewingStoneGeometry(), stoneMaterial);
  restRock.position.fromArray(seatPart.at);
  restRock.scale.fromArray(seatPart.scale);
  restRock.rotation.set(...seatPart.rotation);
  root.add(restRock);
  restRock.name = "Spring viewing stone";
  batch(root, highRock, groundMaterial, stoneColors, ridges);
  batch(root, new THREE.CircleGeometry(1, 5), groundMaterial, blossomColors, litter).userData.ignoreTouchOcclusion = true;
  batch(root, new THREE.IcosahedronGeometry(1, 1), groundMaterial, greenColors, moss);
  batch(root, new THREE.CylinderGeometry(.65, 1, 1, 5), groundMaterial, [0x64814c, 0x789859, 0x668750], vines)
    .userData.ignoreTouchOcclusion = true;
  batch(root, new THREE.IcosahedronGeometry(1), groundMaterial, greenColors, leaves).userData.ignoreTouchOcclusion = true;
  batch(root, new THREE.ConeGeometry(1, 1, 4), groundMaterial, greenColors, blades);
  batch(root, new THREE.IcosahedronGeometry(1), groundMaterial, greenColors, ferns).userData.ignoreTouchOcclusion = true;
  batch(root, new THREE.IcosahedronGeometry(1), groundMaterial, [0xfff8e4, 0xffedf1, 0xf7dce7], flowers);
  return restRock;
}

const waterVertex = `
  varying vec2 point;
  #include <fog_pars_vertex>
  void main() {
    point = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    #ifdef USE_INSTANCING
      mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    #endif
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

function waterMaterial(fragment, transparent = false, helpers = "") {
  return new THREE.ShaderMaterial({
    vertexShader: waterVertex,
    fragmentShader: `
      varying vec2 point;
      uniform float time;
      uniform float night;
      #include <fog_pars_fragment>
      ${helpers}
      void main() {
        ${fragment}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time: { value: 0 }, night: { value: 0 } },
    fog: true,
    transparent, side: THREE.DoubleSide, depthWrite: !transparent,
  });
}

function springWaterSurface(parent, ripples) {
  const positions = [], data = [], indices = [], grid = new Map();
  const [left, right] = SPRING_RIVER_COLUMNS.map(forestCreekX);
  const xCells = (SPRING_RIVER_COLUMNS[1] - SPRING_RIVER_COLUMNS[0]) * 2;
  const zStart = -68, zEnd = -18, zStep = .5;
  for (let row = 0; row <= (zEnd - zStart) / zStep; row++) {
    const z = zStart + row * zStep;
    for (let column = 0; column <= xCells; column++) {
      const x = left + (right - left) * column / xCells;
      const sample = springWaterSample(x, z);
      if (sample.coverage < -1) continue;
      const index = positions.length / 3, key = row * (xCells + 1) + column;
      positions.push(x, sample.height, z);
      const depth = sample.height - terrainHeight(x, z);
      data.push(sample.coverage, Math.max(0, depth), sample.flow, sample.stream);
      grid.set(key, index);
      const west = column > 0 ? grid.get(key - 1) : undefined;
      const north = grid.get(key - xCells - 1);
      const corner = column > 0 ? grid.get(key - xCells - 2) : undefined;
      if (west !== undefined && north !== undefined && corner !== undefined) {
        indices.push(corner, west, north, west, index, north);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("waterSample", new THREE.Float32BufferAttribute(data, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // Retain the forest river's existing lighting at the two outer edges of the local reach.
  const material = new THREE.MeshLambertMaterial({ color: 0x77b8bc });
  const uniforms = { walkRipples: { value: ripples }, streamClock: { value: 0 }, streamNight: { value: 0 }, streamWind: { value: 0 } };
  material.uniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `attribute vec4 waterSample;
      varying vec4 waterData;
      varying vec2 waterXZ;
      ${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      waterData = waterSample;
      waterXZ = position.xz;`);
    shader.fragmentShader = `varying vec4 waterData;
      varying vec2 waterXZ;
      uniform float streamClock, streamNight, streamWind;
      uniform vec3 walkRipples[${ripples.length}];
      ${shader.fragmentShader}`
      .replace("#include <opaque_fragment>", `
        if (waterData.x <= 0.0) discard;
        float reach = smoothstep(${left.toFixed(4)}, ${(left + 6).toFixed(4)}, waterXZ.x)
          * (1.0 - smoothstep(${(right - 6).toFixed(4)}, ${right.toFixed(4)}, waterXZ.x));
        float valley = max(reach, 1.0 - smoothstep(-38.0, -32.0, waterXZ.y));
        float depth = smoothstep(.015, .28, waterData.y);
        float stream = waterData.w;
        vec3 day = mix(vec3(.29, .58, .48), vec3(.065, .32, .33), depth);
        vec3 dusk = mix(vec3(.06, .18, .22), vec3(.023, .09, .14), depth);
        vec3 light = mix(vec3(.62, .85, .74), vec3(.35, .56, .85), streamNight);
        vec2 p = waterXZ - vec2(${SPRING_POOL.x}, ${SPRING_POOL.z});
        vec2 scaled = p / vec2(${SPRING_POOL.radiusX}, ${SPRING_POOL.radiusZ});
        float textureWave = sin(p.x * 2.9 + sin(p.y * 1.4 + streamClock * .62))
          * cos(p.y * 2.7 - streamClock * .71 + sin(p.x * 1.3));
        float currentWave = sin(waterData.z * 3.4 - streamClock * 1.45 + sin(p.x * 2.9) * 1.2);
        float details = mix(pow(max(0.0, textureWave), 10.0) * .079,
          pow(max(0.0, currentWave), 8.0) * .050, stream);
        vec2 fallOffset = vec2(${(SPRING_FALLS.x - SPRING_POOL.x).toFixed(4)}, ${(SPRING_FALLS.z + .43 - SPRING_POOL.z).toFixed(4)});
        float impact = length((p - fallOffset) * vec2(.080, .117));
        float rings = pow(.5 + .5 * cos(impact * 32.0 - streamClock * 3.8), 13.0)
          * (1.0 - smoothstep(.025, .69, impact)) * .18;
        float foam = (1.0 - smoothstep(.04, .25, impact))
          * (.29 + .13 * cos(scaled.x * 65.0 + sin(scaled.y * 45.0) + streamClock * 4.0));
        float footsteps = 0.0;
        for (int i = 0; i < ${ripples.length}; i++) {
          float age = walkRipples[i].z;
          if (age >= 1.0) continue;
          float wave = length(p - walkRipples[i].xy) - (.20 + age * .82);
          float crest = 1.0 - smoothstep(.016, .07, abs(wave));
          float wake = 1.0 - smoothstep(.01, .05, abs(wave + .14));
          footsteps += (crest + wake * .36) * (1.0 - age) * smoothstep(0.0, .13, age);
        }
        float driftingCrests = pow(max(0.0, sin(dot(p, vec2(.985, .174)) * 5.1
          + sin(p.y * 2.9) * .7 - streamClock * 5.6)), 12.0)
          * smoothstep(.0, .17, depth) * streamWind * .028;
        vec3 localWater = mix(day, dusk, streamNight) + light * (driftingCrests + details * (1.0 + streamWind * .32) + rings * (1.0 + streamWind * .15) + foam + footsteps * .16);
        outgoingLight = mix(outgoingLight, localWater, valley);
        #include <opaque_fragment>`);
  };
  const surface = new THREE.Mesh(geometry, material);
  surface.name = "Spring pool";
  surface.userData.ignoreTouchOcclusion = true;
  parent.add(surface);
  return uniforms;
}

function groveWater(root, parent) {
  const rippleLifetime = 1;
  const ripples = Array.from({ length: 8 }, () => new THREE.Vector3(0, 0, rippleLifetime));
  let nextRipple = 0, nextStep = 0;
  let lastX, lastZ, lastTime;
  const surface = springWaterSurface(parent, ripples);

  const curtain = new THREE.PlaneGeometry(1, 1, 10, 14);
  const points = curtain.attributes.position;
  const uv = curtain.attributes.uv;
  for (let i = 0; i < points.count; i++) {
    const u = uv.getX(i) - .5, v = uv.getY(i);
    const width = (2.16 - .83 * v + .5 * Math.exp(-v * 13)) * 1.3;
    points.setXYZ(i, u * width, SPRING_POOL.y + v * (SPRING_FALLS.lip - SPRING_POOL.y),
      .35 + .18 * Math.cos(u * 4.2) - .36 * v ** 7 + .04 * Math.sin(u * 17));
  }
  curtain.computeBoundingSphere();
  const falls = new THREE.Mesh(curtain, waterMaterial(`
    float v = point.y;
    float x = point.x + 0.014 * sin(v * 9.0 + time * 1.3);
    float rim = (noise(vec2(x * 7.0, v * 25.0 + time * 4.2)) - .5) * .06;
    float feather = smoothstep(0.015, 0.22, x + rim) * (1.0 - smoothstep(0.78, 0.985, x + rim));
    float bend = (noise(vec2(x * 5.0, v * 6.0 + time * .37)) - .5) * .055;
    float churn = noise(vec2((x + bend) * 22.0, v * 16.0 + time * 5.7));
    float swell = noise(vec2(x * 8.0 - v * 1.3, v * 6.4 + time * 2.1));
    float whitewater = smoothstep(.17, .9, .62 * churn + .42 * swell
      + .28 * (1.0 - smoothstep(0.0, 0.21, v)));
    vec3 clearWater = mix(vec3(.27, .54, .58), vec3(.11, .23, .37), night);
    vec3 aeratedWater = mix(vec3(.92, .98, .94), vec3(.45, .58, .74), night);
    gl_FragColor = vec4(mix(clearWater, aeratedWater, .24 + .69 * whitewater), feather * (.78 + .21 * whitewater));
  `, true, `
    float hash(vec2 grid) {
      vec3 p = fract(vec3(grid.xyx) * .1031);
      p += dot(p, p.yzx + 33.33);
      return fract((p.x + p.y) * p.z);
    }
    float noise(vec2 point) {
      vec2 cell = floor(point), f = fract(point);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(cell), hash(cell + vec2(1, 0)), f.x),
                 mix(hash(cell + vec2(0, 1)), hash(cell + vec2(1, 1)), f.x), f.y);
    }
  `));
  falls.name = "Spring waterfall";
  falls.position.set(SPRING_FALLS.x, -.025, SPRING_FALLS.z);
  root.add(falls);

  const mistGeometry = new THREE.PlaneGeometry(1, 1);
  const puffOpacity = new THREE.InstancedBufferAttribute(new Float32Array(8), 1);
  mistGeometry.setAttribute("puffOpacity", puffOpacity.setUsage(THREE.DynamicDrawUsage));
  const mistMaterial = waterMaterial(`
    vec2 p = (point - 0.5) * 2.0;
    float puff = 1.0 - smoothstep(0.0, .99, length(p));
    vec3 tint = mix(vec3(.94, .98, .96), vec3(.44, .52, .64), night);
    gl_FragColor = vec4(tint, puff * puff * opacity);
  `, true, "varying float opacity;");
  mistMaterial.vertexShader = mistMaterial.vertexShader
    .replace("varying vec2 point;", "varying vec2 point; attribute float puffOpacity; varying float opacity;")
    .replace("point = uv;", "point = uv; opacity = puffOpacity;");
  const mist = new THREE.InstancedMesh(mistGeometry, mistMaterial, puffOpacity.count);
  mist.name = "Waterfall spray";
  mist.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mist.frustumCulled = false;
  mist.userData.ignoreTouchOcclusion = true;
  root.add(mist);
  return (player, camera, elapsed, night, time, nearby, windStrength) => {
    surface.streamClock.value = time;
    surface.streamNight.value = night;
    surface.streamWind.value = windStrength;
    if (!nearby) return;
    const distance = Math.hypot(player.x - lastX, player.z - lastZ);
    const step = lastTime === undefined ? 0 : Math.max(0, time - lastTime);
    lastX = player.x;
    lastZ = player.z;
    lastTime = time;
    for (const ripple of ripples) ripple.z = Math.min(rippleLifetime, ripple.z + step);
    const wading = player.grounded && springWaterDepth(player.x, player.y, player.z) > .035;
    nextStep = Math.max(0, nextStep - step);
    if (elapsed > 0 && wading && distance > .001 && distance < 1 && nextStep === 0) {
      ripples[nextRipple].set(player.x - SPRING_POOL.x, player.z - SPRING_POOL.z, 0);
      nextRipple = (nextRipple + 1) % ripples.length;
      nextStep = .145;
    }
    for (let i = 0; i < mist.count; i++) {
      const age = (time / (3.6 + (i % 3) * .29) + i / mist.count) % 1;
      const side = i % 2 === 0 ? -1 : 1;
      const x = SPRING_FALLS.x + side * (.35 + age * (1.55 + i % 3 * .26));
      const z = SPRING_FALLS.z + .48 + age * .72 + (i % 4) * .13;
      pose.position.set(x, SPRING_POOL.y + .26 + age * .12, z);
      pose.rotation.set(0, Math.atan2(camera.position.x - x, camera.position.z - z), 0);
      pose.scale.set(1.32 + age * 2.08, .46 + age * .32, 1);
      pose.updateMatrix();
      mist.setMatrixAt(i, pose.matrix);
      puffOpacity.setX(i, .34 * Math.sin(Math.PI * age) ** 1.5);
    }
    mist.instanceMatrix.needsUpdate = puffOpacity.needsUpdate = true;
    for (const mesh of [falls, mist]) {
      mesh.material.uniforms.time.value = time;
      mesh.material.uniforms.night.value = night;
    }
  };
}

function petalGeometry(subdivisions) {
  const shape = new THREE.Shape();
  shape.moveTo(0, -.48);
  shape.quadraticCurveTo(-.58, -.04, -.34, .39);
  shape.quadraticCurveTo(-.18, .65, 0, .45);
  shape.quadraticCurveTo(.24, .64, .38, .34);
  shape.quadraticCurveTo(.54, -.05, 0, -.48);
  return new THREE.ShapeGeometry(shape, subdivisions);
}

function grovePetals(parent, random, reduced) {
  const root = new THREE.Group();
  const center = springPoint(56, 3);
  root.position.set(center.x, terrainHeight(center.x, center.z), center.z);
  parent.add(root);
  const geometry = petalGeometry(reduced ? 2 : 3);
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: 0xdca1c0, emissiveIntensity: .16 });
  const falling = createFallingFoliage(root, geometry, material, {
    name: "Drifting cherry petals", colors: blossomColors, count: reduced ? 51 : 84,
    interval: reduced ? .048 : .032, nearFade: .85, range: 36, restScale: 1.65,
    surface(x, z) {
      const y = terrainHeight(x, z);
      return y + springWaterDepth(x, y, z);
    },
    renew(petal, spread, burst) {
      const tree = SPRING_TREES[Math.floor(random() * SPRING_TREES.length)];
      petal.x = tree.x - root.position.x + (random() - .5) * 4.3;
      petal.z = tree.z - root.position.z + (random() - .5) * 4.3;
      if (tree.overhang !== undefined) {
        petal.x += Math.cos(tree.overhang) * 1.8;
        petal.z += Math.sin(tree.overhang) * 1.8;
      }
      petal.y = terrainHeight(tree.x, tree.z) - root.position.y + tree.size * (CHERRY_FORK_HEIGHT - 1.5 + random() * 2.5);
      petal.speed = .33 + random() * .41;
      petal.phase = random() * Math.PI * 2;
      petal.size = .095 + random() * .135;
      petal.age = spread ? random() * (burst ? 4 : 14) : -random() * 3.5;
      petal.drift = .045 + random() * .17;
      petal.rest = 0;
      petal.landed = false;
    },
  });
  const spectacle = createSpringWindPetals(parent, geometry, material, seeded(7339), reduced);
  const floaters = Array.from({ length: reduced ? 13 : 19 }, (_, i) => {
    const angle = i * 2.39996;
    const radius = .14 + Math.sqrt(random()) * .36;
    const x = SPRING_POOL.x + Math.cos(angle) * radius * SPRING_POOL.radiusX;
    const z = SPRING_POOL.z + Math.sin(angle) * radius * SPRING_POOL.radiusZ;
    const size = .10 + random() * .13;
    return { at: [x, SPRING_POOL.y + .018, z], scale: [size, size, 1], rotation: [-Math.PI / 2, 0, angle], tint: i + 2 };
  });
  const floating = batch(parent, geometry, material, blossomColors, floaters);
  floating.name = "Floating cherry petals";
  floating.userData.ignoreTouchOcclusion = true;
  floating.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let nextDrift = 0, driftX = 0, driftZ = 0;
  return {
    clear() {
      falling.clear();
      spectacle.clear();
      driftX = driftZ = 0;
    },
    update(player, camera, elapsed, night, time, wind) {
      falling.update(player, camera, elapsed, night);
      spectacle.update(player, camera, time, wind);
      material.emissiveIntensity = .16 + night * .20;
      const follow = 1 - Math.exp(-elapsed * .65);
      driftX += (wind.x * 1.05 - driftX) * follow;
      driftZ += (wind.z * 1.05 - driftZ) * follow;
      if (time < nextDrift) return;
      nextDrift = time + .08;
      for (const [i, { at: [x, y, z], scale }] of floaters.entries()) {
        const phase = time * .21 + i * 2.4;
        pose.position.set(x + Math.sin(phase) * .22 + driftX, y, z + Math.cos(phase * .78) * .20 + driftZ);
        pose.rotation.set(-Math.PI / 2, 0, phase * .38);
        pose.scale.fromArray(scale);
        pose.updateMatrix();
        floating.setMatrixAt(i, pose.matrix);
      }
      floating.instanceMatrix.needsUpdate = true;
    },
  };
}

function restGroundGlow(root, strength) {
  const { x, z, sx } = SPRING_REST_ROCK;
  const radius = sx * 1.75;
  // Align with the terrain grid so the glow follows its slopes and shoreline.
  const grid = 1;
  const left = Math.floor((x - radius) / grid) * grid, right = Math.ceil((x + radius) / grid) * grid;
  const back = Math.floor((z - radius) / grid) * grid, front = Math.ceil((z + radius) / grid) * grid;
  const width = right - left, depth = front - back;
  const geometry = new THREE.PlaneGeometry(width, depth, width / grid, depth / grid)
    .rotateX(-Math.PI / 2).translate((left + right) / 2, 0, (back + front) / 2);
  const vertices = geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    vertices.setY(i, terrainHeight(vertices.getX(i), vertices.getZ(i)) + .018);
  }
  const patch = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { strength, stone: { value: new THREE.Vector2(x, z) }, radius: { value: radius } },
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      varying vec2 groundPoint;
      void main() {
        groundPoint = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 groundPoint;
      uniform vec2 stone;
      uniform float radius, strength;
      void main() {
        vec2 offset = (groundPoint - stone) / radius;
        float distanceToStone = length(offset * vec2(1.0, 1.12));
        float edge = 1.0 - smoothstep(.15, 1.0, distanceToStone);
        gl_FragColor = vec4(1.0, .924, .77, edge * edge * strength);
      }`,
  }));
  patch.name = "Spring stone ground light";
  patch.userData.ignoreTouchOcclusion = true;
  patch.visible = false;
  root.add(patch);
  return patch;
}

function restStoneGlow(root, accents, reduced) {
  const surfaceLight = { value: 0 };
  const edgeLight = { value: 0 };
  const petals = new THREE.InstancedMesh(petalGeometry(2), new THREE.MeshBasicMaterial({
    color: 0xffbdcf, side: THREE.DoubleSide, transparent: true, opacity: .78, depthWrite: false,
  }), reduced ? 5 : 8);
  petals.name = "Spring viewing stone petals";
  petals.userData.ignoreTouchOcclusion = true;
  petals.frustumCulled = false;
  petals.visible = false;
  root.add(petals);
  const groundLight = { value: 0 };
  const moteLight = { value: 0 };
  const patch = restGroundGlow(root, groundLight);
  const count = reduced ? 18 : 22;
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const opacity = new THREE.BufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage);
  const size = new THREE.Float32BufferAttribute(Array.from({ length: count }, (_, i) => .08 + (i % 6) * .021), 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", positions);
  geometry.setAttribute("opacity", opacity);
  geometry.setAttribute("moteSize", size);
  const motes = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { strength: moteLight },
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      attribute float opacity, moteSize;
      varying float fade;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(moteSize * 740.0 / max(1.0, -mv.z), 3.0, 24.0);
        fade = opacity;
      }`,
    fragmentShader: `
      varying float fade;
      uniform float strength;
      void main() {
        float distanceToCenter = distance(gl_PointCoord, vec2(.5));
        float halo = 1.0 - smoothstep(0.0, .5, distanceToCenter);
        float core = 1.0 - smoothstep(.04, .21, distanceToCenter);
        gl_FragColor = vec4(1.0, .947, .81, (.44 * halo * halo + .56 * core) * fade * strength);
      }`,
  }));
  motes.name = "Spring stone motes";
  motes.userData.ignoreTouchOcclusion = true;
  motes.frustumCulled = false;
  motes.visible = false;
  root.add(motes);

  const { x, z } = SPRING_REST_ROCK;
  const origins = Array.from({ length: count }, (_, i) => {
    if (i < accents.length) return accents[i].at;
    const angle = i * 2.4, radius = 1.25 + (i % 5) * .22;
    const px = x + Math.cos(angle) * radius, pz = z + Math.sin(angle) * radius * .77;
    return [px, terrainHeight(px, pz) + .12, pz];
  });
  let occupied = false, changedAt = 0, from = 0, light = 0, rim = 0;

  return {
    surfaceLight, edgeLight,
    get rim() { return rim; },
    update(seated, time, night, visible) {
      edgeLight.value = visible ? .21 * Math.max(0, Math.sin(time * .78)) ** 5 : 0;
      petals.visible = visible;
      if (visible) {
        for (let i = 0; i < petals.count; i++) {
          const angle = time * (.34 + .024 * (i % 3)) + i * Math.PI * 2 / petals.count;
          const radius = 1.55 + .28 * (i % 3);
          const px = x + Math.cos(angle) * radius, pz = z + Math.sin(angle) * radius * .82;
          pose.position.set(px, terrainHeight(x, z) + .82 + .38 * Math.sin(time * .72 + i), pz);
          pose.rotation.set(time * .72 + i, angle, time * .53 - i);
          pose.scale.setScalar(.17 + (i % 3) * .024);
          pose.updateMatrix();
          petals.setMatrixAt(i, pose.matrix);
        }
        petals.instanceMatrix.needsUpdate = true;
      }
      if (seated !== occupied) {
        changedAt = time;
        from = light;
        occupied = seated;
      }
      const fade = THREE.MathUtils.smoothstep(time - changedAt, 0, 1.5);
      light = THREE.MathUtils.lerp(from, Number(seated), fade);
      const glow = light * (.92 + .08 * Math.sin(time * Math.PI / 3));
      surfaceLight.value = glow * (.32 + night * .20);
      groundLight.value = glow * (.58 + night * .18);
      moteLight.value = glow * (.82 + night * .17);
      rim = glow * (.38 + night * .25);
      patch.visible = motes.visible = light > 0;
      if (!motes.visible) return;
      for (let i = 0; i < count; i++) {
        const [px, py, pz] = origins[i];
        const life = (time / (5.0 + i % 5 * .47) + i * .382) % 1;
        const angle = i * 2.4 + life * 1.3;
        const drift = .045 + life * .21;
        positions.setXYZ(i, px + Math.cos(angle) * drift, py + life * (.62 + i % 5 * .17),
          pz + Math.sin(angle) * drift);
        const fadeIn = THREE.MathUtils.smoothstep(life, 0, .24);
        const fadeOut = 1 - THREE.MathUtils.smoothstep(life, .48, 1);
        opacity.setX(i, fadeIn * fadeOut * (.64 + i % 4 * .12));
      }
      positions.needsUpdate = opacity.needsUpdate = true;
    },
  };
}

export function createGroveBreeze(random = Math.random) {
  const wind = { strength: 0, x: 0, z: 0, event: 0, phase: "calm", age: -1 };
  let clock = 0, next = 0, start, lastEnd, present = false, wasSeated = false;
  const phases = ["rising", "peak", "calm"];

  function reset() {
    clock = 0;
    start = lastEnd = undefined;
    wasSeated = present = false;
    Object.assign(wind, { strength: 0, x: 0, z: 0, phase: "calm", age: -1, poetic: false, dialoguePhase: undefined });
    return wind;
  }

  function update(elapsed, seated = false, inside = true) {
    if (!inside) return present ? reset() : wind;
    if (!present) {
      present = true;
      next = 15 + random() * 10;
    }
    clock += elapsed;
    if (start !== undefined && clock >= start + SPRING_GUST.end) {
      start = undefined;
      lastEnd = clock;
      next = clock + 45 + random() * 30;
    }
    if (seated && !wasSeated && start === undefined) {
      const earliest = lastEnd === undefined ? 10 : lastEnd + 32;
      if (clock >= earliest) next = Math.min(next, clock + 2.3);
    }
    wasSeated = seated;
    if (start === undefined && clock >= next) {
      start = clock;
      wind.event++;
      wind.poetic = random() < .35;
      wind.dialoguePhase = phases[Math.floor(random() * phases.length)];
    }
    const age = start === undefined ? -1 : clock - start;
    wind.age = age;
    wind.phase = age < 0 ? "calm" : age < 3 ? "rising" : age < SPRING_GUST.rise ? "passing" : age < SPRING_GUST.ease ? "peak" : "falling";
    wind.strength = springGustStrength(age);
    wind.x = wind.strength * SPRING_GUST.x * 1.15;
    wind.z = wind.strength * SPRING_GUST.z * 1.15;
    return wind;
  }
  update.reset = reset;
  return update;
}

export function createSpringGrove(parent, reduced, breezeRandom = Math.random) {
  const root = new THREE.Group();
  root.name = "Spring grove";
  parent.add(root);
  const random = seeded(24191);
  const { bark, canopy } = groveTrees(root, random, reduced);
  const distantHills = [
    [38, -37, 13, 15, 10], [55, -42, 19, 23, 13], [72, -47, 19, 29, 14],
    [83, -37, 15, 19, 12], [98, -43, 16, 23, 14], [23, -31, 12, 11, 13],
  ];
  batch(root, rockGeometry(true), new THREE.MeshLambertMaterial(), [0x819594, 0x9ba9a3, 0x768e90],
    distantHills.map(([x, z, sx, h, sz], i) => {
      const point = springPoint(x, z);
      return { at: [point.x, -3, point.z], scale: [sx, h, sz], rotation: [0, i * .57, 0], tint: i };
    }));
  const distantTrunks = [], distantCrowns = [];
  for (let tree = 0; tree < 10; tree++) {
    const { x, z } = springPoint(34 + tree * 5.3, -24.1 - (tree % 3) * 1.35);
    const y = terrainHeight(x, z), size = 1.5 + (tree % 4) * .2;
    distantTrunks.push({ at: [x, y + 1.5, z], scale: [.18, 3.2, .19],
      rotation: [0, tree, (tree % 3 - 1) * .07], tint: tree });
    for (let lobe = -1; lobe <= 1; lobe++) {
      distantCrowns.push({ at: [x + lobe * .86, y + 3.3 + (lobe === 0 ? .7 : 0), z],
        scale: [size, size * .79, size], rotation: [0, tree + lobe, 0], tint: tree + lobe + 1 });
    }
  }
  batch(root, new THREE.CylinderGeometry(.6, 1, 1, 5), new THREE.MeshLambertMaterial(), [0x8b796e], distantTrunks);
  batch(root, new THREE.IcosahedronGeometry(1), canopy, blossomColors, distantCrowns);
  const breeze = createGroveBreeze(breezeRandom);
  const canopyWind = { value: new THREE.Vector4() };
  let lastBreezeTime, inSpring = false;
  const restRock = shoreline(root, random);
  const { x, z } = SPRING_REST_ROCK;
  const rockRay = new THREE.Raycaster(new THREE.Vector3(x, terrainHeight(x, z) + 3, z), new THREE.Vector3(0, -1, 0));
  restRock.updateMatrixWorld(true);
  const perch = rockRay.intersectObject(restRock, false)[0].point;
  const accents = [];
  for (const [i, [dx, dz]] of [[-.57, -.33], [-.66, .16], [-.39, .45], [.22, .48], [.58, .34], [.65, -.14], [.25, -.46]].entries()) {
    rockRay.ray.origin.x = x + dx * SPRING_REST_ROCK.sx;
    rockRay.ray.origin.z = z + dz * SPRING_REST_ROCK.sz;
    const hit = rockRay.intersectObject(restRock, false)[0];
    const size = .10 + (i % 4) * .018;
    accents.push({ at: [hit.point.x, hit.point.y + .019, hit.point.z], scale: [size * 1.22, size, 1],
      rotation: [-Math.PI / 2, 0, i * 2.4], tint: i });
  }
  const petalsOnRock = batch(root, petalGeometry(2), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
    [0xffe9ed, 0xf5afca, 0xffddd9, 0xfff2ea], accents);
  petalsOnRock.name = "Spring stone petals";
  petalsOnRock.userData.ignoreTouchOcclusion = true;

  const restGlow = restStoneGlow(root, accents, reduced);
  const teach = addTutorialGlow(restRock, 1.031);
  const water = groveWater(root, parent);
  const petals = grovePetals(root, random, reduced);
  const materials = new Set();
  root.traverse((object) => {
    if (object.isMesh || object.isPoints) materials.add(object.material);
  });
  for (const material of materials) {
    if (!material.isShaderMaterial) {
      const sways = material === canopy || material === bark;
      const isStone = material === restRock.material;
      material.customProgramCacheKey = () => sways ? "spring-wind" : isStone ? "spring-rest-stone" : "spring";
      material.onBeforeCompile = (shader) => {
        if (isStone) {
          shader.uniforms.restLight = restGlow.surfaceLight;
          shader.uniforms.edgeLight = restGlow.edgeLight;
          shader.vertexShader = `varying vec3 stonePosition;\n${shader.vertexShader}`.replace(
            "#include <begin_vertex>", "#include <begin_vertex>\nstonePosition = position;");
          shader.fragmentShader = `uniform float restLight;\nuniform float edgeLight;\nvarying vec3 stonePosition;\n${shader.fragmentShader}`.replace(
            "#include <emissivemap_fragment>", `#include <emissivemap_fragment>
              vec2 offset = (stonePosition.xz - vec2(-.17, .10)) * vec2(1.55, 1.25);
              float haze = exp(-1.55 * dot(offset, offset)) * smoothstep(.22, .94, stonePosition.y);
              float edge = smoothstep(.52, .92, length(stonePosition.xz)) *
                smoothstep(-.42, .18, stonePosition.y);
              totalEmissiveRadiance += vec3(1.0, .87, .73) * restLight * haze
                + vec3(1., .97, .92) * edgeLight * edge;`);
        }
        if (sways) {
          shader.uniforms.groveWind = canopyWind;
          shader.vertexShader = `uniform vec4 groveWind;
${shader.vertexShader}`.replace("#include <project_vertex>", `
            #include <project_vertex>
            if (dot(groveWind.xy, groveWind.xy) > 0.0) {
              vec4 tip = vec4(transformed, 1.0);
              #ifdef USE_INSTANCING
                tip = instanceMatrix * tip;
              #endif
              float shelter = clamp(tip.y - 4.3, 0.0, 6.0);
              float delay = .10 + .08 * sin(tip.x * .31 + tip.z * .26);
              float response = smoothstep(delay, .74 + delay, length(groveWind.xy));
              float arrival = mix(.25, 3.8, smoothstep(-65.0, -29.0, tip.x));
              float gustFront = smoothstep(arrival, arrival + 1.4, groveWind.w);
              float sway = gustFront * response * (.098 + .036 * sin(groveWind.z * 1.9 + tip.x * .44 + tip.z * .37));
              mvPosition += modelViewMatrix * vec4(groveWind.x * shelter * sway, 0.0,
                groveWind.y * shelter * sway, 0.0);
              gl_Position = projectionMatrix * mvPosition;
            }
          `);
        }
      };
    }
  }
  return {
    restRock, perch,
    get restRim() { return root.visible ? restGlow.rim : 0; },
    wind: breeze(0, false, false),
    leave() {
      if (inSpring) petals.clear();
      inSpring = false;
      lastBreezeTime = undefined;
      breeze.reset();
    },
    teach,
    update(player, camera, elapsed, night, time, seated = false) {
      const distance = Math.hypot(camera.position.x - SPRING_POOL.x, camera.position.z - SPRING_POOL.z);
      // Let scene fog hide the grove before culling. The chase camera still
      // shortens against the same solid rocks and trunks.
      root.visible = distance < 94;
      const inside = insideSpring(player, inSpring);
      if (inSpring && !inside) petals.clear();
      inSpring = inside;
      const breezeStep = lastBreezeTime === undefined || elapsed === 0 ? 0 : Math.min(1, Math.max(0, time - lastBreezeTime));
      lastBreezeTime = inside ? time : undefined;
      const wind = breeze(breezeStep, seated, inside);
      water(player, camera, elapsed, night, time, root.visible, wind.strength);
      restGlow.update(seated && root.visible, time, night, root.visible &&
        Math.hypot(camera.position.x - SPRING_REST_ROCK.x, camera.position.z - SPRING_REST_ROCK.z) < 48);
      if (!root.visible) return;
      canopyWind.value.set(wind.x, wind.z, time, wind.age);
      bark.color.setRGB(1 - night * .15, 1 - night * .12, 1 - night * .06);
      canopy.color.setScalar(1.0 - night * .11);
      canopy.emissiveIntensity = .075 + night * .155;
      if (inside) petals.update(player, camera, elapsed, night, time, wind);
    },
  };
}
