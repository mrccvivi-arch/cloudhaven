import * as THREE from "three";
import { NIGHT_LENGTH } from "./day-night.js";
import { coastPoint, SUMMER_WATER } from "./summer-layout.js";
import { fireworkRegionFade } from "./summer-firework-region.js";
import { seeded } from "./map.js";

const { lerp, smoothstep } = THREE.MathUtils;
const shades = [[0xffefd6, 0xf9cf8c], [0xd7f3ff, 0x97d3fb], [0xffe3ed, 0xf9a8c7], [0xf3e6ff, 0xc6aaff]]
  .map(pair => pair.map(color => new THREE.Color(color)));
const sites = [3.02, 3.34, 3.67, 4.05, 4.45, 4.83, 5.19, 5.49].map(angle => {
  const [x, z] = coastPoint(angle, 1.43);
  return { x, z, tx: -Math.sin(angle), tz: Math.cos(angle), nx: Math.cos(angle), nz: Math.sin(angle) };
});

function makeShow() {
  const random = seeded(88321);
  const groups = [];
  function launch(time, site, palette) {
    const count = 16 + Math.floor(random() * 6);
    groups.push({
      time, ...sites[site], colors: shades[palette],
      branches: Array.from({ length: count }, (_, index) => {
        const spread = (index / (count - 1) * 2 - 1) * .93 + (random() - .5) * .07;
        return {
          spread, delay: Math.abs(spread) * .24 + random() * .22,
          life: 5.55 + random() * .97,
          height: (5.9 - 2.2 * spread ** 2) * (.87 + random() * .24),
          reach: 12.3 + random() * 3.45, drift: .30 + random() * 1.45,
          tail: .92 + random() * .38, flicker: random() * Math.PI * 2,
          shade: random(), spark: random() < .64,
        };
      }),
    });
  }
  const order = [0, 2, 4, 6, 1, 3, 5, 7];
  let time = .15, index = 0;
  while (time < NIGHT_LENGTH - 6.5) {
    const site = order[index % order.length];
    launch(time, site, index % shades.length);
    time += lerp(1.36, 1.71, random());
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
        if (elapsed < 0 || elapsed >= 6.9) continue;
        for (const branch of group.branches) {
          const age = elapsed - branch.delay;
          if (age <= 0 || age >= branch.life) continue;
          sample(group, branch, age, head);
          let opacity = dawn * smoothstep(age, 0, .21) *
            (1 - smoothstep(age / branch.life, .80, 1));
          if (eye) {
            const dx = head.x - eye.x, dy = head.y - eye.y, dz = head.z - eye.z;
            const distance = Math.hypot(dx, dy, dz);
            const lunar = distance > 0 ? (dx * moon.x + dy * moon.y + dz * moon.z) / distance : 0;
            opacity *= (1 - smoothstep(distance, 107, 169)) * (1 - .66 * smoothstep(lunar, .981, .9998));
          }
          opacity *= fireworkRegionFade(head.x, head.z);
          if (opacity <= .013) continue;
          tint.copy(group.colors[0]).lerp(group.colors[1], branch.shade * .82);
          points.add(head.x, head.y, head.z, tint, opacity, .51 + branch.shade * .12, branch.flicker);
          const segments = quality < .8 ? 4 : 6;
          const history = Math.min(age, branch.tail);
          from.copy(head);
          let alpha = opacity * .97, width = 2.12;
          for (let j = 1; j <= segments; j++) {
            const fraction = j / segments;
            sample(group, branch, age - history * fraction, to);
            const fade = (1 - fraction) ** 1.36;
            const spark = .60 + .40 * Math.sin(age * 7 + branch.flicker + j * 1.7) ** 2;
            const border = fireworkRegionFade(to.x, to.z);
            if (!border) break;
            const nextAlpha = opacity * fade * spark * .97 * border;
            const nextWidth = lerp(.49, 2.12, fade);
            ribbons.add(from, to, tint, alpha, nextAlpha, width, nextWidth);
            if (branch.spark && j % 3 === 0 && fraction < .9) {
              const x = to.x + .11 * Math.sin(j + branch.flicker);
              points.add(x, to.y + .06, to.z, tint,
                opacity * fade * spark * .82 * fireworkRegionFade(x, to.z), .19 + .05 * spark, branch.flicker);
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
