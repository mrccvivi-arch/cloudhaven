import assert from "node:assert/strict";
import test from "node:test";
import { DREAM_ENTRY, PETAL_DREAM, dreamHeight, dreamWalkable } from "../src/petal-dream-layout.js";
import { MOVE_SPEED, jump, movePlayer, spawnPlayer } from "../src/motion.js";

test("dream entry, ring and perimeter use normal ground movement", () => {
  const player = spawnPlayer(DREAM_ENTRY);
  assert.equal(player.y, dreamHeight(player.x, player.z));
  const dt = .01;
  for (let i = 0; i < 185; i++) movePlayer(player, 0, -MOVE_SPEED * dt, dt);
  assert(player.z < 9 && player.grounded);
  assert(jump(player));
  for (let i = 0; i < 30; i++) movePlayer(player, 0, -MOVE_SPEED * dt, dt);
  assert(player.y > dreamHeight(player.x, player.z) + 1);
  for (let i = 0; i < 1000; i++) movePlayer(player, 0, -MOVE_SPEED * dt, dt);
  assert(dreamWalkable(player.x, player.z) && player.z < -44 && player.grounded);

  const ring = spawnPlayer({ layer: PETAL_DREAM, x: 0, z: 23 });
  for (let i = 1; i <= 600; i++) {
    const angle = i / 600 * Math.PI * 2;
    const x = 28 * Math.sin(angle);
    const z = -3 + 26 * Math.cos(angle);
    movePlayer(ring, x - ring.x, z - ring.z, .04);
    assert(Math.hypot(ring.x - x, ring.z - z) < .35, "stem blocks the ring");
  }
});
