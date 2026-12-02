import assert from "node:assert/strict";
import test from "node:test";
import { Group, PerspectiveCamera } from "three";
import { createWinterFeather } from "../src/winter-feather.js";
import { WINTER_ENTRY, winterHeight } from "../src/winter-layout.js";

test("the winter feather renders its first drop and keeps animating after landing", () => {
  const previousDocument = globalThis.document;
  globalThis.document = {
    createElement: () => ({ getContext: () => ({ fillText() {} }) }),
  };
  try {
    const parent = new Group();
    const cue = [];
    const feather = createWinterFeather(event => cue.push(event), () => 0);
    const player = { ...WINTER_ENTRY, y: winterHeight(WINTER_ENTRY.x, WINTER_ENTRY.z) };
    const camera = new PerspectiveCamera();
    camera.position.set(player.x, player.y + 2, player.z + 8);
    camera.lookAt(player.x, player.y + 1, player.z);
    camera.updateMatrixWorld(true);
    feather.enter(parent);
    feather.update(14.75, player, camera, 0, false);
    assert.equal(feather.visible, false);
    feather.update(.25, player, camera, 1, false);
    assert.equal(feather.visible, true);
    assert.deepEqual(cue, ["fall"]);
    const [vane, filament] = parent.children[0].children[0].children;
    assert.equal(filament.material.emissiveIntensity, .5);
    assert.equal(vane.material.emissiveIntensity, .375);
    for (let i = 0; i < 28; i++) feather.update(.25, player, camera, 1, true);
    assert(feather.near(player));
    assert(filament.material.emissiveIntensity > .5);
    feather.leave();
    assert.equal(feather.visible, false);
    feather.enter(parent);
    feather.update(15, player, camera, 0, false);
    assert.deepEqual(cue, ["fall", "near", "fall"]);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});
