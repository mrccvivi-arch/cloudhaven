import * as THREE from "three";

const route = [
  [-5.5, 2.3], [-4.2, 4.1], [-1.6, 5.35], [1.1, 5.3],
  [2.7, 4.4], [.6, 6.05], [-2.2, 6.15], [-5.4, 4.65], [-6.15, 2.95],
];
const { lerp, smoothstep } = THREE.MathUtils;
const work = 6.2;
const pause = 2.45;
const height = 2.23;

export function createGinkgoBroom(parent, heightAt) {
  const broom = new THREE.Group();
  broom.name = "Ginkgo magic broom";
  broom.userData.ignoreTouchOcclusion = true;
  parent.add(broom);

  const wood = new THREE.MeshLambertMaterial({ color: 0x9c6037, emissive: 0xc48846 });
  const straw = new THREE.MeshLambertMaterial({ color: 0xd9a451, vertexColors: true, emissive: 0xe3ac4b });
  const rope = new THREE.MeshLambertMaterial({ color: 0xa77b49, emissive: 0xc8924e });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.052, .065, height - .52, 10), wood);
  shaft.position.y = (height + .52) / 2;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(.052, 10, 5), wood);
  cap.position.y = height;
  broom.add(shaft, cap);

  const shape = new THREE.LatheGeometry([
    [.018, .023], [.39, .032], [.38, .09], [.285, .20], [.216, .34],
    [.154, .50], [.137, .61], [.13, .67], [.02, .69],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 24);
  const positions = shape.getAttribute("position");
  const colors = [], tint = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const angle = Math.atan2(x, z);
    const texture = (.5 + .5 * Math.cos(angle * 12 + y * 3)) * (1 - y * .8);
    const flare = 1 + .055 * Math.sin(angle * 7) * (1 - y);
    positions.setXYZ(i, x * flare + .12 * (1 - y / .69) ** 2, y + .022 * Math.cos(angle * 5) * (1 - y), z * .57 * flare);
    tint.setRGB(.88 + .12 * texture, .81 + .19 * texture, .72 + .26 * texture).toArray(colors, i * 3);
  }
  shape.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  const bundle = new THREE.Mesh(shape, straw);
  const ties = new THREE.Mesh(new THREE.CylinderGeometry(.149, .157, .071, 12), rope);
  ties.position.y = .584;
  ties.scale.z = .71;
  broom.add(bundle, ties);
  broom.traverse(object => { object.raycast = () => {}; });

  let clock = 0, previousX, previousZ;
  return function update(dt, night, sweep) {
    clock = (clock + dt) % ((work + pause) * route.length);
    const leg = Math.floor(clock / (work + pause));
    const seconds = clock % (work + pause);
    const [ax, az] = route[leg], [bx, bz] = route[(leg + 1) % route.length];
    const [cx, cz] = route[(leg + 2) % route.length];
    const heading = Math.atan2(bx - ax, bz - az);
    const next = Math.atan2(cx - bx, cz - bz) - heading;
    const yaw = heading + Math.atan2(Math.sin(next), Math.cos(next)) * smoothstep(seconds, work + .8, work + pause);
    const travel = smoothstep(seconds, 0, work);
    const envelope = smoothstep(seconds, 0, .48) * (1 - smoothstep(seconds, work - .60, work));
    const phase = seconds * 4.1;
    const stroke = Math.sin(phase) * envelope;
    const px = lerp(ax, bx, travel) + Math.cos(yaw) * stroke * .57;
    const pz = lerp(az, bz, travel) - Math.sin(yaw) * stroke * .57;
    broom.position.set(px, heightAt(px, pz) + .042 + .036 * Math.abs(stroke), pz);
    broom.rotation.set(.17 + .10 * Math.cos(phase) * envelope, yaw, -.23 * stroke, "YXZ");
    wood.emissiveIntensity = rope.emissiveIntensity = night * .045;
    straw.emissiveIntensity = night * (.075 + envelope * Math.abs(Math.cos(phase)) * .11);
    if (previousX !== undefined && dt > 0 && envelope > .2) sweep(px, pz, (px - previousX) / dt, (pz - previousZ) / dt);
    previousX = px;
    previousZ = pz;
  };
}
