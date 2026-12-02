import * as THREE from "three";
import { seeded } from "./map.js";
import { DAY_LENGTH, NIGHT_LENGTH } from "./day-night.js";
import { createFireworkRibbonBatch } from "./summer-firework-embers.js";
import { clipFireworkHaze, fireworkRegionFade } from "./summer-firework-region.js";
import { createNightWonderParticles } from "./summer-night-wonders.js";

const { lerp, smoothstep } = THREE.MathUtils;
const tau = Math.PI * 2;
const maxBursts = 5;
const tracksPerBurst = 21;
const segments = 8;
const palette = [
  [0xdab184, 0xf1d9ae, 0xfff3df],
  [0xd58cab, 0xeeb5bb, 0xffdfb4],
  [0x84accd, 0xb5d7ec, 0xeaf4ff],
  [0xa18bbc, 0xc6acd9, 0xf1d6a9],
].map(colors => colors.map(color => new THREE.Color(color)));

// Swirled, overlapping lobes make irregular translucent washes without a volume renderer.
function mistMap(seed) {
  const random = seeded(seed);
  const size = 96;
  const data = new Uint8Array(size * size * 4);
  const lobes = Array.from({ length: 7 }, (_, i) => ({
    x: i ? (random() - .5) * 1.12 : 0,
    y: i ? (random() - .5) * .92 : 0,
    radius: .28 + random() * .32,
    gain: .27 + random() * .42,
  }));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + .5) / size * 2 - 1, v = (y + .5) / size * 2 - 1;
    const a = u + .095 * Math.sin(v * 6 + seed) + .05 * Math.cos(u * 13 + v * 10);
    const b = v + .086 * Math.sin(u * 7 - v * 4) + .046 * Math.cos(u * 9 - v * 13 + seed);
    let density = 0;
    for (const lobe of lobes) {
      const edge = Math.hypot(a - lobe.x, (b - lobe.y) * 1.10) / lobe.radius;
      density += lobe.gain * (1 - smoothstep(edge, .13, 1)) ** 1.35;
    }
    const veil = .70 + .22 * Math.sin(a * 14 - b * 12 + Math.sin(b * 9) * 1.7) + .08 * Math.cos(a * 31 + b * 29);
    const alpha = Math.min(.86, density * veil) *
      (1 - smoothstep(Math.max(Math.abs(u), Math.abs(v)), .68, .99));
    const i = (x + y * size) * 4;
    data[i] = data[i + 1] = data[i + 2] = 255;
    data[i + 3] = Math.round(alpha * 255);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

