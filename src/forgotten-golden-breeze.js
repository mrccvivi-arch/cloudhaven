import * as THREE from "three";
import { stairHeight } from "../previews/forgotten-space/layout.js";
import { s2 } from "../previews/forgotten-space/loop-layout.js";
import { moonlightMask } from "./moonlight.js";

const count = 20;
const { lerp, smoothstep } = THREE.MathUtils;

function deckRoute(points, level) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, level, z)));
  return { sample: (t, out) => curve.getPointAt(t, out), length: curve.getLength() };
}

function stairRoute(stair, down = false) {
  const { a, b, start, end } = stair;
  const treads = Math.max(5, Math.ceil(Math.abs(b[1] - a[1]) / .30));
  return {
    length: Math.hypot(b[0] - a[0], b[2] - a[2]),
    sample(t, out) {
      const fraction = down ? 1 - t : t;
      // Match the midpoint heights used by the visible stone treads.
      const tread = Math.floor((fraction - start) / (end - start) * treads);
      const center = fraction <= start || fraction >= end ? fraction : lerp(start, end, (tread + .5) / treads);
      return out.set(lerp(a[0], b[0], fraction), stairHeight(stair, center), lerp(a[2], b[2], fraction));
    },
  };
}

export const breezeRoutes = [
  // The inverted tree hangs beneath the upper deck; lead to the ascent first.
  { id: "roses", ...deckRoute([[-4.4, 13.5], [-4.1, 10.7], [-7, 8], [-12, 6.8], [-17.2, 3.5]], 0),
    area: p => Math.abs(p.y) < 2 && p.x > -17 && p.x < 3 && p.z > 5 && p.z < 23,
    arrived: p => Math.abs(p.y) < 2 && p.x < -15 && p.z < 8 },
  { id: "ascent", ...deckRoute([[-17.2, 3.5], [-19.8, -1], [-22, -6.8], [-26, -9]], 0),
    area: p => Math.abs(p.y) < 2 && p.z < 8 && p.z > -11 && p.x < -14 && p.x > -29,
    arrived: p => Math.abs(p.y) < 2 && Math.hypot(p.x + 26, p.z + 9) < 2.2 },
  { id: "causal", ...deckRoute([[-17, 13], [-19.8, 11.5], [-21.3, 9.2], [-22.5, 7.6]], 0),
    area: p => Math.abs(p.y) < 2 && p.x < -12 && p.x > -26 && p.z >= 8 && p.z < 20,
    arrived: p => Math.abs(p.y) < 2 && Math.hypot(p.x + 25, p.z - 5) < 4.5 },
  { id: "north-flight", ...stairRoute(s2.stairs[0]),
    area: p => p.x < -22 && p.x > -30 && p.z < -6 && p.z > -22 && p.y < 7,
    arrived: p => p.y > 7 && p.z < -21 },
  { id: "upper-flight", ...stairRoute(s2.stairs[1]),
    area: p => p.y > 6 && p.y < 16 && p.x < -25 && p.x > -37 && p.z < -24 && p.z > -41,
    arrived: p => p.y > 16 && p.z < -42 },
  { id: "inverted-tree", ...deckRoute([[-31, -48], [-20, -47.3], [-11, -47], [-3, -47.7], [4, -49]], 18),
    area: p => Math.abs(p.y - 18) < 2 && p.x < 3 && p.x > -36 && p.z < -40 && p.z > -56,
    arrived: p => Math.abs(p.y - 18) < 2 && Math.hypot(p.x - 4, p.z + 49) < 4.2 },
  { id: "descent", ...stairRoute(s2.stairs[7], true),
    area: p => p.x < -22 && p.x > -33 && p.z > 17 && p.z < 35 && p.y < 2 && p.y > -7.8,
    arrived: p => p.y < -7.8 && p.z > 34 },
];

export function createGoldenBreeze(parent, random = Math.random) {
  const texture = new THREE.DataTexture(moonlightMask("glow"), 64, 64);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const positions = new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.Float32BufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const sizes = new THREE.Float32BufferAttribute(Array.from({length: count}, () => .63 + random() * .68), 1);
  const geometry = new THREE.BufferGeometry().setAttribute("position", positions).setAttribute("color", colors)
    .setAttribute("sparkScale", sizes);
  const material = new THREE.PointsMaterial({
    color: 0xffffff, size: .29, map: texture, vertexColors: true, transparent: true,
    depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = "attribute float sparkScale;\n" + shader.vertexShader
      .replace("gl_PointSize = size;", "gl_PointSize = size * sparkScale;");
  };
  const mesh = new THREE.Points(geometry, material);
  mesh.name = "Golden breeze";
  mesh.frustumCulled = false;
  mesh.visible = false;
  parent.add(mesh);

  const point = new THREE.Vector3();
  const palette = [0xe9bb73, 0xffdaa0, 0xffeed6].map(color => new THREE.Color(color));
  const reached = new Set();
  let clock, lastStart, active;
  let due;
  function clear() {
    active = undefined;
    mesh.visible = false;
  }
  function reset() {
    clear();
    reached.clear();
    clock = 0;
    lastStart = -Infinity;
    due = 2.55;
  }
  function start(route, player) {
    let from = 0, nearest = Infinity;
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      route.sample(t, point);
      const distance = Math.hypot(point.x - player.x, point.y - player.y, point.z - player.z);
      if (distance < nearest) {
        nearest = distance;
        from = t;
      }
    }
    const duration = 4.7 + random() * 1.1;
    active = { route, from: Math.min(from, .83), duration };
    lastStart = clock;
    due = clock + 8 + random() * 7;
  }

  reset();
  return {
    reset, clear,
    update(dt, player, exploring) {
      if (!exploring) {
        clear();
        return;
      }
      clock += dt;
      for (const route of breezeRoutes) if (route.arrived(player)) reached.add(route.id);
      if (active) {
        if (!active.route.area(player) || reached.has(active.route.id)) active.fadeAt ??= clock;
        if (clock - lastStart >= active.duration || (active.fadeAt !== undefined && clock - active.fadeAt >= .55)) clear();
      }
      if (!active && clock >= due) {
        const route = breezeRoutes.find(candidate => !reached.has(candidate.id) && candidate.area(player));
        if (route) start(route, player);
      }
      if (!active) return;

      const { route, from, duration } = active;
      const age = (clock - lastStart) / duration;
      const range = Math.min(1 - from, 21 / route.length);
      const arrivalFade = active.fadeAt === undefined ? 1 : 1 - smoothstep(clock - active.fadeAt, 0, .55);
      const envelope = smoothstep(age, 0, .17) * (1 - smoothstep(age, .73, 1)) * arrivalFade;
      mesh.visible = envelope > .002;
      if (!mesh.visible) return;
      for (let i = 0; i < count; i++) {
        const lag = i / (count - 1);
        const local = age * (1.10 + .12 * Math.sin(i * 1.83)) - lag * .31;
        route.sample(from + THREE.MathUtils.clamp(local, 0, 1) * range, point);
        const phase = clock * 1.38 + i * 2.399;
        positions.setXYZ(i, point.x + .20 * Math.sin(phase),
          point.y + .96 + .38 * Math.sin(phase * .82), point.z + .19 * Math.cos(phase));
        const color = palette[i % palette.length];
        const fade = smoothstep(local, 0, .12) * (1 - smoothstep(local, .86, 1));
        colors.setXYZW(i, color.r, color.g, color.b, envelope * fade * (.55 + sizes.getX(i) * .32));
      }
      positions.needsUpdate = colors.needsUpdate = true;
    },
  };
}
