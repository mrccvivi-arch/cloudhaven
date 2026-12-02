import * as THREE from "three";
import { seeded } from "./map.js";
import { SUMMER_MOON_X, SUMMER_MOON_Z } from "./summer-light.js";

const { lerp, smoothstep } = THREE.MathUtils;
const banks = {
  cumulus: [
    [-126, 37, -44, 29, 11, 11], [-75, 35, -146, 30, 12, 12],
    [104, 33, -129, 28, 9, 10], [140, 51, 39, 32, 13, 12],
    [28, 40, 149, 28, 11, 10], [-105, 31, 88, 30, 12, 11],
  ],
  spread: [
    [-135, 66, -106, 39, 6, 10], [-29, 23, -143, 28, 4.7, 9],
    [59, 20, -156, 36, 5, 10], [138, 31, -57, 27, 5, 8],
    [121, 54, 108, 42, 5.4, 11], [-58, 54, 133, 34, 5.0, 9],
  ],
  tuft: [
    [-104, 52, -112, 13, 6, 6], [13, 47, -172, 12, 5.5, 6],
    [122, 59, -92, 11, 4.8, 5], [93, 33, 133, 14, 5.7, 7],
    [-126, 46, 32, 12, 5.4, 6], [-34, 36, 120, 11, 5.1, 5],
  ],
};

