import * as THREE from "three";

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const step = (value) => smoothstep(clamp(value, 0, 1), 0, 1);
const polar = (points) => new THREE.CatmullRomCurve3(points.map(([radius, y]) => new THREE.Vector3(radius, y, 0)));
const ivory = new THREE.Color("#FFF1E6"), blush = new THREE.Color("#F5D3DC");
const peach = new THREE.Color("#E7A7BD"), rouge = new THREE.Color("#CB819D");

function petalGeometry(inner) {
  const root = inner ? 1.02 : 1.13;
  const open = polar(inner
    ? [[root,.12],[1.32,.17],[1.83,.28],[2.47,.51],[3.02,.87],[3.22,1.17]]
    : [[root,.08],[1.52,.12],[2.30,.19],[3.08,.28],[3.98,.48],[4.48,.74]]);
  const closed = polar(inner
    ? [[root,.12],[1.30,.37],[1.64,.91],[1.66,1.57],[1.34,2.23],[.89,2.67],[.38,2.96],[-.055,3.025]]
    : [[root,.08],[1.57,.34],[1.90,.81],[1.94,1.52],[1.62,2.25],[1.17,2.77],[.55,3.04],[.055,3.14]]);
  const positions = [], targets = [], colors = [], index = [];
  const rows = 24, columns = 16;
  const color = new THREE.Color();
  function point(curve, shut, s, u) {
    const edge = Math.abs(u);
    const roundLip = (shut ? .142 : .12) * edge ** 2.4 * s ** 2.8;
    const wave = Math.sin(u * 8.8 + .3) * .013 * s ** 3 * edge ** .5;
    const { x: radius, y } = curve.getPoint(clamp(s - roundLip + wave, 0, 1));
    const fan = lerp(shut ? .29 : .11, shut ? .54 : .53, smoothstep(s, 0, .54));
    const direction = u * fan * (1 - .08 * smoothstep(s, .86, 1));
    const cup = (shut ? -.06 : inner ? .26 : .22) * edge ** 2 * Math.sin(s * Math.PI * .82);
    const rim = .062 * Math.sin(u * 10.2 + (inner ? 1.6 : .3)) * s ** 3.5;
    // Opposite sides of each petal lap over their neighbors without sharing a surface.
    const lap = radius + (shut ? .085 * u * s ** 2 : 0);
    return [
      lap * Math.sin(direction),
      y + cup + rim,
      lap * Math.cos(direction) - root,
    ];
  }
  for (let row = 0; row <= rows; row++) {
    const s = row / rows;
    for (let col = 0; col <= columns; col++) {
      const u = 2 * col / columns - 1;
      positions.push(...point(open, false, s, u));
      targets.push(...point(closed, true, s, u));
      color.copy(ivory).lerp(blush, smoothstep(s, .03, .56));
      color.lerp(peach, smoothstep(s, inner ? .45 : .36, 1) * (inner ? .61 : .83));
      const rim = Math.max(smoothstep(s, .82, 1), smoothstep(Math.abs(u), .73, 1) * s);
      color.lerp(rouge, rim * (inner ? .16 : .38));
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
  const target = new THREE.BufferGeometry();
  target.setIndex(geometry.index);
  target.setAttribute("position", new THREE.Float32BufferAttribute(targets, 3));
  target.computeVertexNormals();
  geometry.morphAttributes.position = [target.attributes.position];
  geometry.morphAttributes.normal = [target.attributes.normal];
  geometry.computeBoundingSphere();
  target.dispose();
  return geometry;
}

export function createPeony() {
  const root = new THREE.Group();
  root.name = "Peony";
  const petals = [];
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .76, side: THREE.DoubleSide });
  for (const inner of [false, true]) {
    const geometry = petalGeometry(inner);
    for (let i = 0; i < 8; i++) {
      const angle = (i + (inner ? .5 : 0)) * Math.PI / 4 + Math.sin(i * 2.5) * .018;
      const pivot = new THREE.Group();
      const reach = inner ? 1.02 : 1.13;
      pivot.position.set(Math.sin(angle) * reach, 0, Math.cos(angle) * reach);
      pivot.rotation.y = angle;
      const petal = new THREE.Mesh(geometry, material);
      petal.name = inner ? "Inner petal" : "Outer petal";
      const variation = Math.sin(i * 3.16 + (inner ? 1 : -.23));
      pivot.add(petal);
      root.add(pivot);
      petals.push({ pivot, petal, inner, variation, i });
    }
  }

  return {
    root,
    setPose(growth, closure, seconds, stagger = true) {
      root.visible = growth > .001;
      for (const { pivot, petal, inner, variation, i } of petals) {
        const offset = (inner ? .05 : 0) + i * .006;
        const amount = stagger ? step((growth - offset) / (1 - offset)) : growth;
        const delay = (inner ? 0 : .095) + i * .005;
        const fold = stagger ? step((closure - delay) / (1 - delay)) : closure;
        const drift = 1 - fold;
        const loosen = .016 * variation * drift;
        pivot.rotation.x = drift * (.009 * Math.sin(seconds * 1.55 + i * .78) + loosen) * amount;
        petal.scale.set(amount * (1 + loosen), amount, amount * (1 + loosen));
        petal.morphTargetInfluences[0] = fold;
      }
    },
  };
}
