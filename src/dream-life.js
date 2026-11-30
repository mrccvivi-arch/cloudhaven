import * as T from "three";
import { DREAM_ENTRY, dreamHeight, dreamWalkable } from "./petal-dream-layout.js";
import { createGoldfishSchool, createPearlSnail, createSkyButterfly } from "./dream-life-models.js";

const { clamp, lerp, smoothstep } = T.MathUtils;
const TAU = 2*Math.PI;
const ease = value => smoothstep(value,0,1);

function strip(rows, columns, material, name) {
  const geometry = new T.BufferGeometry(), index = [];
  for(let i=0;i<rows;i++) for(let j=0;j<columns;j++){
    const p=i*(columns+1)+j, q=p+columns+1;
    index.push(p,q,p+1,p+1,q,q+1);
  }
  geometry.setIndex(index);
  const position=new T.BufferAttribute(new Float32Array((rows+1)*(columns+1)*3),3).setUsage(T.DynamicDrawUsage);
  const color=new T.BufferAttribute(new Float32Array((rows+1)*(columns+1)*4),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position",position);
  geometry.setAttribute("color",color);
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  mesh.name=name;
  return {mesh,position,color,commit(){position.needsUpdate=color.needsUpdate=true;}};
}

const sheen = new T.MeshBasicMaterial({
  vertexColors:true, transparent:true, side:T.DoubleSide, depthWrite:false, forceSinglePass:true,
});
const water = new T.Color(0x8ee8ff), foam = new T.Color(0xe7ffff), violet = new T.Color(0xe5c9ff);
const pearl = new T.Color(0xfff2e6), aqua = new T.Color(0xb3f5f4);
const sight = new T.Vector3();

function heading(camera) {
  camera.getWorldDirection(sight);
  return Math.atan2(sight.x,sight.z);
}

function nearby(player, yaw, distance, lateral, out) {
  for (const scale of [1,.65,.34]) {
    const x=player.x+(Math.sin(yaw)*distance+Math.cos(yaw)*lateral)*scale;
    const z=player.z+(Math.cos(yaw)*distance-Math.sin(yaw)*lateral)*scale;
    if(dreamWalkable(x,z))return out.set(x,dreamHeight(x,z),z);
  }
  return out.set(player.x,dreamHeight(player.x,player.z),player.z);
}

function createRiver(root) {
  const rows=54, columns=8;
  const ribbon=strip(rows,columns,sheen,"Silk wind ribbon");
  root.add(ribbon.mesh);
  const point=new T.Vector3(), ahead=new T.Vector3(), tint=new T.Color();
  return (sample,time,visibility)=>{
    for(let i=0;i<=rows;i++){
      const u=i/rows;
      const offset=(u-.5)*10;
      sample(offset,point);
      sample(offset+.06,ahead);
      const tangent=Math.atan2(ahead.x-point.x,ahead.z-point.z);
      const width=(.64+.24*Math.sin(time*.66-u*10)+.16*Math.sin(u*21))*Math.sin(Math.PI*u)**.55;
      for(let j=0;j<=columns;j++){
        const v=j/columns*2-1, edge=Math.abs(v);
        const bank=.50+Math.sin(offset*.8 + time*.7)*.52;
        const index=i*(columns+1)+j;
        ribbon.position.setXYZ(index,point.x+Math.cos(tangent)*width*v,
          point.y-.10+Math.sin(bank)*width*v+Math.sin(v*Math.PI)*.11,
          point.z-Math.sin(tangent)*width*v);
        const glint=Math.max(0,Math.sin(u*64-time*3.8+v*4))**6;
        tint.copy(water).lerp(foam,.18+glint*.58).lerp(violet,edge*.59);
        const alpha=(.15*(1-edge*.65)+glint*.19+Math.max(0,edge-.63)*.32) *
          visibility * Math.sin(Math.PI*u)**.6;
        ribbon.color.setXYZW(index,tint.r,tint.g,tint.b,alpha);
      }
    }
    ribbon.commit();
  };
}

function createTrail(root) {
  const size=48;
  const trail=strip(size-1,2,sheen,"Silver snail trail");
  root.add(trail.mesh);
  const marks=Array.from({length:size},()=>({x:0,z:0,time:-Infinity}));
  let cursor=0, last=0;
  return {
    reset(){ last=0;cursor=0;for(const m of marks)m.time=-Infinity;trail.mesh.visible=false; },
    update(point,now,moving){
      if(moving && now-last>.135){
        Object.assign(marks[cursor],{x:point.x,z:point.z,time:now});
        cursor=(cursor+1)%size;
        last=now;
      }
      trail.mesh.visible=true;
      for(let i=0;i<size;i++){
        const m=marks[(cursor+i)%size], next=marks[(cursor+Math.min(i+1,size-1))%size];
        const a=Math.atan2(next.x-m.x,next.z-m.z);
        const opacity=.44*(1-smoothstep(now-m.time,.05,5.6));
        for(let j=0;j<3;j++){
          const index=i*3+j, side=(j-1)*.18;
          const x=m.x+Math.cos(a)*side,z=m.z-Math.sin(a)*side;
          trail.position.setXYZ(index,x,dreamHeight(x,z)+.06,z);
          trail.color.setXYZW(index,pearl.r,aqua.g,aqua.b,opacity*(j===1?1:0));
        }
      }
      trail.commit();
    },
  };
}

function motes(root,reduced) {
  const count=reduced?15:24;
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({
    transparent:true,opacity:.63,depthWrite:false,
  }),count);
  mesh.frustumCulled=false;
  root.add(mesh);
  const pose=new T.Object3D(), point=new T.Vector3(), tint=new T.Color();
  return (fishPath,fishTime,butterfly,lift)=>{
    let n=0;
    const put=(size,i)=>{
      pose.position.copy(point);
      pose.rotation.set(i,fishTime+i,i*.7);
      pose.scale.set(size,size*1.45,size);
      pose.updateMatrix();
      mesh.setMatrixAt(n,pose.matrix);
      mesh.setColorAt(n++,tint);
    };
    if(fishPath)for(let i=0;i<count-6;i++){
      const age=(fishTime*.39+i*.618)%1;
      fishPath(-5+10*i/(count-6),point);
      point.x+=Math.sin(i*2.4)*(.48+age*.74);
      point.z+=Math.cos(i*2.4)*(.48+age*.74);
      point.y+=.75*age;
      tint.copy(aqua).lerp(violet,i%3*.33);
      put(Math.sin(age*Math.PI)*(.035+i%4*.018),i);
    }
    if(lift>0&&lift<=1)for(let i=0;i<6;i++){
      const angle=i*2.399;
      point.copy(butterfly).y+=.6+1.1*lift;
      point.x+=Math.sin(angle)*lift*2.8;
      point.z+=Math.cos(angle)*lift*2.8;
      tint.copy(i%2?pearl:violet);
      put((1-lift)*.14,i);
    }
    mesh.count=n;
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  };
}

