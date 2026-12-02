import * as THREE from "three";
import { createPool } from "./summer-effects.js";
import { summerHaloMap } from "./summer-glow.js";

const { smoothstep } = THREE.MathUtils;
const dustLimit = 8;

// Two additive halos, an optional surface reflection and a bounded star-dust pool.
export function createLocalGlow(parent, { waterY, waterMap = summerHaloMap } = {}) {
  const material = (map) => ({
    map, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false, opacity: 0,
  });
  function sprite(order) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial(material(summerHaloMap)));
    glow.renderOrder = order;
    parent.add(glow);
    return glow;
  }
  const ambient = sprite(5), center = sprite(6);
  const reflection = Number.isFinite(waterY) ? new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(material(waterMap)),
  ) : undefined;
  if (reflection) {
    reflection.renderOrder = 4;
    reflection.rotation.y = .24;
    parent.add(reflection);
  }
  const dust = createPool(parent, dustLimit, new THREE.OctahedronGeometry(1), {
    color: 0xffffff, blending: THREE.AdditiveBlending,
  }, 6);
  let lastPreset, nextDust = 0, serial = 0;

  function clear() {
    ambient.visible = center.visible = false;
    if (reflection) reflection.visible = false;
    dust.clear();
    nextDust = 0;
    lastPreset = undefined;
  }
  clear();

  return {
    clear,
    update(time, dt, anchor, envelope, preset) {
      if (!preset || envelope <= .003) {
        if (lastPreset) clear();
        return;
      }
      if (preset !== lastPreset) {
        lastPreset = preset;
        ambient.material.color.setHex(preset.color);
        center.material.color.setHex(preset.coreColor ?? preset.color);
        if (reflection) reflection.material.color.setHex(preset.waterColor ?? preset.color);
        dust.setColor(center.material.color);
        dust.clear();
        nextDust = time + (preset.dustDelay ?? 0);
      }
      const breath = Math.sin(time * Math.PI * 2 * preset.breathHz + (preset.breathPhase ?? 0));
      const pulse = 1 + (preset.breathAmount ?? .075) * breath;
      const intensity = envelope * preset.intensity * pulse;
      ambient.position.copy(anchor);
      ambient.scale.set(preset.size * pulse, preset.size * pulse, 1);
      ambient.material.opacity = Math.min(1, preset.opacity * intensity);
      center.position.copy(anchor);
      center.scale.set(preset.coreSize, preset.coreSize, 1);
      center.material.opacity = Math.min(1, preset.coreOpacity * intensity);
      ambient.visible = center.visible = true;
      if (reflection) {
        reflection.visible = preset.waterOpacity > 0;
        reflection.position.set(anchor.x, waterY + .018, anchor.z);
        reflection.scale.set(preset.waterSize, 1, preset.waterSize * .79);
        reflection.material.opacity = Math.min(1, preset.waterOpacity * intensity);
      }
      if (envelope > .55 && preset.dustEvery && time >= nextDust) {
        const angle = serial++ * 2.39996;
        const motes = Math.min(dustLimit, preset.dustPerBurst ?? 1);
        nextDust = time + preset.dustEvery * (1 + .21 * Math.sin(angle));
        for (let i = 0; i < motes; i++) {
          const phase = angle + i * 2.39;
          const mote = dust.add(1.7 + i * .32);
          Object.assign(mote, { x: anchor.x + Math.cos(phase) * .08, y: anchor.y, z: anchor.z + Math.sin(phase) * .08,
            phase, size: .027 + .012 * (i % 3), rise: .16 + .065 * (i % 3) });
        }
      }
      dust.update(dt, (mote, pose) => {
        const t = mote.age / mote.life;
        pose.position.set(mote.x + Math.cos(mote.phase) * t * .32, mote.y + mote.age * mote.rise,
          mote.z + Math.sin(mote.phase) * t * .32);
        pose.scale.setScalar(mote.size * (1 - .53 * t));
        pose.rotation.set(.2, mote.phase + t, .6);
        return envelope * smoothstep(t, 0, .14) * (1 - smoothstep(t, .34, 1));
      });
    },
  };
}
