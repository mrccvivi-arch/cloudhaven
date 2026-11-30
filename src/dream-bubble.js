import * as THREE from "three";
import { BODY_RADIUS } from "./cotton-candy.js";
import { bubbleTexture } from "./summer-bubbles.js";
import { DREAM_ENTRY, dreamHeight } from "./petal-dream-layout.js";

const { lerp, smoothstep } = THREE.MathUtils;
const ease = value => smoothstep(value, 0, 1);
export const DREAM_BUBBLE_HEIGHT = 1.29;
export const DREAM_BUBBLE_DIAMETER = BODY_RADIUS * 2 * 1.69;
const WAKE_HEIGHT = 1.65;
const TAU = Math.PI * 2;
const foregroundLayer = 7;

let map, sphere;
function makeBubble() {
  map ??= bubbleTexture();
  sphere ??= new THREE.SphereGeometry(.5, 28, 20);
  return new THREE.Mesh(sphere, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { film: { value: map }, time: { value: 0 }, opacity: { value: 0 } },
    vertexShader: `
      varying vec3 viewNormal;
      void main() {
        viewNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D film;
      uniform float time;
      uniform float opacity;
      varying vec3 viewNormal;
      void main() {
        vec3 n = normalize(viewNormal);
        float twist = .22 * sin(time * .41) + .08 * sin(time * .65 + n.y * 4.);
        float c = cos(twist), s = sin(twist);
        vec2 xy = mat2(c, s, -s, c) * n.xy;
        vec4 shell = texture2D(film, xy * .493 + .5);
        vec3 pearl = mix(vec3(.82,.89,1.), vec3(1.,.84,.94), .5 + .5 * sin(time * .52 + n.x * 3. + n.y * 2.));
        float fine = smoothstep(.15,.35,n.z) * (1. - smoothstep(.38,.58,n.z)) *
          smoothstep(.2,.7,n.y) * (1. - smoothstep(-.2,.25,n.x));
        gl_FragColor = vec4(mix(shell.rgb, pearl, .49), opacity * min(.75, shell.a * .67 + fine * .14));
        #include <colorspace_fragment>
      }`,
  }));
}

function poseBubble(mesh, scale, opacity, time, phase = 0) {
  const breath = .014 * Math.sin(time * 1.7 + phase);
  mesh.scale.set(scale * (1 + breath), scale * (1 - breath), scale * (1 + breath * .4));
  mesh.material.uniforms.time.value = time + phase;
  mesh.material.uniforms.opacity.value = opacity;
  mesh.visible = opacity > .002 && scale > .002;
}

export function createWakeBubble(scene) {
  const root = new THREE.Group();
  root.name = "Wake bubble";
  const main = makeBubble();
  const drift = [makeBubble(), makeBubble(), makeBubble()];
  root.position.set(DREAM_ENTRY.x, dreamHeight(DREAM_ENTRY.x, DREAM_ENTRY.z), DREAM_ENTRY.z);
  root.add(main, ...drift);
  scene.add(root);
  return {
    root,
    center(out) { return out.copy(main.position).add(root.position); },
    update(time, active) {
      root.visible = active;
      if (!active) return;
      main.position.y = WAKE_HEIGHT + .13 * Math.sin(time * 1.5);
      poseBubble(main, 2.29, .88, time);
      for (const [i,bubble] of drift.entries()) {
        const age = (time / (4.6 + i) + i * .39) % 1;
        const angle = i * 2.4 + age * 1.3;
        bubble.position.set(Math.cos(angle) * (1.16 + age * .68),
          .67 + age * 2.30, Math.sin(angle) * (1.16 + age * .68));
        poseBubble(bubble, .17 + i * .12, .55 * Math.sin(age * Math.PI) ** 2, time, i);
      }
    },
  };
}

// The two directions share the same four beats and the same protected scene cut.
export const DREAM_BUBBLE_TRAVEL = { cut: 6.45, duration: 10.8 };

export function sampleDreamBubble(time) {
  const { cut, duration } = DREAM_BUBBLE_TRAVEL;
  const growth = ease(time / 2);
  const rise = ease((time - 2) / 3.2);
  const descent = ease((time - 7.45) / 2.65);
  const pop = ease((time - 9.9) / .92);
  const fog = .99 * ease((time - 5) / 1.30) * (1 - ease((time - cut - .2) / 1.28));
  const lift = 2.65 * rise * (1 - descent);
  const drift = (Math.sin(time * 1.04) * .28 + .24) * rise * (1 - descent);
  return { growth, rise, descent, pop, fog, lift, drift, done: time >= duration };
}

