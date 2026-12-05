import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { createCameraRig } from "../src/camera.js";
import { PLAYER_RADIUS, blockingSolid, staticColliders } from "../src/collision.js";
import { BODY_RADIUS } from "../src/cotton-candy.js";
import { DAILY_WORLD, FOREST_DECOR, GOLDEN_GINKGO, GROUND_DECKS, HOME, MAP_FACILITIES, PIANO, ROUTE, SKY_GATE, TREES, WORLD_LIMIT, terrainHeight } from "../src/map.js";
import { jump, movePlayer, spawnPlayer } from "../src/motion.js";
import { SEASONAL_SPACE } from "../src/seasonal-space.js";
import { HABITAT, MOON_STORAGE } from "../src/cloud-house-layout.js";
import { CONSTRUCTION_SITES } from "../src/construction-sites.js";
import { createSpringGrove } from "../src/spring-grove.js";
import { SPRING_BOULDERS, SPRING_PATH, SPRING_POOL, SPRING_REST_ROCK, SPRING_TREES, SPRING_OUTLET_RANGE, FOREST_CREEK_LEVEL, forestCreekCenter, forestCreekHalfWidth, insideSpringClearing, insideSpringWestRidge, poolEdgeScale, springOutlet, springPoint, springWaterDepth } from "../src/spring-layout.js";

test("seasonal planning fits the existing world with one relocated spring site and an untouched ginkgo anchor", () => {
  const { spring, summer, autumn, winter } = SEASONAL_SPACE;
  const contains = ({ xMin, zMin, xMax, zMax }, { x, z }) => x >= xMin && x <= xMax && z >= zMin && z <= zMax;
  const locations = [HOME, HABITAT, MOON_STORAGE, DAILY_WORLD, PIANO, SKY_GATE, ...GROUND_DECKS,
    ...ROUTE.map(([x, z]) => ({ x, z }))];
  for (const region of Object.values(SEASONAL_SPACE)) {
    const { xMin, zMin, xMax, zMax } = region.bounds;
    assert.ok([xMin, zMin, xMax, zMax].every((axis) => Math.abs(axis) <= WORLD_LIMIT));
    assert.ok(contains(region.bounds, region.center));
    assert.ok(!locations.some((position) => contains(region.bounds, position)));
    if (region !== autumn) assert.ok(!CONSTRUCTION_SITES.some((site) => contains(region.bounds, site)));
  }
  assert.deepEqual(autumn.center, { x: 65, z: 32 });
  assert.ok(contains(autumn.bounds, GOLDEN_GINKGO));
  assert.ok(spring.bounds.xMax + 60 < autumn.bounds.xMin);
  assert.equal(summer.status, "reserved");
  assert.equal(winter.status, "reserved");
  assert.ok(contains(winter.bounds, { x: winter.lakeStudy.xMin, z: winter.lakeStudy.zMin }));
  assert.ok(contains(winter.bounds, { x: winter.lakeStudy.xMax, z: winter.lakeStudy.zMax }));
  assert.ok([...SPRING_TREES, ...SPRING_BOULDERS, SPRING_REST_ROCK].every((spot) => contains(spring.bounds, spot)));
  assert.ok(SPRING_PATH.every(([x, z]) => contains(spring.bounds, { x, z })));
  const pools = staticColliders("ground").filter(({ kind }) => kind === "spring-pool");
  assert.equal(pools.length, 0);

  const scene = new Scene();
  const grove = createSpringGrove(scene, true);
  const camera = new PerspectiveCamera();
  const root = scene.getObjectByName("Spring grove");
  camera.position.set(autumn.center.x, 5, autumn.center.z);
  grove.update({ ...autumn.center, y: 1 }, camera, .016, 0, 0);
  assert.equal(root.visible, false);
  camera.position.set(spring.center.x, 5, spring.center.z + 12);
  grove.update({ ...spring.center, y: 1 }, camera, .016, 0, 0);
  assert.equal(root.visible, true);
});

function walk(player, x, z, inspect = () => {}) {
  for (let frame = 0; frame < 240; frame++) {
    const dx = x - player.x, dz = z - player.z;
    const distance = Math.hypot(dx, dz);
    if (distance < .04) return;
    const fraction = Math.min(1, .11 / distance);
    const { fell } = movePlayer(player, dx * fraction, dz * fraction, 1 / 60);
    assert.equal(fell, false);
    inspect(player);
  }
}

