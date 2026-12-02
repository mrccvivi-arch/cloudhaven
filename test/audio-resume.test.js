import assert from "node:assert/strict";
import test from "node:test";
import { createAudio } from "../src/audio.js";

test("one touch shares its pending audio resume and a rejected unlock can be retried", async () => {
  let calls = 0, resolve, reject;
  class AudioContext {
    state = "suspended";
    createGain() { return { gain: {}, connect() {} }; }
    resume() {
      calls++;
      return new Promise((onResume, onFailure) => {
        resolve = () => { this.state = "running"; onResume(); };
        reject = onFailure;
      });
    }
  }
  globalThis.window = { webkitAudioContext: AudioContext };
  globalThis.document = { hidden: false };

  const mixer = createAudio({ enabled: true, volume: .65 });
  const capturedTouch = mixer.activate();
  const whaleTouch = mixer.activate();
  assert.equal(calls, 1);
  reject(new Error("Audio unlock rejected"));
  assert.deepEqual(await Promise.all([capturedTouch, whaleTouch]), [false, false]);

  const nextTouch = mixer.activate();
  assert.equal(calls, 2);
  resolve();
  assert.equal(await nextTouch, true);
});
