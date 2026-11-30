import * as THREE from "three";

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const step = (value) => smoothstep(clamp(value, 0, 1), 0, 1);
const polar = (points) => new THREE.CatmullRomCurve3(points.map(([radius, y]) => new THREE.Vector3(radius, y, 0)));
const ivory = new THREE.Color("#FFF1E6"), blush = new THREE.Color("#F5D3DC");
const rose = new THREE.Color("#F0BCCB"), peach = new THREE.Color("#E7A7BD");
const rouge = new THREE.Color("#CB819D");
const layers = [
  {
    name: "Outer", count: 8, root: 1.15, offset: -.08, fan: .51, tone: peach, lip: .25,
    open: [[1.15,.085],[1.54,.13],[2.31,.25],[3.13,.44],[3.88,.69],[4.43,.94]],
    closed: [[1.15,.065],[1.57,.34],[1.9,.81],[1.94,1.52],[1.69,2.22],[1.25,2.71],[.61,3.00],[.14,3.11]],
  },
  {
    name: "Middle", count: 8, root: 1.095, offset: .29, fan: .50, tone: rose, lip: .19,
    open: [[1.095,.098],[1.41,.18],[1.98,.35],[2.64,.56],[3.14,.87],[3.61,1.23]],
    closed: [[1.095,.075],[1.42,.34],[1.78,.82],[1.83,1.50],[1.58,2.14],[1.14,2.63],[.48,2.91],[.035,3.04]],
  },
  {
    name: "Inner", count: 6, root: 1.035, offset: .58, fan: .59, tone: blush, lip: .13,
    open: [[1.035,.109],[1.23,.181],[1.66,.35],[2.05,.58],[2.33,.84],[2.49,1.00]],
    closed: [[1.035,.083],[1.32,.35],[1.63,.87],[1.67,1.48],[1.44,2.13],[.98,2.59],[.35,2.84],[-.15,2.97]],
  },
];

const pearlWhite = new THREE.Color("#FFF4E9");
const silkPink = new THREE.Color("#F4D7E3");
const lilacEdge = new THREE.Color("#DDBFE8");
const edgeLight = new THREE.Color("#FFF1F9");