test("the spring footpath provides a grounded round trip to the rest rock", () => {
  const start = springPoint(37, 14.3), rest = springPoint(74.1, 8.15);
  const player = spawnPlayer({ layer: "ground", ...start });
  const waypoints = [...SPRING_PATH, [rest.x, rest.z], ...SPRING_PATH.toReversed(), [start.x, start.z]];
  for (const [x, z] of waypoints) {
    walk(player, x, z);
    assert.ok(Math.hypot(x - player.x, z - player.z) < .05, `path blocked at ${x},${z}`);
    assert.equal(player.grounded, true);
  }
  const { x, z } = SPRING_REST_ROCK;
  assert.equal(blockingSolid("ground", x, terrainHeight(x, z), z)?.kind, "rock");
  assert.ok(!MAP_FACILITIES.some(({ position }) => Math.hypot(position.x - x, position.z - z) < 16));
});

test("the hidden entrance has room on both sides of the turn", () => {
  const [from, to] = SPRING_PATH.slice(3, 5);
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const nx = (from[1] - to[1]) / length, nz = (to[0] - from[0]) / length;
  for (const progress of [0, .25, .5, .75, 1]) {
    const cx = from[0] + (to[0] - from[0]) * progress;
    const cz = from[1] + (to[1] - from[1]) * progress;
    const free = [-1, 1].map((side) => {
      for (let distance = 0; distance < 3; distance += .05) {
        const x = cx + nx * distance * side, z = cz + nz * distance * side;
        if (blockingSolid("ground", x, terrainHeight(x, z), z)) return distance;
      }
      return 3;
    });
    assert.ok(free.every((side) => side >= .65), "the turn is pinched against a collider");
    assert.ok(free[0] + free[1] + PLAYER_RADIUS * 2 >= BODY_RADIUS * 2 * 2.5);
  }
});

test("the hill reaches the raised viewing stone without a jump and the western gap is blocked", () => {
  const entry = springPoint(74.1, 12.6);
  const bank = springPoint(74.1, 8.15);
  const player = spawnPlayer({ ...entry, layer: "ground" });
  const start = player.y;
  walk(player, bank.x, bank.z, (pose) => assert.equal(pose.grounded, true));
  assert.ok(Math.hypot(player.x - bank.x, player.z - bank.z) < .05);
  assert.ok(player.y > start + .7);
  for (const [x,z] of [[28, -9], [29, -13]]) {
    const point = springPoint(x, z);
    assert.equal(blockingSolid("ground", point.x, terrainHeight(point.x, point.z), point.z)?.kind, "rock");
  }
});

test("the western cliff fills the full old passage at ground and jump height", () => {
  for (let z = -67; z <= -37; z += .25) {
    for (let x = -77; x <= -71.5; x += .25) {
      const y = terrainHeight(x, z);
      for (const height of [0, 2.5]) {
        assert.equal(blockingSolid("ground", x, y + height, z)?.kind, "rock", `west ridge gap at ${x},${z},${height}`);
      }
    }
  }
  assert.ok([...TREES, ...SPRING_TREES, ...FOREST_DECOR].every(({x,z}) => !insideSpringWestRidge(x,z)));
});

test("the filled western corridor rejects a run or jump from either end and from the valley", () => {
  for (const [x, z, targetX, targetZ] of [
    [-74.5, -34.5, -74.5, -40], [-67.3, -71, -75, -66], [-64.5, -55, -74.5, -55],
  ]) {
    for (const jumping of [false, true]) {
      const player = spawnPlayer({ layer: "ground", x, z });
      assert.ok(Math.hypot(x - player.x, z - player.z) < .1, "approach must begin at an open foothold");
      if (jumping) assert.equal(jump(player), true);
      for (let frame = 0; frame < 85; frame++) {
        const length = Math.hypot(targetX - player.x, targetZ - player.z);
        if (length < .04) break;
        const speed = Math.min(.23, length) / length;
        assert.equal(movePlayer(player, (targetX - player.x) * speed, (targetZ - player.z) * speed, 1 / 60).fell, false);
      }
      assert.ok(Math.hypot(targetX - player.x, targetZ - player.z) > 1.3, "blocked approach let Moon enter the old passage");
      assert.equal(blockingSolid("ground", player.x, player.y, player.z), undefined, "Moon ended embedded in rock");
    }
  }
  for (const z of [-66, -53, -39]) {
    const restored = spawnPlayer({ layer: "ground", x: -75, z });
    assert.ok(!insideSpringWestRidge(restored.x, restored.z));
    assert.equal(blockingSolid("ground", restored.x, restored.y, restored.z), undefined);
  }
});

