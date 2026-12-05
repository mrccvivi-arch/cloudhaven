import * as THREE from "three";
import { HABITAT, HABITAT_BASE, HABITAT_LIFT, HABITAT_SCALE, HABITAT_YAW, MOON_STORAGE, cloudFloor, cloudRadius, cloudRimHeight } from "./cloud-house-layout.js";

import { retreatEffects } from "./moon-retreat-effects.js";
import { moonlightMask } from "./moonlight.js";

function cloudGeometry() {
  const geometry = new THREE.BufferGeometry();
  const turns = 64;
  const rings = [0, .24, .46, .54, .62, .70, .77, .83, .875, .91, .953, .984, 1, .985, .91, .72, .41, 0];
  const positions = [];
  const shades = [];
  const faces = [];
  const top = new THREE.Color(0xfffbf3);
  const under = new THREE.Color(0xe8e3df);
  const color = new THREE.Color();

  for (const [index, radius] of rings.entries()) {
    for (let segment = 0; segment < turns; segment++) {
      const angle = segment / turns * Math.PI * 2;
      const edge = radius * cloudRadius(angle);
      const shoulder = cloudRimHeight(.91, angle);
      const skirt = .11 * Math.cos(angle * 4 + .7);
      const y = index <= 9 ? cloudRimHeight(radius, angle) :
        [shoulder - .06, shoulder - .18, 1.25 + (shoulder - 1.61) * .61,
          1.02 + skirt, .76 + skirt, .57 + skirt * .65, .49 + skirt * .3, .47][index - 10];
      positions.push(Math.cos(angle) * edge * HABITAT.rx, y, Math.sin(angle) * edge * HABITAT.rz);
      color.copy(under).lerp(top, THREE.MathUtils.smoothstep(y, .48, 1.63));
      shades.push(color.r, color.g, color.b);
      if (index === rings.length - 1) continue;
      const a = index * turns + segment, b = index * turns + (segment + 1) % turns;
      faces.push(a, b + turns, a + turns, a, b, b + turns);
    }
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  // All coincident pole vertices share one normal, avoiding radial lighting seams.
  const normals = geometry.attributes.normal;
  for (let i = 0; i < turns; i++) {
    normals.setXYZ(i, 0, 1, 0);
    normals.setXYZ((rings.length - 1) * turns + i, 0, -1, 0);
  }
  return geometry;
}

function softOval(width, depth, tint) {
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.ShaderMaterial({
    uniforms: { opacity: { value: 0 }, tint: { value: new THREE.Color(tint) } },
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `varying vec2 surface;
      void main() { surface = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 surface;
      uniform float opacity;
      uniform vec3 tint;
      void main() {
        float fade = 1. - smoothstep(.12,.5,length(surface-.5));
        gl_FragColor = vec4(tint, fade * fade * opacity);
        #include <colorspace_fragment>
      }`,
  }));
  plane.rotation.x = -Math.PI / 2;
  return plane;
}

