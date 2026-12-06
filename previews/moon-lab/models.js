import { Box3, FileLoader, Group, ShaderChunk, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createBaseMotion } from './base-motion.js';
import { createDynamicRig } from './dynamic-rig.js';
import { addLocalMotion } from './local-motion.js';

const files = { human: 'moon_optimized.glb', puff: 'mooncurl-puff.glb', v1: 'moon_v2_optimized.glb', v2: 'moon-cloud-spirit-v2.glb', dynamic: 'moon-cloud-spirit-v2-rigged.glb', parts: 'moon-cloud-spirit-v2-parts.glb', base: 'moon-modular-base-v1.glb' };

export const isCloudSpirit = kind => kind === 'v1' || kind === 'v2' || kind === 'dynamic' || kind === 'parts';

export async function loadModel(kind, onProgress) {
  const url = `${import.meta.env.BASE_URL}assets/moon-lab/${files[kind]}`;
  const bytes = await new FileLoader().setResponseType('arraybuffer').loadAsync(url, onProgress);
  const { scene: model, animations } = await new GLTFLoader().parseAsync(bytes, '');
  let basePatch;
  if (kind === 'base') {
    basePatch = JSON.parse(await new FileLoader().loadAsync(
      `${import.meta.env.BASE_URL}assets/moon-lab/moon-modular-base-v1-weights.json`,
    ));
  }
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
  let dynamic;
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    if (kind === 'base' && mesh.isSkinnedMesh) dynamic = createBaseMotion(model, mesh, animations, basePatch);
    if (kind === 'dynamic' && mesh.isSkinnedMesh) dynamic = createDynamicRig(mesh, animations);
    const { index, attributes } = mesh.geometry;
    triangles += (index?.count ?? attributes.position.count) / 3;
    if (isCloudSpirit(kind) || kind === 'base') {
      const original = mesh.material;
      const soft = original.clone();
      // Share the GLTFLoader textures with the original material.
      soft.metalness *= 0.30;
      if (kind === 'v1') soft.defines.MOON_V1_EAR_MASK = 1;
      soft.onBeforeCompile = shader => {
        // The bends sit above the hair and to either side of the cowlick
        // in this asset's mesh coordinates. Feather the normal-map strength only.
        shader.vertexShader = 'varying vec3 vMoonPosition;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvMoonPosition = position;',
        );
        shader.fragmentShader = 'varying vec3 vMoonPosition;\n' + shader.fragmentShader.replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.61, 1.0, roughnessFactor);',
        ).replace(
          '#include <normal_fragment_maps>',
          ShaderChunk.normal_fragment_maps.replace(
            'mapN.xy *= normalScale;',
            `float earBend = 0.0;
            #ifdef MOON_V1_EAR_MASK
            earBend = smoothstep(0.105, 0.155, abs(vMoonPosition.x))
              * smoothstep(0.755, 0.835, vMoonPosition.y);
            #endif
            mapN.xy *= normalScale * mix(0.65, 0.28, earBend);`,
          ),
        );
      };
      const moonlight = soft.clone();
      Object.assign(moonlight.defines, soft.defines);
      moonlight.metalness *= 0.35;
      moonlight.normalScale.multiplyScalar(0.76);
      moonlight.onBeforeCompile = shader => {
        soft.onBeforeCompile(shader);
        // Wrap diffuse light slightly past the terminator. Keep highlights
        // directional and broad; this changes no color samples or render passes.
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_physical_pars_fragment>',
          ShaderChunk.lights_physical_pars_fragment
            .replace('directSpecular += irradiance * BRDF_GGX', 'directSpecular += 0.70 * irradiance * BRDF_GGX')
            .replace(
              'directDiffuse += irradiance * BRDF_Lambert',
              `directDiffuse += mix(dotNL,
                saturate((dot(geometryNormal, directLight.direction) + 0.30) / 1.30), 0.66)
                * directLight.color * BRDF_Lambert`,
            ),
        );
      };
      rig.push({ mesh, original, soft, moonlight });
      return;
    }
    if (kind !== 'puff') return;
    const original = mesh.material;
    const soft = original.clone();
    soft.metalness = 0;
    soft.roughness = 1;
    soft.roughnessMap = null;
    soft.normalScale.multiplyScalar(0.45);
    soft.color.setRGB(1.19, 1.32, 1.28).multiply(original.color);
    rig.push({ mesh, original, soft, weights: addLocalMotion(mesh) });
  });
  const crescent = kind === 'parts' ? model.getObjectByName('V2_Chest_Crescent') : undefined;
  return { body, triangles, rig, dynamic, crescent, size: size.multiplyScalar(normalization), byteLength: bytes.byteLength };
}
