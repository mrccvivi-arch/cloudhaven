import assert from "node:assert/strict";
import test from "node:test";
import { HABITAT, LEGACY_MOON_STORAGE, MOON_STORAGE, cloudFloat, cloudFloor } from "../src/cloud-house-layout.js";
import { DAILY_WORLD, HOME, MAP_FACILITIES, availableSpot, canReadDailyWorld, hasMoonlight, terrainHeight, withinWorld } from "../src/map.js";
import { retreatPoint } from "../src/moon-retreat-layout.js";
import { jump, movePlayer, spawnPlayer } from "../src/motion.js";
import { readSave } from "../src/save.js";
import { addMaterial, transferMaterial } from "../src/materials.js";

test("the floating habitat can be jumped onto, carries the player and can be left", () => {
  const player = spawnPlayer({ layer: "ground", x: HABITAT.x - 5.4, z: HABITAT.z,
    y: terrainHeight(HABITAT.x - 5.4, HABITAT.z) });
  for (let i = 0; i < 30; i++) movePlayer(player, .08, 0, .01);
  assert.equal(player.y, terrainHeight(player.x, player.z));
  assert.equal(availableSpot(player), undefined);
  assert.ok(jump(player));
  for (let i = 0; i < 103; i++) {
    movePlayer(player, i < 51 ? .08 : 0, 0, .01, undefined, cloudFloat(i * .01));
  }
  assert.ok(player.grounded && player.x > HABITAT.x - 2);
  for (let i = 0; i < 440; i++) {
    const offset = cloudFloat(i * .027);
    movePlayer(player, 0, 0, .01, undefined, offset);
    assert.ok(player.grounded);
    assert.equal(player.y, cloudFloor(player.x, player.z, offset));
  }
  assert.ok(hasMoonlight(player));
  for (let i = 0; i < 130; i++) movePlayer(player, -.08, 0, .01);
  assert.ok(player.grounded && player.x < HABITAT.x - 4 && player.y === terrainHeight(player.x, player.z));
  assert.ok(!MAP_FACILITIES.some(({ id }) => ["home", "energy-altar", "daily-world", "chest"].includes(id)));
});

test("storage remains available at the new cloud and preserves inventory and a saved pose", () => {
  const position = { ...MOON_STORAGE, y: cloudFloor(MOON_STORAGE.x, MOON_STORAGE.z) };
  assert.equal(availableSpot(position)?.id, "chest");
  assert.equal(availableSpot({ ...position, ...LEGACY_MOON_STORAGE }), undefined);
  assert.equal(availableSpot({ ...position, y: terrainHeight(position.x, position.z) })?.id, "chest");
  assert.ok(canReadDailyWorld(DAILY_WORLD));
  const migrated = readSave({ pose: position, storedMaterials: { branch: 4 } });
  assert.equal(migrated.pose.x, position.x);
  assert.ok(spawnPlayer(migrated.pose, .04).y > terrainHeight(position.x, position.z));
  assert.equal(migrated.storedMaterials.branch, 4);
  assert.deepEqual(readSave({}).pose, HOME);
});

test("Moon can walk from the original forest to the upper retreat and back without falling", () => {
  const approach = [[-27, 1.4], [-22, 1], [-19, .8], [-16, 1.3], [-12, 3.1], [-8, 4.5],
    [-3.8, 4.75], [.8, 3.3], [5.4, 1.55], [9.8, .75], [13.7, 1.6], [17.3, 4.1], [21, 3.5]]
    .map(([x, z]) => retreatPoint(x, z));
  const start = { x: 75, z: 50.4 };
  const player = spawnPlayer({ ...start, layer: "ground" });
  for (const { x, z } of [...approach, ...approach.slice(0, -1).reverse(), start]) {
    let steps = 0;
    while (Math.hypot(x - player.x, z - player.z) > .08) {
      assert.ok(steps++ < 380, "The route must remain walkable");
      const dx = x - player.x, dz = z - player.z;
      const stride = .06 / Math.hypot(dx, dz);
      assert.equal(movePlayer(player, dx * stride, dz * stride, .01).fell, false);
      assert.ok(player.grounded && Math.abs(player.y - terrainHeight(player.x, player.z)) < .08);
    }
  }
  const edge = spawnPlayer({ ...retreatPoint(21, 3.5), layer: "ground" });
  for (let i = 0; i < 160; i++) movePlayer(edge, 0, .06, .01);
  assert.ok(edge.grounded && withinWorld("ground", edge.x, edge.z, .45) && edge.z < 57);
});

test("material transfers conserve counts and round-trip through saves", () => {
  const state = readSave({ inventory: { wood: 2 } });
  assert.equal(state.materials.branch, 0);
  assert.equal(addMaterial(state, "branch", 2), true);
  assert.equal(transferMaterial(state, "branch", true), true);
  assert.equal(transferMaterial(state, "branch", true), true);
  assert.equal(transferMaterial(state, "branch", true), false);
  assert.equal(transferMaterial(state, "constructor", false), false);
  const reloaded = readSave(JSON.parse(JSON.stringify(state)));
  assert.equal(reloaded.storedMaterials.branch, 2);
  assert.equal(reloaded.materials.branch, 0);
  assert.equal(transferMaterial(reloaded, "branch", false), true);
  assert.equal(reloaded.storedMaterials.branch, 1);
  assert.equal(reloaded.materials.branch, 1);
  assert.equal(readSave({ storedMaterials: { branch: -4, stone: 1.5 } }).storedMaterials.branch, 0);
});