// Deform one closed surface per cloud. Broad crowns and a compressed underside
// keep the silhouette soft without overlapping lobes or intersecting shells.
function cloudGeometry(kind) {
  const geometry = new THREE.SphereGeometry(1, 32, 20);
  const positions = geometry.attributes.position;
  const spread = kind === "spread", tuft = kind === "tuft";
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const upper = smoothstep(y, -.26, .72);
    const smallRuffles = .054 * Math.sin(7 * x + 3 * z + .8) + .030 * Math.cos(11 * x - 5 * z + y);
    const crown = .56 * Math.exp(-17 * (x + .34) ** 2 - 2.4 * (z + .10) ** 2)
      + .34 * Math.exp(-26 * (x - .20) ** 2 - 4.2 * (z - .26) ** 2)
      + .18 * Math.exp(-44 * (x - .59) ** 2 - 3.2 * z * z);
    const underside = y < 0 ? y / (1 - 1.8 * y) : y;
    const taper = .64 + .36 * (1 - Math.abs(x) ** 1.4);
    const height = spread
      ? (y * .66 + upper * (crown * .36 + smallRuffles)) * taper + .16 * x
      : underside + upper * ((tuft ? .64 : 1) * crown + smallRuffles) + (tuft ? -.11 : .045) * x;
    positions.setXYZ(i, x * (1 + smallRuffles * .56) + .09 * y,
      height, z * (1 + smallRuffles + (spread ? .16 * x : .035 * x)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function createSummerClouds(parent) {
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false });
  const light = {
    cloudTop: { value: new THREE.Color() }, cloudBase: { value: new THREE.Color() },
    cloudLight: { value: new THREE.Vector3(-.35, .78, .3).normalize() },
    cloudNight: { value: 0 }, cloudMoonStrength: { value: 0 },
    cloudMoonOffset: { value: new THREE.Vector3() },
  };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, light);
    shader.vertexShader = `varying vec3 cloudPosition, cloudNormal;
      varying float cloudFireworkSide, cloudHeight;
      ${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      vec4 localPoint = instanceMatrix * vec4(position, 1.);
      cloudPosition = (modelMatrix * localPoint).xyz;
      mat3 basis = mat3(instanceMatrix);
      vec3 squaredScale = vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
      cloudNormal = normalize(mat3(modelMatrix) * basis * (normal / squaredScale));
      cloudFireworkSide = 1. - smoothstep(-24., -3., dot(instanceMatrix[3].xz, vec2(${SUMMER_MOON_X},${SUMMER_MOON_Z})));
      cloudHeight = position.y;`);
    shader.fragmentShader = `uniform vec3 cloudTop, cloudBase, cloudLight, cloudMoonOffset;
      uniform float cloudNight, cloudMoonStrength;
      varying vec3 cloudPosition, cloudNormal;
      varying float cloudFireworkSide, cloudHeight;
      ${shader.fragmentShader}`.replace("#include <color_fragment>", `#include <color_fragment>
      vec3 normal = normalize(cloudNormal);
      vec3 view = normalize(cameraPosition - cloudPosition);
      float facing = clamp(dot(view, normal), 0., 1.);
      float sunlight = smoothstep(-.55,.85,dot(normal,cloudLight));
      float layering = smoothstep(-.40,1.22,cloudHeight);
      float rim = pow(1. - facing, 2.) * smoothstep(-.18,.8,dot(normal,cloudLight));
      diffuseColor.rgb = mix(cloudBase,cloudTop,clamp(.70*sunlight+.30*layering+.13*rim*cloudNight,0.,1.));
      float volume = mix(.97, mix(.46,.24,cloudFireworkSide), cloudNight);
      diffuseColor.a *= volume * smoothstep(0., .50, facing);
      if (cloudMoonStrength > .001) {
        vec3 toMoon = cloudMoonOffset;
        float alignment = dot(-view, normalize(toMoon));
        float offset = length(cross(-view,toMoon));
        float gap = alignment > 0. ? smoothstep(11., 21., offset) : 1.;
        diffuseColor.a *= mix(1., gap, cloudMoonStrength);
      }`);
  };
  const clouds = new THREE.Group();
  clouds.name = "Summer sky clouds";
  const pose = new THREE.Object3D();
  const random = seeded(3836);
  for (const [kind, sites] of Object.entries(banks)) {
    const batch = new THREE.InstancedMesh(cloudGeometry(kind), material, sites.length);
    batch.name = kind;
    // Early transparent pass leaves foreground fireworks clear on both peninsulas.
    batch.renderOrder = -2;
    sites.forEach(([x, y, z, width, height, depth], i) => {
      pose.position.set(x, y, z);
      pose.scale.set(width, height, depth);
      pose.rotation.y = (random() - .5) * .71;
      pose.updateMatrix();
      batch.setMatrixAt(i, pose.matrix);
    });
    batch.computeBoundingSphere();
    batch.userData.driftPhase = clouds.children.length * 1.64;
    clouds.add(batch);
  }
  parent.add(clouds);
  const palette = {
    dayTop: new THREE.Color(0xf9f1e4), dayBase: new THREE.Color(0xd4ddeb),
    nightTop: new THREE.Color(0x8290ba), nightBase: new THREE.Color(0x323e66),
    dusk: new THREE.Color(0xf1c4b7), rain: new THREE.Color(0xa1afc5),
  };
  return (time, darkness, look, overcast = 0) => {
    const night = look ? Math.max(look.star, look.moon) : darkness;
    light.cloudNight.value = night;
    light.cloudMoonStrength.value = look ? smoothstep(look.moon, 0, .19) : 0;
    light.cloudTop.value.copy(palette.dayTop).lerp(palette.dusk, (look?.sunGlow ?? 0) * .30)
      .lerp(palette.rain, overcast * .54).lerp(palette.nightTop, night);
    light.cloudBase.value.copy(palette.dayBase).lerp(palette.rain, overcast * .48)
      .lerp(palette.nightBase, night);
    if (look) {
      light.cloudLight.value.copy(look.sunDirection).lerp(look.moonDirection, night).normalize();
      light.cloudMoonOffset.value.copy(look.moonDirection).multiplyScalar(82);
    }
    for (const cloud of clouds.children) {
      const phase = cloud.userData.driftPhase;
      cloud.position.x = 4.8 * Math.sin(time * .016 + phase);
      cloud.position.z = 3.1 * Math.sin(time * .011 + phase * .72);
      cloud.position.y = lerp(0, -2.2, night * .30) + .8 * Math.sin(time * .013 + phase);
    }
  };
}
