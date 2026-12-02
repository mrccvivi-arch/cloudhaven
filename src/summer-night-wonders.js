import * as THREE from "three";
import { createSummerWonderAtmosphere, summerFireworkPalette } from "./summer-wonder-atmosphere.js";
import { DAY_LENGTH, NIGHT_LENGTH, CYCLE_LENGTH } from "./day-night.js";
import { createP03Track, firstP03Burst, p03Cues } from "./summer-p03-preview.js";
import { createSummerFireworkEmbers } from "./summer-firework-embers.js";
import { clipFireworkHaze, fireworkRegionFade } from "./summer-firework-region.js";
import { summerHaloMap } from "./summer-glow.js";
import { chooseMoonFirework, summerFireworkPlacement, summerMiracleGalaxy } from "./summer-firework-view.js";

const { lerp, smoothstep: ease } = THREE.MathUtils;
const tau = Math.PI * 2;
export const nightWonderDuration = { moon: 10, galaxy: 12 };
export { chooseMoonFirework };

export function createNightWonderParticles(parent, capacity = 5200, reflections = 1, painterly = false, pixel = false, placement, name, layeredGrain = false) {

  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const tint = new THREE.BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const sizes = new THREE.BufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
  const profiles = new THREE.BufferAttribute(new Float32Array(capacity), 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("tint", tint);
  geometry.setAttribute("size", sizes);
  geometry.setAttribute("profile", profiles);
  const sparks = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: painterly || pixel ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: { screen: { value: 720 } },
    vertexShader: `
      attribute vec4 tint; attribute float size, profile; varying vec4 shade; varying float stroke; uniform float screen;
      void main(){
        shade=tint; stroke=profile; vec4 view=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(screen*size*1.85/max(1.,-view.z),1.,105.);
      }`,
    fragmentShader: `
      varying vec4 shade; varying float stroke;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float r=length(uv);
        float center=1.-smoothstep(.015,.20,r);
        float halo=exp(-19.*r*r)*(1.-smoothstep(.32,.50,r));
        ${layeredGrain ? `
          float hot=1.-smoothstep(.032,.183,r);
          float soft=(1.-smoothstep(.20,.48,r))*exp(-9.2*r*r);
          vec2 fleck=vec2(sin(stroke*23.),cos(stroke*31.))*.275;
          float glint=exp(-dot(uv-fleck,uv-fleck)*190.);
          float fine=exp(-dot(uv+fleck*.83,uv+fleck*.83)*235.);
          float opacity=hot*.91+soft*.46+(glint*.32+fine*.20)*smoothstep(.32,.82,stroke);
          vec3 tint=mix(shade.rgb, mix(shade.rgb,vec3(1.,.89,.80),.19),hot);
          gl_FragColor=vec4(tint,min(.97,shade.a*1.16)*min(1.,opacity));
        ` : pixel ? `
          float glow = exp(-15.*r*r)*(1.-smoothstep(.34,.50,r));
          float hot = 1.-smoothstep(.028,.18,r);
          float star = min(max(abs(uv.x)*3.4,abs(uv.y)),max(abs(uv.y)*3.4,abs(uv.x)));
          float rays = (1.-smoothstep(.14,.39,star))*step(.91,stroke);
          vec3 coloredCore = mix(shade.rgb, mix(shade.rgb,vec3(1.),.32),hot);
          gl_FragColor=vec4(coloredCore,min(.98,shade.a*1.20)*min(1.,hot*.88+glow*.55+rays*.46));
        ` : painterly ? `
          float angle = stroke * 18.85;
          float c = cos(angle), s = sin(angle);
          vec2 tilted = vec2(uv.x*c - uv.y*s, uv.x*s + uv.y*c);
          float rough = .033 * sin(tilted.x * 27. + tilted.y * 14.);
          vec2 chip = vec2(tilted.x * (stroke > .85 ? 1.02 : 1.42), tilted.y * (stroke > .85 ? 2.9 : 1.9));
          float brush = 1. - smoothstep(.105,.285,length(chip) + rough);
          float grit = exp(-dot(uv-vec2(.24,-.19), uv-vec2(.24,-.19))*145.) +
            exp(-dot(uv+vec2(.19,-.25), uv+vec2(.19,-.25))*168.);
          float shape = stroke < .5 ? center : brush;
          gl_FragColor=vec4(mix(shade.rgb,vec3(1.,.55,.35),shape*.045),
            min(.97,shade.a*1.69) * min(1.,shape*.96+halo*.33+grit*.22));
        ` : "gl_FragColor=vec4(mix(shade.rgb,vec3(1.),center*.22),min(1.,shade.a*1.55)*min(1.,center*.94+halo*.64));"}
        #include <colorspace_fragment>
      }`,
  }));
  if (name) sparks.name = name;
  sparks.frustumCulled = false;
  sparks.visible = false;
  sparks.renderOrder = 4;
  parent.add(sparks);

  const colors = [0xffaa48, 0xffd180, 0xffefcd, 0xfa72a7, 0xe88fd4,
    0x55c5ff, 0x9b7dff, 0xdcefff, 0xff655d].map(hex => new THREE.Color(hex));
  const glowGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const glows = Array.from({ length: reflections }, () => {
    const glow = new THREE.Mesh(glowGeometry, new THREE.MeshBasicMaterial({
      map: summerHaloMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
    }));
    if (placement) clipFireworkHaze(glow.material);
    glow.renderOrder = 2;
    glow.visible = false;
    parent.add(glow);
    return glow;
  });
  let count = 0, limit = capacity;
  function add(x, y, z, color, opacity, size, phase = 0) {
    if (opacity <= .004 || count >= limit || y < .11) return;
    if (placement) {
      x *= placement.scale;
      // Launch points still meet the sea, even though the bursts are higher.
      y = y * placement.scale + placement.lift * ease(y, 0, 30);
      z = z * placement.scale + placement.depth;
      size *= placement.scale;
      opacity *= fireworkRegionFade(x, z);
      if (opacity <= .004) return;
    }
    position.setXYZ(count, x, y, z);
    const c = color.isColor ? color : colors[color];
    tint.setXYZW(count, c.r, c.g, c.b, opacity);
    const profile = painterly || pixel ? phase / tau % 1 : 0;
    const scale = pixel || profile < .5 ? 1 : profile < .85 ?
      lerp(1.5, 2, (profile - .5) / .35) : lerp(2.5, 4, (profile - .85) / .15);
    profiles.setX(count, profile);
    sizes.setX(count++, size * scale * (layeredGrain ? 1.34 + .13 * profile : 1));
  }
  function reflection(index, x, z, color, alpha, width, depth) {
    const light = glows[index];
    const scale = placement?.scale ?? 1;
    light.position.set(x * scale, .09, z * scale + (placement?.depth ?? 0));
    light.scale.set(width * scale, 1, depth * scale);
    light.material.color.copy(color.isColor ? color : colors[color]);
    light.material.opacity = alpha;
    light.visible = alpha > .002;
  }
  return {
    add, reflection,
    get count() { return count; },
    begin(budget = capacity) {
      count = 0;
      limit = Math.min(budget, capacity);
      for (const glow of glows) glow.visible = false;
    },
    flush() {
      geometry.setDrawRange(0, count);
      sparks.visible = count > 0;
      if (count) {
        for (const attribute of [position, tint, sizes, profiles]) {
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0, count * attribute.itemSize);
          attribute.needsUpdate = true;
        }
      }
    },
    resize(pixels) { sparks.material.uniforms.screen.value = Math.min(1020, pixels * 1.22); },
  };
}

