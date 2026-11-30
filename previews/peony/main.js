import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createCottonCandy } from "../../src/cotton-candy.js";
import { createPeony } from "./flower.js";

const view = document.querySelector("#view");
const status = document.querySelector("#stage");
const buttons = document.querySelector("#controls");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.outputColorSpace = THREE.SRGBColorSpace;
view.append(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe6ddd7);
scene.fog = new THREE.FogExp2(0xe6ddd7, .038);
scene.add(new THREE.HemisphereLight(0xfff7f1, 0xbba9ae, 2.15));
const key = new THREE.DirectionalLight(0xffeee4, 2.0);
key.position.set(-5, 8, -5);
scene.add(key);
const fill = new THREE.DirectionalLight(0xf1e7f4, .65);
fill.position.set(5, 3, 4);
scene.add(fill);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(150,150), new THREE.MeshLambertMaterial({ color: 0xd4c8c1 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -.035;
scene.add(ground);

function radialTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(.42, "#ffffff99");
  gradient.addColorStop(1, "#ffffff00");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
const radial = radialTexture();
function halo(color, y, size, opacity) {
  const material = new THREE.MeshBasicMaterial({ color, map: radial, transparent: true, depthWrite: false, opacity });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.position.y = y;
  mesh.scale.set(size, size, 1);
  mesh.rotation.x = -Math.PI / 2;
  scene.add(mesh);
  return mesh;
}
const contact = halo(0x6b4b4e, -.025, 3.2, .43);
const gold = halo(0xE8C98D, .01, 3.35, 0);
const centerLight = new THREE.PointLight(0xE8C98D, 0, 3.9, 2);
centerLight.position.set(0, .83, -.20);
scene.add(centerLight);

const stoneOutline = [[0,0],[.68,0],[.89,.055],[1.01,.147],[.98,.253],[.88,.35],[.65,.415],[0,.441]];
const stone = new THREE.Mesh(new THREE.LatheGeometry(stoneOutline.map(([r,y]) => new THREE.Vector2(r,y)), 36),
  new THREE.MeshStandardMaterial({ color: 0xada1a0, roughness: .92 }));
stone.scale.z = .92;
scene.add(stone);

const moon = createCottonCandy();
moon.root.position.set(0,.435,0);
scene.add(moon.root);
const moonShadow = halo(0x4b3844, .443, 1.85, .22);
moonShadow.renderOrder = 1;
const peony = createPeony();
scene.add(peony.root);

const camera = new THREE.PerspectiveCamera(37, 1, .12, 100);
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enablePan = false;
orbit.enableDamping = true;
orbit.minPolarAngle = .16;
orbit.maxPolarAngle = 1.51;
orbit.maxDistance = 31;
orbit.minDistance = 5.8;

let hasSized = false;
const resize = new ResizeObserver(() => {
  const { width, height } = view.getBoundingClientRect();
  if (!width || !height) return;
  camera.aspect = width / height;
  camera.fov = camera.aspect < 1 ? Math.min(60, 37 + (1 - camera.aspect) * 40) : 37;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  if (!hasSized) {
    orbit.target.set(0, 1.08, 0);
    camera.position.set(7.3, 7.4, -10.5).multiplyScalar(camera.aspect < .9 ? Math.min(1.75, 1.04 / camera.aspect) : 1);
    orbit.update();
    orbit.saveState();
    hasSized = true;
  }
});
resize.observe(view);

const stages = {
  grow: { title: "石上生花", seconds: 3, growth: 1, closure: 0 },
  open: { title: "完全盛开", seconds: 2, growth: 1, closure: 0 },
  close: { title: "花瓣合拢", seconds: 4, growth: 1, closure: 1 },
  hold: { title: "花苞静停", seconds: .65, growth: 1, closure: 1 },
  reopen: { title: "重新绽放", seconds: 4, growth: 1, closure: 0 },
};
let growth = 0, closure = 0, clip, queue = [], previous;
function nextClip(now) {
  const stage = stages[queue.shift()];
  clip = stage && { stage, now, startGrowth: growth, startClosure: closure };
  status.textContent = stage?.title ?? (closure > .99 ? "牡丹花苞" : growth > .99 ? "完全盛开" : "静候花开");
}
function select(action) {
  queue = [];
  clip = undefined;
  if (action === "reset") {
    closure = growth = 0;
    if (hasSized) orbit.reset();
  } else if (action === "play") {
    closure = growth = 0;
    queue = ["grow", "open", "close", "hold", "reopen"];
  } else if (action === "grow") {
    closure = growth = 0;
    queue = ["grow"];
  } else if (action === "open") {
    growth = 1;
    closure = 0;
  } else if (action === "close") {
    if (growth < .999) queue.push("grow");
    queue.push("close");
  } else if (action === "reopen") {
    if (growth < .999 || closure < .001) {
      growth = closure = 1;
    }
    queue.push("reopen");
  }
  nextClip(performance.now() / 1000);
}
buttons.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (button) select(button.dataset.action);
});
select("reset");

renderer.setAnimationLoop((time) => {
  const now = time / 1000;
  const dt = previous === undefined ? 0 : Math.min(.05, Math.max(0, now - previous));
  previous = now;
  if (clip) {
    const { stage, startGrowth, startClosure } = clip;
    const progress = THREE.MathUtils.clamp((now - clip.now) / stage.seconds, 0, 1);
    // Delays and eased interpolation are applied at each petal.
    growth = THREE.MathUtils.lerp(startGrowth, stage.growth, progress);
    closure = THREE.MathUtils.lerp(startClosure, stage.closure, progress);
    if (progress === 1) nextClip(now);
  }
  peony.setPose(growth, closure, now);
  moon.update(dt, false, true, 0, 1);
  const glow = THREE.MathUtils.smoothstep(growth, .7, 1) * (1 - THREE.MathUtils.smoothstep(closure, .25, .82));
  gold.material.opacity = glow * .36;
  centerLight.intensity = glow * 1.48;
  contact.scale.setScalar(3.2 + growth * (1 - closure) * 5.4);
  orbit.update();
  renderer.render(scene, camera);
});