function petalGeometry(layer, variant, compact, entrance = false, tier = 0) {
  const open = polar(layer.open), closed = polar(layer.closed);
  const positions = [], targets = [], swept = [], colors = [], index = [];
  const rows = compact ? 15 : entrance ? 29 : 24, columns = compact ? 12 : entrance ? 22 : 16;
  const color = new THREE.Color();
  function point(curve, shut, s, u) {
    const edge = Math.abs(u);
    const rimWave = Math.sin(u * 7.3 + variant * 1.25) * .028 + Math.sin(u * 13.1 - variant * .6) * .012;
    const roundedTip = (shut ? .12 : .24 + variant * .023) * edge ** 2.1 * s ** 2.65;
    const rim = s - roundedTip + rimWave * s ** 3 * edge;
    // Keep the rounded lip continuous on the more open environment blooms.
    const sample = entrance ? s * (1 - (shut ? .11 : .20) * edge ** 2 * s ** 2)
      : compact ? s - roundedTip + rimWave * s**3 * edge**2 : rim;
    const { x, y } = curve.getPoint(clamp(sample, 0, 1));
    const fan = shut
      ? lerp(.35, layer.fan + .055, smoothstep(s, 0, .46))
      : lerp(.105, layer.fan * (1 + variant * .075), smoothstep(s, .08, .66));
    const sweep = (shut ? .14 + variant * .14 : .105 * variant + .055) * s ** 2;
    const taper = entrance ? (shut ? 1.04 : .82 + .08 * Math.sin(Math.PI * s)) : compact ? .79 : 1;
    const direction = u * fan * taper + sweep;
    const cup = (shut ? -.045 : .35 + variant * .035) * edge ** 2 * Math.sin(s * Math.PI * .90);
    const ruffle = (rimWave * 2.7 + .046 * Math.sin(5.1 * u + .55)) * s ** 3 * (shut ? .35 : 1);
    const radial = x + (shut ? .11 * u * s ** 2 + .048 * variant * s ** 2 : variant * .17 * s ** 2);
    const curl = shut ? variant * .056 * s ** 3 : variant * .23 * s ** 1.7;
    const liftedLip = compact ? (.17 + .24 * edge**2) * s**2 : 0;
    if (entrance && !shut) {
      const radius = layer.root + (radial - layer.root) * (.405 - tier * .040);
      const height = (y * .49 + cup * 1.23 + ruffle * .57 + curl * .45) +
        (.22 + tier * .12) * s ** 1.55;
      return [radius * Math.sin(direction), height, radius * Math.cos(direction) - layer.root];
    }
    if (entrance && shut) {
      // Only the upper lip leans inward, leaving room for Moon throughout the lift.
      const lip = smoothstep(s, .56, .99);
      const shoulder = Math.min(radial, layer.root + .51 + tier * .025);
      const tipRadius = 1.04 + .115 * tier + variant * .10;
      const radius = lerp(shoulder, tipRadius, lip);
      const height = (y + cup + ruffle * .68 + curl) * (.86 - tier * .036) +
        lip * (.11 * variant + .09 * Math.sin(u * 2.8) - .05 * tier);
      return [radius * Math.sin(direction) + lip * (.10 * variant),
        height, radius * Math.cos(direction) - layer.root];
    }
    // Slight asymmetric lapping keeps the overlaps staggered around the bud.
    return [
      radial * Math.sin(direction) + (shut ? variant * .12 * s ** 5 : 0),
      y + cup + ruffle + curl + liftedLip,
      radial * Math.cos(direction) - layer.root,
    ];
  }
  for (let row = 0; row <= rows; row++) {
    const s = row / rows;
    for (let col = 0; col <= columns; col++) {
      const u = 2 * col / columns - 1;
      const opened = point(open, false, s, u);
      const folded = point(closed, true, s, u);
      positions.push(...opened);
      targets.push(...folded);
      // The lip swings around the character on an outward arc.
      const midX = (opened[0] + folded[0]) / 2;
      const midZ = (opened[2] + folded[2]) / 2;
      const outward = (layer.count === 6 ? .82 : .48) * smoothstep(s, .29, .91);
      const length = Math.hypot(midX, midZ + layer.root);
      swept.push(midX + outward * midX / Math.max(length, 1e-6), (opened[1] + folded[1]) / 2,
        midZ + outward * (midZ + layer.root) / Math.max(length, 1e-6));
      color.copy(ivory).lerp(blush, smoothstep(s, .035, .56));
      color.lerp(layer.tone, smoothstep(s, .28, 1) * (.68 + variant * .08));
      const rim = Math.max(smoothstep(s, .83, 1), smoothstep(Math.abs(u), .76, 1) * s);
      color.lerp(rouge, rim * (layer.lip + variant * .034));
      if (entrance) {
        const side = Math.abs(u);
        const edge = Math.max(smoothstep(s, .92, 1), smoothstep(side, .89, 1) * s);
        color.copy(pearlWhite).lerp(silkPink, smoothstep(s, .08, .59));
        color.lerp(lilacEdge, smoothstep(s, .48, 1) * (.63 + tier * .09 + variant * .06));
        color.lerp(edgeLight, edge * .57);
        const alpha = lerp(.94, .75, smoothstep(s, .18, .95)) - edge * .22;
        colors.push(color.r, color.g, color.b, alpha);
      } else colors.push(color.r, color.g, color.b);
      if (row && col) {
        const a = row * (columns + 1) + col, b = a - columns - 1;
        index.push(a-1, b, b-1, a, b, a-1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, entrance ? 4 : 3));
  geometry.computeVertexNormals();
  for (const positions of [targets, swept]) {
    const target = new THREE.BufferGeometry();
    target.setIndex(geometry.index);
    target.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    target.computeVertexNormals();
    (geometry.morphAttributes.position ??= []).push(target.attributes.position);
    (geometry.morphAttributes.normal ??= []).push(target.attributes.normal);
    target.dispose();
  }
  geometry.computeBoundingSphere();
  return geometry;
}

let entranceGlowTexture;

function pearlGlow() {
  if (!entranceGlowTexture) {
    const size = 32;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + .5 - size / 2, y + .5 - size / 2) / (size / 2);
      data.set([255, 240, 200, 158 * (1 - step(r)) ** 2], (y * size + x) * 4);
    }
    entranceGlowTexture = new THREE.DataTexture(data, size, size);
    entranceGlowTexture.colorSpace = THREE.SRGBColorSpace;
    entranceGlowTexture.magFilter = THREE.LinearFilter;
    entranceGlowTexture.needsUpdate = true;
  }
  return new THREE.Sprite(new THREE.SpriteMaterial({
    map: entranceGlowTexture, transparent: true, depthWrite: false, opacity: .22, toneMapped: false,
  }));
}

function entranceCenter(place) {
  const center = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: 0xfff4e9, toneMapped: false });
  const gold = new THREE.MeshBasicMaterial({ color: 0xffe8ad, toneMapped: false });
  const profile = [[0, -.10], [.76,-.09], [1.11,-.065], [1.24,-.022], [1.20,.029],
    [1.04,.068], [.83,.095], [.57,.127], [.26,.148], [0,.154]];
  const cup = new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r,y)), 32);
  const colors = [];
  const tint = new THREE.Color();
  const rootPink = new THREE.Color("#E7C9D9");
  const p = cup.attributes.position;
  for (let i = 0; i < p.count; i++) {
    tint.copy(rootPink).lerp(pearlWhite, smoothstep(p.getY(i), -.025, .155));
    colors.push(tint.r, tint.g, tint.b);
  }
  cup.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const base = new THREE.Mesh(cup, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  base.name = "Peony receptacle";
  center.add(base);
  // The dream entrance is on grass, so the receptacle must crest the local slope.
  const lift = place === "wake" ? .13 : 0;
  base.position.y = lift;
  const seed = new THREE.SphereGeometry(1, 8, 6);
  for (let i = 0; i < 13; i++) {
    const angle = i * 2.399;
    const stamen = new THREE.Mesh(seed, i % 3 ? gold : material);
    const radius = .91 + .12 * Math.sin(i * 2.7);
    stamen.position.set(radius * Math.cos(angle), .062 + lift, radius * Math.sin(angle));
    stamen.scale.set(.043, place === "wake" ? .073 : .049, .046);
    center.add(stamen);
  }
  const glow = pearlGlow();
  glow.position.y = .29 + lift;
  glow.scale.set(2.45, 1.28, 1);
  center.add(glow);
  return { center, glow };
}

