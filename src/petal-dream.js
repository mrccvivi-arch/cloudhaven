import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createPeony } from "./peony.js";
import { DREAM_BLOOMS, DREAM_ENTRY, dreamDistance, dreamHeight } from "./petal-dream-layout.js";

const V = (x,y,z) => new THREE.Vector3(x,y,z);
const { smoothstep } = THREE.MathUtils;
const TAU = Math.PI*2;

function meadow(scene) {
  const geometry = new THREE.PlaneGeometry(152,152,76,76).rotateX(-Math.PI/2);
  const p = geometry.attributes.position, colors = [];
  const green = new THREE.Color(0xa2c683), sunlit = new THREE.Color(0xc9d995), shade = new THREE.Color(0x83b786);
  const color = new THREE.Color();
  for (let i=0;i<p.count;i++) {
    const x = p.getX(i), z = p.getZ(i), dist = dreamDistance(x,z);
    p.setY(i,dreamHeight(x,z));
    const loop = Math.abs(Math.hypot(x/28,(z+3)/26)-1);
    const path = 1-smoothstep(loop,.025,.16);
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
    for(let i=0;i<p.count;i++) {
      o.getVertexPosition(i,point).applyMatrix4(o.matrixWorld);
      p.setXYZ(i,point.x,point.y,point.z);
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
  for(let i=0;i<=9;i++) {
    const t=i/9;
    const fan=.46*Math.sin(t*Math.PI)**.8;
    for(let j=0;j<3;j++) {
      const edge=j-1;
      points.push(t, (.33*Math.sin(t*Math.PI*.96)) - .16*t*t - Math.abs(edge)*fan*.20, edge*fan);
    }
    if(i)for(let n=0;n<2;n++){
      const a=i*3+n,b=a-3;
      index.push(b,a,b+1,b+1,a,a+1);
    }
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
  mesh.setIndex(index);mesh.computeVertexNormals();
  return mesh;
}

function forest(scene) {
  const blooms=[0,.35,.62].map(bakedPeony);
  const palette=[0xffdce6,0xfff2df,0xf3b2c3,0xe99bb0].map(color=>new THREE.MeshLambertMaterial({
    color,vertexColors:true,side:THREE.DoubleSide,emissive:0x834a60,emissiveIntensity:.12,
  }));
  const stemMat=new THREE.MeshLambertMaterial({color:0x548457});
  const leafMats=[0x68965f,0x85a968].map(color=>new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide}));
  const leaf=leafGeometry(), plants=[];
  for(const [index,[x,z,height,size,yaw,tint]] of DREAM_BLOOMS.entries()) {
    const plant = new THREE.Group();
    plant.position.set(x,dreamHeight(x,z),z);
    plant.rotation.y=yaw;
    scene.add(plant);
    const curve = new THREE.QuadraticBezierCurve3(V(0,-.14,0),V(.17*size,height*.72,-.15*size),V(1.2*size,height,.39*size));
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve,9,.14+size*.115,6,false),stemMat);
    plant.add(stem);
    const crown = new THREE.Mesh(blooms[index%7===4?2:index%4===0?1:0],palette[tint]);
    crown.position.copy(curve.getPoint(1));
    crown.scale.setScalar(size);
    crown.rotation.set((index%4-1.5)*.20, .42*index, index%6===2 ? -.59 : -.25-(index%3)*.14);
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
  return plants;
}

function clouds(scene) {
  const shape=new THREE.SphereGeometry(1,9,5);
  const material=new THREE.MeshBasicMaterial({color:0xfff7ec,fog:false});
  const layers=[];
  for(let i=0;i<7;i++){
    const cloud=new THREE.Group();
    cloud.position.set(-70+i*22,29+i%3*3,-90+i%2*14);
    for(let j=0;j<4;j++){
      const puff=new THREE.Mesh(shape,material);
      puff.position.set(j*3.1,Math.sin(j*2.1+i)*.9,j%2);
      puff.scale.set(5.9-i%2,1.9+j%2,2.8);
      cloud.add(puff);
    }
    scene.add(cloud);layers.push(cloud);
  }
  return layers;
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
    dot.scale.setScalar(.27+(i%5)*.1);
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
      dot.scale.setScalar((.42+i%5*.3)*(i%7===0?1.47:1)*smoothstep(phase,0,.10)*(1-smoothstep(phase,.80,1)));
      dot.updateMatrix();leaves.setMatrixAt(i,dot.matrix);
    }
    leaves.instanceMatrix.needsUpdate=true;
  };
}

export function createPetalDream(reduced) {
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x9dd3eb);
  scene.fog=new THREE.Fog(0xc5e2ed,35,100);
  scene.add(new THREE.HemisphereLight(0xfff9ee,0xacbc9e,2.15));
  const key=new THREE.DirectionalLight(0xffe9cb,2.10);
  key.position.set(-24,35,13);
  scene.add(key);
  meadow(scene);
  const plants=forest(scene), sky=clouds(scene), petals=driftingPetals(scene,reduced);
  const flower=createPeony();
  const height=dreamHeight(DREAM_ENTRY.x,DREAM_ENTRY.z);
  flower.root.position.set(DREAM_ENTRY.x,height-.10,DREAM_ENTRY.z);
  flower.setPose(1,0,0);
  scene.add(flower.root);
  let clock=0, nextPetals=0;
  return { scene, flower,
    reset(){clock=nextPetals=0;flower.setPose(1,0,0);petals(0);},
    update(dt){
      clock+=dt;
      for(const [i,plant] of plants.entries()){
        plant.rotation.x=Math.sin(clock*.61+i*2.1)*.023;
        plant.rotation.z=Math.cos(clock*.51+i*1.8)*.019;
      }
      for(const [i,cloud] of sky.entries())cloud.position.x=-70+i*22+9*Math.sin(clock*.03+i*.81);
      if(clock>=nextPetals){petals(clock);nextPetals=clock+.047;}
    },
  };
}

export function createDreamGathering(root) {
  const petals = new THREE.InstancedMesh(leafGeometry(), new THREE.MeshLambertMaterial({
    color: 0xf5c4d2, side: THREE.DoubleSide,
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
  return (amount, time) => {
    glow.visible = amount > .01;
    glow.material.opacity = .62 * amount;
    petals.visible = amount > .01;
    if (!petals.visible) return;
    for (let i = 0; i < petals.count; i++) {
      const age = (i * .618 + time / 3) % 1;
      const angle = i * 2.4 + age * 1.7;
      const radius = 5.8 - age * 4.8;
      pose.position.set(Math.cos(angle) * radius, .4 + (1 - age) * 2.6, Math.sin(angle) * radius);
      pose.rotation.set(angle, time * .9, i);
      pose.scale.setScalar(.28 * amount * Math.sin(Math.PI * age));
      pose.updateMatrix();
      petals.setMatrixAt(i, pose.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  };
}
