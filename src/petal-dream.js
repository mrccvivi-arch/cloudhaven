import { createDreamLife } from "./dream-life.js";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { cloudGeometry, createDreamWeather } from "./petal-dream-weather.js";
import { createPeony } from "./peony.js";
import { DREAM_BLOOMS, DREAM_ENTRY, dreamDistance, DREAM_FIELD, dreamHeight } from "./petal-dream-layout.js";

const V = (x,y,z) => new THREE.Vector3(x,y,z);
const { smoothstep } = THREE.MathUtils;
const TAU = Math.PI*2;

function meadow(scene) {
  const geometry = new THREE.PlaneGeometry(264,152,132,76).rotateX(-Math.PI/2).translate(56,0,0);
  const p = geometry.attributes.position, colors = [];
  const green = new THREE.Color(0xa2c683), sunlit = new THREE.Color(0xc9d995), shade = new THREE.Color(0x83b786);
  const color = new THREE.Color();
  for (let i=0;i<p.count;i++) {
    const x = p.getX(i), z = p.getZ(i), dist = dreamDistance(x,z);
    p.setY(i,dreamHeight(x,z));
    const loop = Math.abs(Math.hypot(x/28,(z+3)/26)-1);
    const fieldPath = (1 - smoothstep(Math.abs(z - (9 + 6 * Math.sin(x * .065))), 1, 5)) *
      smoothstep(x, 22, 44) * (1 - smoothstep(x, 127, 152));
    const path = Math.max(1-smoothstep(loop,.025,.16), fieldPath * .74);
    const patch = .5+.23*Math.sin(x*.26+z*.14)+.20*Math.cos(z*.3-x*.21);
    color.copy(green).lerp(shade,patch*.66).lerp(sunlit,path*.60+smoothstep(dist,.85,1.09)*.16);
    colors.push(color.r,color.g,color.b);
  }
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  scene.add(new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({ vertexColors:true })));
}

function bakedPeony(closure) {
  const flower = createPeony(true);
  flower.setPose(1,closure,0,false);
  flower.root.updateMatrixWorld(true);
  const parts = [], original = new Set(), point = V(0,0,0);
  flower.root.traverse(o=>{
    if(!o.isMesh)return;
    original.add(o.geometry);
    const geometry = o.geometry.clone();
    geometry.morphAttributes = {};
    const p = geometry.attributes.position;
    const layer = o.name.startsWith("Inner") ? 2 : o.name.startsWith("Middle") ? 1 : 0;
    for(let i=0;i<p.count;i++) {
      o.getVertexPosition(i,point).applyMatrix4(o.matrixWorld);
      // Separate the overlapping lips while keeping the baked flower footprint.
      p.setXYZ(i, point.x, point.y + layer * .24 + .065 * Math.hypot(point.x, point.z), point.z);
    }
    geometry.computeVertexNormals();
    parts.push(geometry);
  });
  const result = mergeGeometries(parts);
  for(const part of [...parts,...original])part.dispose();
  flower.root.children[0].children[0].material.dispose();
  return result;
}

function leafGeometry() {
  const points = [], index = [];
  const segments = 5;
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const fan = .46 * Math.sin(t * Math.PI) ** .82;
    for (let j = 0; j <= segments; j++) {
      const u = j / segments * 2 - 1;
      points.push(t, .31 * Math.sin(t * Math.PI) - .22 * t ** 3 - u * u * fan * .40,
        u * fan + .13 * t * t);
      if (i && j) {
        const a = i * (segments + 1) + j;
        const b = a - segments - 1;
        index.push(b-1, a-1, b, b, a-1, a);
      }
    }
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
  mesh.setIndex(index);mesh.computeVertexNormals();
  return mesh;
}

function flowerCenter() {
  // A shallow receptacle seals the exposed underside of the petal roots.
  const cup = new THREE.LatheGeometry([
    V(0,-.30), V(.52,-.25), V(.98,-.13), V(1.41,.08), V(1.48,.28),
    V(1.14,.42), V(.82,.38), V(.59,.43), V(.27,.54), V(0,.54),
  ], 20);
  const colors = [];
  const tint = new THREE.Color();
  const butter = new THREE.Color(0xffe3a7);
  const cream = new THREE.Color(0xffecdc);
  const p = cup.attributes.position;
  for (let i = 0; i < p.count; i++) {
    tint.copy(cream).lerp(butter, smoothstep(p.getY(i), .26, .55) * .74);
    colors.push(tint.r, tint.g, tint.b);
  }
  cup.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const parts = [cup];
  const petals = new THREE.SphereGeometry(1, 8, 6);
  for (let i = 0; i < 14; i++) {
    const angle = i * 2.399;
    const radius = i < 8 ? .93 : .30 + .042 * (i - 8);
    const petal = petals.clone().scale(i < 8 ? .33 : .075, i < 8 ? .14 : .20, i < 8 ? .22 : .075)
      .rotateZ(.24).rotateY(angle).translate(Math.cos(angle) * radius, i < 8 ? .44 : .57, -Math.sin(angle) * radius);
    const tone = i < 8 ? cream : butter;
    const values = [];
    for (let j = 0; j < petal.attributes.position.count; j++) values.push(tone.r, tone.g, tone.b);
    petal.setAttribute("color", new THREE.Float32BufferAttribute(values, 3));
    parts.push(petal);
  }
  const center = mergeGeometries(parts);
  parts.forEach(part => part.dispose());
  petals.dispose();
  return center;
}