export function createPeony(compact = false, entrance) {
  const root = new THREE.Group();
  root.name = "Peony";
  const petals = [];
  // RGBA vertex colors soften the tips. A single double-sided pass keeps the
  // transparent sheets in Three's normal camera-depth sort without writing depth.
  const material = entrance ? new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, forceSinglePass: true,
    side: THREE.DoubleSide, opacity: .74, toneMapped: false,
  }) : new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .81, side: THREE.DoubleSide,
    emissive: 0xaf6e83, emissiveIntensity: .035,
  });
  for (const [tier, layer] of layers.entries()) {
    const shapes = [-1, 0, 1].map(variant => petalGeometry(layer, variant, compact, entrance, tier));
    for (let i = 0; i < layer.count; i++) {
      const angle = layer.offset + i * Math.PI * 2 / layer.count +
        Math.sin(i * 2.36 + tier) * (entrance ? .096 : .06);
      const pivot = new THREE.Group();
      pivot.position.set(Math.sin(angle) * layer.root, 0, Math.cos(angle) * layer.root);
      pivot.rotation.y = angle;
      const shape = (i * 2 + tier + Math.floor(i / 3)) % 3;
      const petal = new THREE.Mesh(shapes[shape], material);
      petal.name = layer.name + " petal";
      pivot.add(petal);
      root.add(pivot);
      petals.push({ pivot, petal, tier, i });
    }
  }

  // Small static ivory petals bridge the lowest corolla and the stone.
  const inner = entrance ? entranceCenter(entrance) : undefined;
  const center = inner?.center ?? new THREE.Group();
  center.name = "Ivory petals around the stone";
  if (!compact) {
    const trimGeometry = petalGeometry(layers[2], 0, false, entrance, 2);
    trimGeometry.morphAttributes = {};
    const trimMaterial = entrance ? material : new THREE.MeshStandardMaterial({
      color: ivory, roughness: .81, side: THREE.DoubleSide,
      emissive: 0xe8c98d, emissiveIntensity: .055,
    });
    for (let i = 0; i < 6; i++) {
      const azimuth = .51 + i * Math.PI / 3 + .10 * Math.sin(i * 1.9);
      const trim = new THREE.Mesh(trimGeometry, trimMaterial);
      const radius = entrance ? 1.02 : .81;
      trim.position.set(Math.sin(azimuth) * radius, (entrance ? .045 : .23) + .03 * Math.cos(i * 2.4), Math.cos(azimuth) * radius);
      trim.rotation.set(-.12, azimuth, .08 * Math.sin(i * 2.6), "YXZ");
      trim.scale.setScalar(.23 + .044 * Math.sin(i * 5.1 + .65));
      center.add(trim);
    }
    root.add(center);
  }

  return {
    root,
    setDreamLight(dissolve, night = 0) {
      if (!inner) return;
      material.opacity = (.74 + .025 * night) * (1 - .80 * dissolve);
      inner.glow.material.opacity = .24 + .13 * night + .54 * dissolve;
      inner.glow.scale.set(2.45 + 1.35 * dissolve, 1.28 + .72 * dissolve, 1);
    },
    setPose(growth, closure, seconds, stagger = true) {
      root.visible = growth > .001;
      const unfurl = step((growth - .13) / .77);
      center.visible = unfurl > .001;
      center.scale.setScalar(unfurl);
      for (const { pivot, petal, tier, i } of petals) {
        const onset = tier * .028 + i * .006 + (.013 * Math.sin(i * 2.14));
        const amount = stagger ? step((growth - onset) / (1 - onset)) : growth;
        const delay = (2 - tier) * .072 + i * .0065;
        const speed = 1 + .11 * Math.sin(i * 2.33 + tier * 1.5);
        const fold = stagger ? step(clamp((closure - delay) / (1 - delay), 0, 1) ** speed) : closure;
        const drift = 1 - fold;
        const loosen = .022 * Math.sin(i * 3.16 + tier) * drift;
        pivot.rotation.x = drift * (.009 * Math.sin(seconds * 1.55 + i * .78) + loosen) * amount;
        petal.scale.set(amount * (1 + loosen), amount, amount * (1 + loosen));
        petal.morphTargetInfluences[0] = fold ** 2;
        petal.morphTargetInfluences[1] = 2 * fold * (1 - fold);
      }
    },
  };
}
