import * as THREE from "three";
import { seeded } from "./map.js";
import { islandHeight, pierPoint } from "./summer-layout.js";
import { NIGHT_LENGTH } from "./day-night.js";
import { summerFireworkPalette as palette } from "./summer-wonder-atmosphere.js";

const { lerp, smoothstep } = THREE.MathUtils;
const TAU = 2 * Math.PI;
const trailSegments = 560;
const willowColors = [0xfff4e3, 0xa9dcff, 0xffb9d8, 0xd5b5ff, 0xff997f, 0xf5cd95]
  .map(color => new THREE.Color(color));
const harbor = pierPoint(0, 21);
// Coral, peach, lake blue, mint, lavender and a little champagne.
const colors = [1, 0, 1, 3, 4, 5, 6];
const accents = [1, 0, 5, 6, 4, 1, 5, 0, 4, 6, 3];

function createTrailBatch(parent) {
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(trailSegments * 6), 3).setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.BufferAttribute(new Float32Array(trailSegments * 8), 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", positions);
  geometry.setAttribute("glow", colors);
  const lines = new THREE.LineSegments(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      attribute vec4 glow;
      varying vec4 shade;
      void main() {
        shade = glow;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec4 shade;
      void main() {
        gl_FragColor = shade;
        #include <colorspace_fragment>
      }`,
  }));
  lines.name = "Summer firework ember trails";
  lines.frustumCulled = false;
  lines.visible = false;
  lines.renderOrder = 4;
  parent.add(lines);

  let count = 0;
  return {
    begin() { count = 0; },
    add(from, to, color, startAlpha, endAlpha) {
      if (count >= trailSegments * 2) return;
      positions.setXYZ(count, from.x, from.y, from.z);
      colors.setXYZW(count++, color.r, color.g, color.b, startAlpha);
      positions.setXYZ(count, to.x, to.y, to.z);
      colors.setXYZW(count++, color.r, color.g, color.b, endAlpha);
    },
    flush() {
      geometry.setDrawRange(0, count);
      lines.visible = count > 0;
      if (!count) return;
      for (const attribute of [positions, colors]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, count * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    },
  };
}

function sampleEmber(p, t, target) {
  const remaining = 1 - t / p.life;
  const height = p.height - p.floor - .7;
  const spread = p.willow ? 1 - Math.exp(-t / p.turnTime) : 0;
  // A strong outward push in the upper arc slows into a largely downward fall.
  target.set(p.x + t * p.dx + p.arcX * spread + p.sway * (Math.sin(p.phase + t * .55) - Math.sin(p.phase)),
    p.floor + .7 + height * remaining ** p.descent + p.rise * spread * remaining ** 2,
    p.z + t * p.dz + p.arcZ * spread + p.sway * (Math.cos(p.phase + t * .43) - Math.cos(p.phase)));
}

function visibility(point, moon, eye) {
  if (!eye) return 1;
  const dx = point.x - eye.x, dy = point.y - eye.y, dz = point.z - eye.z;
  const distance = Math.hypot(dx, dy, dz);
  const alignment = distance > 0 ? (dx * moon.x + dy * moon.y + dz * moon.z) / distance : 0;
  return (1 - smoothstep(distance, 117, 185)) * (1 - .78 * smoothstep(alignment, .975, .9996));
}

export function createSummerFireworkEmbers(batch, parent) {
  const trails = createTrailBatch(parent);
  const head = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3();
  const tint = new THREE.Color();
  let lineup, waves = [];

  function prepare(slots) {
    lineup = slots;
    const random = seeded(18532);
    const span = (min, max) => lerp(min, max, random());
    waves = slots.map(({ time, color, large }) => {
      // Form loose clusters across the island and its near waters, fixed in world space.
      const count = large ? 220 : 82;
      return {
        time,
        particles: Array.from({ length: count }, (_, i) => {
          const angle = TAU * ((i * .61803398875 + time * .071) % 1) + span(-.15, .15);
          const overHarbor = i % 7 === 0;
          const radius = Math.sqrt(random()) * (overHarbor ? 22 : i % 5 < 3 ? 55 : 90);
          const x = (overHarbor ? harbor.x : 0) + Math.cos(angle) * radius;
          const z = (overHarbor ? harbor.z : 2) + Math.sin(angle) * radius * .93;
          const dx = span(-1.65, 1.65);
          const dz = span(-1.4, 1.75);
          const size = span(.20, .79);
          const life = span(9.5, 19);
          const p = {
            x, z, dx, dz,
            height: span(53, 94), life, descent: span(1.8, 2.6), delay: span(.15, large ? 5.2 : 3.7),
            floor: Math.max(0, islandHeight(x + dx * life, z + dz * life)),
            phase: span(0, TAU), sway: span(.7, 3.3), twinkle: span(1.8, 4.8),
            size, strength: span(.53, .94), trailChoice: random(),
            tint: palette[random() < .57 ? colors[color] : accents[i % accents.length]],
          };
          // Keep the existing random sequence for the ember positions and colors.
          p.willow = p.trailChoice < (large ? .14 : .06);
          p.arcX = p.willow ? Math.cos(angle) * (12 + p.phase * 2.6) : 0;
          p.arcZ = p.willow ? Math.sin(angle) * (12 + p.phase * 2.6) : 0;
          p.rise = p.willow ? 12 + p.phase * 2.5 : 0;
          p.turnTime = 1.6 + p.sway * .34;
          if (p.willow) {
            p.x -= p.arcX * .85;
            p.z -= p.arcZ * .85;
            p.dx *= .38;
            p.dz *= .38;
            p.floor = Math.max(0, islandHeight(p.x + p.arcX + p.dx * life, p.z + p.arcZ + p.dz * life));
          }
          return p;
        }),
      };
    });
  }

  function clear() {
    if (!lineup) return;
    lineup = undefined;
    waves = [];
    batch.begin();
    batch.flush();
    trails.begin();
    trails.flush();
  }

  return {
    clear,
    update(phase, cues, quality, pixels, moon, eye) {
      if (lineup !== cues) prepare(cues);
      batch.begin();
      if (pixels) batch.resize(pixels);
      const dawn = 1 - smoothstep(phase, NIGHT_LENGTH - 8, NIGHT_LENGTH);
      trails.begin();
      let shortTails = 0, longTails = 0;
      for (const wave of waves) {
        const elapsed = phase - wave.time;
        if (elapsed <= 0 || elapsed >= 26) continue;
        for (let i = 0; i < wave.particles.length * quality; i++) {
          const p = wave.particles[i];
          const t = elapsed - p.delay;
          if (t <= 0 || t >= p.life) continue;
          sampleEmber(p, t, head);
          const altitude = head.y - p.floor;
          if (altitude <= .7) continue;
          const shimmer = .51 + .49 * (.5 + .5 * Math.sin(p.phase + t * p.twinkle)) ** 3;
          const opacity = p.strength * dawn * shimmer * smoothstep(t, 0, 1.5) * smoothstep(altitude, .7, 5.8);
          const headOpacity = opacity * visibility(head, moon, eye);
          if (headOpacity < .015) continue;
          const size = p.size * lerp(.46, 1, smoothstep(altitude, .7, 23));
          batch.add(head.x, head.y, head.z, p.tint, headOpacity, size, p.phase);

          const long = p.willow && longTails < 45 * quality;
          const short = !p.willow && p.trailChoice < .30 && shortTails < 86 * quality;
          if (!long && !short) continue;
          if (long) longTails++;
          else shortTails++;
          const history = Math.min(t, long ? 1.05 + p.phase * .16 : .26);
          const segments = long ? (quality < .8 ? 7 : 10) : 1;
          tint.copy(p.tint).lerp(willowColors[Math.floor(p.phase * 5) % willowColors.length], long ? .66 : .35);
          from.copy(head);
          let startAlpha = headOpacity * (long ? .71 : .56);
          for (let j = 1; j <= segments; j++) {
            const fraction = j / segments;
            sampleEmber(p, t - history * fraction, to);
            const taper = long ? (1 - fraction) ** 1.65 : .15;
            const sparkle = .62 + .38 * Math.sin(p.phase * 3 + t * p.twinkle - j * 1.9) ** 2;
            const endAlpha = opacity * visibility(to, moon, eye) * taper * sparkle * .69;
            trails.add(from, to, tint, startAlpha, endAlpha);
            from.copy(to);
            startAlpha = endAlpha;
          }
        }
      }
      batch.flush();
      trails.flush();
    },
  };
}
