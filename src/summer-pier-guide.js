import * as THREE from "three";
import { addSummerHalo } from "./summer-glow.js";
import { PIER, PIER_SUPPORTS, pierHeight, pierPoint } from "./summer-layout.js";
import { fireworkLookout } from "./summer-firework-view.js";

export function createSummerPierGuide(parent) {
  const lamps = PIER_SUPPORTS.map(({ x, z, along }) =>
    addSummerHalo(parent, [x, pierHeight(along) + .37, z], 0xffbd58, 1.65));
  const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(.13, .12, .10, 12),
    new THREE.MeshStandardMaterial({ color: 0xffd791, emissive: 0xffb648, emissiveIntensity: 1.85 }),
    PIER_SUPPORTS.length);
  caps.name = "Summer pier luminous post caps";
  const matrix = new THREE.Matrix4();
  PIER_SUPPORTS.forEach(({ x, z, along }, i) => {
    caps.setMatrixAt(i, matrix.makeTranslation(x, pierHeight(along) + .358, z));
  });
  caps.computeBoundingSphere();
  caps.count = 0;
  parent.add(caps);
  const sparks = Array.from({ length: 5 }, () => addSummerHalo(parent, [0, 0, 0], 0xffdaa5, .26));

  const star = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const radius = i % 2 ? .127 : .46;
    const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius * 1.28;
    if (i === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  star.closePath();
  const marker = new THREE.Mesh(new THREE.ShapeGeometry(star), new THREE.MeshBasicMaterial({
    color: 0xffefd0, side: THREE.DoubleSide, toneMapped: false,
    transparent: true, depthWrite: false,
  }));
  marker.name = "Summer pier four-point star";
  marker.visible = false;
  parent.add(marker);
  const markerHalo = addSummerHalo(parent, [0, 0, 0], 0xffd58a, 1.8);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1.00, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffdb8e, transparent: true, depthWrite: false, toneMapped: false }));
  ring.name = "Summer pier lookout ring";
  ring.position.set(fireworkLookout.x, PIER.y + .018, fireworkLookout.z);
  ring.visible = false;
  parent.add(ring);

  const update = (time, phase, visible, camera) => {
    const advance = THREE.MathUtils.smoothstep(phase, 0, 8) * (PIER.length + 3);
    caps.count = 0;
    for (let i = 0; i < lamps.length; i++) {
      const halo = lamps[i];
      const lit = THREE.MathUtils.smoothstep(advance - PIER_SUPPORTS[i].along, 0, 2.2);
      halo.material.opacity = .91 * lit;
      halo.visible = lit > .015;
      if (halo.visible) caps.count = i + 1;
    }
    for (let i = 0; i < sparks.length; i++) {
      const life = (time * .086 + i / sparks.length) % 1;
      const along = 1 + life * (PIER.length - 2);
      const { x, z } = pierPoint(Math.sin(time * .71 + i) * 1.44, along);
      const spark = sparks[i];
      spark.position.set(x, pierHeight(along) + .49 + .19 * Math.sin(time * .8 + i), z);
      spark.material.opacity = along < advance ? .38 * Math.sin(Math.PI * life) : 0;
      spark.visible = spark.material.opacity > .005;
    }
    marker.visible = markerHalo.visible = ring.visible = visible && Boolean(camera);
    if (marker.visible) {
      const breath = .5 + .5 * Math.sin(time * 1.55);
      marker.position.set(fireworkLookout.x, PIER.y + 2.1 + .15 * Math.sin(time * 1.8), fireworkLookout.z);
      marker.quaternion.copy(camera.quaternion);
      marker.material.opacity = .76 + breath * .24;
      markerHalo.position.copy(marker.position);
      markerHalo.material.opacity = .28 + breath * .31;
      ring.material.opacity = .23 + breath * .19;
    }
  };
  return { marker, update };
}
