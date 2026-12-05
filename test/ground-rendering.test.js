import assert from "node:assert/strict";
import test from "node:test";
import { Color, Scene } from "three";
import { BRIDGE_RAMPS, FOREST_BRIDGE_TRAILS, GROUND_DECKS, rampHeight, terrainHeight } from "../src/map.js";
import { createWorld } from "../src/world.js";

const scene = new Scene();
const { updateForestPalette } = createWorld(scene);
const ground = scene.children[0];
test("unused forest ledges have neither visible tops nor walkable decks", () => {
  assert.deepEqual(GROUND_DECKS.map(({ id }) => id), ["creek-bridge"]);
  assert.ok(!ground.children.some((mesh) => mesh.material?.color?.getHex() === 0x779e65));
});

test("forest paths stay above grass between vertices and feather into it", () => {
  assert.equal(ground.getObjectByName("Forest rainbow trail"), undefined);
  assert.equal(ground.getObjectByName("Forest altar trail"), undefined);
  assert.equal(ground.getObjectByName("Forest main trail"), undefined);
  assert.equal(ground.getObjectByName("Forest grove trail"), undefined);
  for (const { id } of FOREST_BRIDGE_TRAILS) {
    const ramp = BRIDGE_RAMPS.find((entry) => entry.id === id);
    const mesh = ground.getObjectByName("Forest bridge trail " + id);
    assert.equal(mesh.material.polygonOffset, true);
    assert.ok(mesh.material.polygonOffsetUnits < 0);
    const vertices = mesh.geometry.attributes.position;
    const colors = mesh.geometry.attributes.color;
    const indices = mesh.geometry.index.array;
    assert.equal(colors.itemSize, 4);
    assert.equal(colors.getW(0), 0);
    assert.ok(colors.array.some((alpha, i) => i % 4 === 3 && alpha === 1));
    const divisions = 8;
    for (let i = 0; i < indices.length; i += 3) {
      for (let a = 0; a <= divisions; a++) {
        for (let b = 0; a + b <= divisions; b++) {
          const coord = (axis) => (a * vertices.getComponent(indices[i], axis) +
            b * vertices.getComponent(indices[i + 1], axis) +
            (divisions - a - b) * vertices.getComponent(indices[i + 2], axis)) / divisions;
          const x = coord(0), z = coord(2);
          const groundY = (z - ramp.bridgeZ) * (z - ramp.landZ) <= .001
            ? rampHeight(ramp, x, z) : terrainHeight(x, z);
          assert.ok(coord(1) > groundY, "A path triangle cuts through its surface");
        }
      }
    }
  }
});

test("forest daylight grading keeps the original night terrain and leaves the sky islands alone", () => {
  const colors = ground.children[0].geometry.attributes.color;
  const positions = ground.children[0].geometry.attributes.position;
  const index = 40 * 81 + 40;
  const x = positions.getX(index), z = positions.getZ(index);
  const daylight = new Color().fromBufferAttribute(colors, index);
  assert.ok(daylight.g > daylight.r && daylight.g > daylight.b);
  const skyMaterial = scene.children[1].children.find((mesh) => mesh.isMesh).material;
  const skyColor = skyMaterial.color.clone();
  updateForestPalette(1);
  const expectedNight = new Color().setHSL(.25 + .015 * Math.sin(x * .1 + z * .06), .26,
    .46 + .07 * Math.sin(z * .115) * Math.cos(x * .05));
  const night = new Color().fromBufferAttribute(colors, index);
  assert.ok(Math.abs(night.r - expectedNight.r) < 1e-6);
  assert.ok(Math.abs(night.g - expectedNight.g) < 1e-6);
  assert.ok(Math.abs(night.b - expectedNight.b) < 1e-6);
  assert.ok(skyMaterial.color.equals(skyColor));
  updateForestPalette(0);
  assert.ok(new Color().fromBufferAttribute(colors, index).equals(daylight));
});
