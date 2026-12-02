import * as THREE from "three";
import { createFireworkRibbonBatch } from "./summer-firework-embers.js";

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
const capacity = 48;
const fishCount = colors.length;

export function createPondTailTrails(parent) {
  const batch = createFireworkRibbonBatch(parent, capacity * fishCount, "Pond koi tail ribbons", 1);
  const paths = colors.map(() => ({
    head: 0, count: 0, tip: new THREE.Vector3(), strength: 0,
    samples: Array.from({ length: capacity }, () => new THREE.Vector3()),
    born: new Float64Array(capacity),
  }));
  let clock = 0;
  return {
    advance(dt) { clock += dt; },
    record(point, index, strength) {
      const path = paths[index];
      path.tip.copy(point);
      path.strength = strength;
      const latest = (path.head + capacity - 1) % capacity;
      if (path.count && clock - path.born[latest] < .061) return;
      path.samples[path.head].copy(point);
      path.born[path.head] = clock;
      path.head = (path.head + 1) % capacity;
      path.count = Math.min(path.count + 1, capacity);
    },
    draw(strength, pixels) {
      batch.begin(pixels);
      for (const [i, path] of paths.entries()) {
        if (strength <= 0) path.count = 0;
        if (!path.count) continue;
        const life = 1.75 + i * .088;
        const fade = age => 1 - smoothstep(age, .04, life);
        let point = path.tip, alpha = path.strength * strength, width = 3.2;
        for (let j = 1; j <= path.count; j++) {
          const slot = (path.head + capacity - j) % capacity;
          const age = clock - path.born[slot];
          if (age > life) {
            path.count = j - 1;
            break;
          }
          const next = path.samples[slot], level = fade(age);
          const nextAlpha = level * path.strength * strength, nextWidth = 1.1 + 2.1 * level;
          if (point.distanceToSquared(next) > 1e-6) batch.add(next, point, colors[i], nextAlpha, alpha, nextWidth, width);
          point = next;
          alpha = nextAlpha;
          width = nextWidth;
        }
      }
      batch.flush();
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
