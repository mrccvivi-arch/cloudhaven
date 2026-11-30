import { createDreamNebula } from "./dream-nebula.js";
import { createWakeBubble } from "./dream-bubble.js";
import { createDreamLife } from "./dream-life.js";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { cloudGeometry, createDreamWeather } from "./petal-dream-weather.js";
import { createPeony } from "./peony.js";
import { DREAM_BLOOMS, DREAM_ENTRY, dreamHeight, dreamStemRadius } from "./petal-dream-layout.js";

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
  // A shallow scalloped envelope joins the separate petal roots. Its tapered edge
  // sits inside the open corolla and leaves the outer petal silhouettes exposed.
  const lining = new THREE.LatheGeometry([
    new THREE.Vector2(0,.17),new THREE.Vector2(.62,.18),new THREE.Vector2(1.22,.25),
    new THREE.Vector2(1.84,.39),new THREE.Vector2(2.48,.60),new THREE.Vector2(2.92,.91),
  ],48);
  lining.deleteAttribute("uv");
  const points=lining.attributes.position, colors=[];
  const inner=new THREE.Color(0xffeed8), outer=new THREE.Color(0xe9d8ef), tint=new THREE.Color();
  for(let i=0;i<points.count;i++){
    const x=points.getX(i), z=points.getZ(i), radius=Math.hypot(x,z);
    const outerLip=smoothstep(radius,.72,2.92);
    const wave=Math.cos(Math.atan2(z,x)*8+.3);
    points.setXYZ(i,x*(1+.07*wave*outerLip),points.getY(i)+(.10*wave+closure*.59)*outerLip,
      z*(1+.07*wave*outerLip));
    tint.copy(inner).lerp(outer,outerLip);
    colors.push(tint.r,tint.g,tint.b);
  }
  lining.computeVertexNormals();
  lining.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  parts.push(lining);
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

function pearlMaterial(color) {
  const material = new THREE.MeshPhongMaterial({
    color, vertexColors:true, side:THREE.DoubleSide, depthWrite:true,
    emissive:0xb095ac, emissiveIntensity:.25, shininess:6, specular:0x272337,
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = "varying vec3 petalLocal;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\npetalLocal=position;");
    shader.fragmentShader = "varying vec3 petalLocal;\n" + shader.fragmentShader.replace("#include <opaque_fragment>", `
      float radius = length(petalLocal.xz);
      float core = 1.0-smoothstep(.62,4.3,radius);
      float pearlRim = pow(1.0-abs(dot(normal,normalize(vViewPosition))),4.2);
      outgoingLight = outgoingLight*.73 + diffuseColor.rgb*(.15+core*.21);
      outgoingLight += vec3(.44,.34,.23)*core*core*.36;
      outgoingLight += vec3(.29,.26,.32)*pearlRim*.10;
      #include <opaque_fragment>
    `);
  };
  return material;
}

function stemGeometry(curve, size) {
  const segments=16, sides=7;
  const geometry=new THREE.TubeGeometry(curve,segments,dreamStemRadius(size),sides,false);
  const pos=geometry.attributes.position, colors=[], center=V(0,0,0);
  for(let i=0;i<=segments;i++){
    const t=i/segments;
    curve.getPointAt(t,center);
    const width=.28+.72*smoothstep(t,0,.34);
    for(let j=0;j<=sides;j++){
      const n=i*(sides+1)+j;
      pos.setXYZ(n,center.x+(pos.getX(n)-center.x)*width,
        center.y+(pos.getY(n)-center.y)*width,center.z+(pos.getZ(n)-center.z)*width);
      colors.push(.64,.68,.87,smoothstep(t,0,.29)*.72);
    }
  }
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,4));
  geometry.computeVertexNormals();
  return geometry;
}

