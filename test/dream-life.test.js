import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Scene } from "three";
import { createDreamLife } from "../src/dream-life.js";
import { dreamHeight } from "../src/petal-dream-layout.js";

test("dream animals overlap, finish independently, and reuse one scene on re-entry", () => {
  const scene = new Scene();
  const completions = [];
  const life = createDreamLife(scene, true, event => completions.push(event), () => .5);
  const camera = new PerspectiveCamera();
  camera.position.set(72, 3, 20);
  camera.lookAt(72, 1.5, 10);
  const player = { x: 72, z: 10 };
  const school = scene.getObjectByName("Wind goldfish");
  const snail = scene.getObjectByName("Pearl snail");
  const butterfly = scene.getObjectByName("Pearl butterfly");
  life.reset();
  let previous;
  for (let step = 0; step < 300; step++) {
    player.x += .009;
    life.update(.1, player, camera);
    if (step === 100) assert(!school.visible && snail.visible);
    if (step === 190) previous = school.children[0].position.clone();
  }
  assert(school.visible && snail.visible && butterfly.visible);
  assert(school.children[0].position.distanceTo(previous) > 3);
  assert(Math.abs(snail.position.y - dreamHeight(snail.position.x, snail.position.z)) < .001);
  assert(butterfly.position.y - dreamHeight(butterfly.position.x, butterfly.position.z) < 1);
  for (let i = 0; i < 120; i++) life.update(.1, player, camera);
  assert.equal(completions.length, 1);
  assert.equal(life.waterTransition.phase, "available");
  assert(!school.visible && snail.visible);

  life.stop();
  assert(!school.visible && !snail.visible && !butterfly.visible);
  assert.equal(life.waterTransition.phase, "idle");
  life.update(1, player, camera);
  assert(!school.visible);
  life.reset();
  life.update(1, player, camera);
  assert(!school.visible);
  assert.equal(scene.children.length, 1);
  assert.equal(scene.getObjectByName("Wind goldfish"), school);
});
