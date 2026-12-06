import { localMotion } from './local-motion.js';
import { isCloudSpirit, loadModel } from './models.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const view = document.querySelector('#view');
const status = document.querySelector('#status');
const materialButtons = document.querySelectorAll('[data-material]');
const modelButtons = document.querySelectorAll('[data-model]');
const viewButtons = document.querySelectorAll('[data-view]');
const lighting = document.querySelectorAll('[data-light]');
const actions = document.querySelectorAll('[data-action]');
const glow = document.querySelector('#glow');
const fps = document.querySelector('#fps');

async function start() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  } catch (error) {
    console.error(error);
    status.textContent = '当前浏览器无法启动 WebGL 2。';
    return;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMappingExposure = 1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  view.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 30);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.56, 0);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 1.1;
  controls.maxDistance = 6;
  controls.maxPolarAngle = Math.PI * 0.67;

  const fill = new THREE.HemisphereLight();
  const key = new THREE.DirectionalLight();
  const rim = new THREE.DirectionalLight();
  const side = new THREE.DirectionalLight(0xffffff, 0);
  side.position.set(5, 2, 1);
  const touchLight = new THREE.PointLight('#fff0df', 0, 2, 2);
  scene.add(fill, key, side, rim, touchLight);

  const setups = {
    day: { sky: 0xffffff, ground: 0xd6c4e7, fill: 1.25, keyColor: 0xfff5ef, key: 1.4, rim: 0.55 },
    night: { sky: 0xaebdff, ground: 0x957cae, fill: 0.8, keyColor: 0xc4d4ff, key: 1.1, rim: 1.1 },
  };
  const softSetups = {
    day: { sky: 0xfffbf2, ground: 0xeee7df, fill: 2.45, keyColor: 0xffefd8, key: 0.38, rim: 0.14 },
    night: { sky: 0xf2f5ff, ground: 0xe2e0e3, fill: 2.05, keyColor: 0xf0f5ff, key: 0.26, rim: 0.24 },
  };
  const humanSetups = {
    day: { sky: 0xffffff, ground: 0xf0edf0, fill: 1.72, keyColor: 0xfffaf4, key: 0.77, rim: 0.30 },
    night: { sky: 0xf6f8ff, ground: 0xe2e0e6, fill: 1.36, keyColor: 0xf7f9ff, key: 0.56, rim: 0.39 },
  };
  const neutral = { sky: 0xffffff, ground: 0xf3f2f1, fill: 1.48, keyColor: 0xfffcf8, key: 1.40, rim: 0.92 };
  const forestDay = { sky: 0xfff7e9, ground: 0xe2e8d8, fill: 1.36, keyColor: 0xffedcf, key: 1.13, rim: 0.23 };
  const forestNight = { sky: 0xf0f5ff, ground: 0xd9dfde, fill: 1.06, keyColor: 0xe6eeff, key: 0.84, rim: 0.31 };
  const stars = { sky: 0xeaf0ff, ground: 0xdbd9e4, fill: 0.96, keyColor: 0xe1ebff, key: 0.86, rim: 0.45 };
  const cloudSetups = { neutral, day: forestDay, night: forestNight, stars };
  let kind = 'v2';
  const materialModes = { puff: 'soft', cloud: 'moonlight', base: 'original' };
  const materialGroup = () => isCloudSpirit(kind) ? 'cloud' : kind;
  // Shared envelope of both GLBs after normalization to unit height.
  const cloudSize = { x: 0.60, z: 0.39 };
  function setLight(mode) {
    const materialMode = materialModes[materialGroup()];
    const hasMoonlight = isCloudSpirit(kind) || kind === 'base';
    const moonlight = hasMoonlight && materialMode === 'moonlight';
    const nocturnal = mode === 'night' || mode === 'stars';
    const calibrated = hasMoonlight && mode === 'neutral';
    renderer.toneMapping = hasMoonlight ? THREE.NeutralToneMapping : THREE.NoToneMapping;
    const legacy = kind === 'human' ? humanSetups : materialMode === 'soft' ? softSetups : setups;
    const setup = (hasMoonlight ? cloudSetups[mode] : legacy[mode]) ?? cloudSetups[mode];
    document.documentElement.dataset.light = mode;
    fill.color.setHex(moonlight ? 0xfffdf9 : setup.sky);
    fill.groundColor.setHex(moonlight ? (nocturnal ? 0xe9e7f5 : 0xf1eef4) : setup.ground);
    fill.intensity = moonlight ? 1.48 : setup.fill;
    key.position.set(-4, 4, hasMoonlight ? 5 : -3);
    key.color.setHex(moonlight ? (mode === 'day' ? 0xfff4e3 : 0xfffaf6) : setup.keyColor);
    key.intensity = moonlight ? (nocturnal ? 0.92 : 1.06) : setup.key;
    side.position.set(5, 2, moonlight ? 4 : 1);
    side.intensity = moonlight ? 0.68 : calibrated ? 0.62 : 0;
    rim.position.set(3, 2, moonlight || calibrated ? -4 : 2);
    rim.color.setHex(moonlight ? 0xf5f7ff : kind !== 'puff' ? 0xffffff : materialMode === 'soft' ? 0xf4f6ff : 0xc5bbff);
    rim.intensity = moonlight ? (nocturnal ? 1.04 : 0.90) : setup.rim;
    lighting.forEach(button => button.setAttribute('aria-pressed', button.dataset.light === mode));
  }
  for (const button of lighting) {
    button.addEventListener('click', () => setLight(button.dataset.light));
  }
  setLight('neutral');

  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 128;
  const context = shadowCanvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 6, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(57, 38, 76, 0.52)');
  gradient.addColorStop(1, 'rgba(57, 38, 76, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.25), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(shadowCanvas),
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.003;
  scene.add(shadow);

  const models = new Map();
  let current;
  let angle = 0;
  let closeup = false;
  const initialPlayback = () => ({ binding: 'repaired', motion: 'static', time: 0, speed: 1, paused: false });
  const playbackByModel = { dynamic: initialPlayback(), base: initialPlayback() };
  const playbackState = () => playbackByModel[kind];
  let lastFrame = performance.now();
  const partsControls = document.querySelector('#parts-controls');
  const crescentToggle = document.querySelector('#toggle-crescent');
  function displayCrescent(visible) {
    current.crescent.visible = visible;
    crescentToggle.setAttribute('aria-pressed', visible);
  }
  crescentToggle.addEventListener('click', () => displayCrescent(!current.crescent.visible));
  document.querySelector('#restore-parts').addEventListener('click', () => displayCrescent(true));
  const dynamicControls = document.querySelector('#dynamic-controls');

  for (const field of ['binding', 'motion', 'speed']) {
    const buttons = dynamicControls.querySelectorAll(`[data-${field}]`);
    for (const button of buttons) {
      button.addEventListener('click', () => {
        const value = button.dataset[field];
        buttons.forEach(item => item.setAttribute('aria-pressed', item === button));
        const playback = playbackState();
        if (field === 'binding') {
          playback.binding = value;
          current.dynamic.setBinding(value);
        }
        if (field === 'speed') playback.speed = Number(value);
        if (field === 'motion') {
          playback.motion = value;
          playback.time = 0;
          current.dynamic.pose(value, 0);
        }
      });
    }
  }
  const pause = document.querySelector('#pause-motion');
  function syncPause(playback) {
    pause.setAttribute('aria-pressed', playback.paused);
    pause.textContent = playback.paused ? '继续动画' : '暂停动画';
  }
  pause.addEventListener('click', () => {
    const playback = playbackState();
    playback.paused = !playback.paused;
    syncPause(playback);
  });

  let action = 'idle';
  let actionStart = performance.now();
  let glowStart = -Infinity;

  function frameModel() {
    if (!current) return;
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
    const azimuth = angle + (kind !== 'puff' ? 0 : -Math.PI / 2);
    const size = isCloudSpirit(kind) ? cloudSize : current.size;
    const width = Math.abs(Math.cos(azimuth)) * size.x + Math.abs(Math.sin(azimuth)) * size.z;
    const depth = Math.abs(Math.sin(azimuth)) * size.x + Math.abs(Math.cos(azimuth)) * size.z;
    const height = closeup ? 0.33 : 1.12;
    const distance = Math.max(height, (closeup ? 0.25 : width * 1.12) / camera.aspect)
      / (2 * Math.tan(halfFov)) + depth * 0.5;
    controls.target.set(0, closeup ? 0.825 : 0.51, 0);
    controls.minDistance = closeup ? 0.24 : 0.65;
    camera.position.set(Math.sin(azimuth) * distance, controls.target.y + (closeup ? 0 : 0.04), Math.cos(azimuth) * distance);
    controls.update();
    controls.enableDamping = damping;
  }

  for (const button of viewButtons) {
    button.addEventListener('click', () => {
      const preset = button.dataset.view;
      if (preset === 'face' || preset === 'full') {
        closeup = preset === 'face';
        if (closeup) angle = 0;
      } else {
        angle = { front: 0, side: Math.PI / 2, back: Math.PI }[preset];
      }
      frameModel();
    });
  }

  async function selectModel(next) {
    if (next === kind && current) {
      status.hidden = true;
      return;
    }
    modelButtons.forEach(button => { button.disabled = true; });
    status.hidden = false;
    status.textContent = '正在加载模型…';
    try {
      if (!models.has(next)) {
        const loaded = await loadModel(next, event => {
          status.textContent = event.lengthComputable
            ? `正在加载模型… ${Math.floor(100 * event.loaded / event.total)}%`
            : `正在加载模型… ${(event.loaded / 1e6).toFixed(1)} MB`;
        });
        models.set(next, loaded);
      }
      const keepView = current && isCloudSpirit(kind) && isCloudSpirit(next);
      if (current) scene.remove(current.body);
      current = models.get(next);
      kind = next;
      scene.add(current.body);
      action = 'idle';
      actionStart = performance.now();
      glowStart = -Infinity;
      if (!keepView) {
        angle = 0;
        closeup = false;
      }
      document.querySelector('#faces').textContent = current.triangles.toLocaleString('zh-CN');
      document.querySelector('#size').textContent = `${(current.byteLength / 1e6).toFixed(2)} MB`;
      document.querySelector('#materials').hidden = kind === 'human';
      partsControls.hidden = !current.crescent;
      if (current.crescent) displayCrescent(true);
      dynamicControls.hidden = !current.dynamic;
      if (current.dynamic) {
        const playback = playbackState();
        for (const field of ['binding', 'motion', 'speed']) {
          for (const button of dynamicControls.querySelectorAll(`[data-${field}]`)) {
            button.setAttribute('aria-pressed', button.dataset[field] === String(playback[field]));
          }
        }
        const base = kind === 'base';
        dynamicControls.querySelector('[data-motion="static"]').textContent = base ? '原始 A 姿势' : '静态姿势';
        dynamicControls.querySelector('[data-motion="walk"]').textContent = base ? '原地行走' : '普通行走';
        for (const mode of ['run', 'gesture']) dynamicControls.querySelector(`[data-motion="${mode}"]`).hidden = !base;
        syncPause(playback);
      }
      document.querySelector('.actions').hidden = kind !== 'puff';
      document.querySelector('.hint').textContent = kind !== 'puff'
        ? '拖动旋转 · 双指或滚轮缩放'
        : '拖动旋转 · 双指或滚轮缩放 · 轻点角色触发柔光';
      modelButtons.forEach(button => button.setAttribute('aria-pressed', button.dataset.model === kind));
      actions.forEach(button => button.setAttribute('aria-pressed', button.dataset.action === 'idle'));
      applyMaterial();
      shadow.material.opacity = 0.65;
      shadow.scale.setScalar(kind !== 'puff' ? 0.70 : 1);
      if (!keepView) frameModel();
      status.hidden = true;
    } catch (error) {
      console.error(error);
      status.textContent = '模型加载失败，请点选形态重试。';
    } finally {
      modelButtons.forEach(button => { button.disabled = false; });
    }
  }

  function applyMaterial() {
    const mode = materialModes[materialGroup()];
    for (const part of current.rig) part.mesh.material = part[mode];
    materialButtons.forEach(button => {
      if (button.dataset.material === 'moonlight') button.hidden = !isCloudSpirit(kind) && kind !== 'base';
      button.setAttribute('aria-pressed', button.dataset.material === mode);
    });
    setLight(document.documentElement.dataset.light);
  }
  for (const button of modelButtons) {
    button.addEventListener('click', () => selectModel(button.dataset.model));
  }
  for (const button of materialButtons) {
    button.addEventListener('click', () => {
      materialModes[materialGroup()] = button.dataset.material;
      applyMaterial();
    });
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = view;
    if (width === 0 || height === 0) return;
    const previousAspect = camera.aspect;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (Math.abs(camera.aspect - previousAspect) > 0.01) frameModel();
  }
  new ResizeObserver(resize).observe(view);
  resize();
  for (const button of actions) {
    button.disabled = false;
    button.addEventListener('click', () => {
      action = button.dataset.action;
      actionStart = performance.now();
      actions.forEach(item => item.setAttribute('aria-pressed', item === button));
    });
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function triggerGlow(point, direction) {
    touchLight.position.copy(point).addScaledVector(direction, 0.45);
    glowStart = performance.now();
  }
  glow.disabled = false;
  glow.addEventListener('click', () => {
    const center = new THREE.Vector3(0, current.body.position.y + 0.58, 0);
    const direction = camera.position.clone().sub(center).normalize();
    triggerGlow(center, direction.multiplyScalar(2));
  });

  const canvas = renderer.domElement;
  const activePointers = new Set();
  let tap;
  canvas.addEventListener('pointerdown', event => {
    activePointers.add(event.pointerId);
    tap = activePointers.size === 1 && event.button === 0
      ? { id: event.pointerId, x: event.clientX, y: event.clientY }
      : null;
  });
  canvas.addEventListener('pointermove', event => {
    if (tap?.id === event.pointerId && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 8) tap = null;
  });
  canvas.addEventListener('pointerup', event => {
    activePointers.delete(event.pointerId);
    if (tap?.id !== event.pointerId || kind !== 'puff' || !current) return;
    tap = null;
    const rect = canvas.getBoundingClientRect();
    pointer.set(2 * (event.clientX - rect.left) / rect.width - 1, 1 - 2 * (event.clientY - rect.top) / rect.height);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(current.body, true)[0];
    if (hit) triggerGlow(hit.point, raycaster.ray.direction.clone().negate());
  });
  canvas.addEventListener('pointercancel', event => {
    activePointers.delete(event.pointerId);
    tap = null;
  });

  await selectModel(kind);
  let frames = 0;
  let sampledAt = performance.now();
  document.addEventListener('visibilitychange', () => {
    sampledAt = performance.now();
    frames = 0;
    fps.textContent = '—';
  });
  renderer.setAnimationLoop(now => {
    const delta = Math.min(0.1, Math.max(0, now - lastFrame) / 1000);
    lastFrame = now;
    const playback = playbackState();
    if (current?.dynamic && !playback.paused && playback.motion !== 'static') {
      playback.time += delta * playback.speed;
      current.dynamic.pose(playback.motion, playback.time);
    }
    const t = Math.max(0, (now - actionStart) / 1000);
    let stretch = 0;
    let lift = 0;
    let tilt = 0;
    if (action === 'breath' || action === 'rest') {
      stretch = 0.023 * (1 - Math.cos(t * Math.PI / 1.5)) / 2;
    } else if (action === 'hop') {
      const phase = t % 1.25;
      const air = THREE.MathUtils.clamp((phase - 0.16) / 0.55, 0, 1);
      lift = 0.28 * 4 * air * (1 - air);
      stretch = 0.07 * Math.sin(Math.PI * air)
        - 0.11 * Math.sin(Math.PI * Math.min(phase / 0.16, 1))
        - 0.095 * Math.sin(Math.PI * THREE.MathUtils.clamp((phase - 0.71) / 0.17, 0, 1));
    } else if (action === 'run') {
      const stride = t * Math.PI * 6;
      lift = 0.1 * Math.abs(Math.sin(stride));
      stretch = 0.08 * Math.sin(stride * 2);
      tilt = 0.065 * Math.sin(stride);
    }
    if (kind === 'puff' && current) {
      const { body, rig } = current;
      body.scale.set(1 - stretch * 0.55, 1 + stretch, 1 - stretch * 0.55);
      body.position.y = lift;
      body.rotation.z = tilt;
      shadow.material.opacity = 0.65 - lift;
      for (const part of rig) localMotion(part.weights, action, t);
    }
    const elapsedGlow = Math.max(0, (now - glowStart) / 1000);
    const glowPhase = Math.min(elapsedGlow / 2.8, 1);
    touchLight.distance = 0.85 + 1.2 * glowPhase;
    touchLight.intensity = 0.29 * Math.sin(Math.PI * glowPhase) ** 2;

    controls.update();
    renderer.render(scene, camera);
    frames++;
    const elapsed = now - sampledAt;
    if (elapsed >= 600) {
      fps.textContent = (frames * 1000 / elapsed).toFixed(0);
      sampledAt = now;
      frames = 0;
    }
  });
}

start().catch(error => {
  console.error(error);
  status.textContent = '模型加载失败，请刷新页面重试。';
});
