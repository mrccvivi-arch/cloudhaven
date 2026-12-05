import { Box3, FileLoader, Group, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addLocalMotion } from './local-motion.js';

const files = { human: 'moon_optimized.glb', puff: 'mooncurl-puff.glb' };

export async function loadModel(kind, onProgress) {
  const url = `${import.meta.env.BASE_URL}assets/moon-lab/${files[kind]}`;
  const bytes = await new FileLoader().setResponseType('arraybuffer').loadAsync(url, onProgress);
  const { scene: model } = await new GLTFLoader().parseAsync(bytes, '');
  const body = new Group();
  body.add(model);
  const bounds = new Box3().setFromObject(body, true);
  const center = bounds.getCenter(new Vector3());
  const size = bounds.getSize(new Vector3());
  const normalization = 1 / size.y;
  model.scale.multiplyScalar(normalization);
  model.position.sub(new Vector3(center.x, bounds.min.y, center.z)).multiplyScalar(normalization);
  body.updateMatrixWorld(true);

  let triangles = 0;
  const rig = [];
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    const { index, attributes } = mesh.geometry;
    triangles += (index?.count ?? attributes.position.count) / 3;
    if (kind === 'human') return;
    const original = mesh.material;
    const soft = original.clone();
    soft.metalness = 0;
    soft.roughness = 1;
    soft.roughnessMap = null;
    soft.normalScale.multiplyScalar(0.45);
    soft.color.setRGB(1.19, 1.32, 1.28).multiply(original.color);
    rig.push({ mesh, original, soft, weights: addLocalMotion(mesh) });
  });
  return { body, triangles, rig, size: size.multiplyScalar(normalization), byteLength: bytes.byteLength };
}