test("the three forest approaches remain grounded and passable both ways", () => {
  const routes = [
    [[34, 14.4], [38, 14.3], [43, 14], [48, 13.8]],
    [[62.8, 25], [62.5, 22], [62.0, 20], [61.6, 17.8], [61, 14]],
    [[90.3, 6.6], [87.6, 6.5], [83.5, 6.1], [80, 6.6]],
  ];
  for (const route of routes) {
    const start = springPoint(...route[0]), end = springPoint(...route.at(-1));
    assert.equal(insideSpringClearing(start.x, start.z), false);
    assert.equal(insideSpringClearing(end.x, end.z), true);
    const player = spawnPlayer({ ...start, layer: "ground" });
    for (const [x, z] of [...route.slice(1), ...route.toReversed()]) {
      const goal = springPoint(x, z);
      walk(player, goal.x, goal.z, (pose) => assert.equal(pose.grounded, true));
      assert.ok(Math.hypot(player.x - goal.x, player.z - goal.z) < .05, `blocked entrance waypoint ${x},${z}`);
    }
  }
});

test("the dry banks and shallow ford connect the meadow to both sides of the pond", () => {
  const start = springPoint(63, 9.5);
  const routes = [
    [[60, 8], [57.9, 5.4], [57.8, 2], [56.5, .6], [56, -1.1], [55, -2.4], [55, -3.4], [56.9, -6.7], [57.3, -9.5]],
    [[68.8, 9.4], [74.1, 8.15], [77.7, 5.7], [78, 3.1], [78, -.7], [77.5, -3.3], [77.6, -8.2]],
  ];
  for (const route of routes) {
    const player = spawnPlayer({ ...start, layer: "ground" });
    for (const [x, z] of route) {
      const goal = springPoint(x, z);
      walk(player, goal.x, goal.z, (pose) => {
        assert.equal(pose.grounded, true);
        assert.ok(springWaterDepth(pose.x, pose.y, pose.z) <= .25);
      });
      assert.ok(Math.hypot(player.x - goal.x, player.z - goal.z) < .05, `blocked bank waypoint ${x},${z}`);
    }
  }
});

test("the outlet descends continuously from the pond into the local forest riverbed", () => {
  const [start, end] = SPRING_OUTLET_RANGE;
  let previous = SPRING_POOL.y;
  for (let index = 0; index <= 100; index++) {
    const z = index === 100 ? end : start + (end - start) * index / 100;
    const { x, y } = springOutlet(z);
    assert.ok(y <= previous);
    assert.ok(terrainHeight(x, z) < y - .035, `dry creek bed at ${z}`);
    if (index === 100) {
      assert.ok(Math.abs(z - forestCreekCenter(x)) < forestCreekHalfWidth(x));
      assert.ok(Math.abs(y - FOREST_CREEK_LEVEL) < .02);
    }
    previous = y;
  }
});

test("the western flower woodland can be crossed and looped without leaving the ground", () => {
  const route = [[42, 14], [42, 8], [40.8, 4], [41, -.1], [43.5, -6.5], [48.8, -8],
    [49, -3], [47, -.3], [45.2, 3], [43.9, 7], [42, 14]];
  const player = spawnPlayer({ ...springPoint(...route[0]), layer: "ground" });
  for (const [x, z] of route.slice(1)) {
    const goal = springPoint(x, z);
    walk(player, goal.x, goal.z, (pose) => assert.equal(pose.grounded, true));
    assert.ok(Math.hypot(player.x - goal.x, player.z - goal.z) < .05, `blocked woodland waypoint ${x},${z}`);
  }
});