export function createDreamBubbleRide() {
  const root = new THREE.Group();
  root.name = "Travel dream bubble";
  const bubble = makeBubble();
  const sparks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }), 14);
  sparks.frustumCulled = false;
  sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const petals = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5),
    new THREE.MeshBasicMaterial({ color: 0xfadbeb, transparent: true, depthWrite: false, opacity: .55 }), 9);
  petals.frustumCulled = false;
  petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(bubble,sparks,petals);
  const pose = new THREE.Object3D(), tint = new THREE.Color();
  const dropletColors = [0xe5fbff, 0xffdfee, 0xe0d9ff, 0xfff5dc];

  const fogScene = new THREE.Scene();
  const fogCamera = new THREE.Camera();
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    uniforms: { opacity: { value: 0 } },
    vertexShader: `varying vec2 uvScreen; void main() { uvScreen=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      varying vec2 uvScreen;
      uniform float opacity;
      void main() {
        float wave = .5 + .5 * sin(uvScreen.x * 3.2 + uvScreen.y * 2.7);
        vec3 blue = vec3(.73,.84,.96), pink = vec3(.96,.77,.85), pearl = vec3(.96,.92,.86);
        vec3 haze = mix(mix(blue,pink,wave),pearl,.45 + .24 * uvScreen.y);
        gl_FragColor = vec4(haze,opacity);
        #include <colorspace_fragment>
      }`,
  }));
  veil.frustumCulled = false;
  fogScene.add(veil);

  const masks = [];
  function maskTree(object) {
    object.traverse(child => {
      masks.push([child,child.layers.mask]);
      child.layers.set(foregroundLayer);
    });
  }

  return {
    root,
    reset() {
      root.removeFromParent();
      root.visible = false;
      sparks.count = petals.count = 0;
    },
    update(time, sample, center, start, entering) {
      root.visible = true;
      root.position.copy(center);
      bubble.position.set(0,0,0);
      if (start) bubble.position.subVectors(start,center).multiplyScalar(1-sample.growth);
      const size = entering ? lerp(.17,DREAM_BUBBLE_DIAMETER,sample.growth)
        : lerp(2.29,DREAM_BUBBLE_DIAMETER,sample.growth);
      poseBubble(bubble, size * (1 + .08 * sample.pop), (entering ? sample.growth : .9) * (1-sample.pop) ** 2, time);
      const amount = sample.rise * (1-sample.descent);
      petals.count = amount > .01 ? 9 : 0;
      for (let i=0;i<petals.count;i++) {
        const age = (time*.54+i*.618) % 1, angle = TAU*age*.46+i*2.4;
        const radius = .85 + i%4*.23 + age*.5;
        const scale = Math.sin(age*Math.PI) * amount * (.075+i%3*.016);
        pose.position.set(Math.cos(angle)*radius, -.72+age*2.8, Math.sin(angle)*radius);
        pose.rotation.set(angle, time*1.6+i, time*.8);
        pose.scale.set(scale,scale*.34,scale*.66);
        pose.updateMatrix();
        petals.setMatrixAt(i,pose.matrix);
      }
      sparks.count = sample.pop > 0 && sample.pop < 1 ? 14 : 0;
      for (let i=0;i<sparks.count;i++) {
        const angle = i * 2.399;
        const r = .83 + sample.pop*(.55+i%4*.36);
        pose.position.set(Math.sin(angle)*r, (.53*Math.cos(i*3.9))*(1+sample.pop)-sample.pop*.62, Math.cos(angle)*r);
        const size = (.035 + i%4*.014) * (1-sample.pop);
        pose.scale.set(size,size*1.35,size);
        pose.updateMatrix();
        sparks.setMatrixAt(i,pose.matrix);
        sparks.setColorAt(i,tint.setHex(dropletColors[i%dropletColors.length]));
      }
      petals.instanceMatrix.needsUpdate = sparks.instanceMatrix.needsUpdate = true;
      if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
    },
    render(renderer, scene, camera, avatar, opacity) {
      if (opacity <= .005) { renderer.render(scene,camera); return; }
      const cameraMask = camera.layers.mask;
      const background = scene.background;
      const autoClear = renderer.autoClear;
      try {
        maskTree(avatar);
        maskTree(root);
        camera.layers.disable(foregroundLayer);
        renderer.render(scene,camera);
        renderer.autoClear = false;
        veil.material.uniforms.opacity.value = opacity;
        renderer.render(fogScene,fogCamera);
        renderer.clearDepth();
        scene.background = null;
        scene.traverseVisible(child => {
          if (!child.isLight) return;
          masks.push([child,child.layers.mask]);
          child.layers.enable(foregroundLayer);
        });
        camera.layers.set(foregroundLayer);
        renderer.render(scene,camera);
      } finally {
        scene.background = background;
        renderer.autoClear = autoClear;
        camera.layers.mask = cameraMask;
        for(const [object,mask] of masks) object.layers.mask = mask;
        masks.length = 0;
      }
    },
  };
}