function forest(scene) {
  const blooms=[0,.16,.29].map(bakedPeony);
  const palette=[0xffdce6,0xfff2df,0xf3b2c3,0xe99bb0].map(color=>new THREE.MeshPhongMaterial({
    color,vertexColors:true,side:THREE.DoubleSide,emissive:0x935569,emissiveIntensity:.25, shininess: 5, specular: 0x30242b,
  }));
  const center = flowerCenter();
  const centerMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const stemMat=new THREE.MeshLambertMaterial({color:0x7c9f69});
  const leafMats=[0x68965f,0x85a968].map(color=>new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide}));
  const leaf=leafGeometry(), plants=[];
  for(const [index,[x,z,height,size,yaw,tint]] of DREAM_BLOOMS.entries()) {
    const plant = new THREE.Group();
    plant.position.set(x,dreamHeight(x,z),z);
    plant.rotation.y=yaw;
    scene.add(plant);
    const curve = new THREE.CubicBezierCurve3(V(0,-.14,0),
      V(-.12*size,height*.30,.42*size), V(-.65*size,height*.73,-.55*size),
      V((1.05+.25*Math.sin(index))*size,height,.59*size));
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve,12,.10+size*.077,7,false),stemMat);
    plant.add(stem);
    const crown = new THREE.Mesh(blooms[index%7===4?2:index%4===0?1:0],palette[tint]);
    crown.position.copy(curve.getPoint(1));
    crown.scale.setScalar(size);
    crown.rotation.set((index%4-1.5)*.20, .42*index, index%6===2 ? -.59 : -.25-(index%3)*.14);
    crown.add(new THREE.Mesh(center, centerMaterial));
    plant.add(crown);
    for(let i=0;i<3;i++){
      const blade=new THREE.Mesh(leaf,leafMats[(index+i)%2]);
      blade.position.copy(curve.getPoint(.21+i*.21));
      blade.rotation.y=i*2.46+.85;
      blade.rotation.z=.11+i*.11;
      blade.scale.setScalar(2.25+size*(.9+.17*i));
      plant.add(blade);
    }
    plants.push(plant);
  }
  for (const [i, [x, z]] of [[37, 20], [43, -16], [51, 21], [58, -18]].entries()) {
    const blossom = new THREE.Mesh(blooms[i % blooms.length], palette[i % palette.length]);
    blossom.position.set(x, dreamHeight(x, z) + .09, z);
    blossom.scale.setScalar(.30 - i * .036);
    blossom.rotation.y = i * 1.83;
    blossom.add(new THREE.Mesh(center, centerMaterial));
    scene.add(blossom);
  }
  return plants;
}

function distanceScenery(scene, cloud) {
  const hills = new THREE.SphereGeometry(1, 16, 9);
  const hillColors = [0xa0c6ac, 0x96b8af, 0x8faec2].map(color => new THREE.MeshLambertMaterial({ color }));
  for (let i = 0; i < 12; i++) {
    const angle = i * TAU / 12;
    const hill = new THREE.Mesh(hills, hillColors[i % 3]);
    const east = Math.cos(angle) > .05;
    const x = east ? DREAM_FIELD.x + Math.cos(angle) * 86 : Math.cos(angle) * 63;
    hill.position.set(x, -5, Math.sin(angle) * (east ? 62 : 54));
    hill.scale.set(16 + i % 4 * 2, 10 + i % 3 * 3, 14 + i % 3 * 3);
    scene.add(hill);
  }
  const material = new THREE.MeshBasicMaterial({ color: 0xfff9f6, fog: false });
  const sky = [];
  for (let i = 0; i < 10; i++) {
    const angle = i * TAU / 10;
    const puff = new THREE.Mesh(cloud, material);
    const x = 48 + Math.cos(angle) * 116;
    puff.position.set(x, 17 + i % 4 * 4, Math.sin(angle) * 82);
    puff.scale.set(6 + i % 4 * 2, 2.8 + i % 3, 4 + i % 3);
    scene.add(puff);
    sky.push({ puff, x, phase: angle });
  }
  return sky;
}