test("the shallow pool supports walking in and out of three banks and jumping from its bed", () => {
  for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 36) {
    const x = SPRING_POOL.x + Math.cos(angle) * SPRING_POOL.radiusX * poolEdgeScale(angle);
    const z = SPRING_POOL.z + Math.sin(angle) * SPRING_POOL.radiusZ * poolEdgeScale(angle);
    const outlet = springOutlet(z);
    if (!outlet || Math.abs(x - outlet.x) > outlet.halfWidth * 2) assert.ok(terrainHeight(x, z) >= SPRING_POOL.y - .04);
  }
  const { x, z, y } = SPRING_POOL;
  for (const start of [springPoint(63, 10), springPoint(54, -7), springPoint(80, -4)]) {
    const player = spawnPlayer({ ...start, layer: "ground" });
    walk(player, x, z, (pose) => assert.equal(pose.grounded, true));
    assert.ok(Math.hypot(player.x - x, player.z - z) < .05);
    const depth = springWaterDepth(player.x, player.y, player.z);
    assert.ok(depth >= BODY_RADIUS * 2 * .10 && depth <= BODY_RADIUS * 2 * .20);
    assert.equal(jump(player), true);
    let highest = player.y;
    for (let frame = 0; frame < 80; frame++) {
      movePlayer(player, .025, 0, 1 / 60);
      highest = Math.max(highest, player.y);
    }
    assert.ok(highest > y + 1);
    assert.equal(player.grounded, true);
    assert.equal(player.y, terrainHeight(player.x, player.z));
    walk(player, start.x, start.z);
    assert.ok(Math.hypot(player.x - start.x, player.z - start.z) < .05);
    assert.equal(springWaterDepth(player.x, player.y, player.z), 0);
  }
});

test("walking in the pool creates ripples that expire while standing still", () => {
  const scene = new Scene(), camera = new PerspectiveCamera();
  const { x, z, y } = SPRING_POOL;
  const player = spawnPlayer({ layer: "ground", x, z });
  camera.position.set(x, y + 4, z + 6);
  const grove = createSpringGrove(scene, true);
  const ripples = scene.getObjectByName("Spring pool").material.uniforms.walkRipples.value;
  grove.update(player, camera, 0, 0, 0);
  grove.update(player, camera, .1, 0, .1);
  assert.ok(ripples.every(({ z }) => z === 1));
  player.x += .12;
  grove.update(player, camera, .02, 0, .12);
  assert.equal(ripples.filter(({ z }) => z === 0).length, 1);
  grove.update(player, camera, .1, 0, .22);
  assert.ok(ripples.some(({ z }) => z > 0 && z < 1));
  grove.update(player, camera, 1, 0, 1.22);
  assert.ok(ripples.every(({ z }) => z === 1));
});

test("the seated stone glow breathes softly and fades in one and a half seconds", () => {
  const scene = new Scene(), camera = new PerspectiveCamera();
  const { x, z } = SPRING_REST_ROCK;
  const player = spawnPlayer({ layer: "ground", x, z });
  camera.position.set(x, player.y + 3, z + 4);
  const grove = createSpringGrove(scene, true);
  const motes = scene.getObjectByName("Spring stone motes");
  const groundLight = scene.getObjectByName("Spring stone ground light");
  const shader = { uniforms: {}, vertexShader: "#include <begin_vertex>", fragmentShader: "#include <emissivemap_fragment>" };
  grove.restRock.material.onBeforeCompile(shader);
  const glow = shader.uniforms.restLight;
  grove.update(player, camera, 0, 0, 0);
  assert.equal(glow.value, 0);
  assert.equal(motes.visible, false);
  assert.equal(groundLight.visible, false);
  assert.equal(grove.restRim, 0);
  grove.update(player, camera, .1, 0, .1, true);
  grove.update(player, camera, .1, 0, .25, true);
  const faint = glow.value;
  grove.update(player, camera, .1, 0, 1.6, true);
  assert.ok(faint > 0 && glow.value > faint);
  const daylight = glow.value;
  grove.update(player, camera, .1, 1, 1.6, true);
  assert.ok(glow.value > daylight);
  assert.ok(motes.visible);
  assert.equal(motes.geometry.attributes.position.count, 18);
  assert.ok(groundLight.visible && grove.restRim > 0);
  grove.update(player, camera, .1, 1, 2);
  grove.update(player, camera, .1, 1, 3.49);
  assert.ok(glow.value > 0);
  grove.update(player, camera, .1, 1, 3.5);
  assert.equal(glow.value, 0);
  assert.equal(motes.visible, false);
  assert.equal(groundLight.visible, false);
  assert.equal(grove.restRim, 0);
});

