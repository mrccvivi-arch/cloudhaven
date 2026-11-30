import { createDreamNebula } from "./dream-nebula.js";
import { createWakeBubble } from "./dream-bubble.js";
import { createDreamLife } from "./dream-life.js";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { cloudGeometry, createDreamWeather } from "./petal-dream-weather.js";
import { createPeony } from "./peony.js";
import { DREAM_BLOOMS, DREAM_ENTRY, dreamHeight } from "./petal-dream-layout.js";

const V = (x,y,z) => new THREE.Vector3(x,y,z);
const { smoothstep } = THREE.MathUtils;
const TAU = Math.PI*2;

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
    color,vertexColors:true,side:THREE.DoubleSide,emissive:0xa273a0,emissiveIntensity:.25, shininess: 9, specular: 0x766586,
  }));
  const center = flowerCenter();
  const centerMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const stemMat=new THREE.MeshLambertMaterial({color:0x7a7884, emissive:0x1c1935});
  const leafMats=[0x727388,0x888097].map(color=>new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide}));
  const leaf=leafGeometry(), plants=[];
  for(const [index,[x,z,height,size,yaw,tint]] of DREAM_BLOOMS.entries()) {
    const plant = new THREE.Group();
    plant.position.set(x,dreamHeight(x,z),z);
    plant.rotation.y=yaw;
    scene.add(plant);
    const curve = new THREE.CubicBezierCurve3(V(0,-.34,0),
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

export function createPetalDream(reduced, onFishComplete) {
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x03030a);
  scene.fog=new THREE.Fog(0x101026,44,139);
  const ambient = new THREE.HemisphereLight(0xe9efff,0x7960a4,1.38);
  scene.add(ambient);
  const key=new THREE.DirectionalLight(0xffead8,1.68);
  key.position.set(-24,35,13);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x88bcff,.38);
  rim.position.set(18, 8, -24);
  scene.add(rim);
  const nebula = createDreamNebula(scene,reduced);
  const plants = forest(scene), petals = driftingPetals(scene,reduced);
  const weatherEnabled = false;
  const weather = weatherEnabled ? createDreamWeather(scene, reduced, cloudGeometry()) : undefined;
  const life = createDreamLife(scene, reduced, onFishComplete);
  const wakeBubble = createWakeBubble(scene);
  let clock=0, nextPetals=0;
  return { scene, wakeBubble, waterTransition: life.waterTransition,
    reset() {
      clock = nextPetals = 0;
      wakeBubble.update(0, false);
      petals(0);
      weather?.reset();
      life.reset();
      nebula.reset();
      nebula.update(0,0,DREAM_ENTRY,false);
    },
    stopEffects() {
      nebula.reset();
      wakeBubble.update(0,false);
      weather?.stop();
      life.stop();
    },
    update(dt, player, sceneTime, camera, showWakeBubble = true){
      clock+=dt;
      wakeBubble.update(clock,showWakeBubble);
      if (player) {
        weather?.update(sceneTime, player);
        life.update(Math.min(.10, sceneTime || 0), player, camera);
        nebula.update(clock,dt,player,sceneTime>0);
      }
      for(const [i,plant] of plants.entries()){
        plant.rotation.x=Math.sin(clock*.61+i*2.1)*.023;
        plant.rotation.z=Math.cos(clock*.51+i*1.8)*.019;
      }
      if(clock>=nextPetals){petals(clock);nextPetals=clock+.047;}
    },
  };
}
