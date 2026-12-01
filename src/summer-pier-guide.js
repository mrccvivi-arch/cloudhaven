import * as THREE from "three";
import { addSummerHalo } from "./summer-glow.js";
import { PIER, PIER_SUPPORTS, pierHeight, pierPoint } from "./summer-layout.js";
import { fireworkLookout } from "./summer-firework-view.js";

export function createSummerPierGuide(parent) {
  const lamps = PIER_SUPPORTS.map(({ x, z, along }) =>
    addSummerHalo(parent, [x, pierHeight(along) + .36, z], 0xffcf82, .67));
  const sparks = Array.from({ length: 5 }, () => addSummerHalo(parent, [0, 0, 0], 0xffdaa5, .26));
  const moon = new THREE.Shape();
  moon.moveTo(.13, .33);
  moon.bezierCurveTo(-.42, .48, -.52, -.43, .18, -.30);
  moon.quadraticCurveTo(.36, -.22, .35, -.10);
  moon.bezierCurveTo(-.05, -.32, -.27, .12, .13, .33);
  const marker = new THREE.Mesh(new THREE.ShapeGeometry(moon, 16), new THREE.MeshBasicMaterial({
    color: 0xffe3aa, side: THREE.DoubleSide, toneMapped: false,
  }));
  marker.name = "Summer pier crescent";
  marker.visible = false;
  parent.add(marker);
  return (time, phase, visible, camera) => {
    const advance = THREE.MathUtils.smoothstep(phase, 0, 8) * (PIER.length + 3);
    for (let i = 0; i < lamps.length; i++) {
      const halo = lamps[i];
      halo.material.opacity = .62 * THREE.MathUtils.smoothstep(advance - PIER_SUPPORTS[i].along, 0, 2.2);
      halo.visible = halo.material.opacity > .005;
    }
    for (let i = 0; i < sparks.length; i++) {
      const life = (time * .086 + i / sparks.length) % 1;
      const along = 1 + life * (PIER.length - 2);
      const { x, z } = pierPoint(Math.sin(time * .71 + i) * 1.44, along);
      const spark = sparks[i];
      spark.position.set(x, pierHeight(along) + .49 + .19 * Math.sin(time * .8 + i), z);
      spark.material.opacity = along < advance ? .47 * Math.sin(Math.PI * life) : 0;
      spark.visible = spark.material.opacity > .005;
    }
    marker.visible = visible && Boolean(camera);
    if (marker.visible) {
      marker.position.set(fireworkLookout.x, PIER.y + 2.1 + .15 * Math.sin(time * 2), fireworkLookout.z);
      marker.quaternion.copy(camera.quaternion);
    }
  };
}
