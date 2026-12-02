import * as THREE from "three";
import { NIGHT_LENGTH } from "./day-night.js";
import { coastPoint, SUMMER_WATER } from "./summer-layout.js";
import { seeded } from "./map.js";

const { lerp, smoothstep } = THREE.MathUtils;
const shades = [[0xffefd6, 0xf9cf8c], [0xd7f3ff, 0x97d3fb], [0xffe3ed, 0xf9a8c7], [0xf3e6ff, 0xc6aaff]]
  .map(pair => pair.map(color => new THREE.Color(color)));
const sites = [.35, 1.15, 1.9, 2.67, 3.46, 4.25, 5.08, 5.85].map(angle => {
  const [x, z] = coastPoint(angle, 1.39);
  return { x, z, tx: -Math.sin(angle), tz: Math.cos(angle), nx: Math.cos(angle), nz: Math.sin(angle) };
});

function makeShow() {
  const random = seeded(88321);
  const groups = [];
  function launch(time, site, palette) {
    const count = 9 + Math.floor(random() * 5);
    groups.push({
      time, ...sites[site], colors: shades[palette],
      branches: Array.from({ length: count }, (_, index) => {
        const spread = (index / (count - 1) * 2 - 1) * .93 + (random() - .5) * .07;
        return {
          spread, delay: Math.abs(spread) * .24 + random() * .22,
          life: 3.1 + random() * 1.08,
          height: (5.9 - 2.2 * spread ** 2) * (.87 + random() * .24),
          reach: 8.2 + random() * 2.3, drift: .30 + random() * 1.45,
          tail: .40 + random() * .31, flicker: random() * Math.PI * 2,
          shade: random(), spark: random() < .64,
        };
      }),
    });
  }
  const order = [0, 4, 1, 5, 2, 6, 3, 7];
  let time = .65, index = 0;
  while (time < NIGHT_LENGTH - 5.15) {
    const site = order[index % order.length];
    launch(time, site, index % shades.length);
    if (index === 3 || index === 9) launch(time + .7, (site + 2) % sites.length, (index + 1) % shades.length);
    if (index === 9) launch(time + 1.05, (site + 5) % sites.length, (index + 2) % shades.length);
    time += lerp(3.85, 4.64, random());
    index++;
  }
  return groups;
}

const show = makeShow();

export function createSummerSeaFans(points, ribbons) {
  const head = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3();
  const tint = new THREE.Color();
  let wasActive = false;

  function sample(group, branch, age, target) {
    const progress = age / branch.life;
    const across = branch.spread * branch.reach * progress * (1.64 - .64 * progress);
    const outward = branch.drift * progress;
    const height = branch.height * 4 * progress * (1 - progress);
    target.set(group.x + group.tx * across + group.nx * outward, SUMMER_WATER + .18 + height,
      group.z + group.tz * across + group.nz * outward);
  }

  function clear() {
    if (!wasActive) return;
    wasActive = false;
    points.begin();
    points.flush();
    ribbons.begin();
    ribbons.flush();
  }

  return {
    clear,
    update(phase, quality, pixels, moon, eye) {
      if (!(phase >= 0 && phase < NIGHT_LENGTH)) { clear(); return; }
      const dawn = 1 - smoothstep(phase, NIGHT_LENGTH - 4, NIGHT_LENGTH);
      points.begin();
      if (pixels) points.resize(pixels);
      ribbons.begin(pixels);
      for (const group of show) {
        const elapsed = phase - group.time;
        if (elapsed < 0 || elapsed >= 4.65) continue;
        for (const branch of group.branches) {
          const age = elapsed - branch.delay;
          if (age <= 0 || age >= branch.life) continue;
          sample(group, branch, age, head);
          let opacity = dawn * smoothstep(age, 0, .21) *
            (1 - smoothstep(age / branch.life, .73, 1));
          if (eye) {
            const dx = head.x - eye.x, dy = head.y - eye.y, dz = head.z - eye.z;
            const distance = Math.hypot(dx, dy, dz);
            const lunar = distance > 0 ? (dx * moon.x + dy * moon.y + dz * moon.z) / distance : 0;
            opacity *= (1 - smoothstep(distance, 107, 169)) * (1 - .66 * smoothstep(lunar, .981, .9998));
          }
          if (opacity <= .013) continue;
          tint.copy(group.colors[0]).lerp(group.colors[1], branch.shade * .82);
          points.add(head.x, head.y, head.z, tint, opacity, .38 + branch.shade * .09, branch.flicker);
          const segments = quality < .8 ? 4 : 7;
          const history = Math.min(age, branch.tail);
          from.copy(head);
          let alpha = opacity * .86, width = 1.82;
          for (let j = 1; j <= segments; j++) {
            const fraction = j / segments;
            sample(group, branch, age - history * fraction, to);
            const fade = (1 - fraction) ** 1.36;
            const spark = .60 + .40 * Math.sin(age * 7 + branch.flicker + j * 1.7) ** 2;
            const nextAlpha = opacity * fade * spark * .86;
            const nextWidth = lerp(.42, 1.82, fade);
            ribbons.add(from, to, tint, alpha, nextAlpha, width, nextWidth);
            if (branch.spark && j % 3 === 0 && fraction < .9) {
              points.add(to.x + .11 * Math.sin(j + branch.flicker), to.y + .06, to.z, tint,
                opacity * fade * spark * .66, .19 + .05 * spark, branch.flicker);
            }
            from.copy(to);
            alpha = nextAlpha;
            width = nextWidth;
          }
        }
      }
      points.flush();
      ribbons.flush();
      wasActive = true;
    },
  };
}
