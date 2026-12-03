import * as THREE from "three";
import { part } from "./models.js";

export function surface(parent, rows, columns, sample, material, tint) {
  const positions = [], colors = [], indices = [];
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= columns; col++) {
      const point = sample(row / rows, col / columns);
      positions.push(...point);
      if (tint) {
        const color = tint(row / rows, col / columns, point);
        colors.push(color.r, color.g, color.b);
      }
      if (row === rows || col === columns) continue;
      const a = row * (columns + 1) + col;
      const b = a + columns + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  if (tint) geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

export function beam(parent, shape, color, a, b, width) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const middle = start.clone().lerp(end, .5);
  const delta = end.sub(start);
  const mesh = part(parent, shape, color, middle.x, middle.y, middle.z, width, delta.length(), width);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  return mesh;
}

export function trail(parent, points, width, height, color, offsetY = .044, startFade) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const length = curve.getLength();
  const material = new THREE.MeshLambertMaterial({
    color: startFade ? 0xffffff : color, vertexColors: true, side: THREE.DoubleSide,
    transparent: Boolean(startFade), depthWrite: !startFade,
    polygonOffset: Boolean(startFade?.feather), polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const center = new THREE.Vector3(), tangent = new THREE.Vector3();
  const sun = new THREE.Color(0xffffff), edge = new THREE.Color(0xc8c5a6);
  const rows = Math.ceil(length * (startFade?.feather ? 4 : 2)), columns = 8;
  const mesh = surface(parent, rows, columns, (t, u) => {
    curve.getPointAt(t, center);
    curve.getTangentAt(t, tangent);
    const rowWidth = startFade?.startWidth === undefined ? width : THREE.MathUtils.lerp(
      startFade.startWidth, width, THREE.MathUtils.smoothstep(t * length, 0, startFade.widthBlendLength));
    const offset = (u - .5) * rowWidth * (startFade?.feather ? 1 : .82 + .18 * Math.sin(t * 24) ** 2);
    const x = center.x + tangent.z * offset, z = center.z - tangent.x * offset;
    return [x, height(x, z) + offsetY, z];
  }, material, (t, u) => edge.clone().lerp(sun, Math.sin(Math.PI * u) ** .46 * (.92 + .08 * Math.sin(t * 80))));
  if (startFade) {
    const tint = new THREE.Color(color);
    const sand = new THREE.Color(startFade.color);
    const vertexColor = new THREE.Color();
    const original = mesh.geometry.getAttribute("color");
    const rgba = [];
    const { smoothstep } = THREE.MathUtils;
    for (let row = 0; row <= rows; row++) {
      const distance = row / rows * length;
      const startOpacity = startFade.length ? smoothstep(distance, 0, startFade.length) : 1;
      const endOpacity = startOpacity * (startFade.end ? smoothstep(length - distance, 0, startFade.end) : 1);
      for (let col = 0; col <= columns; col++) {
        const edgeDistance = Math.min(col, columns - col) / columns;
        const feather = smoothstep(edgeDistance, 0, .25);
        const alpha = endOpacity * (startFade.feather ? feather : THREE.MathUtils.lerp(feather, 1, endOpacity));
        vertexColor.fromBufferAttribute(original, row * (columns + 1) + col)
          .multiply(tint).lerp(sand, 1 - endOpacity);
        rgba.push(vertexColor.r, vertexColor.g, vertexColor.b, alpha);
      }
    }
    mesh.geometry.setAttribute("color", new THREE.Float32BufferAttribute(rgba, 4));
  }
  return mesh;
}