let mistMaps;
export function createSummerLowFireworks(parent, random = Math.random) {
  const group = new THREE.Group();
  group.name = "Nearshore watercolor fireworks";
  group.visible = false;
  parent.add(group);
  mistMaps ??= [107, 319, 727].map(mistMap);
  const sheets = Array.from({ length: maxBursts }, (_, burst) =>
    Array.from({ length: 6 }, (_, layer) => {
      const material = new THREE.SpriteMaterial({
        map: mistMaps[(burst + layer) % mistMaps.length],
        transparent: true, depthWrite: false, toneMapped: false,
        blending: layer < 4 ? THREE.NormalBlending : THREE.AdditiveBlending,
      });
      clipFireworkHaze(material, true);
      const sprite = new THREE.Sprite(material);
      sprite.renderOrder = layer < 4 ? 0 : 2;
      sprite.visible = false;
      group.add(sprite);
      return sprite;
    }));
  const tails = createFireworkRibbonBatch(group, maxBursts * tracksPerBurst * segments, "Nearshore willow ribbons", 3);
  const stars = createNightWonderParticles(group, 270, 0, false, false, undefined, "Nearshore willow stardust");
  const previous = new THREE.Vector3(), point = new THREE.Vector3();
  const tint = new THREE.Color();
  const sites = [[-53, -46], [-33, -54], [-12, -48], [10, -52], [31, -49]];
  let waves, lastPhase;

  function plan() {
    const result = [];
    let start = 4.8 + random() * 3.8;
    while (start < NIGHT_LENGTH - 10) {
      const roll = random();
      const color = roll < .40 ? 0 : roll < .75 ? 1 : roll < .90 ? 2 : 3;
      const neighbor = [1, 0, 3, 2][color];
      const order = sites.map((_, i) => i);
      if (random() < .5) order.reverse();
      if (random() < .45) {
        const slot = 1 + Math.floor(random() * 3);
        [order[slot], order[slot + 1]] = [order[slot + 1], order[slot]];
      }
      if (random() < .38) order.splice(random() < .5 ? 0 : 4, 1);
      let at = start;
      result.push(order.map((site, i) => {
        const [x, z] = sites[site];
        const burst = {
          at, x: x + (random() - .5) * 4.5, z: z + (random() - .5) * 7, y: 33 + random() * 7,
          life: 6.65 + random() * .90, scale: .89 + random() * .28,
          colors: palette[i > 1 && random() < .34 ? neighbor : color],
          tracks: Array.from({ length: tracksPerBurst }, (_, track) => {
            const azimuth = track * 2.39996 + random() * .46;
            const speed = 3.7 + random() * 6.3;
            return {
              x: Math.cos(azimuth) * speed, z: Math.sin(azimuth) * speed * .67,
              y: 3.2 + random() * 5.1, gravity: .80 + random() * .62,
              width: 1.1 + random() * 1.28, tail: 1.18 + random() * 1.48,
              seed: random() * tau, delay: random() * .35,
            };
          }),
        };
        at += .72 + random() * .67;
        return burst;
      }));
      start += 15 + random() * 10;
    }
    return result;
  }

  function arc(burst, trail, t, out) {
    const coast = (1 - Math.exp(-t * .65)) / .65;
    return out.set(burst.x + burst.scale * (trail.x * coast + .28 * t * t),
      burst.y + burst.scale * (trail.y * coast - trail.gravity * t * t),
      burst.z + burst.scale * (trail.z * coast + .17 * t * Math.sin(trail.seed)));
  }

  function drawBurst(burst, index, age, near, nightFade) {
    const alpha = near * nightFade;
    const fuse = .91;
    if (age < fuse) {
      const t = age / fuse;
      const y = 1 + (burst.y - 1) * (1 - (1 - t) ** 1.28);
      previous.set(burst.x - .45 * (1 - t), Math.max(1, y - 4.8 - t * 2), burst.z);
      point.set(burst.x, y, burst.z);
      const power = .66 * alpha * smoothstep(t, 0, .15);
      tails.add(previous, point, burst.colors[2], 0, power, .5, 2.0);
      stars.add(point.x, point.y, point.z, burst.colors[2], power, .61);
      return;
    }
    const elapsed = age - fuse;
    const mistLife = burst.life - fuse;
    const haze = smoothstep(elapsed, 0, .56) * (1 - smoothstep(elapsed, 2.5, mistLife)) * alpha;
    const expansion = (.45 + .42 * smoothstep(elapsed, 0, 1.5) + elapsed * .072) * burst.scale;
    for (const [i, sprite] of sheets[index].entries()) {
      const hot = i >= 4;
      const offset = i % 3 - 1;
      const sheetAlpha = haze * (hot ? (.35 - .10 * (i - 4)) : (.86 - .093 * i));
      sprite.visible = sheetAlpha > .006;
      sprite.material.opacity = sheetAlpha;
      sprite.material.rotation = .29 * offset + .018 * elapsed * (i % 2 ? 1 : -1);
      sprite.material.color.copy(burst.colors[hot ? 1 : (i % 2)]);
      sprite.position.set(burst.x + offset * (hot ? 3 : 7.6) * expansion + elapsed * (.40 + i * .10),
        burst.y + (i % 2 ? 2 : -3.3) * expansion - elapsed * (hot ? .72 : 1.12),
        burst.z + (i - 2.5) * 2.85);
      sprite.scale.set((hot ? 24 : 29 + 3 * i) * expansion,
        (hot ? 15 : 22 + i * 3.0) * expansion, 1);
    }
    const flash = (1 - smoothstep(elapsed, .06, .76)) * smoothstep(elapsed, 0, .09);
    stars.add(burst.x, burst.y, burst.z, burst.colors[2], flash * .77 * alpha, 2.7);

    for (const [i, trail] of burst.tracks.entries()) {
      const head = elapsed - trail.delay;
      if (head <= 0) continue;
      const persistence = (1 - smoothstep(head, 3.35, mistLife)) * smoothstep(head, 0, .23) * alpha;
      if (persistence < .004) continue;
      const oldest = Math.max(0, head - trail.tail);
      tint.copy(burst.colors[2]).lerp(burst.colors[1], (i % 5) * .12);
      arc(burst, trail, oldest, previous);
      let lastGlow = 0;
      for (let j = 1; j <= segments; j++) {
        const along = j / segments;
        const t = lerp(oldest, head, along);
        arc(burst, trail, t, point);
        const low = smoothstep(point.y, 3.7, 12);
        const lit = persistence * low * fireworkRegionFade(point.x, point.z);
        const filament = head > 2 ? .79 + .21 * Math.sin(t * 13 + trail.seed) : 1;
        const glow = lit * (.24 + .76 * Math.sin(along * 1.27)) * filament;
        if (point.y > 3.7 && previous.y > 3.7 && glow > .005) tails.add(
          previous, point, tint, lastGlow, glow, trail.width * (.27 + .66 * (j - 1) / segments), trail.width * (.27 + .66 * along));
        if ((i + j) % 4 === 0) {
          const drift = (1 - along) * 1.6;
          const flicker = .67 + .33 * Math.sin(trail.seed * 5 + t * 15 + j * 4);
          const x = point.x + Math.sin(trail.seed + j * 2.2) * drift;
          const z = point.z + Math.cos(trail.seed + j * 1.6) * drift;
          stars.add(x, point.y - drift * .51, z, tint,
            lit * fireworkRegionFade(x, z) * (.42 + .44 * flicker), (.27 + .38 * flicker) * (i % 8 === 0 ? 1.32 : 1));
        }
        previous.copy(point);
        lastGlow = glow;
      }
    }
  }

  function erase() {
    if (!group.visible) return;
    group.visible = false;
    for (const sheet of sheets) for (const sprite of sheet) sprite.visible = false;
    tails.begin();
    tails.flush();
    stars.begin();
    stars.flush();
  }

  function clear() {
    erase();
    waves = lastPhase = undefined;
  }

  return {
    clear,
    update(worldTime, screenPixels, eye) {
      const phase = worldTime - DAY_LENGTH;
      if (!(phase >= 0 && phase < NIGHT_LENGTH)) { clear(); return; }
      if (!waves || phase < lastPhase) waves = plan();
      lastPhase = phase;
      const active = waves.find(wave => phase >= wave[0].at && wave.some(burst => phase < burst.at + burst.life));
      if (!active) { erase(); return; }
      group.visible = true;
      const nightFade = 1 - smoothstep(phase, NIGHT_LENGTH - 4.5, NIGHT_LENGTH);
      tails.begin(screenPixels);
      stars.begin();
      if (screenPixels) stars.resize(screenPixels);
      for (const [index, sheet] of sheets.entries()) {
        for (const sprite of sheet) sprite.visible = false;
        const burst = active[index];
        if (!burst) continue;
        const age = phase - burst.at;
        if (age < 0 || age >= burst.life) continue;
        const distance = eye ? Math.hypot(eye.x - burst.x, eye.y - burst.y, eye.z - burst.z) : Infinity;
        const near = smoothstep(distance, 15, 28);
        if (near > .003) drawBurst(burst, index, age, near, nightFade);
      }
      tails.flush();
      stars.flush();
    },
  };
}
