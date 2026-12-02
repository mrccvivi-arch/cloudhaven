import * as THREE from "three";
import { seeded } from "./map.js";
import { islandHeight } from "./summer-layout.js";
import { SUMMER_MOON_X, SUMMER_MOON_Z } from "./summer-light.js";
import { fireworkRegionFade, moonlightDistance } from "./summer-firework-region.js";
import { NIGHT_LENGTH } from "./day-night.js";
import { summerFireworkPalette as palette } from "./summer-wonder-atmosphere.js";

const { lerp, smoothstep } = THREE.MathUtils;
const TAU = 2 * Math.PI;
const trailSegments = 560;
const willowColors = [0xfff4e3, 0xa9dcff, 0xffb9d8, 0xd5b5ff, 0xff997f, 0xf5cd95]
  .map(color => new THREE.Color(color));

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

export function createFireworkRibbonBatch(parent, capacity, name, renderOrder = 4) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3));
  geometry.setIndex([0, 2, 1, 2, 3, 1]);
  const makeAttribute = (size) =>
    new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(THREE.DynamicDrawUsage);
  const start = makeAttribute(3), end = makeAttribute(3), tint = makeAttribute(3), profile = makeAttribute(4);
  geometry.setAttribute("start", start);
  geometry.setAttribute("end", end);
  geometry.setAttribute("tint", tint);
  geometry.setAttribute("profile", profile);
  geometry.instanceCount = 0;
  const screen = { value: 720 };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { screen },
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `
      uniform float screen;
      attribute vec3 start, end, tint;
      attribute vec4 profile;
      varying vec3 shade;
      varying vec2 glow;
      void main() {
        vec4 a = modelViewMatrix * vec4(start, 1.);
        vec4 b = modelViewMatrix * vec4(end, 1.);
        vec4 p = mix(a, b, position.x);
        vec2 tangent = b.xy / max(.35, -b.z) - a.xy / max(.35, -a.z);
        vec2 normal = vec2(-tangent.y, tangent.x) / max(length(tangent), .00001);
        p.xy += normal * position.y * mix(profile.z, profile.w, position.x)
          * max(.35, -p.z) / (screen * projectionMatrix[1][1]);
        gl_Position = projectionMatrix * p;
        shade = tint;
        glow = vec2(position.y, mix(profile.x, profile.y, position.x));
      }`,
    fragmentShader: `
      varying vec3 shade;
      varying vec2 glow;
      void main() {
        float edge = abs(glow.x);
        float core = 1. - smoothstep(.08, .74, edge);
        gl_FragColor = vec4(mix(shade, vec3(1., .97, .94), core * .28),
          glow.y * (1. - smoothstep(.35, 1., edge)));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = name;
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = renderOrder;
  parent.add(mesh);
  let count = 0;
  return {
    begin(pixels) { count = 0; if (pixels) screen.value = pixels; },
    add(from, to, color, startAlpha, endAlpha, startWidth, endWidth) {
      if (count >= capacity) return;
      start.setXYZ(count, from.x, from.y, from.z);
      end.setXYZ(count, to.x, to.y, to.z);
      tint.setXYZ(count, color.r, color.g, color.b);
      profile.setXYZW(count++, startAlpha, endAlpha, startWidth, endWidth);
    },
    flush() {
      geometry.instanceCount = count;
      mesh.visible = count > 0;
      if (!count) return;
      for (const attribute of [start, end, tint, profile]) {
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
  const region = fireworkRegionFade(point.x, point.z);
  if (!eye || !region) return region;
  const dx = point.x - eye.x, dy = point.y - eye.y, dz = point.z - eye.z;
  const distance = Math.hypot(dx, dy, dz);
  const alignment = distance > 0 ? (dx * moon.x + dy * moon.y + dz * moon.z) / distance : 0;
  return region * (1 - smoothstep(distance, 117, 185)) * (1 - .78 * smoothstep(alignment, .975, .9996));
}

export function createSummerFireworkEmbers(batch, parent) {
  const trails = createTrailBatch(parent);
  const willow = createFireworkRibbonBatch(parent, 320, "Summer firework willow ribbons");
  const head = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3();
  const tint = new THREE.Color();
  let lineup, waves = [];

  function prepare(slots) {
    lineup = slots;
    const random = seeded(18532);
    const span = (min, max) => lerp(min, max, random());
    let clusterIndex = 0;
    waves = slots.map(({ time, color, large }) => {
      const sector = large ? clusterIndex++ : -1;
      const clusterAngle = sector * 2.35 + time * .052;
      const centerX = 25 * Math.cos(clusterAngle), centerZ = 7 + 31 * Math.sin(clusterAngle);
      const branches = 11 + (Math.floor(time) % 4);
      let branch = 0;
      // Form loose clusters across the island and its near waters, fixed in world space.
      const count = large ? 220 : 82;
      return {
        time,
        particles: Array.from({ length: count }, (_, i) => {
          const angle = TAU * ((i * .61803398875 + time * .071) % 1) + span(-.15, .15);
          const radius = Math.sqrt(random()) * (i % 5 < 3 ? 55 : 90);
          const x = Math.cos(angle) * radius;
          const z = 2 + Math.sin(angle) * radius * .93;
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
          p.clustered = large && p.willow && branch < branches;
          if (p.clustered) {
            const heading = clusterAngle + branch++ * TAU / branches + Math.sin(p.phase) * .22;
            const spread = 30 + p.sway * 7.4;
            p.x = centerX + Math.cos(p.phase) * 2.2;
            p.z = centerZ + Math.sin(p.phase) * 2.2;
            p.arcX = Math.cos(heading) * spread;
            p.arcZ = Math.sin(heading) * spread;
            p.height = 61 + sector % 2 * 11 + p.phase * .8;
            p.delay = .8 + p.sway * .30;
            p.rise = 17 + p.phase * 2.7;
            p.turnTime = 2.6 + p.sway * .38;
            p.dx *= .28;
            p.dz *= .28;
          } else if (p.willow) {
            p.x -= p.arcX * .85;
            p.z -= p.arcZ * .85;
            p.dx *= .38;
            p.dz *= .38;
          }
          const shift = 2 * Math.max(0, moonlightDistance(p.x, p.z) + 8);
          p.x -= shift * SUMMER_MOON_X;
          p.z -= shift * SUMMER_MOON_Z;
          if (p.willow || shift) {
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
    willow.begin();
    willow.flush();
  }

  return {
    clear,
    update(phase, cues, quality, pixels, moon, eye) {
      if (lineup !== cues) prepare(cues);
      batch.begin();
      if (pixels) batch.resize(pixels);
      const dawn = 1 - smoothstep(phase, NIGHT_LENGTH - 8, NIGHT_LENGTH);
      trails.begin();
      willow.begin(pixels);
      let shortTails = 0, longTails = 0, trailingSparks = 0;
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

          const long = p.willow && (p.clustered || p.trailChoice < .021) && longTails < 26;
          const short = !p.willow && p.trailChoice < .30 && shortTails < 86 * quality;
          if (!long && !short) continue;
          if (long) longTails++;
          else shortTails++;
          const history = Math.min(t, long ? (p.clustered ? 4.4 : 1.8) + p.phase * .35 : .26);
          const segments = long ? (quality < .8 ? 8 : 12) : 1;
          tint.copy(p.tint).lerp(willowColors[Math.floor(p.phase * 5) % willowColors.length], long ? .66 : .35);
          from.copy(head);
          let startAlpha = long ? Math.min(.94, headOpacity * 1.76) : headOpacity * .56;
          const width = (1.55 + p.phase * .065) * (long ? 1.36 : 1);
          let startWidth = width;
          for (let j = 1; j <= segments; j++) {
            const fraction = j / segments;
            sampleEmber(p, t - history * fraction, to);
            const taper = long ? (1 - fraction) ** 1.24 : .15;
            const sparkle = .62 + .38 * Math.sin(p.phase * 3 + t * p.twinkle - j * 1.9) ** 2;
            if (moonlightDistance(to.x, to.z) >= 0) break;
            const endAlpha = Math.min(.94, opacity * visibility(to, moon, eye) * taper * sparkle * (long ? 1.68 : .69));
            if (long) {
              const endWidth = width * lerp(.26, 1, (1 - fraction) ** .85);
              willow.add(from, to, tint, startAlpha, endAlpha, startWidth, endWidth);
              startWidth = endWidth;
              if (j % 3 === 1 && trailingSparks < 72 && endAlpha > .065) {
                trailingSparks++;
                batch.add(to.x, to.y, to.z, tint, endAlpha * (.51 + sparkle * .33),
                  size * lerp(.32, .64, sparkle) * taper ** .28, p.phase + j);
              }
            } else {
              trails.add(from, to, tint, startAlpha, endAlpha);
            }
            from.copy(to);
            startAlpha = endAlpha;
          }
        }
      }
      batch.flush();
      trails.flush();
      willow.flush();
    },
  };
}
