import * as T from "three";
import { RETREAT_START, RETREAT_END, RETREAT_ORIGIN, crossSection } from "./moon-retreat-layout.js";

function surface(positions, rgb, triangles, material) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return new T.Mesh(g, material);
}

export function createRetreatTerrain(terrainHeight, edgeColor) {
  const terrain = new T.Group(), land = [], palette = [], faces = [];
  const length = 135, across = 24;
  const edgeA = [], edgeB = [], seam = [];
  const base = new T.Color(0xa8c479), shade = new T.Color(0x839f64), highlight = new T.Color(0xc0d28b);
  const color = new T.Color();
  for (let i = 0; i <= length; i++) {
    const x = T.MathUtils.lerp(RETREAT_START, RETREAT_END, i / length);
    const { mid, width } = crossSection(x);
    for (let j = 0; j <= across; j++) {
      const side = j * 2 / across - 1, z = mid + side * width, y = terrainHeight(RETREAT_ORIGIN.x + x, RETREAT_ORIGIN.z + z);
      land.push(x, y, z);
      color.copy(base).lerp(highlight, .32 + .23 * Math.sin(x * .21 + z * .14))
        .lerp(shade, Math.abs(side) ** 6 * .44 + (1 - T.MathUtils.smoothstep(x,-23,-7)) * .23)
        .toArray(palette, palette.length);
      if (x < RETREAT_START + 8) seam.push({ vertex: land.length / 3 - 1, z: RETREAT_ORIGIN.z + z,
        weight: 1 - T.MathUtils.smoothstep(x, RETREAT_START, RETREAT_START + 8) });
      if (!j) edgeA.push([x,y,z]);
      if (j === across) edgeB.push([x,y,z]);
      if (i === length || j === across) continue;
      const a = i * (across + 1) + j, b = a + across + 1;
      faces.push(a,a+1,b,b,a+1,b+1);
    }
  }
  const grass = surface(land, palette, faces, new T.MeshLambertMaterial({ vertexColors: true }));
  terrain.add(grass);
  const rim = [...edgeA, ...edgeB.reverse()];
  const rocks = [], tones = [], triangles = [];
  const strata = [0,.32,1.2,3.55,6.2,9.3];
  const colors = [0x93ad66,0x85935e,0x82755d,0x8c7f70,0x766e6b,0x655f68].map(rgb=>new T.Color(rgb));
  for (let row = 0; row < strata.length; row++) {
    rim.forEach(([x,y,z], i) => {
      const taper = [0,.10,.17,.26,.43,.68][row];
      const grain = Math.sin(i * 1.13 + row * 2) * .38 + Math.cos(i * .39) * .48;
      const depth = strata[row] * (1 + 1.32 * (1 - T.MathUtils.smoothstep(x,-37,-19)));
      rocks.push(x + (-5 - x) * taper * .33 + (row ? grain * .36 : 0),
        y - depth + (row ? grain * .22 : 0), z * (1 - taper) + (row ? grain : 0));
      color.copy(colors[row]).multiplyScalar(.94 + .14 * grain).toArray(tones, tones.length);
      if (row === strata.length - 1) return;
      const a = row * rim.length + i, b = row * rim.length + (i+1)%rim.length;
      triangles.push(a,b,a+rim.length,b,b+rim.length,a+rim.length);
    });
  }
  terrain.add(surface(rocks, tones, triangles, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide })));
  terrain.position.set(RETREAT_ORIGIN.x, 0, RETREAT_ORIGIN.z);
  const grassColors = grass.geometry.getAttribute("color");
  const edge = new T.Color();
  function update(night) {
    for (let i = 0; i < grassColors.count; i++) {
      color.fromArray(palette, i * 3).multiplyScalar(1 - night * .38);
      grassColors.setXYZ(i, color.r, color.g, color.b);
    }
    for (const { vertex, z, weight } of seam) {
      color.fromBufferAttribute(grassColors, vertex).lerp(edgeColor(z, edge), weight);
      grassColors.setXYZ(vertex, color.r, color.g, color.b);
    }
    grassColors.needsUpdate = true;
  }
  return { terrain, update };
}
