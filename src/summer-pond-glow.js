import * as THREE from "three";
import { makePoints, snowTexture } from "../previews/snow-whale/snow.js";

const { smoothstep } = THREE.MathUtils;

// Per-vertex masks control emissive intensity without changing the daytime material.
export function shadePondEdges(material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = "attribute float luminousEdge; varying float pondEdge;\n" + shader.vertexShader
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n pondEdge = luminousEdge;");
    shader.fragmentShader = "varying float pondEdge;\n" + shader.fragmentShader
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance *= .19 + pondEdge * .81;");
  };
}

export function setPondEdgeMask(geometry, rows, columns, profile) {
  const weights = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      weights.push(profile(row / rows, column / columns));
    }
  }
  geometry.setAttribute("luminousEdge", new THREE.Float32BufferAttribute(weights, 1));
}

const colors = [0xecddff, 0xffafba, 0xffdb9b, 0xaedfff, 0xffbbc7, 0xe9e1ff]
  .map(color => new THREE.Color(color));
const capacity = 60;

export function createPondTailDust(parent, random) {
  const batch = makePoints(parent, snowTexture("star"), capacity, .098, 1);
  parent.children.at(-1).name = "Pond koi tail stardust";
  const slots = Array.from({ length: capacity }, () => ({
    life: 0, age: 0, position: new THREE.Vector3(),
  }));
  let cursor = 0;

  function clear() {
    for (const mote of slots) mote.life = 0;
    cursor = 0;
    batch.material.visible = false;
    batch.geometry.setDrawRange(0, 0);
  }
  clear();
  return {
    clear,
    emit(point, index, night, airborne) {
      const mote = slots[cursor];
      cursor = (cursor + 1) % capacity;
      mote.age = 0;
      mote.life = .65 + random() * .58;
      mote.position.copy(point);
      mote.vx = (random() - .5) * .34;
      mote.vz = (random() - .5) * .34;
      mote.vy = airborne ? -.18 : .008 + random() * .04;
      mote.size = .62 + random() * .58;
      mote.alpha = (.64 + random() * .30) * night;
      mote.color = colors[index];
    },
    update(dt, strength) {
      if (strength <= 0) { clear(); return; }
      let count = 0;
      for (const mote of slots) {
        if (mote.age >= mote.life) continue;
        mote.age += dt;
        if (mote.age >= mote.life) continue;
        const t = mote.age / mote.life;
        const fade = 1 - smoothstep(t, .08, 1);
        const drift = mote.age * (1 + .45 * t);
        const { x, y, z } = mote.position;
        const color = mote.color;
        batch.positions.setXYZ(count, x + mote.vx * drift, y + mote.vy * drift, z + mote.vz * drift);
        batch.colors.setXYZW(count, color.r, color.g, color.b, fade * mote.alpha * strength);
        batch.scales.setX(count++, mote.size * (.34 + .66 * fade));
      }
      batch.material.visible = count > 0;
      batch.geometry.setDrawRange(0, count);
      if (count) batch.positions.needsUpdate = batch.colors.needsUpdate = batch.scales.needsUpdate = true;
    },
  };
}

// An uneven, feathered reflection with two offset lobes and gentle surface ripples.
const resolution = 48;
const pixels = new Uint8Array(resolution * resolution * 4).fill(255);
for (let y = 0; y < resolution; y++) {
  for (let x = 0; x < resolution; x++) {
    const u = 2 * (x + .5) / resolution - 1, v = 2 * (y + .5) / resolution - 1;
    const ripple = .035 * Math.sin(v * 16) + .026 * Math.cos(u * 11 - v * 7);
    const main = 1 - smoothstep(Math.hypot((u + ripple) * 1.10, (v + .06) * 1.48), 0, 1);
    const drift = 1 - smoothstep(Math.hypot((u + .29) * 1.9, (v - .24) * 2.35), 0, 1);
    pixels[(y * resolution + x) * 4 + 3] = Math.round(255 * (.79 * main ** 2 + .19 * drift ** 2));
  }
}
export const lilyWaterGlow = new THREE.DataTexture(pixels, resolution, resolution);
lilyWaterGlow.minFilter = lilyWaterGlow.magFilter = THREE.LinearFilter;
lilyWaterGlow.needsUpdate = true;
