import { Float32BufferAttribute, MathUtils, Vector3 } from 'three';

const { smoothstep } = MathUtils;

// The published model faces -X. Weld split UV/normal vertices for island detection only.
export function addLocalMotion(mesh) {
  const { geometry } = mesh;
  const positions = geometry.attributes.position;
  const index = geometry.index;
  const parents = Array.from({ length: positions.count }, (_, i) => i);
  function root(i) {
    while (i !== parents[i]) {
      parents[i] = parents[parents[i]];
      i = parents[i];
    }
    return i;
  }
  function join(a, b) {
    parents[root(b)] = root(a);
  }
  const welded = new Map();
  const bounds = new Map();
  const point = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    const key = point.fromBufferAttribute(positions, i).toArray().map(n => Math.round(n * 1e6)).join(',');
    if (welded.has(key)) join(welded.get(key), i);
    else welded.set(key, i);
  }
  for (let i = 0; i < index.count; i += 3) {
    join(index.getX(i), index.getX(i + 1));
    join(index.getX(i), index.getX(i + 2));
  }
  for (let i = 0; i < positions.count; i++) {
    const id = root(i);
    const p = point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
    const box = bounds.get(id) ?? { min: p.clone(), max: p.clone() };
    box.min.min(p);
    box.max.max(p);
    bounds.set(id, box);
  }

  const targets = Array.from({ length: 3 }, () => new Float32Array(positions.count * 3));
  const inverse = mesh.matrixWorld.clone().invert();
  const rest = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    rest.fromBufferAttribute(positions, i);
    const { x, y, z } = point.copy(rest).applyMatrix4(mesh.matrixWorld);
    const { min, max } = bounds.get(root(i));
    let target;
    if (min.x > 0.065 && max.x > 0.35 && max.y < 0.31) {
      // Tail root stays anchored while the tip sweeps laterally.
      point.z += 0.045 * smoothstep(x, 0.14, 0.40);
      target = targets[0];
    } else if (max.y < 0.40 && min.y > 0.18 && (min.z > 0.22 || max.z < -0.22)) {
      const weight = smoothstep(Math.abs(z), 0.23, 0.44);
      point.y += 0.039 * weight;
      point.z -= Math.sign(z) * 0.012 * weight;
      target = targets[1];
    } else if (max.y > 0.9 && Math.abs(z) > 0.32) {
      // Root and the central face/forehead keep zero displacement.
      const weight = smoothstep(Math.abs(z), 0.32, 0.54)
        * smoothstep(y, 0.43, 0.61) * (1 - smoothstep(y, 0.76, 0.91));
      point.y += 0.027 * weight;
      point.x += 0.017 * weight;
      target = targets[2];
    }
    if (target) point.applyMatrix4(inverse).sub(rest).toArray(target, i * 3);
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = targets.map(target => new Float32BufferAttribute(target, 3));
  mesh.updateMorphTargets();
  return mesh.morphTargetInfluences;
}

const pulse = (t, start, duration) => {
  const phase = MathUtils.clamp((t - start) / duration, 0, 1);
  return Math.sin(Math.PI * phase) ** 2;
};

export function localMotion(weights, action, t) {
  const combined = action === 'rest';
  const cycle = t % 21;
  const ear = combined || action === 'idle' || action === 'ears';
  const wing = combined || action === 'wings';
  const tail = combined || action === 'tail';
  const bounce = action === 'hop' ? Math.max(0, t % 1.25 - 0.71) : 0;
  const rebound = Math.sin(bounce * 21) * Math.exp(-bounce * 8);
  weights[0] = (tail ? 0.76 * Math.sin(t * 1.29 + 0.28 * Math.sin(t * 0.51)) : 0) + 0.5 * rebound;
  weights[1] = wing ? pulse(cycle, 0.35, 1.1) + 0.65 * pulse(cycle, 8.8, 1.4) + pulse(cycle, 16.3, 1.3) : 0;
  const earTime = action === 'ears' ? t % 6.3 : cycle;
  weights[2] = (ear ? pulse(earTime, 0.38, 0.52) - 0.38 * pulse(earTime, 0.88, 0.38)
    + 0.75 * pulse(earTime, 12.5, 0.64) : 0) + 0.7 * rebound;
}