export function createCloudHabitat(parent) {
  const cloud = new THREE.Mesh(cloudGeometry(), new THREE.MeshLambertMaterial({
    vertexColors: true, emissive: 0xffefd3, emissiveIntensity: .15,
  }));
  cloud.position.set(HABITAT.x, HABITAT_BASE + HABITAT_LIFT, HABITAT.z);
  cloud.scale.setScalar(HABITAT_SCALE);
  cloud.rotation.y = HABITAT_YAW;
  parent.add(cloud);
  // The clouds share the habitat's geometry and stay below the playable rim.
  const cliffMaterial = new THREE.MeshLambertMaterial({
    vertexColors: true, emissive: 0xe8e8ed, emissiveIntensity: .20,
  });
  const cliffClouds = retreatEffects.cliffClouds.enabled ? [
    [101, -.35, 61, .79, .48, .6],
    [116, .10, 59.2, .58, .53, -.4],
    [132, .83, 55, 1.02, .56, 1.4],
    [129.7, -1.8, 38.7, .69, .51, -.8],
  ].map(([x, y, z, width, height, yaw], i) => {
    const mesh = new THREE.Mesh(cloud.geometry, cliffMaterial);
    mesh.name = "Retreat cliff cloud";
    mesh.scale.set(width, height, width);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    mesh.raycast = () => {};
    parent.add(mesh);
    return { mesh, x, y, z, phase: i * 1.83 };
  }) : [];
  const cloudDay = new THREE.Color(0xfff7e9), cloudNight = new THREE.Color(0xabc0d7);

  const sparks = [];
  if (retreatEffects.bed.enabled && retreatEffects.bed.sparks) {
    const map = new THREE.DataTexture(moonlightMask("glow"), 64, 64);
    map.minFilter = map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    for (const color of [0xffe1a5, 0xfff5dc]) {
      const spark = new THREE.Sprite(new THREE.SpriteMaterial({
        map, color, transparent: true, depthWrite: false,
      }));
      spark.visible = false;
      spark.raycast = () => {};
      parent.add(spark);
      sparks.push(spark);
    }
  }
  const shadow = softOval(10, 7, 0x45575e);
  shadow.position.set(HABITAT.x - .06, HABITAT_BASE + .012, HABITAT.z + .18);
  shadow.rotateZ(HABITAT_YAW);
  parent.add(shadow);
  const glow = softOval(4.2, 2.4, 0xfff5d8);
  glow.position.set(HABITAT.x, HABITAT_BASE + HABITAT_LIFT + 1.515 * HABITAT_SCALE, HABITAT.z);
  glow.rotateZ(HABITAT_YAW);
  parent.add(glow);

  const chest = new THREE.Group();
  chest.scale.setScalar(HABITAT_SCALE);
  chest.rotation.y = HABITAT_YAW;
  parent.add(chest);
  const crescent = new THREE.Shape();
  crescent.absarc(0, 0, .49, Math.PI / 3, Math.PI * 5 / 3, false);
  crescent.quadraticCurveTo(-.49, 0, .245, .49 * Math.sin(Math.PI / 3));
  const moon = new THREE.Mesh(new THREE.ExtrudeGeometry(crescent, {
    depth: .24, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: .036, bevelThickness: .045, curveSegments: 18,
  }), new THREE.MeshLambertMaterial({ color: 0xffe7ab, emissive: 0xffd27e, emissiveIntensity: 0 }));
  moon.rotation.z = -.35;
  moon.position.set(.10, .46, -.12);
  chest.add(moon);
  let open = 0;

  return {
    chest, cloud,
    setOpen(progress) { open = THREE.MathUtils.smoothstep(progress, 0, 1); },
    update(night, offset, seconds = 0) {
      cliffMaterial.color.copy(cloudDay).lerp(cloudNight, night);
      cliffMaterial.emissive.copy(cliffMaterial.color);
      cliffMaterial.emissiveIntensity = .16 + night * .16;
      for (const { mesh, x, y, z, phase } of cliffClouds) {
        const drift = seconds * .049 + phase;
        mesh.position.set(x + Math.sin(drift) * retreatEffects.cliffClouds.drift,
          y + .17 * Math.sin(drift * .79), z + .39 * Math.cos(drift));
      }
      for (const [i, spark] of sparks.entries()) {
        const progress = ((seconds + i * .53) % (i ? 27 : 17)) / 2.65;
        const strength = THREE.MathUtils.smoothstep(night, .55, .95);
        spark.visible = strength > 0 && progress < 1;
        if (!spark.visible) continue;
        spark.position.set(HABITAT.x + (i ? .82 : -.66) + progress * .25,
          HABITAT_BASE + HABITAT_LIFT + offset + .27 - progress * .94,
          HABITAT.z + (i ? -.96 : .43) + progress * .16);
        spark.scale.setScalar(.19 - .07 * progress);
        spark.material.opacity = .74 * strength * Math.sin(Math.PI * progress);
      }
      cloud.position.y = HABITAT_BASE + HABITAT_LIFT + offset;
      cloud.material.emissiveIntensity = .15 + night * .15;
      shadow.material.uniforms.opacity.value = .24 - offset * .28;
      glow.position.y = HABITAT_BASE + HABITAT_LIFT + 1.515 * HABITAT_SCALE + offset;
      glow.visible = night > .01;
      glow.material.uniforms.opacity.value = night * .145;
      chest.position.set(MOON_STORAGE.x, cloudFloor(MOON_STORAGE.x, MOON_STORAGE.z, offset), MOON_STORAGE.z);
      moon.position.y = .46 + open * .11;
      moon.rotation.y = -.17 - open * .48;
      moon.rotation.z = -.35 + open * .18;
      moon.material.emissiveIntensity = night * .36 + open * .23;
    },
  };
}
