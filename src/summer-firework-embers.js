import { MathUtils } from "three";
import { seeded } from "./map.js";
import { islandHeight, pierPoint } from "./summer-layout.js";
import { NIGHT_LENGTH } from "./day-night.js";
import { summerFireworkPalette as palette } from "./summer-wonder-atmosphere.js";

const { lerp, smoothstep } = MathUtils;
const TAU = 2 * Math.PI;
const trailingPoints = 108;
const harbor = pierPoint(0, 21);
// Coral, peach, lake blue, mint, lavender and a little champagne.
const colors = [1, 0, 1, 3, 4, 5, 6];
const accents = [1, 0, 5, 6, 4, 1, 5, 0, 4, 6, 3];

export function createSummerFireworkEmbers(batch) {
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
          return {
            x, z, dx, dz,
            height: span(53, 94), life, descent: span(1.8, 2.6), delay: span(.15, large ? 5.2 : 3.7),
            floor: Math.max(0, islandHeight(x + dx * life, z + dz * life)),
            phase: span(0, TAU), sway: span(.7, 3.3), twinkle: span(1.8, 4.8),
            size, strength: span(.53, .94), tail: random() < .19,
            tint: palette[random() < .57 ? colors[color] : accents[i % accents.length]],
          };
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
  }

  return {
    clear,
    update(phase, cues, quality, pixels, moon, eye) {
      if (lineup !== cues) prepare(cues);
      batch.begin();
      if (pixels) batch.resize(pixels);
      const dawn = 1 - smoothstep(phase, NIGHT_LENGTH - 8, NIGHT_LENGTH);
      let tails = 0;
      for (const wave of waves) {
        const elapsed = phase - wave.time;
        if (elapsed <= 0 || elapsed >= 26) continue;
        for (let i = 0; i < wave.particles.length * quality; i++) {
          const p = wave.particles[i];
          const t = elapsed - p.delay;
          if (t <= 0 || t >= p.life) continue;
          const height = p.height - p.floor - .7;
          const remaining = 1 - t / p.life;
          // Hot fragments lose speed as they cool, leaving a sparse, slower layer near the sand.
          const y = p.floor + .7 + height * remaining ** p.descent;
          const altitude = y - p.floor;
          if (altitude <= .7) continue;
          const x = p.x + t * p.dx + p.sway * (Math.sin(p.phase + t * .55) - Math.sin(p.phase));
          const z = p.z + t * p.dz + p.sway * (Math.cos(p.phase + t * .43) - Math.cos(p.phase));
          const shimmer = .51 + .49 * (.5 + .5 * Math.sin(p.phase + t * p.twinkle)) ** 3;
          let opacity = p.strength * dawn * shimmer * smoothstep(t, 0, 1.5) * smoothstep(altitude, .7, 5.8);
          if (eye) {
            const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z;
            const distance = Math.hypot(dx, dy, dz);
            const alignment = distance > 0 ? (dx * moon.x + dy * moon.y + dz * moon.z) / distance : 0;
            opacity *= (1 - smoothstep(distance, 117, 185)) * (1 - .78 * smoothstep(alignment, .975, .9996));
          }
          if (opacity < .015) continue;
          const size = p.size * lerp(.46, 1, smoothstep(altitude, .7, 23));
          batch.add(x, y, z, p.tint, opacity, size, p.phase);
          if (p.tail && tails++ < trailingPoints * quality) {
            batch.add(x - p.dx * .09, y + (p.descent * height / p.life) * remaining ** (p.descent - 1) * .09, z - p.dz * .09,
              p.tint, opacity * .32, size * .62, p.phase);
          }
        }
      }
      batch.flush();
    },
  };
}
