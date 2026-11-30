import assert from "node:assert/strict";
import test from "node:test";
import { Matrix4, Scene, Vector3 } from "three";
import { cloudGeometry, createDreamWeather } from "../src/petal-dream-weather.js";

test("dream weather rotates through four modes and clears its shared pool", () => {
  const scene = new Scene();
  let seed = 57;
  const random = () => (((seed = (1664525 * seed + 1013904223) >>> 0)) / 2 ** 32);
  const weather = createDreamWeather(scene, true, cloudGeometry(), random);
  const root = scene.getObjectByName("Dream weather");
  const batches = [...root.children];
  const player = { x: -12, z: 0 };
  const order = [];
  const matrix = new Matrix4();
  const position = new Vector3();
  let previous;
  let elapsed = 0;
  let lastEnd = 0;
  let started = 0;
  let nearby = false;
  weather.reset();
  while (elapsed < 950 && order.length < 8) {
    const step = .125;
    elapsed += step;
    player.x = 15 * Math.sin(elapsed / 9);
    weather.update(step, player);
    if (weather.kind && !previous) {
      const delay = elapsed - lastEnd;
      if (order.length) assert(delay >= 45 && delay <= 90.125);
      else assert(delay >= 20 && delay <= 35.125);
      order.push(weather.kind);
      started = elapsed;
    }
    if (!weather.kind && previous) {
      assert(elapsed - started >= 15 && elapsed - started <= 25.125);
      assert.equal(root.visible, false);
      assert(batches.every(mesh => mesh.count === 0));
      lastEnd = elapsed;
    }
    for (const mesh of batches) {
      assert(mesh.count <= mesh.instanceMatrix.count);
      if (!mesh.count) continue;
      mesh.getMatrixAt(0, matrix);
      position.setFromMatrixPosition(matrix);
      nearby ||= Math.hypot(position.x - player.x, position.z - player.z) < 13;
    }
    previous = weather.kind;
  }
  assert.equal(order.length, 8);
  assert.equal(new Set(order.slice(0, 4)).size, 4);
  assert.equal(new Set(order.slice(4)).size, 4);
  assert.notEqual(order[3], order[4]);
  assert(nearby, "moving player should see nearby particles");

  weather.stop();
  weather.update(120, player);
  assert.equal(weather.kind, undefined);
  assert(batches.every(mesh => mesh.count === 0));
  weather.reset();
  weather.update(19, player);
  assert.equal(weather.kind, undefined);
  assert.deepEqual(root.children, batches);
});
