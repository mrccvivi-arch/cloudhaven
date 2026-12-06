import { AnimationMixer, Quaternion, Vector3 } from 'three';

export function createBaseMotion(model, mesh, animations, patch) {
  const bones = mesh.skeleton.bones;
  const bone = suffix => bones.find(item => item.name.endsWith(suffix));
  const skin = mesh.geometry.attributes;
  const repairedIndices = skin.skinIndex.clone();
  const repairedWeights = skin.skinWeight.clone();
  for (const [i, j0, j1, j2, j3, w0, w1, w2, w3] of patch) {
    repairedIndices.setXYZW(i, j0, j1, j2, j3);
    repairedWeights.setXYZW(i, w0, w1, w2, w3);
  }
  const originalIndices = skin.skinIndex;
  const originalWeights = skin.skinWeight;
  function setBinding(mode) {
    mesh.geometry.setAttribute('skinIndex', mode === 'repaired' ? repairedIndices : originalIndices);
    mesh.geometry.setAttribute('skinWeight', mode === 'repaired' ? repairedWeights : originalWeights);
  }
  setBinding('repaired');

  const mixer = new AnimationMixer(model);
  const clips = {};
  for (const [mode, name] of [['walk', 'Walking'], ['run', 'Running']]) {
    const clip = animations.find(item => item.name === name)?.clone();
    if (!clip) continue;
    const hips = clip.tracks.find(track => track.name.endsWith('Hips.position'));
    if (hips) {
      // Test on the spot, keeping the source vertical motion and joint keys.
      const rest = bone('Hips').position;
      for (let i = 0; i < hips.values.length; i += 3) {
        hips.values[i] = rest.x;
        hips.values[i + 2] = rest.z;
      }
    }
    clips[mode] = mixer.clipAction(clip);
  }

  const rest = bones.map(joint => ({
    joint, p: joint.position.clone(), q: joint.quaternion.clone(), s: joint.scale.clone(),
  }));
  const arms = ['Left', 'Right'].map(side => {
    const upper = bone(side + 'Arm');
    const forearm = bone(side + 'ForeArm');
    return {
      upper, forearm,
      upperRest: upper.quaternion.clone(), forearmRest: forearm.quaternion.clone(),
      upperAxis: forearm.position.clone().normalize().applyQuaternion(upper.quaternion),
      forearmAxis: bone(side + 'Hand').position.clone().normalize().applyQuaternion(forearm.quaternion),
    };
  });
  const chest = bone('Spine2');
  const head = bone('Head');
  const chestRest = chest.quaternion.clone();
  const headRest = head.quaternion.clone();
  const target = new Vector3();
  const rotation = new Quaternion();
  function aim(joint, axis, bind, x, y, z) {
    const direction = target.set(x, y, z).normalize()
      .applyQuaternion(joint.parent.getWorldQuaternion(rotation).invert());
    joint.quaternion.copy(bind).premultiply(rotation.setFromUnitVectors(axis, direction));
  }

  let active;
  function pose(mode, time) {
    if (mode !== active) {
      mixer.stopAllAction();
      for (const { joint, p, q, s } of rest) {
        joint.position.copy(p);
        joint.quaternion.copy(q);
        joint.scale.copy(s);
      }
      active = mode;
      clips[mode]?.reset().play();
    }
    if (clips[mode]) {
      mixer.setTime(time);
      return;
    }
    if (mode === 'static') return;

    const breath = Math.sin(time * 1.55);
    chest.quaternion.copy(chestRest);
    chest.rotateX(breath * 0.018);
    head.quaternion.copy(headRest);
    head.rotateY(Math.sin(time * 0.82) * 0.032);
    const phase = time % 3.6;
    const raise = mode === 'gesture'
      ? Math.sin(Math.PI * Math.min(phase / 0.85, 1) / 2) ** 2
        * Math.cos(Math.PI * Math.max(0, phase - 2.72) / (2 * 0.88)) ** 2
      : 0;
    const wave = Math.sin(phase * 8.5) * raise;
    arms.forEach(({ upper, forearm, upperRest, forearmRest, upperAxis, forearmAxis }, i) => {
      const sign = i === 0 ? 1 : -1;
      const lift = i === 1 ? raise : 0;
      aim(upper, upperAxis, upperRest, sign * (0.19 + lift * 0.53), -1 + lift * 0.66, 0.03 + lift * 0.35);
      aim(forearm, forearmAxis, forearmRest, sign * (0.11 + lift * 0.14 + (i === 1 ? wave * 0.13 : 0)),
        -1 + lift * 1.91, 0.11 + lift * 0.16);
    });
  }
  return { setBinding, pose };
}