function forest(scene) {
  const blooms=[0,.16,.29].map(bakedPeony);
  const palette=[0xffe7bf,0xffe5eb,0xc4e2ff,0xdfcff4,0xf1bac6].map(pearlMaterial);
  const center = flowerCenter();
  const centerMaterial = new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide,
    emissive:0x726477, emissiveIntensity:.32 });
  const stemMat = new THREE.MeshLambertMaterial({vertexColors:true, transparent:true, depthWrite:false,
    forceSinglePass:true, side:THREE.DoubleSide, emissive:0x302940});
  const leafMat = new THREE.MeshLambertMaterial({color:0xbdb1d9,side:THREE.DoubleSide, transparent:true,
    opacity:.60, depthWrite:false, forceSinglePass:true, emissive:0x4c3e61});
  const leaf=leafGeometry(), plants=[];
  for(const [index,[x,z,height,size,yaw,tint,rooted]] of DREAM_BLOOMS.entries()) {
    const plant=new THREE.Group();
    plant.name=rooted?"Nebula peony":"Rootless peony";
    plant.position.set(x,dreamHeight(x,z),z);
    plant.rotation.y=yaw;
    scene.add(plant);
    const crown=new THREE.Mesh(blooms[index%5===4?2:index%3===0?1:0],palette[(tint+index%3)%palette.length]);
    crown.scale.setScalar(size);
    const heart=new THREE.Mesh(center,centerMaterial);
    heart.scale.set(.64,.33,.64);
    crown.add(heart);
    plant.add(crown);
    let tilt=.30+index%3*.15;
    if(rooted){
      const curve=new THREE.CubicBezierCurve3(V(0,-.34,0),
        V(-1.22*size,height*.34,.84*size), V(.89*size,height*.70,-.93*size),
        V((.99+.30*Math.sin(index))*size,height,.47*size));
      plant.add(new THREE.Mesh(stemGeometry(curve,size),stemMat));
      crown.position.copy(curve.getPoint(1));
      for(let i=0;i<2;i++){
        const blade=new THREE.Mesh(leaf,leafMat);
        blade.position.copy(curve.getPoint(.40+i*.28));
        blade.rotation.set(.14,i*3.65+.95,.24-i*.2);
        blade.scale.setScalar(1.25+size*.81);
        plant.add(blade);
      }
      tilt=-tilt*.62;
    }else{
      // Raise broad sideways crowns above the movement space; smaller flowers can drift close to eye level.
      tilt=index%7===3?2.68:index%4===2?1.31:tilt;
      const sideClearance=Math.abs(Math.sin(tilt)) * size * 4.8;
      const nearby=size<1.3 ? 3.8+index%3*.46 : height*.81;
      crown.position.set(0,Math.max(nearby,sideClearance+2.9),0);
    }
    crown.rotation.set(.19*Math.sin(index*1.1),index*.64,tilt);
    plants.push({plant,crown,rooted,tilt,y:crown.position.y,phase:index*2.399,
      rate:.29+index%6*.056,yaw:crown.rotation.y});
  }
  for(const [i,[x,z]] of [[37,20],[51,21]].entries()){
    const crown=new THREE.Mesh(blooms[i],palette[i]);
    crown.name="Small floating peony";
    crown.position.set(x,dreamHeight(x,z)+2.75+i*.60,z);
    crown.scale.setScalar(.32-i*.05);
    const heart=new THREE.Mesh(center,centerMaterial);
    heart.scale.set(.64,.33,.64);
    crown.add(heart);
    scene.add(crown);
    plants.push({plant:crown,crown,rooted:false,tilt:.48+i*.31,y:crown.position.y,
      phase:2.4+i,rate:.44+i*.09,yaw:i*1.83,small:true,x,z});
  }
  const passes=Array.from({length:3},(_,i)=>{
    const crown=new THREE.Mesh(blooms[i],palette[(i+2)%palette.length]);
    crown.name="Low drifting peony";
    const heart=new THREE.Mesh(center,centerMaterial);
    heart.scale.set(.64,.33,.64);
    crown.add(heart);
    crown.visible=false;
    scene.add(crown);
    return {crown,x:0,z:0,angle:0,cycle:-1};
  });
  return {plants,passes};
}

function floatFlowers(plants,time) {
  for(const {plant,crown,rooted,tilt,y,phase,rate,yaw,small,x,z} of plants){
    const cycle=time*rate+phase;
    if(rooted){
      plant.rotation.x=Math.sin(cycle)*.024;
      plant.rotation.z=Math.cos(cycle*.76)*.029;
    }else{
      crown.position.x=(small?x:0)+Math.sin(cycle*.71)*.69;
      crown.position.z=(small?z:0)+Math.cos(cycle*.62)*.60;
      crown.position.y=y+Math.sin(cycle)*.48;
      crown.rotation.z=tilt+.075*Math.sin(cycle*.79);
      crown.rotation.y=yaw+.24*Math.sin(cycle*.67);
    }
  }
}

