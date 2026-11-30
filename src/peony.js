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

const gatePink = new THREE.Color("#F3C7D3");
const gateEdge = new THREE.Color("#E69AB3");
const gateRose = new THREE.Color("#D986A5");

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
      const radius = layer.root + (radial - layer.root) * (.71 - tier * .045);
      const rise = (.38 + tier * .38) * s ** 1.32;
      return [radius * Math.sin(direction), y + cup * 1.34 + ruffle + curl + rise,
        radius * Math.cos(direction) - layer.root];
    }
    if (entrance && shut) {
      // Keep the middle wall clear of Moon. Only the upper lip bends over the crown.
      const crown = smoothstep(s, .78, 1);
      const radius = radial + crown * (.04 + variant * .036 - tier * .075);
      return [radius * Math.sin(direction) + crown * (.035 + variant * .12 + (tier === 2 ? .28 * u : 0)),
        (y + cup + ruffle + curl) * 1.10 + crown * (.075 * variant + .032 * tier),
        radius * Math.cos(direction) - layer.root];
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
        color.copy(ivory).lerp(gatePink, smoothstep(s, .03, .58));
        color.lerp(tier === 2 && variant < 0 ? gateRose : gateEdge,
          smoothstep(s, .42, 1) * .77 + rim * .17);
      }
      colors.push(color.r, color.g, color.b);
      if (row && col) {
        const a = row * (columns + 1) + col, b = a - columns - 1;
        index.push(a-1, b, b-1, a, b, a-1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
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

function entranceCenter(place) {
  const center = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: 0xfff1e6, roughness: .88,
    emissive: 0xf2d68c, emissiveIntensity: .12 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2d68c, roughness: .83,
    emissive: 0xd6a557, emissiveIntensity: .18 });
  const profile = [[0, -.085], [1.13,-.085], [1.28,-.015], [1.20,.035], [.9,.052], [.4,.075], [0,.082]];
  const base = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r,y)), 32), material);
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
  return center;
}

export function createPeony(compact = false, entrance) {
  const root = new THREE.Group();
  root.name = "Peony";
  const petals = [];
  const material = new THREE.MeshStandardMaterial({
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
  const center = entrance ? entranceCenter(entrance) : new THREE.Group();
  center.name = "Ivory petals around the stone";
  if (!compact) {
    const trimGeometry = petalGeometry(layers[2], 0, false, entrance, 2);
    trimGeometry.morphAttributes = {};
    const trimMaterial = new THREE.MeshStandardMaterial({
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