export function createNightWonderEffects({ add, reflection }, enhanced = false, localRain = true) {
  // Starting states of the two approved prototype particle distributions.
  let seed = 697108067;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const span = (a, b) => lerp(a, b, random());
  const moon = [];
  function fillMoon(count) {
    while (moon.length < count) {
      const x = span(-1, 1), y = span(-1, 1);
      if (x * x + y * y > 1 || (x - .42) ** 2 + (y - .19) ** 2 < .87 ** 2) continue;
      moon.push({ x: x * 19, y: y * 19, z: span(-2.1, 2.1), phase: span(0, tau),
        delay: .62 + (1 - y) * .47 + span(0, .62), dissolve: span(6.85, 8.52),
        drift: span(-5, 4), size: span(.20, .64), color: random() < .18 ? 2 : random() < .54 ? 1 : 0 });
    }
  }
  fillMoon(1240);
  const lowerRim = moon.filter(star => star.y < -3 && star.x ** 2 + star.y ** 2 > 14 ** 2);
  const rain = Array.from({ length: 410 }, (_, i) => ({
    anchor: lowerRim[i % lowerRim.length], start: span(3.65, 8.6), speed: span(4, 11.5), phase: span(0, tau),
    length: span(.23, .78), life: span(1.45, 2.85), size: span(.31, .55),
  }));
  if (enhanced) {
    fillMoon(1860);
    for (let i = 0; i < 220; i++) {
      const drop = rain[i];
      rain.push({ ...drop, start: drop.start + span(.1, 1.15), speed: span(2.7, 11.3),
        length: span(.37, 1.03), size: span(.19, .44), phase: span(0, tau) });
    }
  }

  function moonDust(time, formingTime) {
    for (let i = 0; i < 300; i++) {
      const star = moon[i * 5];
      const shimmer = .35 + .65 * Math.sin(star.phase + time * 2.5) ** 4;
      const fall = Math.max(0, formingTime - star.dissolve) + Math.max(0, time - 10) * .52;
      const opacity = ease(formingTime, 2.5, 4.1) * (1 - ease(time, 10.2, 14.25));
      add(star.x * 1.12 + Math.cos(star.phase + fall * .22) * (1.3 + fall * .82),
        32 + star.y * 1.1 - fall * (1.1 + .53 * fall), star.z + Math.sin(star.phase) * (2.4 + fall * .64),
        i % 4 ? 1 : 0, opacity * shimmer * .64, .21 + star.size * .37, star.phase);
    }
  }

  function drawMoon(time, showTime = time) {
    if (enhanced) moonDust(showTime, time);
    for (const star of moon) {
      const {x, y, z, phase, delay, dissolve, drift, size, color} = star;
      const form = ease(time, delay - .68, delay);
      const fall = Math.max(0, time - dissolve);
      const spread = (1 - form) * (16 + 5 * Math.sin(phase));
      const angle = (1 - form) * 1.7;
      const sx = x * Math.cos(angle) - y * Math.sin(angle);
      const sy = x * Math.sin(angle) + y * Math.cos(angle);
      add(sx + Math.cos(phase) * spread + drift * fall,
        32 + sy + Math.sin(phase) * spread - fall * (4 + 2 * fall), z + Math.sin(phase) * spread * .28,
        enhanced && color === 2 && phase > 1.4 ? 1 : color, ease(time, delay - .90, delay - .26) * (1 - ease(time, dissolve + .38, 10)) *
          (.54 + .44 * Math.sin(time * 3.7 + phase) ** 4), size * (1 - fall * .18), phase);
    }
    for (const drop of localRain ? rain : []) {
      const t = time - drop.start;
      if (t < 0 || t > drop.life) continue;
      for (let j = 0; j < 9; j++) {
        const a = t - j * drop.length / 8;
        if (a < 0) break;
        add(drop.anchor.x + Math.sin(drop.phase) * a * 1.7, 32 + drop.anchor.y - a * drop.speed - a * a * 1.1,
          drop.anchor.z + Math.cos(drop.phase) * a, j === 0 ? 1 : 0,
          (1 - ease(t, drop.life * .54, drop.life)) * (1 - j / 9) ** 1.42 *
            (1 - ease(time, 9.3, 10)) * .91, drop.size * (1 - j * .065), drop.phase + j * .71);
      }
    }
    reflection(0, -7, 9, 0, ease(time, 3.5, 5.6) * (1 - ease(time, 8, 10)) * .57, 27, 46);
  }

  seed = 2633584041;
  const armParticle = (_, i) => ({
    arm: i % 3, r: span(.08, 1) ** 1.14, jitter: span(-1, 1), height: span(-1, 1),
    phase: span(0, tau), size: span(.20, .61), dissolve: span(7.6, 9.35), color: random(),
  });
  const arms = Array.from({ length: 1340 }, armParticle);
  const nucleus = Array.from({ length: 120 }, () => ({
    angle: span(0, tau), radius: span(.1, 5.3) ** 1.2, z: span(-2.6, 2.6), phase: span(0, tau),
  }));
  const galaxyDust = enhanced ? Array.from({ length: 390 }, (_, i) => ({
    radius: span(10, 44), heading: span(0, tau), altitude: span(-6.4, 6.4),
    phase: span(0, tau), speed: span(.42, 1.7), size: span(.17, .45),
    color: [4, 6, 5, 0, 6][i % 5],
  })) : [];
  if (enhanced) arms.push(...Array.from({ length: 1010 }, armParticle));
  function drawGalaxy(time) {
    const core = ease(time, 0, 1.65) * (1 - ease(time, 8.2, 12));
    add(0, 36, 0, 1, core * .69, 7.2);
    add(0, 36, .4, 2, core * .74, 2.65);
    for (const star of nucleus) {
      const angle = star.angle + time * .48, r = star.radius * (.74 + .22 * Math.sin(star.phase + time));
      add(Math.cos(angle) * r, 36 + Math.sin(angle) * r * .69, Math.sin(angle) * r * .52 + star.z,
        star.radius < 3 ? 2 : 1, core * (.22 + .68 * Math.sin(star.phase + time * 6) ** 4), .35 + .10 * r);
    }
    for (const star of galaxyDust) {
      const radius = star.radius + Math.max(0, time - 8) * star.speed;
      const angle = star.heading + time * .16;
      const orbit = Math.sin(angle) * radius;
      const reveal = ease(time, 2.5, 5.3) * (1 - ease(time, 11.1, 15.2));
      add(Math.cos(angle) * radius, 36 + orbit * .72 + star.altitude, orbit * .58 + star.altitude,
        star.color, reveal * (.2 + .61 * Math.sin(time * 2.9 + star.phase) ** 4), star.size, star.phase);
    }
    for (const star of arms) {
      const { r, jitter, height, phase, arm, dissolve, size, color } = star;
      const delay = 1.3 + r * 3.5 + .14 * jitter;
      const reveal = ease(time, delay, delay + .78);
      if (!reveal) continue;
      const drift = Math.max(0, time - dissolve);
      const haloDrift = drift * (.84 + r * 2.85 + Math.abs(jitter) * 1.34);
      const radius = 1.30 * (1.7 + r * 30.5 + jitter * (1.6 + 1.8 * r)) * (.79 + .21 * reveal) + haloDrift;
      const angle = arm * tau / 3 + r * 5.9 + (.22 + (enhanced ? .36 : .20) * r) * jitter + time * .215 + drift * height * .32;
      const p = Math.sin(angle) * radius;
      const az = Math.cos(angle) * radius;
      const mist = 1 - ease(time, dissolve + .36, 12);
      const flare = r > .67 && color > .88 ? Math.sin(time * 5.5 + phase) ** 14 : 0;
      const hue = color > .91 ? 7 : r < .28 || (arm === 2 && color > .42) ? 0 :
        arm === 0 ? (color > .54 ? 5 : 6) : arm === 1 ? (color > .39 ? 4 : 6) : 5;
      add(az, 36 + p * .72 + height * (1.0 + r * (enhanced ? 4.3 : 2.8)), p * .58 + height * (enhanced ? 3.9 : 2.2),
        hue, reveal * mist * (.37 + .32 * Math.sin(time * 3 + phase) ** 4 + flare * .31),
        size * (1 + flare * 1.6), phase);
      if (flare > .2) add(az - Math.sin(angle) * .4, 36 + p * .72 + height * (1 + r * 2.8),
        p * .58 + height * (enhanced ? 3.9 : 2.2), hue, flare * mist * .36, size * 1.95, phase);
    }
    reflection(0, 0, 12, 6, core * .30, 35, 50);
  }

  return { moon: drawMoon, galaxy: drawGalaxy };
}