function passFlowers(passes,time,player,camera) {
  const phaseLength=27;
  for(const [i,pass] of passes.entries()){
    const clock=time+i*7;
    const cycle=Math.floor(clock/phaseLength), u=clock/phaseLength-cycle;
    if(pass.cycle!==cycle){
      pass.cycle=cycle;
      pass.x=player.x;
      pass.z=player.z;
      camera.getWorldDirection(pass.crown.position);
      pass.angle=Math.atan2(pass.crown.position.x,pass.crown.position.z);
    }
    const side=(i===1?-1:1)*(cycle%2?-1:1);
    const across=side*(3.2+u*10.5);
    const forward=6.2+Math.sin(Math.PI*u)*2.8;
    const x=pass.x+Math.sin(pass.angle)*forward+Math.cos(pass.angle)*across;
    const z=pass.z+Math.cos(pass.angle)*forward-Math.sin(pass.angle)*across;
    const crown=pass.crown;
    crown.position.set(x,dreamHeight(x,z)+1.65+i*.49+Math.sin(clock*.37)*.28,z);
    crown.rotation.set(.36*Math.sin(clock*.13),pass.angle+clock*.14,side*(.71+.13*Math.sin(clock*.31)));
    const amount=smoothstep(u,0,.13)*(1-smoothstep(u,.77,1));
    crown.scale.setScalar((.33+i*.082)*amount);
    crown.visible=amount>.01 && Math.hypot(x-player.x,z-player.z)>3.25;
  }
}

function driftingPetals(scene,reduced,plants) {
  const outline=new THREE.Shape();
  outline.moveTo(0,-.63);outline.bezierCurveTo(-.8,.02,-.72,.67,0,.48);
  outline.bezierCurveTo(.68,.72,.77,.04,0,-.63);
  const geometry=new THREE.ShapeGeometry(outline,4);
  const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++)p.setZ(i,.28*(p.getX(i)**2+p.getY(i)**2));
  geometry.computeVertexNormals();
  const material=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,transparent:true,opacity:.69,depthWrite:false,emissive:0xe295ae,emissiveIntensity:.26});
  const count=reduced?6:9;
  const leaves=new THREE.InstancedMesh(geometry,material,count);
  leaves.frustumCulled=false;
  leaves.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dot=new THREE.Object3D();
  const point=V(0,0,0);
  const colors=[0xf6d9f1,0xffe9ea,0xdac4ec,0xe0e9ff];
  for(let i=0;i<count;i++)leaves.setColorAt(i,new THREE.Color(colors[i%4]));
  const sparks=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),
    new THREE.MeshBasicMaterial({color:0xffecfa,transparent:true,opacity:.58,depthWrite:false}),count);
  sparks.frustumCulled=false;
  scene.add(leaves,sparks);
  return time=>{
    for(let i=0;i<count;i++){
      const phase=(time/(15+i%7)+i*.618)%1;
      const {crown}=plants[(i*5+Math.floor(time/(15+i%7)))%plants.length];
      point.set(Math.sin(i*2.399)*2.25,.62,Math.cos(i*2.399)*2.25);
      crown.localToWorld(point);
      dot.position.set(point.x+phase*(3.2+i%4),point.y-1.4*phase+Math.sin(phase*TAU)*.4,
        point.z+Math.cos(i*2.4)*phase*5.1);
      dot.rotation.set(time*.54+i,Math.cos(time*.42+i)*.66,time*.32+i);
      const scale=.18+i%4*.062;
      dot.scale.setScalar(scale*smoothstep(phase,0,.08)*(1-smoothstep(phase,.76,1)));
      dot.updateMatrix();
      leaves.setMatrixAt(i,dot.matrix);
    }
    leaves.instanceMatrix.needsUpdate=sparks.instanceMatrix.needsUpdate=true;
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
  const {plants,passes} = forest(scene), petals = driftingPetals(scene,reduced,plants);
  const weatherEnabled = false;
  const weather = weatherEnabled ? createDreamWeather(scene, reduced, cloudGeometry()) : undefined;
  const life = createDreamLife(scene, reduced, onFishComplete);
  const wakeBubble = createWakeBubble(scene);
  let clock=0, nextPetals=0;
  return { scene, wakeBubble, waterTransition: life.waterTransition,
    reset() {
      clock = nextPetals = 0;
      wakeBubble.update(0, false);
      for(const pass of passes){pass.cycle=-1;pass.crown.visible=false;}
      floatFlowers(plants,0);
      petals(0);
      weather?.reset();
      life.reset();
      nebula.reset();
      nebula.update(0,0,DREAM_ENTRY,false);
    },
    stopEffects() {
      nebula.stop();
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
        if(camera && sceneTime>0)passFlowers(passes,clock,player,camera);
      }
      floatFlowers(plants,clock);
      if(clock>=nextPetals){petals(clock);nextPetals=clock+.047;}
    },
  };
}
