import * as THREE from "three";

const { lerp, smoothstep: ease } = THREE.MathUtils;
const tau = Math.PI * 2;
const goldenAngle = Math.PI * (3 - Math.sqrt(5));
const duration = 19.4;
const colors = [
  [0xff554c, 0xf9558f], [0xff8f53, 0xffdb44], [0xf95eaa, 0xeb91cd],
  [0xf6ca36, 0xffe861], [0x9970ed, 0xd290ed], [0x4ab6ff, 0x9775ef], [0x20d6b9, 0x54dfe1],
].map(pair => pair.map(hex => new THREE.Color(hex)));

// Times refer to bursts; each launcher can be seen briefly before its cue.
export const p03Cues = [
  [1.6, "sphere", 0, -69, 77, -105, 22], [3.45, "petal", 5, 54, 67, -104, 17],
  [4.75, "split", 2, -19, 90, -139, 16], [5.60, "sphere", 6, 93, 63, -122, 18],
  [6.45, "petal", 1, -98, 57, -128, 18], [7.55, "sphere", 4, 34, 96, -166, 24],
  [8.25, "split", 0, 81, 89, -136, 22], [8.85, "petal", 5, -39, 69, -103, 21],
  [9.45, "sphere", 3, -68, 103, -134, 18], [10.20, "split", 2, 4, 65, -123, 21],
  [10.85, "petal", 6, 106, 68, -109, 16], [11.30, "sphere", 1, 43, 69, -110, 18],
];

export const firstP03Burst = p03Cues[0][0];

export function createP03Track(batch, timeline = p03Cues, tailSamples = 5) {
  const tint = new THREE.Color();
  let seed = 217431;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const span = (a, b) => lerp(a, b, random());
  const formations = timeline.map(([at, type, palette, x, y, z, radius], shot) => ({
    at, type, x, y, z, radius, colors: colors[palette], remnant: colors[(palette + 2) % colors.length][1],
    grains: Array.from({ length: 245 }, (_, i) => {
      const ray = i % 47;
      const rank = Math.floor(i / 47);
      const heading = ray * goldenAngle + shot * 2.65 + span(-.036, .036) * rank;
      const vertical = 1 - 2 * ((ray + .5) / 47) + span(-.005, .005) * rank;
      const horizontal = Math.sqrt(1 - vertical * vertical);
      const lobe = type === "petal" ? .53 + .47 * Math.abs(Math.cos(heading * 3.5 + vertical * 1.2)) ** 1.5 : 1;
      const speed = radius * 1.64 * span(.89, 1.12) * lobe * (1 - rank * .092);
      return {
        dx: Math.cos(heading) * horizontal * speed, dy: vertical * speed, dz: Math.sin(heading) * horizontal * speed,
        lag: span(0, .125) + rank * .032, fall: span(.82, 2.4), life: span(4.6, 8.1),
        size: span(.48, 1.07), comet: rank === 0 || (rank === 1 && ray % 3 === 0), profile: span(0, tau), phase: span(0, tau),
      };
    }),
  }));
  const coreTint = new THREE.Color();

  function drawLauncher(shot, time) {
    for (let j = 0; j < 7; j++) {
      const u = (time + 1.07 - .063 * j) / 1.07;
      if (u <= 0 || u > 1) continue;
      batch.add(shot.x - 4.7 * (1 - u), .25 + shot.y * (1 - (1 - u) ** 1.34), shot.z,
        shot.colors[0], (1 - j / 7) * .78, j ? .45 : .83, j);
    }
  }

  function drawShot(shot, age, budget) {
    if (age < -1.07 || age >= 8.1) return;
    if (age < 0) { drawLauncher(shot, age); return; }
    if (age < .56) {
      const flash = 1 - ease(age, .03, .55);
      coreTint.copy(shot.colors[1]).lerp(shot.colors[0], .32);
      batch.add(shot.x, shot.y, shot.z, coreTint, flash * .93, 3.8 + age * 4, 6.0);
    }
    for (let i = 0; i < budget; i++) {
      const particle = shot.grains[Math.floor(i * shot.grains.length / budget)];
      const t = age - particle.lag;
      if (t <= 0 || t >= particle.life) continue;
      const expansion = 1 - Math.exp(-t * 1.82);
      const drift = Math.max(0, t - 1.28);
      const x = shot.x + particle.dx * expansion + Math.sin(t * .65 + particle.phase) * drift * .58;
      const y = shot.y + particle.dy * expansion - t * .81 - drift * drift * particle.fall * .51;
      const z = shot.z + particle.dz * expansion + drift * .59;
      const fade = (1 - ease(t, particle.life * .45, particle.life)) * (.62 + .38 * Math.sin(t * (5 + particle.fall) + particle.phase) ** 4);
      tint.copy(shot.colors[0]).lerp(shot.colors[1], ease(t, .17, 2.4) * (.53 + .39 * Math.sin(particle.phase) ** 2));
      batch.add(x, y, z, tint, fade, particle.size * (1 - ease(t, 4.3, 8) * .36), particle.profile);
      if (particle.comet && t < 3.5) {
        const tail = Math.min(t, .35 + .08 * particle.fall);
        for (let j = 1; j <= tailSamples; j++) {
          const a = t - tail * j / tailSamples;
          const radial = 1 - Math.exp(-a * 1.82);
          const drop = Math.max(0, a - 1.28);
          batch.add(shot.x + particle.dx * radial + Math.sin(a * .65 + particle.phase) * drop * .58,
            shot.y + particle.dy * radial - a * .81 - drop * drop * particle.fall * .51,
            shot.z + particle.dz * radial + drop * .59, tint,
            fade * (1 - j / (tailSamples + 1)) * .68, particle.size * (1 - j / tailSamples * .60), particle.profile * .71);
        }
      }
      if (shot.type !== "split" || i % 10 || t < 1.15 || t > 4.2) continue;
      const split = t - 1.15;
      const reach = (1 - Math.exp(-2.7 * split)) * (3.0 + particle.fall * 1.3);
      for (let ray = 0; ray < 7; ray++) {
        const angle = ray * tau / 7 + particle.phase;
        batch.add(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * .75 - split * split * .61,
          z + Math.sin(angle * 2) * reach * .59, ray % 3 ? shot.colors[1] : shot.remnant,
          ease(split, 0, .23) * (1 - ease(split, 1.08, 3.05)) * .85, .53 + ray * .044, angle);
      }
    }
  }

  return (time, budget, maxAge = 8.1) => {
    for (const shot of formations) {
      const age = time - shot.at;
      if (age < maxAge) drawShot(shot, age, budget);
    }
  };
}
