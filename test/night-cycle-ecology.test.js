import assert from "node:assert/strict";
import test from "node:test";
import { Group, Vector3 } from "three";
import { advanceCycle, CYCLE_LENGTH, DAY_LENGTH, NIGHT_LENGTH, normalizeWorldTime } from "../src/day-night.js";
import { createSummerNightWonders } from "../src/summer-night-wonders.js";
import { createAuroraSchedule, readWinterAurora } from "../src/winter-aurora.js";

test("two world cycles keep fireworks and auroras inside the night and reuse the same objects", () => {
  const state = { worldTime: 0, moonlightEnergy: 100, winterAurora: readWinterAurora() };
  const root = new Group(), moon = new Vector3(.47, .2, .88).normalize();
  const fireworks = createSummerNightWonders(root, () => .37);
  const nodes = [...root.children[0].children];
  const aurora = createAuroraSchedule(() => .98);
  const auroraVisible = [false, false];
  let lastVisibleAt = 0;
  for (let step = 0; step < 2 * CYCLE_LENGTH * 4; step++) {
    const now = step / 4;
    let opacity = 0;
    aurora(state, .25, (_, alpha) => { opacity = alpha; });
    // Viewing the show changes the camera and dialogue only.
    fireworks.update(.016, state.worldTime, moon, 540, now * 1000, undefined, undefined, step % 2 !== 0);
    const visible = nodes.some(node => node.visible);
    if (state.worldTime < DAY_LENGTH) {
      assert(!fireworks.active && !visible);
      assert.equal(opacity, 0);
      lastVisibleAt = now + .25;
    } else {
      if (visible) lastVisibleAt = now;
      assert(now - lastVisibleAt < 4, "nighttime fireworks should not go quiet for long");
      if (opacity > .5) auroraVisible[Math.floor(now / CYCLE_LENGTH)] = true;
      if (state.worldTime === DAY_LENGTH) assert(state.moonlightEnergy < 50);
    }
    advanceCycle(state, .25, true);
  }
  assert.deepEqual(auroraVisible, [true, true]);
  assert(Math.abs(state.moonlightEnergy - 100) < 1e-8);
  assert.deepEqual(root.children[0].children, nodes);
});

test("the summer dream starts at night, then follows the regular cycle", () => {
  const root = new Group(), moon = new Vector3(.47, .2, .88).normalize();
  const fireworks = createSummerNightWonders(root, () => .37);
  for (let elapsed = 0; elapsed <= CYCLE_LENGTH + 2; elapsed += .25) {
    const time = normalizeWorldTime(DAY_LENGTH + elapsed);
    fireworks.update(.016, time, moon, 540, elapsed * 1000, undefined, elapsed);
    if (time < DAY_LENGTH) {
      assert(!fireworks.active && root.children[0].children.every(node => !node.visible));
    }
    if (elapsed === 2 || elapsed === CYCLE_LENGTH + 2) assert(fireworks.active);
    if (elapsed === NIGHT_LENGTH) assert.equal(time, 0);
  }
  fireworks.clear();
  assert(root.children[0].children.every(node => !node.visible));
});
