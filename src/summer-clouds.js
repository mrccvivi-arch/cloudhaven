import * as THREE from "three";
import { seeded } from "./map.js";

// Tall banks flank the view of the tower, with clear sky above the horizon.
const masses = [
  [-154, 28, -91, 39, 15], [-92, 41, -159, 63, 29],
  [-40, 39, -155, 26, 8], [30, 35, -182, 27, 9],
  [112, 33, -157, 53, 25], [150, 26, -62, 36, 13],
  [137, 42, 33, 34, 14], [65, 26, 128, 42, 19],
  [-41, 39, 142, 39, 15], [-121, 30, 69, 39, 15],
  [-162, 23, -12, 30, 13], [116, 53, -132, 22, 7],
];

export function createSummerClouds(parent) {
  const makeGeometry = (flowing) => {
    const geometry = new THREE.SphereGeometry(1, 40, 24);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
      const lobe = Math.sin(9 * x + 3 * z + y) * .064 +
        Math.cos(13 * x - 7 * z + 3 * y) * .034 + Math.sin(17 * x + 11 * z) * .016;
      const crown = Math.max(0, y) * (.30 * Math.cos(7 * x + 2 * z) + .14 * Math.cos(11 * x - 5 * z));
      const base = Math.max(-.38 + lobe * .48, y);
      positions.setXYZ(i, x * (1 + lobe) + (flowing ? y * .26 : 0),
        flowing ? y * (.66 + lobe * 1.8) + .17 * x + lobe * .65 : base + crown + lobe,
        z * (1 + lobe + (flowing ? .12 * x : 0)));
    }
    geometry.computeVertexNormals();
    const normals = geometry.attributes.normal;
    const colors = [];
    const bottom = new THREE.Color(0xa6c6e5), middle = new THREE.Color(0xe2eefb), top = new THREE.Color(0xfffdf8);
    const tint = new THREE.Color();
    for (let i = 0; i < normals.count; i++) {
      const lit = normals.getY(i) * .76 - normals.getX(i) * .34 + normals.getZ(i) * .25;
      tint.copy(bottom).lerp(middle, THREE.MathUtils.smoothstep(lit, -.98, .19))
        .lerp(top, THREE.MathUtils.smoothstep(lit, -.28, .77));
      colors.push(tint.r, tint.g, tint.b);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return geometry;
  };
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  const lighting = {
    cloudMix: { value: 0 },
    warmSide: { value: new THREE.Color() },
    coolSide: { value: new THREE.Color() },
    cloudSun: { value: new THREE.Vector3() },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, lighting);
    shader.vertexShader = `uniform vec3 cloudSun;
      varying float sunlight;
      ${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      sunlight = dot(normalize(mat3(instanceMatrix) * position), cloudSun);`);
    shader.fragmentShader = `uniform float cloudMix;
      uniform vec3 warmSide, coolSide;
      varying float sunlight;
      ${shader.fragmentShader}`.replace("#include <color_fragment>", `#include <color_fragment>
      vec3 tint = mix(coolSide, warmSide, smoothstep(-.65, .84, sunlight));
      diffuseColor.rgb *= mix(vec3(1.), tint, cloudMix);`);
  };
  const clouds = new THREE.Group();
  const pose = new THREE.Object3D();
  const random = seeded(3836);
  const white = new THREE.Color(0xffffff), distant = new THREE.Color(0xd6eaff), night = new THREE.Color(0x799aca);
  const peach = new THREE.Color(0xffceba), silver = new THREE.Color(0xa9c6ef), violet = new THREE.Color(0x6670af);
  const rainCloud = new THREE.Color(0x9aafc8), shade = new THREE.Color(0x919fc3);
  const tint = new THREE.Color();
  for (const flowing of [false, true]) {
    const banks = masses.filter((mass, i) => (i % 3 === 0 || mass[4] / mass[3] < .36) === flowing);
    const batch = new THREE.InstancedMesh(makeGeometry(flowing), material, banks.length);
    banks.forEach(([x, y, z, width, height], i) => {
      pose.position.set(x, y, z);
      pose.scale.set(width * (flowing ? .67 : .58), height * (flowing ? .57 : .77), width * (flowing ? .16 : .27));
      pose.rotation.y = (random() - .5) * .67;
      pose.updateMatrix();
      batch.setMatrixAt(i, pose.matrix);
      tint.copy(white).lerp(distant, .06 + random() * .14);
      batch.setColorAt(i, tint);
    });
    batch.computeBoundingSphere();
    clouds.add(batch);
  }
  parent.add(clouds);
  return (time, darkness, look, overcast = 0) => {
    material.color.copy(white).lerp(night, look ? 0 : darkness).lerp(rainCloud, overcast * .50).lerp(shade, (look?.moon ?? darkness) * .58);
    lighting.cloudMix.value = look?.cloudMix ?? 0;
    if (look) {
      lighting.warmSide.value.copy(look.cloudLight).lerp(peach, look.sunGlow * .28).lerp(silver, look.moon * .68);
      lighting.coolSide.value.copy(look.cloudShade).lerp(violet, look.moon * .60);
      lighting.cloudSun.value.copy(look.sunDirection).lerp(look.moonDirection, look.moon).normalize();
    }
    clouds.position.x = 3.8 * Math.sin(time * .026);
    clouds.position.z = 2.5 * Math.sin(time * .019 + .4);
  };
}