const showLength = { summer: 19.4, moon: 19.4, galaxy: 19.4, miracle: 26 };
const particleBudget = 15400;
const dialoguePairs = [
  ["dusk", "burst"], ["soon", "peak"], ["burst", "end"],
  ["dusk", "peak"], ["soon", "burst"], ["peak", "end"],
];
const fireworkCue = Object.fromEntries(["soon", "dusk", "burst", "peak", "end"].map(kind => [kind, "summer-firework-" + kind]));

export function createSummerShowSchedule(random = Math.random) {
  let slots = [], emberCues = [], seen = new Set(), lastPhase, rotation = -1;
  let lastTime, prior;
  function prepare(phase, openingNight) {
    const openingActs = ["summer", "moon", "galaxy"].filter(mode => mode !== prior);
    prior = openingActs[Math.floor(random() * openingActs.length)];
    const finale = { mode: "summer", start: NIGHT_LENGTH - 13.5, duration: 12.7, trackStart: 6 };
    slots = openingNight
      ? [{ mode: "miracle", start: 1.5, duration: 26 }, { mode: prior, start: 27.5, duration: 19 }, finale]
      : [{ mode: prior, start: 0, duration: 19.5 }, { mode: "miracle", start: 19.5, duration: 27 }, finale];
    emberCues = slots.flatMap(emberCuesForSlot);
    seen = new Set();
    rotation++;
    lastPhase = phase;
  }
  return {
    get emberCues() { return emberCues; },
    sample(worldTime, now, emit, openingNight = false) {
      if (!(worldTime >= DAY_LENGTH && worldTime < CYCLE_LENGTH)) {
        lastPhase = undefined;
        slots = [];
        if (emberCues.length) emberCues = [];
        return;
      }
      const phase = worldTime - DAY_LENGTH;
      if (lastPhase === undefined || phase + .1 < lastPhase || now - lastTime >= CYCLE_LENGTH * 1000) prepare(phase, openingNight);
      lastPhase = phase;
      lastTime = now;
      const inside = slot => phase >= slot.start && phase < slot.start + slot.duration;
      const current = slots.find(inside);
      const recent = slots.find(slot => phase >= slot.start - 5 && phase < slot.start + slot.duration + 3.5);
      if (recent && emit && (recent.dialogueCount ?? 0) < 2) {
        const i = slots.indexOf(recent);
        const pair = dialoguePairs[(rotation * 3 + i) % dialoguePairs.length];
        const time = phase - recent.start;
        const candidate = time < 0 ? (i === 0 && phase < 7 && pair.includes("dusk") ? "dusk" : "soon") :
          time < 4.8 ? "burst" : time >= recent.duration ? "end" :
            time >= recent.duration * .49 && time <= recent.duration * .82 ? "peak" : undefined;
        if (candidate && pair.includes(candidate) && !seen.has(candidate) && emit(fireworkCue[candidate])) {
          recent.dialogueCount = (recent.dialogueCount ?? 0) + 1;
          seen.add(candidate);
        }
      }
      return current;
    },
  };
}


