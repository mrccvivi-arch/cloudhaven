import * as THREE from "three";
import { smallRoseGeometry } from "../previews/forgotten-space/plantings.js";
import { growth } from "../previews/forgotten-tree/variants.js";

const smooth = THREE.MathUtils.smoothstep;
const box = new THREE.BoxGeometry();
function mesh(parent, geometry, material, x, y, z) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x,y,z);
  parent.add(object);
  return object;
}
function block(parent, material, x,y,z,w,h,d) {
  const object=mesh(parent,box,material,x,y,z);
  object.scale.set(w,h,d);
  return object;
}
function rose(parent, parts) {
  const group=new THREE.Group();
  for(const part of parts)mesh(group,smallRoseGeometry(part.geometry),part.material,0,0,0);
  parent.add(group);
  return group;
}

export function createForgottenChoices(world, tree, assets, crown, stone, releasePetal) {
  const root=new THREE.Group();
  root.name="被遗忘的墓园";
  world.add(root);
  const canopy=tree.children.find(part=>part.isInstancedMesh);
  canopy.visible=false;
  const matrix=new THREE.Matrix4(), point=new THREE.Vector3();
  const wood=tree.children[0];
  const vertices=wood.geometry.attributes.position;
  const vertex=new THREE.Vector3();
  const sockets=[];
  for(let i=0;i<canopy.count;i++){
    canopy.getMatrixAt((i*151)%canopy.count,matrix);
    point.setFromMatrixPosition(matrix);
    if(growth(point)<.9 || point.y<5 || sockets.some(other=>other.distanceToSquared(point)<1.85**2))continue;
    const attached=point.clone();
    let nearest=Infinity;
    for(let j=0;j<vertices.count;j++){
      vertex.fromBufferAttribute(vertices,j);
      const distance=point.distanceToSquared(vertex);
      if(distance<nearest){nearest=distance;attached.copy(vertex);}
    }
    if(growth(attached)<.55 || sockets.some(other=>other.distanceToSquared(attached)<1.75**2))continue;
    sockets.push(attached);
    if(sockets.length===44)break;
  }
  canopy.removeFromParent();
  const budPart=assets.r4Bud[1];
  budPart.geometry.computeBoundingBox();
  const blossoms=sockets.map((socket,i)=>{
    const ivory=i%4===0;
    const part=(ivory?assets.r4Ivory:assets.r4)[1];
    part.geometry.computeBoundingBox();
    const bottom=part.geometry.boundingBox.min.y;
    const pivot=new THREE.Group();
    pivot.name="因果树花朵";
    pivot.position.copy(socket);
    pivot.rotation.set(.38*Math.sin(i),i*2.4,.42*Math.cos(i*.7));
    tree.add(pivot);
    const flower=mesh(pivot,smallRoseGeometry(part.geometry),part.material,0,-bottom,0);
    const bud=mesh(pivot,smallRoseGeometry(budPart.geometry),budPart.material,0,-budPart.geometry.boundingBox.min.y,0);
    return {pivot,flower,bud,size:1.65+1.12*Math.sin(i*1.71)**2,delay:2.9+(socket.y-5)*.37+(i%7)*.24,ivory};
  });

  const gold=new THREE.MeshStandardMaterial({color:0x735835,metalness:.38,roughness:.72});
  const silver=new THREE.MeshStandardMaterial({color:0xc9ced4,metalness:.36,roughness:.37});
  const crackPaint=new THREE.MeshBasicMaterial({color:0xd5a05a,transparent:true,opacity:.55});
  const fracture=new THREE.MeshBasicMaterial({color:0x24201b});
  const crack=[];
  const cast=new THREE.Raycaster();
  wood.updateWorldMatrix(true,false);
  const toward=new THREE.Vector3(0,0,-1);
  const trace=[[.16,.37],[.37,1.12],[.17,1.85],[-.12,2.43],[.11,3.31],[.22,4.46],[-.13,5.45]].map(([x,y])=>{
    cast.set(tree.localToWorld(new THREE.Vector3(x,y,9)),toward);
    const hit=cast.intersectObject(wood)[0];
    return hit?tree.worldToLocal(hit.point).add(new THREE.Vector3(0,0,.045)):new THREE.Vector3(x,y,.63);
  });
  for(let i=1;i<trace.length;i++){
    const a=trace[i-1], b=trace[i].clone();
    const center=a.clone().lerp(b,.5);
    const segment=block(tree,crackPaint,...center,.058,a.distanceTo(b),.045);
    segment.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.sub(a).normalize());
    crack.push(segment);
  }
  const treeAnchor=tree.localToWorld(trace[1].clone());
  const treeHit=block(root,new THREE.MeshBasicMaterial({visible:false}),...treeAnchor,1.4,2.1,1.2);

  const socketsForGraves=[[-38,16,1.7],[-38,20,2.3],[-37,24,1.45],[-34.4,25,1.85],[-34.8,17,1.45],[-40,21.8,1.05]];
  for(const [i,[x,z,h]] of socketsForGraves.entries()){
    const grave=new THREE.Group();
    grave.position.set(x,0,z);
    grave.rotation.set(.02*(i-2),Math.PI/2+.14*Math.sin(i),.085*Math.cos(i*1.8));
    root.add(grave);
    block(grave,stone,0,.13,0,1.34,.26,.73);
    const shape=new THREE.Shape();
    shape.moveTo(-.54,.23); shape.lineTo(.54,.23); shape.lineTo(.54,h-.38);
    if(i%3===2){shape.lineTo(.19,h-.56);shape.lineTo(-.04,h-.24);shape.lineTo(-.54,h-.45);}
    else shape.quadraticCurveTo(0,h+.42,-.54,h-.38);
    shape.closePath();
    mesh(grave,new THREE.ExtrudeGeometry(shape,{depth:.28,bevelSize:.055,bevelThickness:.048,bevelSegments:1,curveSegments:6}),stone,0,0,-.14);
    if(i%2===0)block(grave,fracture,-.15,h*.55,.147,.49,.022,.011).rotation.z=.61;
    if(i%2===0){
      const decoration=rose(root,[assets.r4,assets.r4Wilt,assets.r4Ivory][i/2]);
      decoration.position.set(x+.88,.02,z-.46);
      decoration.scale.setScalar(.48);
    }
  }

  const offering=rose(root,assets.r4Ivory);
  offering.position.set(-35.8,.01,19);
  offering.scale.setScalar(.62);
  const flowerAnchor=offering.position.clone().add(new THREE.Vector3(0,1.9,0));
  const sword=new THREE.Group();
  const swordBase=new THREE.Vector3(-35.8,-.21,22);
  sword.name="古剑";
  sword.position.copy(swordBase);
  sword.rotation.z=-.13;
  root.add(sword);
  block(sword,silver,0,.92,0,.145,1.85,.061);
  block(sword,gold,0,1.86,0,.54,.073,.12);
  block(sword,gold,0,2.08,0,.11,.39,.10);
  block(sword,gold,0,2.29,0,.17,.13,.14);
  for(let i=0;i<3;i++)block(root,fracture,swordBase.x+i*.16,.036,swordBase.z+i*.22,.51,.016,.035).rotation.y=-.4+i*.67;
  const swordAnchor=swordBase.clone().add(new THREE.Vector3(0,2.45,0));
  const gifts=Array.from({length:5},()=>{
    const gift=rose(root,assets.r4Ivory);
    gift.name="墓前献花";
    for(const part of gift.children){
      part.material=part.material.clone();
      part.material.transparent=true;
      part.material.depthWrite=false;
    }
    return gift;
  });
  let bloom=-1, collapse=-1, giftCount=0, nextPetal=Infinity, petalIndex=0;

  function reset(){
    bloom=collapse=-1;
    giftCount=petalIndex=0;
    nextPetal=Infinity;
    crown.intensity=0;
    sword.position.copy(swordBase);
    crack.forEach((segment,i)=>segment.visible=i<2);
    crackPaint.opacity=.56;
    for(const {pivot} of blossoms)pivot.visible=false;
    for(const gift of gifts)gift.visible=false;
  }
  function touchTree(){
    if(bloom>=0)return false;
    bloom=0;
    nextPetal=10;
    return true;
  }
  function offer(){
    if(giftCount===gifts.length)return;
    const gift=gifts[giftCount];
    gift.userData.age=0;
    gift.position.set(-36.95+giftCount*.17,1.32,19.85+giftCount*.24);
    gift.rotation.set(0,.58*giftCount,-1.48);
    gift.scale.setScalar(.57);
    for(const part of gift.children)part.material.opacity=0;
    gift.visible=true;
    giftCount++;
  }
  function update(dt){
    if(bloom>=0){
      bloom+=dt;
      crown.intensity=118*smooth(bloom,5,13);
      crackPaint.opacity=.63+.32*smooth(bloom,0,3)-.36*smooth(bloom,8,14);
      crack.forEach((segment,i)=>segment.visible=bloom>=i*.36||i<2);
      for(const {pivot,flower,bud,size,delay} of blossoms){
        const sprout=smooth(bloom,delay-.95,delay+.55);
        const fraction=smooth(bloom,delay,delay+3.5);
        pivot.visible=sprout>0;
        pivot.scale.setScalar(size);
        flower.visible=fraction>0;
        flower.scale.set(fraction,.55+.45*fraction,fraction);
        bud.visible=sprout>0&&fraction<.72;
        bud.scale.setScalar(sprout*(1-smooth(fraction,.36,.72)));
      }
      if(collapse<0 && bloom>=nextPetal){
        const flower=blossoms[petalIndex++%blossoms.length];
        if(flower)releasePetal(flower.pivot.getWorldPosition(point),flower.ivory);
        nextPetal=bloom+5.8;
      }
    }
    for(const gift of gifts)if(gift.visible&&gift.userData.age<2.4){
      gift.userData.age+=dt;
      const fraction=smooth(gift.userData.age,0,2.4);
      gift.position.y=1.32-1.21*fraction;
      for(const part of gift.children){
        part.material.opacity=smooth(gift.userData.age,0,1.18);
        part.material.depthWrite=part.material.opacity>=1;
      }
    }
    if(collapse>=0){
      collapse+=dt;
      sword.position.y=swordBase.y+2.45*smooth(collapse,0,2);
    }
  }
  reset();
  return {reset,update,treeAnchor,treeHit,flowerAnchor,swordAnchor,touchTree,offer,
    canOffer:()=>giftCount<gifts.length,
    pull(){if(collapse<0)collapse=0;},
    get collapse(){return collapse;},
  };
}