test("a random breeze eases the bounded petal pool in and out", () => {
  for (const reduced of [true, false]) {
    const scene = new Scene(), camera = new PerspectiveCamera();
    const { x, z, y } = SPRING_POOL;
    const player = spawnPlayer({ layer: "ground", x, z });
    camera.position.set(x, y + 4, z + 6);
    const grove = createSpringGrove(scene, reduced, () => .5);
    const petals = scene.getObjectByName("Drifting cherry petals");
    const calm = reduced ? 51 : 84;
    const cap = reduced ? 145 : 238;
    let time = 0;
    function countAt(end) {
      while (time + .001 < end) {
        const dt = Math.min(.1, end - time);
        time += dt;
        grove.update(player, camera, dt, 0, time);
      }
      return petals.count;
    }
    const layers = scene.getObjectByName("Spring wind · river, eddies and water");
    assert.equal(countAt(19.5), calm);
    assert.equal(layers.visible, false);
    assert.equal(countAt(24), calm);
    const rising = layers.count;
    assert.ok(rising > 0 && rising < cap);
    assert.equal(countAt(29), calm);
    assert.equal(layers.visible, true);
    assert.equal(layers.count, cap);
    assert.ok(layers.count + calm > calm * 3 && layers.count + calm < calm * 4);
    countAt(35);
    assert.ok(layers.count > 0 && layers.count < cap);
    countAt(38.5);
    assert.equal(layers.visible, false);
    assert.equal(layers.count, 0);
    grove.leave();
    assert.equal(layers.visible, false);
    assert.equal(petals.visible, false);
    assert.equal(petals.instanceMatrix.count, calm);
    assert.equal(layers.instanceMatrix.count, cap);
  }
});

test("the approach screens the falls before the meadow and the viewing bank reveal it", () => {
  for (const reduced of [false, true]) {
    const root = new Scene();
    createSpringGrove(root, reduced);
    root.updateMatrixWorld(true);
    const falls = root.getObjectByName("Spring waterfall");
    const vertices = falls.geometry.attributes.position;
    const { widthSegments, heightSegments } = falls.geometry.parameters;
    const samples = [];
    for (let row = 1; row < heightSegments; row += 2) {
      for (const col of [3, 5, 7]) {
        samples.push(falls.localToWorld(new Vector3().fromBufferAttribute(vertices, row * (widthSegments + 1) + col)));
      }
    }

    function visibleFalls(x, z, yaw, pitchDrag = -46, inFrame = false, distance = 8) {
      const camera = new PerspectiveCamera(51, 1.6, .1, 180);
      const rig = createCameraRig(camera, yaw, distance);
      rig.look(0, pitchDrag);
      rig.update(spawnPlayer({ ...springPoint(x, z), layer: "ground" }), 1 / 60, true);
      camera.updateMatrixWorld(true);
      return samples.filter((point) => {
        const projected = point.clone().project(camera);
        if (inFrame && Math.max(Math.abs(projected.x), Math.abs(projected.y), Math.abs(projected.z)) > 1) return false;
        const direction = point.clone().sub(camera.position);
        const ray = new Raycaster(camera.position, direction.clone().normalize(), 0, direction.length() - .1);
        return !ray.intersectObjects(root.children, true).some(({ object }) => !object.material.transparent);
      }).length;
    }

    for (const [x, z, yaw] of [[40, 14.3, -.7], [45, 14, -.65], [49, 13.8, -.56]]) {
      const visible = visibleFalls(x, z, yaw);
      assert.ok(visible <= samples.length * .25, `waterfall exposed too early at ${x},${z}: ${visible}/${samples.length}`);
    }
    assert.ok(visibleFalls(63, 7.5, -.1, -30, true) >= samples.length * .8);
    assert.ok(visibleFalls(74.1, 6, .44, -36, true, 8) >= samples.length * .65);
  }
});