function meadowTufts(scene, reduced) {
  const batch = new THREE.InstancedMesh(leafGeometry(),
    new THREE.MeshLambertMaterial({ color: 0x7da871, side: THREE.DoubleSide }), reduced ? 110 : 170);
  const pose = new THREE.Object3D();
  let written = 0;
  for (let i = 0; i < 380 && written < batch.count; i++) {
    const angle = i * 2.399;
    const radius = 9 + (i * .618 % 1) * 32;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const trail = Math.hypot(x / 28, (z + 3) / 26);
    if (Math.abs(trail - 1) < .13 || Math.hypot(x, z - 23) < 8 || Math.sin(x * .33 + z * .31) < -.16) continue;
    pose.position.set(x, dreamHeight(x,z) - .035, z);
    pose.rotation.set(0, angle, .85 + i % 3 * .14, "YXZ");
    pose.scale.setScalar(.24 + i % 5 * .062);
    pose.updateMatrix();
    batch.setMatrixAt(written++, pose.matrix);
  }
  batch.count = written;
  scene.add(batch);
}

function driftingPetals(scene,reduced) {
  const outline=new THREE.Shape();
  outline.moveTo(0,-.63);outline.bezierCurveTo(-.8,.02,-.72,.67,0,.48);
  outline.bezierCurveTo(.68,.72,.77,.04,0,-.63);
  const geometry=new THREE.ShapeGeometry(outline,4);
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++)p.setZ(i,.28*(p.getX(i)**2+p.getY(i)**2));
  geometry.computeVertexNormals();
  const material=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,emissive:0xe295ae,emissiveIntensity:.13});
  const count=reduced?20:32;
  const leaves=new THREE.InstancedMesh(geometry,material,count);
  leaves.frustumCulled=false;
  leaves.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const ground=new THREE.InstancedMesh(geometry,material,48);
  const dot=new THREE.Object3D();
  const colors=[0xf6c1d4,0xffe0e6,0xeab5c3,0xffeddd];
  for(let i=0;i<count;i++)leaves.setColorAt(i,new THREE.Color(colors[i%4]));
  for(let i=0;i<ground.count;i++){
    const a=i*2.399,r=9+Math.sqrt(i/ground.count)*28;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    dot.position.set(x,dreamHeight(x,z)+.025,z);
    dot.rotation.set(-Math.PI/2,0,a);
    dot.scale.setScalar((.27 + i % 5 * .1) * (i % 23 === 0 ? .70 : .39));
    dot.updateMatrix();
    ground.setMatrixAt(i,dot.matrix);ground.setColorAt(i,new THREE.Color(colors[i%4]));
  }
  scene.add(ground,leaves);
  return time=>{
    for(let i=0;i<count;i++){
      const phase=(time/(11+i%7)+i*.618)%1;
      const source=DREAM_BLOOMS[i%DREAM_BLOOMS.length];
      const x=source[0]+Math.sin(time*.49+i)*1.6+4.1*phase;
      const z=source[1]+Math.cos(i+time*.34)*1.15+phase*3.2;
      const y=Math.max(dreamHeight(x,z)+.25,source[2]*(1-phase)+dreamHeight(x,z));
      dot.position.set(x,y,z);
      dot.rotation.set(time*.93+i,Math.cos(time*.6+i)*.76,time*.41+i);
      const scale = (.42 + i % 5 * .3) * (i % 29 === 0 ? .77 : .35 + i % 4 * .04);
      dot.scale.setScalar(scale * smoothstep(phase,0,.10) * (1 - smoothstep(phase,.80,1)));
      dot.updateMatrix();leaves.setMatrixAt(i,dot.matrix);
    }
    leaves.instanceMatrix.needsUpdate=true;
  };
}