const accents = {
  moon: [
    [2.3, "sphere", 2, 9, 89, -113, 12], [4.6, "petal", 5, -28, 108, -145, 12],
    [7.3, "split", 1, 40, 72, -99, 13], [10.6, "sphere", 4, 21, 86, -113, 13],
    [11.7, "petal", 6, -35, 106, -133, 11],
  ],
  galaxy: [
    [2.1, "sphere", 1, -52, 75, -98, 15], [4.2, "petal", 2, 13, 108, -116, 13],
    [6.8, "split", 6, 21, 62, -100, 12], [9.8, "sphere", 4, -47, 90, -118, 15],
    [11.4, "petal", 0, 40, 106, -139, 12],
  ],
  miracle: [
    [1.5, "sphere", 0, -13, 85, -106, 18], [2.65, "petal", 5, 47, 72, -112, 16],
    [3.7, "split", 2, -31, 106, -135, 15], [6.05, "sphere", 6, 4, 71, -95, 12],
    [7.85, "petal", 1, 31, 108, -140, 14], [9.4, "split", 4, -24, 92, -127, 14],
    [11.1, "sphere", 3, -13, 132, -151, 18], [12.6, "petal", 5, 23, 92, -110, 15],
    [14.05, "split", 6, 39, 117, -141, 16], [15.45, "sphere", 2, -28, 96, -135, 16],
    [16.8, "petal", 6, 7, 73, -98, 14], [17.75, "sphere", 5, 17, 124, -154, 15],
  ],
};

