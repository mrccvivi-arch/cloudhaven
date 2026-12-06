import { MathUtils, Quaternion, Vector3 } from 'three';

const { smoothstep } = MathUtils;
const components = ['getX', 'getY', 'getZ', 'getW'];

function repairWeights(mesh, bones) {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const joints = skinIndex.clone();
  const weights = skinWeight.clone();
  const hips = bones.findIndex(bone => bone.name.endsWith('Hips'));
  const chest = bones.findIndex(bone => bone.name.endsWith('Spine2'));
  const neck = bones.findIndex(bone => bone.name.endsWith('Neck'));
  for (let i = 0; i < position.count; i++) {
    const x = Math.abs(position.getX(i));
    const y = position.getY(i);
    const z = position.getZ(i);
    // Minimize contact with the exposed legs/feet and leave the hem attachment
    // transition and the uncertain front center at their original weights.
    const skirt = 0.96 * smoothstep(y, 0.15, 0.30) * (1 - smoothstep(y, 0.90, 1.04))
      * Math.max(smoothstep(x, 0.145, 0.24), smoothstep(-z, 0.085, 0.17));
    const hair = 0.92 * smoothstep(y, 0.98, 1.10) * (1 - smoothstep(y, 1.38, 1.53))
      * smoothstep(-z, 0.06, 0.14);
    const toNeck = smoothstep(y, 1.11, 1.43);
    const influence = new Map();
    let changed = false;
    function add(joint, weight) {
      if (weight > 0) influence.set(joint, (influence.get(joint) ?? 0) + weight);
    }
    for (const get of components) {
      const joint = skinIndex[get](i);
      const weight = skinWeight[get](i);
      if (!weight) continue;
      const name = bones[joint].name;
      if (skirt && /(?:UpLeg|Leg|Foot|ToeBase)$/.test(name)) {
        add(joint, weight * (1 - skirt));
        add(hips, weight * skirt);
        changed = true;
      } else if (hair && /(?:Shoulder|ForeArm|Arm|Hand|Bone_024|Bone_027|Bone_038|Bone_043)$/.test(name)) {
        add(joint, weight * (1 - hair));
        add(chest, weight * hair * (1 - toNeck));
        add(neck, weight * hair * toNeck);
        changed = true;
      } else {
        add(joint, weight);
      }
    }
    if (!changed) continue;
    const kept = [...influence].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = kept.reduce((total, [, weight]) => total + weight, 0);
    while (kept.length < 4) kept.push([0, 0]);
    joints.setXYZW(i, ...kept.map(([joint]) => joint));
    weights.setXYZW(i, ...kept.map(([, weight]) => weight / sum));
  }
  return { original: { joints: skinIndex, weights: skinWeight }, repaired: { joints, weights } };
}

export function createDynamicRig(mesh, animations) {
  const bones = mesh.skeleton.bones;
  const bone = suffix => bones.find(item => item.name.endsWith(suffix));
  const head = bone('Head');
  const spine = bone('Spine2');
  const walk = animations.find(clip => clip.name === 'Walking');
  const nameMap = new Map(bones.map(item => [item.name, item]));
  const tracks = walk.tracks
    .filter(track => track.name.endsWith('.quaternion') && !/(?:Shoulder|ForeArm|Arm|Hand)\.quaternion$/.test(track.name))
    .map(track => ({ joint: nameMap.get(track.name.split('.')[0]), samples: track.createInterpolant() }))
    .filter(track => track.joint);
  const arms = ['Left', 'Right'].map(side => {
    const upper = bone(side + 'Arm');
    const forearm = bone(side + 'ForeArm');
    return {
      upper, forearm,
      upperAxis: forearm.position.clone().normalize().applyQuaternion(upper.quaternion),
      forearmAxis: bone(side + 'Hand').position.clone().normalize().applyQuaternion(forearm.quaternion),
      sign: side === 'Left' ? 1 : -1,
    };
  });

  const rest = bones.map(joint => joint.quaternion.clone());
  const attributes = repairWeights(mesh, bones);
  // Preserve world bind transforms when decoupling skirt ornaments and when
  // bringing Meshy's duplicate hand/shoe helpers onto the matching limbs.
  const links = [
    ['Bone_058', 'Hips'], ['Bone_059', 'Hips'],
    ['Bone_040', 'Head'], ['Bone_045', 'Head'],
    ['Bone_024', 'RightArm'], ['Bone_027', 'LeftArm'],
    ['Bone_038', 'RightForeArm'], ['Bone_043', 'LeftForeArm'],
    ['Bone_036', 'RightHand'], ['Bone_041', 'LeftHand'],
    ['Bone_007', 'RightFoot'], ['Bone_009', 'LeftFoot'],
  ].map(([name, target]) => ({ joint: bone(name), target: bone(target) }));
  function localBind(joint) {
    joint.updateMatrix();
    return { parent: joint.parent, transform: joint.matrix.clone() };
  }
  for (const link of links) link.original = localBind(link.joint);
  for (const link of links) {
    link.target.attach(link.joint);
    link.repaired = localBind(link.joint);
  }

  const parentRotation = new Quaternion();
  const direction = new Vector3();
  function aim(joint, axis, x, y, z) {
    joint.parent.getWorldQuaternion(parentRotation).invert();
    direction.set(x, y, z).normalize().applyQuaternion(parentRotation);
    joint.quaternion.premultiply(parentRotation.setFromUnitVectors(axis, direction));
  }
  function setBinding(mode) {
    mesh.geometry.setAttribute('skinIndex', attributes[mode].joints);
    mesh.geometry.setAttribute('skinWeight', attributes[mode].weights);
    for (const link of links) {
      const { parent, transform } = link[mode];
      parent.add(link.joint);
      transform.decompose(link.joint.position, link.joint.quaternion, link.joint.scale);
    }
  }
  // Keep each auxiliary joint's saved local rotation with its current parent.
  const linkedBones = new Set(links.map(link => link.joint));
  function pose(mode, time) {
    bones.forEach((joint, i) => {
      if (!linkedBones.has(joint)) joint.quaternion.copy(rest[i]);
    });
    if (mode === 'static') return;
    const phase = mode === 'walk' ? (time / walk.duration) * 2 * Math.PI : time * 1.5;
    if (mode === 'walk') {
      for (const { joint, samples } of tracks) joint.quaternion.fromArray(samples.evaluate(time % walk.duration));
    } else {
      spine.rotateX(Math.sin(phase) * 0.022);
      head.rotateY(Math.sin(phase * 0.61) * 0.035);
    }
    for (const { upper, forearm, upperAxis, forearmAxis, sign } of arms) {
      const swing = mode === 'walk' ? sign * Math.sin(phase) * 0.22 : Math.sin(phase + sign) * 0.018;
      aim(upper, upperAxis, sign * 0.31, -1, swing);
      aim(forearm, forearmAxis, sign * 0.19, -1, swing + 0.16);
    }
  }
  setBinding('repaired');
  return { setBinding, pose };
}