function dreamAtmosphere(scene, ambient) {
  const colors = {
    clear: [0x75b3e0, 0xd1e9f2, 0xfff9ee],
    candy: [0xae99e6, 0xffc4bb, 0xffdce3],
    rain: [0x58bce8, 0xd5f8f3, 0xf1fbff],
    cloud: [0x497fcf, 0xb9ddf4, 0xf0f5ff],
    stars: [0x777bdd, 0xe5ccf3, 0xffeddc],
  };
  const palette = Object.fromEntries(Object.entries(colors).map(([name, shades]) =>
    [name, shades.map(shade => new THREE.Color(shade))]));
  const [blue, mist, daylight] = palette.clear;
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { zenith: { value: blue.clone() }, horizon: { value: mist.clone() } },
    vertexShader: `varying vec3 sky;
      void main() { sky = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 sky;
      uniform vec3 zenith;
      uniform vec3 horizon;
      void main() {
        float h = smoothstep(-.045, .55, normalize(sky).y);
        gl_FragColor = vec4(mix(horizon, zenith, pow(h,.67)), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(184, 26, 16), material);
  dome.renderOrder = -100;
  dome.frustumCulled = false;
  dome.name = "Dream weather sky";
  scene.add(dome);
  return (kind, strength, player) => {
    const [high, low, fill] = palette[kind] || palette.clear;
    material.uniforms.zenith.value.copy(blue).lerp(high, strength);
    material.uniforms.horizon.value.copy(mist).lerp(low, strength);
    scene.fog.color.copy(material.uniforms.horizon.value);
    // Keep the directional key neutral; a small hemisphere tint preserves Moon's face and grass.
    ambient.color.copy(daylight).lerp(fill, strength * .24);
    dome.position.set(player.x, 0, player.z);
  };
}

export function createPetalDream(reduced, onFishComplete) {
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x9dd3eb);
  scene.fog=new THREE.Fog(0xc5e2ed,52,173);
  const ambient = new THREE.HemisphereLight(0xfff9ee,0xacbc9e,1.72);
  scene.add(ambient);
  const atmosphere = dreamAtmosphere(scene, ambient);
  const key=new THREE.DirectionalLight(0xffeed6,1.82);
  key.position.set(-24,35,13);
  scene.add(key);
  meadow(scene);
  const cloud = cloudGeometry();
  const plants = forest(scene), sky = distanceScenery(scene, cloud), petals = driftingPetals(scene,reduced);
  meadowTufts(scene, reduced);
  const weatherEnabled = false;
  const weather = weatherEnabled ? createDreamWeather(scene, reduced, cloud) : undefined;
  const life = createDreamLife(scene, reduced, onFishComplete);
  const flower=createPeony(false, "wake");
  const height=dreamHeight(DREAM_ENTRY.x,DREAM_ENTRY.z);
  flower.root.position.set(DREAM_ENTRY.x,height-.10,DREAM_ENTRY.z);
  flower.setPose(1,0,0);
  scene.add(flower.root);
  let clock=0, nextPetals=0;
  return { scene, flower, waterTransition: life.waterTransition,
    reset() {
      clock = nextPetals = 0;
      flower.setPose(1,0,0);
      petals(0);
      weather?.reset();
      life.reset();
      atmosphere(undefined, 0, DREAM_ENTRY);
    },
    stopEffects() {
      weather?.stop();
      life.stop();
    },
    update(dt, player, sceneTime, camera){
      clock+=dt;
      if (player) {
        weather?.update(sceneTime, player);
        life.update(Math.min(.10, sceneTime || 0), player, camera);
        atmosphere(weather?.kind, weather?.strength ?? 0, player);
      }
      for(const [i,plant] of plants.entries()){
        plant.rotation.x=Math.sin(clock*.61+i*2.1)*.023;
        plant.rotation.z=Math.cos(clock*.51+i*1.8)*.019;
      }
      for (const {puff, x, phase} of sky) puff.position.x = x + 8 * Math.sin(clock * .022 + phase);
      if(clock>=nextPetals){petals(clock);nextPetals=clock+.047;}
    },
  };
}

export function createDreamGathering(root) {
  const petals = new THREE.InstancedMesh(leafGeometry(), new THREE.MeshLambertMaterial({
    color: 0xffecc1, side: THREE.DoubleSide,
  }), 16);
  petals.frustumCulled = false;
  const pixels = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const distance = Math.hypot(x - 15.5, y - 15.5) / 15.5;
    const offset = (y * 32 + x) * 4;
    pixels.set([255, 210, 139, Math.round(145 * Math.max(0, 1 - distance) ** 2)], offset);
  }
  const texture = new THREE.DataTexture(pixels, 32, 32);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  glow.position.y = .65;
  glow.scale.set(2.75, 1.45, 1);
  root.add(petals, glow);
  const pose = new THREE.Object3D();
  return (amount, time, night = 0, gathering = true) => {
    glow.visible = amount > .01;
    glow.material.opacity = (.48 + .34 * night) * amount;
    petals.visible = gathering && amount > .01;
    if (!petals.visible) return;
    for (let i = 0; i < petals.count; i++) {
      const age = (i * .618 + time / 3) % 1;
      const angle = i * 2.4 + age * 1.7;
      const radius = 2.9 - age * 1.83;
      pose.position.set(Math.cos(angle) * radius, .4 + (1 - age) * 2.6, Math.sin(angle) * radius);
      pose.rotation.set(angle, time * .9, i);
      pose.scale.setScalar(.12 * amount * Math.sin(Math.PI * age));
      pose.updateMatrix();
      petals.setMatrixAt(i, pose.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  };
}