function emberCuesForSlot({ mode, start, duration, trackStart = 0 }) {
  const at = (age) => start + (age - trackStart) * duration / (showLength[mode] - trackStart);
  const ordinary = (accents[mode] ?? p03Cues)
    .filter(([age], i) => age >= trackStart && i % 2 === 0)
    .map(([age, , color]) => ({ time: at(age), color, large: false }));
  if (mode === "moon" || mode === "miracle") ordinary.push({ time: at(mode === "miracle" ? 7 : 3), color: 0, large: true });
  if (mode === "galaxy" || mode === "miracle") ordinary.push({ time: at(mode === "miracle" ? 12 : 4), color: 4, large: true });
  return ordinary;
}

export function createSummerNightWonders(parent, random = Math.random) {
  const group = new THREE.Group();
  group.name = "Summer night wonders";
  parent.add(group);
  const particles = createNightWonderParticles(group, particleBudget, 2, true, false, summerFireworkPlacement);
  const fireworks = createNightWonderParticles(group, 4400, 0, false, true, summerFireworkPlacement, undefined, true);
  const emberBatch = createNightWonderParticles(group, 750, 0, false, true, undefined, "Summer firework embers", true);
  const embers = createSummerFireworkEmbers(emberBatch, group);
  const tracks = Object.fromEntries(Object.keys(showLength).map(name => [name, createP03Track(fireworks, accents[name], 7)]));
  const atmosphere = createSummerWonderAtmosphere(group, particles.add, summerFireworkPlacement);
  const mixedTint = new THREE.Color();
  const moonLift = 35, galaxyLift = 27;
  const warm = [0, 1, 3, 1, 4, 5, 4, 7, 2];
  const cool = [0, 3, 7, 1, 1, 5, 4, 7, 2];
  let quality = 1, frameTime = .02;
  let x = 0, z = 0, c = 1, s = 0, height = 0, glow = 0;
  const effects = createNightWonderEffects({
    add(px, py, pz, color, opacity, size, phase) {
      const patch = Math.sin(px * .18 + pz * .31 + py * .16);
      const base = (glow === 0 ? warm : cool)[color];
      mixedTint.copy(summerFireworkPalette[base]);
      if (glow === 0 && py < 27) {
        const water = ease(patch, -.48, .82) * (1 - ease(py, 9, 29));
        mixedTint.lerp(summerFireworkPalette[4], water * .58)
          .lerp(summerFireworkPalette[6], ease(water, .33, .94) * .68);
      } else if (color !== 2) {
        mixedTint.lerp(summerFireworkPalette[glow === 0 ? 1 : 0], (1 - ease(patch, -.83, .00)) * .66);
      }
      const galaxy = glow === 1;
      const density = galaxy ? .87 + .27 * ease(patch, -.75, .8) : 1;
      if (galaxy && color !== 2) mixedTint.multiplyScalar(1.07 + .13 * ease(patch, -.5, .9));
      particles.add(x + px * c + pz * s, py + height, z - px * s + pz * c,
        mixedTint, opacity * 1.22 * density, size * 1.12 * (galaxy && size < 2.6 ? 1.40 : 1), phase);
    },
    reflection(index, px, pz, color, opacity, width, depth) {
      particles.reflection(glow + index, x + px * c + pz * s, z - px * s + pz * c,
        summerFireworkPalette[glow === 0 ? 0 : 4], opacity * 1.18, width, depth);
    },
  }, true, false);
  const schedule = createSummerShowSchedule(random);
  let age, active, current, moonSite, galaxySite, dreamSchedule;

  function clearParticles() {
    particles.begin();
    atmosphere.clear();
    particles.flush();
    fireworks.begin();
    fireworks.flush();
  }

  function place(site, lift, index) {
    [x, z] = site;
    const length = Math.hypot(x, z);
    s = -x / length;
    c = -z / length;
    height = lift;
    glow = index;
  }

  function meteors(time) {
    for (let i = 0; i < 3; i++) {
      const t = (time - 5.1 - i * 2.25) / 1.12;
      if (t < 0 || t > 1.24) continue;
      for (let j = 0; j < 19; j++) {
        const u = t - j * .018;
        if (u < 0 || u > 1) continue;
        particles.add(-46 + 23 * i + 28 * u, 78 - 6 * i - 21 * u, -114 - i * 5, i === 1 ? 1 : 7,
          ease(u, 0, .16) * (1 - ease(u, .64, 1)) * (1 - j / 19) * .7, .44 - .013 * j);
      }
    }
  }

  function draw() {
    const combined = active === "miracle";
    if (active === "moon" || combined) {
      const elapsed = age - (combined ? 4 : 0);
      if (elapsed >= 0) {
        place(moonSite, moonLift, 0);
        const phase = combined ? elapsed - 6 * ease(elapsed, 3, 13) : elapsed;
        effects.moon(phase);
        atmosphere.field("moon", phase, moonSite[0], 31 + moonLift, moonSite[1], quality);
      }
    }
    if (active === "galaxy" || combined) {
      const elapsed = age - (combined ? 8 : 0);
      if (elapsed >= 0) {
        place(galaxySite, galaxyLift, 1);
        const phase = combined ? elapsed - 3.55 * ease(elapsed, 3, 11) : elapsed;
        effects.galaxy(phase);
        atmosphere.field("galaxy", phase, galaxySite[0], 35 + galaxyLift, galaxySite[1], quality);
      }
    }
    if (combined) {
      atmosphere.bridge(age - 5, moonSite, galaxySite, quality);
      meteors(age - 5);
    }
  }

  return {
    get active() { return Boolean(current); },
    update(dt, worldTime, moonDirection, screenPixels, now, emit, dreamElapsed, watching = false, eye) {
      const timeline = dreamElapsed === undefined ? schedule : (dreamSchedule ??= createSummerShowSchedule(random));
      const slot = timeline.sample(worldTime, dreamElapsed === undefined ? now : dreamElapsed * 1000,
        dreamElapsed === undefined ? emit : undefined, dreamElapsed !== undefined && dreamElapsed < NIGHT_LENGTH);
      if (timeline.emberCues.length && moonDirection) {
        const phase = worldTime - DAY_LENGTH;
        embers.update(phase, timeline.emberCues, quality, screenPixels, moonDirection, eye);
      } else {
        embers.clear();
      }
      if (!slot || !moonDirection) {
        if (current) clearParticles();
        current = undefined;
        return;
      }
      if (slot !== current) {
        current = slot;
        active = slot.mode;
        moonSite = chooseMoonFirework(moonDirection);
        galaxySite = active === "miracle" ? summerMiracleGalaxy : [79, -85];
      }
      const progress = (worldTime - DAY_LENGTH - slot.start) / slot.duration;
      age = lerp(slot.trackStart ?? 0, showLength[active], progress);
      if (watching && active === "miracle" && age >= 13 && age < 22 && !slot.watchPeak) {
        slot.watchPeak = emit?.("summer-firework-watch-peak");
      }
      if (screenPixels) {
        particles.resize(screenPixels);
        fireworks.resize(screenPixels);
      }
      frameTime = lerp(frameTime, Math.min(dt, .09), .035);
      const slow = frameTime > .044;
      quality = lerp(quality, slow ? .66 : 1, .024);
      particles.begin();
      atmosphere.clear();
      draw();
      particles.flush();
      fireworks.begin(Math.max(0, particleBudget - particles.count));
      tracks[active](age, active === "summer" ? (slow ? 165 : 245) : (slow ? 118 : 182), slow ? 6.6 : 8.1);
      fireworks.flush();
      // The colored rockets have a lead-in; the moon and galaxy open with their first visible particles.
      const bloomAge = active === "summer" ? firstP03Burst : 0;
      const blooming = active === "summer" ? age >= bloomAge && fireworks.count > 0 : particles.count > 0;
      if (dreamElapsed === undefined && slot.start === 0 && !slot.bloomAnnounced &&
          age <= bloomAge + 1.1 && blooming) {
        slot.bloomAnnounced = emit?.("summer-firework-first-bloom");
      }
    },
    clear() {
      current = undefined;
      dreamSchedule = undefined;
      embers.clear();
      clearParticles();
    },
  };
}
