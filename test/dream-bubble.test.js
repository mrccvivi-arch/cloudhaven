import assert from "node:assert/strict";
import test from "node:test";
import { AmbientLight, Color, Group, PerspectiveCamera, Scene, Vector3 } from "three";
import {
  createDreamBubbleRide, createWakeBubble, DREAM_BUBBLE_TRAVEL, sampleDreamBubble,
} from "../src/dream-bubble.js";

test("dream bubble raises Moon, conceals the cut and completes the descent", () => {
  const start = sampleDreamBubble(0);
  const grown = sampleDreamBubble(2);
  const cut = sampleDreamBubble(DREAM_BUBBLE_TRAVEL.cut);
  const end = sampleDreamBubble(DREAM_BUBBLE_TRAVEL.duration);
  assert.equal(start.lift, 0);
  assert.equal(grown.growth, 1);
  assert.equal(grown.lift, 0);
  assert(cut.fog > .98 && cut.lift > 2.5);
  assert(end.done && end.lift === 0 && end.fog === 0);
});

test("the fog renders behind Moon and restores scene state after every frame", () => {
  const scene = new Scene();
  const camera = new PerspectiveCamera();
  const moon = new Group();
  const light = new AmbientLight();
  const ride = createDreamBubbleRide();
  const wake = createWakeBubble(scene);
  scene.background = new Color("skyblue");
  const background = scene.background;
  scene.add(moon, light, ride.root);
  wake.update(1, true);
  assert(wake.root.visible);
  wake.update(1, false);
  assert(!wake.root.visible);
  const time = DREAM_BUBBLE_TRAVEL.cut;
  const sample = sampleDreamBubble(time);
  ride.update(time, sample, new Vector3(2, 4, 7), undefined, true);
  const masks = [];
  let clears = 0;
  const renderer = {
    autoClear: true,
    render(rendered, view) {
      masks.push({ active: rendered === scene, moon: moon.layers.test(view.layers),
        bubble: ride.root.layers.test(view.layers), light: light.layers.test(view.layers) });
    },
    clearDepth() { clears++; },
  };
  ride.render(renderer, scene, camera, moon, sample.fog);
  assert.deepEqual(masks, [
    { active: true, moon: false, bubble: false, light: true },
    { active: false, moon: false, bubble: false, light: true },
    { active: true, moon: true, bubble: true, light: true },
  ]);
  assert.equal(clears, 1);
  assert.equal(camera.layers.mask, 1);
  assert.equal(moon.layers.mask, 1);
  assert.equal(light.layers.mask, 1);
  assert.equal(scene.background, background);
  assert.equal(renderer.autoClear, true);
  const fail = { ...renderer, render() { throw new Error("render interrupted"); } };
  assert.throws(() => ride.render(fail, scene, camera, moon, sample.fog), /interrupted/);
  assert.equal(camera.layers.mask, 1);
  assert.equal(moon.layers.mask, 1);
  assert.equal(scene.background, background);
  ride.reset();
  assert.equal(ride.root.parent, null);
  assert(!ride.root.visible);
});