export function createDreamLife(scene,reduced,onFishComplete=()=>{},random=Math.random){
  const root=new T.Group();
  root.name="Dream life";
  scene.add(root);
  const {root:school,fish}=createGoldfishSchool(reduced?6:8);
  const snail=createPearlSnail(), butterfly=createSkyButterfly();
  root.add(school,snail.root,butterfly.root);
  const drawRiver=createRiver(school), trail=createTrail(root), drawMotes=motes(root,reduced);
  const haloGeometry=new T.PlaneGeometry(6,6,6,6).rotateX(-Math.PI/2);
  const haloPosition=haloGeometry.attributes.position;
  const halo=new T.Mesh(haloGeometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{amount:{value:0}},
    vertexShader:`varying vec2 falloff; void main(){falloff=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 falloff; uniform float amount;
      void main(){float light=1.-smoothstep(.05,.5,length(falloff));gl_FragColor=vec4(.63,.78,1.,light*light*amount);}`,
  }));
  halo.frustumCulled=false;
  halo.name="Butterfly light on grass";
  root.add(halo);
  const fishCenter=new T.Vector3(), fishGoal=new T.Vector3(), p=new T.Vector3(), q=new T.Vector3();
  const snailGoal=new T.Vector3(), snailTail=new T.Vector3();
  const perch=new T.Vector3(), launch=new T.Vector3();
  const waterTransition={phase:"idle", completedAt:null};
  let now, fishStart, nextFish, fishLength, fishHeading, fishAge, snailReady, snailPause, snailTurn, nextButterfly,
    butterflyStart, butterflyRest, flightHeading, wingSide;
  const between=(a,b)=>lerp(a,b,random());

  function fishPath(offset,out){
    const t=clamp((fishAge+offset*.48)/fishLength,0,1);
    const near=ease(t/.31)*(1-ease((t-.72)/.28));
    const theta=fishHeading+lerp(-1.38,3.88,ease(t));
    const radius=lerp(23,4.2,near)+offset*.26;
    const x=fishCenter.x+Math.sin(theta)*radius;
    const z=fishCenter.z+Math.cos(theta)*radius;
    const y=dreamHeight(x,z)+lerp(7.8,1.84,near)+.43*Math.sin(t*TAU*2+offset*.56);
    return out.set(x,y,z);
  }

  function updateFish(dt,player,camera){
    if(!school.visible && now>=nextFish){
      fishStart=now;fishLength=between(22,28);fishHeading=heading(camera);
      fishCenter.set(player.x,0,player.z);school.visible=true;
      waterTransition.phase="cruising";
    }
    if(!school.visible)return;
    fishAge=now-fishStart;
    if(fishAge>=fishLength){
      school.visible=false;nextFish=now+between(45,75);
      waterTransition.phase="available";waterTransition.completedAt=now;
      onFishComplete({ ...waterTransition });
      return;
    }
    fishGoal.set(player.x,0,player.z);
    p.copy(fishGoal).sub(fishCenter);
    if(p.lengthSq()>1)fishCenter.addScaledVector(p,Math.min(.48*dt,dt*4/p.length()));
    const visibility=ease(fishAge/2.3)*(1-ease((fishAge-fishLength+2.8)/2.8));
    for(const [i,f] of fish.entries()){
      const delay=4.5-i*1.22;
      fishPath(delay,p);fishPath(delay+.3,q);
      const drift=Math.sin(now*.94+i*1.42)*(.33+i%3*.32);
      f.group.position.copy(p);
      const angle=Math.atan2(q.x-p.x,q.z-p.z);
      f.group.position.x+=Math.cos(angle)*drift;
      f.group.position.z-=Math.sin(angle)*drift;
      f.group.position.y+=.41*Math.sin(i*2.45+now*.8);
      f.group.rotation.set(-.12*Math.sin(now+i),angle,.12*Math.sin(now*1.5+i));
      f.group.scale.setScalar((.66+i%5*.077)*Math.max(.0001,visibility));
      f.tail.rotation.y=.48*Math.sin(now*5+i);
      f.tail.rotation.z=.17*Math.cos(now*4.2+i);
      f.dorsal.rotation.y=.23*Math.cos(now*4+i);
      f.chest.rotation.z=.20*Math.sin(now*5.3+i);
    }
    drawRiver(fishPath,now,visibility);
  }

  function updateSnail(dt,player,camera){
    const animal=snail.root;
    if(!snailReady && now>=7){
      const yaw=heading(camera);
      nearby(player,yaw,13,-14,animal.position);
      nearby(player,yaw,7,9,snailGoal);
      animal.rotation.y=Math.atan2(snailGoal.x-animal.position.x,snailGoal.z-animal.position.z);
      snailReady=true;animal.visible=true;snailTurn=now+between(15,24);
    }
    if(!snailReady)return;
    p.copy(snailGoal).sub(animal.position).setY(0);
    if(now>=snailTurn || p.length()<.7){
      if(now>=snailPause && (p.length()<.7 || random()<.55)) snailPause=now+between(2.5,4.4);
      const forward=heading(camera);
      const side=random()<.5?-1:1;
      nearby(player,forward,between(5,13),side*between(6,14),snailGoal);
      snailTurn=now+between(19,28);
      p.copy(snailGoal).sub(animal.position).setY(0);
    }
    const move=now>=snailPause;
    if(move && p.lengthSq()>.03){
      const a=Math.atan2(p.x,p.z);
      const diff=a-animal.rotation.y;
      animal.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(1,dt*1.65);
      const distance=Math.min(p.length(),dt*.84);
      animal.position.x+=Math.sin(animal.rotation.y)*distance;
      animal.position.z+=Math.cos(animal.rotation.y)*distance;
    }
    animal.position.y=dreamHeight(animal.position.x,animal.position.z);
    snail.body.scale.set(1,.99+.05*Math.sin(now*2.4),1+.047*Math.sin(now*2.4));
    for(const [i,a] of snail.antennae.entries()){
      a.rotation.z=.14*Math.sin(now*1.4+i);
      a.scale.y=move?1:1.14+.11*Math.sin(now*2);
    }
    snailTail.set(animal.position.x-Math.sin(animal.rotation.y)*2.7,0,animal.position.z-Math.cos(animal.rotation.y)*2.7);
    trail.update(snailTail,now,move);
  }

  function updateButterfly(player,camera){
    const animal=butterfly.root;
    if(!animal.visible && now>=nextButterfly){
      butterflyStart=now;butterflyRest=between(5,10);flightHeading=heading(camera);
      wingSide=random()<.5?-1:1;
      nearby(player,flightHeading,7,4.2*wingSide,perch);
      nearby(player,flightHeading,22,-16*wingSide,launch);
      animal.visible=true;
    }
    if(!animal.visible){halo.visible=false;return 0;}
    const t=now-butterflyStart, departure=t-10-butterflyRest;
    if(departure>=7){
      animal.visible=halo.visible=false;nextButterfly=now+between(26,46);return 0;
    }
    if(t<10){
      const u=ease(t/10);
      animal.position.lerpVectors(launch,perch,u);
      animal.position.x+=Math.cos(flightHeading)*wingSide*Math.sin(Math.PI*u)*3.7;
      animal.position.z-=Math.sin(flightHeading)*wingSide*Math.sin(Math.PI*u)*3.7;
      animal.position.y=dreamHeight(animal.position.x,animal.position.z)+lerp(6.7,.73,u)+Math.sin(t*.96)*.66*(1-u);
      animal.rotation.y=flightHeading+.80*wingSide*(1-u)+2.1*u;
    }else{
      const u=clamp(departure/7,0,1);
      animal.position.copy(perch);
      animal.position.x+=Math.sin(flightHeading+.68*wingSide)*u*16;
      animal.position.z+=Math.cos(flightHeading+.68*wingSide)*u*16;
      animal.position.y=dreamHeight(animal.position.x,animal.position.z)+.73+6.7*ease(u);
      animal.rotation.y=flightHeading+2.1*(1-u);
    }
    const resting=t>=10 && departure<=0;
    const landing=ease((t-8.0)/2)*(1-ease(departure/.9));
    const angle=lerp(.30+.82*Math.sin(t*4.6),.76+.19*Math.sin(t*2.05),landing);
    halo.position.set(animal.position.x,0,animal.position.z);
    halo.visible=true;
    halo.material.uniforms.amount.value=(resting?.19:.14)*(.78+.22*Math.cos(angle*2)) *
      (1-smoothstep(animal.position.y-dreamHeight(animal.position.x,animal.position.z),1.3,5.7));
    for(let i=0;i<haloPosition.count;i++){
      haloPosition.setY(i,dreamHeight(halo.position.x+haloPosition.getX(i),halo.position.z+haloPosition.getZ(i))+.07);
    }
    haloPosition.needsUpdate=true;
    butterfly.left.rotation.z=-angle;butterfly.right.rotation.z=angle;
    animal.rotation.x=.11*Math.sin(t*.88)*(resting?.07:1);
    animal.rotation.z=.1*Math.sin(t*1.53)*(resting?.05:1);
    animal.scale.setScalar(Math.max(.001,ease(t/1.4)*(1-ease((departure-5.5)/1.5))));
    return Math.max(0,departure/1.8);
  }

  function stop(){
    root.visible=school.visible=snail.root.visible=butterfly.root.visible=halo.visible=false;
    trail.reset();
    drawMotes(null,0,butterfly.root.position,0);
    waterTransition.phase="idle";waterTransition.completedAt=null;
  }

  stop();
  return {
    waterTransition,
    stop,
    reset(){
      stop();
      now=0;nextFish=between(10,20);snailReady=false;snailPause=0;nextButterfly=between(14,23);
      root.visible=true;
    },
    update(dt,player=DREAM_ENTRY,camera){
      if(!root.visible||dt<=0||!camera)return;
      now+=dt;
      updateFish(dt,player,camera);
      updateSnail(dt,player,camera);
      const lift=updateButterfly(player,camera);
      drawMotes(school.visible?fishPath:null,now,butterfly.root.position,lift);
    },
  };
}
