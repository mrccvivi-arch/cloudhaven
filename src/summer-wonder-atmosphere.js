import * as THREE from "three";
import { clipFireworkHaze } from "./summer-firework-region.js";

const { smoothstep: ease, lerp } = THREE.MathUtils;
const tau = Math.PI * 2;
export const summerFireworkPalette = [
  0xffaa79, 0xf17e91, 0xed7268, 0xf8d18b, 0xb39adb, 0x799fd9, 0x75ced3, 0xffe6cb,
].map(hex => new THREE.Color(hex));

function mistTexture() {
  const size = 96;
  const pixels = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const x = (col + .5) / size * 2 - 1, y = (row + .5) / size * 2 - 1;
      const theta = Math.atan2(y, x);
      const boundary = .86 + .07 * Math.sin(theta * 3.0 - .8) + .06 * Math.sin(theta * 5.0 + .4);
      const reach = Math.hypot(x, y) / boundary;
      const grain = .85 + .09 * Math.sin(9 * x + 6 * y + .7 * Math.sin(y * 12)) + .06 * Math.cos(17 * y - x * 11);
      const opacity = (1 - ease(reach, .06, 1)) ** 1.17 * grain;
      const base = (row * size + col) * 4;
      pixels.set([255, 255, 255, Math.round(255 * opacity)], base);
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const clouds = {
  moon: [[-18, 8, -18, 104, 76, 1], [7, -11, -10, 126, 80, 0],
    [-23, -9, 2, 86, 78, 2], [30, 11, -22, 108, 74, 4], [9, -24, 3, 109, 68, 1]],
  galaxy: [[-23, 7, -14, 105, 86, 4], [20, 6, -22, 126, 93, 5],
    [-8, -13, -4, 110, 79, 1], [19, -14, -6, 115, 77, 0], [23, 16, -6, 87, 58, 6]],
};

export function createSummerWonderAtmosphere(parent, add, placement) {
  let state = 1337204;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  const span = (low, high) => lerp(low, high, random());
  const image = mistTexture();
  const sprites = Array.from({ length: 12 }, () => {
    const material = new THREE.SpriteMaterial({ map: image, transparent: true, depthWrite: false, toneMapped: false });
    if (placement) clipFireworkHaze(material, true);
    const sprite = new THREE.Sprite(material);
    sprite.visible = false;
    sprite.renderOrder = 1;
    parent.add(sprite);
    return sprite;
  });
  const dust = Array.from({ length: 2380 }, (_, i) => ({
    angle: span(0, tau), r: Math.sqrt(span(0, 1)), z: span(-1, 1), phase: span(0, tau),
    speed: span(.62, 2.75), direction: span(-1, 1), delay: span(.15, 2.5), fade: span(1.3, 4.5),
    size: i % 10 < 6 ? span(.125, .28) : i % 10 < 9 ? span(.28, .52) : span(.52, .80),
    color: i % 11,
  }));
  const warm = [0, 1, 0, 1, 2, 4, 1, 0, 5, 3, 6];
  const mixed = [4, 1, 0, 4, 1, 5, 2, 0, 6, 1, 3];

  function mist(index, x, y, z, w, h, shade, opacity, rotation) {
    const sprite = sprites[index];
    const scale = placement?.scale ?? 1;
    sprite.position.set(x * scale, y * scale + (placement?.lift ?? 0), z * scale + (placement?.depth ?? 0));
    sprite.scale.set(w * scale, h * scale, 1);
    sprite.material.color.copy(summerFireworkPalette[shade]);
    sprite.material.opacity = opacity;
    sprite.material.rotation = rotation;
    sprite.visible = opacity > .002;
  }

  function field(kind, time, x, y, z, quality) {
    const moon = kind === "moon";
    const first = moon ? 0 : 5;
    const formation = ease(time, moon ? .25 : 1.15, moon ? 4.15 : 5.2);
    const finish = moon ? 10 : 11.2;
    const glow = formation * (1 - ease(time, finish - 1.5, finish + 4.25));
    const inflation = .90 + .37 * formation + .18 * ease(time, finish - 2, finish + 4);
    clouds[kind].forEach(([dx, dy, dz, w, h, color], i) => {
      mist(first + i, x + dx + Math.sin(time * .29 + i) * 6, y + dy + Math.cos(time * .21 + i) * 4.5, z + dz,
        w * inflation, h * inflation, color, glow * (.59 + (i % 3) * .10) * (moon && color === 1 ? .8 : 1), (i - 2) * .27 + time * .018);
    });

    for (let i = 0; i < Math.floor(dust.length * quality); i++) {
      const star = dust[i];
      const spread = star.r * (moon ? 47 : 51);
      const open = ease(time, star.delay, star.delay + 2.15);
      const release = Math.max(0, time - finish + star.delay * .42);
      const angle = star.angle + (moon ? .03 : .10) * time + release * star.direction * .028;
      const radius = spread * (.68 + .32 * open) + release * star.speed * 1.22;
      const horizontal = Math.cos(angle) * radius;
      const vertical = Math.sin(angle) * radius;
      const fade = open * (1 - ease(time, finish - .57 + star.delay, finish + star.fade));
      const twinkle = .34 + .66 * Math.sin(time * (2.1 + star.speed) + star.phase) ** 4;
      const drift = release * (1.2 + star.speed * .93) + release ** 2 * .38;
      add(x + horizontal + release * star.direction * 2.5, y + vertical * .72 - drift,
        z + star.z * 20 + vertical * .23, summerFireworkPalette[(moon ? warm : mixed)[star.color]],
        fade * twinkle * (.47 + star.size * .44) * (moon ? 1 : .84 + .29 * twinkle),
        star.size * (moon ? 1 : 1.36), star.phase);
    }
  }

  function bridge(time, moon, galaxy, quality) {
    const spread = ease(time, 4.35, 8.6), fade = spread * (1 - ease(time, 14.35, 19.45));
    const midX = (moon[0] + galaxy[0]) / 2, midZ = (moon[1] + galaxy[1]) / 2;
    mist(10, midX - 18, 49, midZ + 6, 151, 99, 1, fade * .63, -.26);
    mist(11, midX + 17, 38, midZ + 5, 156, 88, 0, fade * .64, .23);
    for (let i = 0; i < Math.floor(1260 * quality); i++) {
      const star = dust[(i * 17) % dust.length];
      const across = .075 + star.r * .85, release = Math.max(0, time - 13.25 + star.delay * .48);
      const shimmer = .37 + .63 * Math.sin(time * (3 + star.speed) + star.phase) ** 4;
      add(lerp(moon[0], galaxy[0], across) + star.direction * (14 + release * 3),
        44 + Math.cos(star.angle) * 33 - release * (star.speed * 1.8 + 1) - release * release * .6,
        lerp(moon[1], galaxy[1], across) + star.z * 18, summerFireworkPalette[mixed[star.color]],
        fade * shimmer * .72, star.size, star.phase);
    }
  }

  return { field, bridge, clear() { for (const sprite of sprites) sprite.visible = false; } };
}
