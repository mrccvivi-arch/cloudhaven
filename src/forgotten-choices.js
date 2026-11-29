import * as THREE from "three";
import { smallRoseGeometry } from "../previews/forgotten-space/plantings.js";
import { createFlowerGlowMaterial, createTreeGlow } from "./forgotten-tree-glow.js";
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
    if(growth(point)<.9 || point.y<5 || sockets.some(other=>other.distanceToSquared(point)<.70**2))continue;
    const attached=point.clone();
    let nearest=Infinity;
    for(let j=0;j<vertices.count;j++){
      vertex.fromBufferAttribute(vertices,j);
      const distance=point.distanceToSquared(vertex);
      if(distance<nearest){nearest=distance;attached.copy(vertex);}
    }
    if(growth(attached)<.55 || sockets.some(other=>other.distanceToSquared(attached)<.70**2))continue;
    sockets.push(attached);
    if(sockets.length===152)break;
  }
  canopy.removeFromParent();
  const bluePaint=assets.r4[1].material.clone();
  bluePaint.emissive.setHex(0x354665);
  bluePaint.emissiveIntensity=.32;
  const flowerGlow={value:0};
  const roseParts=[assets.r4Ivory[1],assets.r4[1],assets.r4Bud[1]];
  const batches=roseParts.map((part,i)=>{
    const compactGeometry=smallRoseGeometry(part.geometry);
    const geometry=i<2?compactGeometry.clone():compactGeometry;
    geometry.computeBoundingBox();
    const paint=i===1?bluePaint:part.material;
    const material=i<2?createFlowerGlowMaterial(paint,geometry,flowerGlow):paint;
    const batch=new THREE.InstancedMesh(geometry,material,sockets.length);
    batch.name=["因果树象牙白玫瑰","因果树午夜蓝玫瑰","因果树花苞"][i];
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.frustumCulled=false;
    tree.add(batch);
    return batch;
  });
  const pose=new THREE.Object3D(), localOffset=new THREE.Vector3();
  const blossoms=sockets.map((socket,i)=>({
    socket, ivory:i%5<3, size:1.10+1.42*Math.sin(i*1.71)**2,
    delay:Math.max(2.95,Math.min(11.55,2.9+(socket.y-5)*.37+(i%7)*.24)),
  }));
  function updateCrown(age){
    const indices=[0,0,0];
    const write=(batch,scaleX,scaleY)=>{
      const target=batches[batch];
      pose.scale.set(scaleX,scaleY,scaleX);
      localOffset.set(0,-target.geometry.boundingBox.min.y*scaleY,0).applyQuaternion(pose.quaternion);
      pose.position.copy(point).add(localOffset);
      pose.updateMatrix();
      target.setMatrixAt(indices[batch]++,pose.matrix);
    };
    for(const [i,{socket,ivory,size,delay}] of blossoms.entries()){
      const sprout=smooth(age,delay-.95,delay+.55);
      if(sprout<=0)continue;
      const open=smooth(age,delay,delay+3.5);
      point.copy(socket);
      pose.rotation.set(.40*Math.sin(i),i*2.4,.48*Math.cos(i*.7));
      if(open>0)write(ivory?0:1,size*open,size*(.55+.45*open));
      if(open<.72){
        const bud=size*sprout*(1-smooth(open,.36,.72));
        write(2,bud,bud);
      }
    }
    batches.forEach((batch,i)=>{
      batch.count=indices[i];
      batch.instanceMatrix.needsUpdate=true;
    });
  }

  const branchAge={value:-1};
  const timber=wood.material;
  const litTimber=timber.clone();
  litTimber.customProgramCacheKey=()=>timber.customProgramCacheKey()+"-causal-warmth";
  litTimber.onBeforeCompile=(shader,renderer)=>{
    timber.onBeforeCompile(shader,renderer);
    shader.uniforms.branchAge=branchAge;
    shader.vertexShader=shader.vertexShader
      .replace("#include <common>","#include <common>\nvarying vec3 causalWood;")
      .replace("#include <begin_vertex>","#include <begin_vertex>\ncausalWood=position;");
    shader.fragmentShader=shader.fragmentShader
      .replace("#include <common>","#include <common>\nvarying vec3 causalWood;\nuniform float branchAge;")
      .replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
        float growingSide = causalWood.x - 1.55*sin(causalWood.y*.31+causalWood.z*.27)
          + 1.35*sin(causalWood.z*.47) - .36*causalWood.z;
        float travel=2.+causalWood.y*.30+max(0.,growingSide)*.17;
        float arrival=smoothstep(travel,travel+1.7,branchAge)*smoothstep(.45,2.6,growingSide);
        totalEmissiveRadiance+=vec3(.24,.114,.036)*arrival*(.32+.41*(1.-smoothstep(travel+2.,travel+5.,branchAge)));`);
  };
  wood.material=litTimber;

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
  const updateGlow=createTreeGlow(tree,wood,trace,blossoms,flowerGlow);
  const treeAnchor=tree.localToWorld(trace[1].clone());
  const treeHit=block(root,new THREE.MeshBasicMaterial({visible:false}),...treeAnchor,1.4,2.1,1.2);

  // East edge of the existing rose garden plateau, opposite the stair approach.
  const cemetery=new THREE.Group();
  cemetery.position.set(64.6,3.2,-2.2);
  root.add(cemetery);
  const passingBlooms=[];
  const socketsForGraves=[[1.9,-3.8,1.7],[2.65,0,2.3],[1.7,4.0,1.45],
    [-1.5,5.4,1.85],[-1.5,-4.75,1.45],[3.6,2.25,1.05]];
  for(const [i,[x,z,h]] of socketsForGraves.entries()){
    const grave=new THREE.Group();
    grave.position.set(x,0,z);
    grave.rotation.set(.02*(i-2),Math.PI/2+.14*Math.sin(i),.085*Math.cos(i*1.8));
    cemetery.add(grave);
    grave.scale.setScalar(i===1?1.95:1.55+.12*(i%3));
    block(grave,stone,0,.13,0,1.34,.26,.73);
    const shape=new THREE.Shape();
    shape.moveTo(-.54,.23); shape.lineTo(.54,.23); shape.lineTo(.54,h-.38);
    if(i%3===2){shape.lineTo(.19,h-.56);shape.lineTo(-.04,h-.24);shape.lineTo(-.54,h-.45);}
    else shape.quadraticCurveTo(0,h+.42,-.54,h-.38);
    shape.closePath();
    mesh(grave,new THREE.ExtrudeGeometry(shape,{depth:.28,bevelSize:.055,bevelThickness:.048,bevelSegments:1,curveSegments:6}),stone,0,0,-.14);
    if(i%2===0)block(grave,fracture,-.15,h*.55,.147,.49,.022,.011).rotation.z=.61;
    if(i%2===0){
      const decoration=rose(cemetery,[assets.r4,assets.r4Wilt,assets.r4Ivory][i/2]);
      decoration.position.set(x+.88,.02,z-.46);
      decoration.scale.setScalar(.48);
      if(i!==2)passingBlooms.push({
        position:decoration.getWorldPosition(new THREE.Vector3()),ivory:i===4,
        origin(out){return decoration.localToWorld(out.set(0,1.68,0));},
      });
    }
  }

  const offering=rose(cemetery,assets.r4Ivory);
  offering.position.set(-.25,.01,-1.85);
  offering.scale.setScalar(.94);
  const flowerAnchor=cemetery.localToWorld(offering.position.clone().add(new THREE.Vector3(0,2.35,0)));
  const sword=new THREE.Group();
  const swordBase=new THREE.Vector3(-.25,-.25,1.85);
  sword.name="古剑";
  sword.position.copy(swordBase);
  sword.rotation.z=-.13;
  cemetery.add(sword);
  sword.scale.y=1.23;
  block(sword,silver,0,.92,0,.145,1.85,.061);
  const edgePaint=new THREE.MeshStandardMaterial({color:0xd9e4eb,emissive:0x445b70,emissiveIntensity:.15,metalness:.25,roughness:.33});
  block(sword,edgePaint,.067,.94,0,.021,1.78,.064);
  block(sword,gold,0,1.86,0,.54,.073,.12);
  block(sword,gold,0,2.08,0,.11,.39,.10);
  block(sword,gold,0,2.29,0,.17,.13,.14);
  for(let i=0;i<3;i++)block(cemetery,fracture,swordBase.x+i*.16,.036,swordBase.z+i*.22,.51,.016,.035).rotation.y=-.4+i*.67;
  const swordAnchor=cemetery.localToWorld(swordBase.clone().add(new THREE.Vector3(.28,2.95,0)));
  const gifts=Array.from({length:5},()=>{
    const gift=rose(cemetery,assets.r4Ivory);
    gift.name="墓前献花";
    for(const part of gift.children){
      part.material=part.material.clone();
      part.material.transparent=true;
      part.material.depthWrite=false;
    }
    return gift;
  });
  let bloom=-1, collapse=-1, giftCount=0, nextPetal=Infinity, petalIndex=0, shower=false;

  function reset(){
    bloom=collapse=-1;
    giftCount=petalIndex=0;
    nextPetal=Infinity;
    shower=false;
    crown.intensity=0;
    sword.position.copy(swordBase);
    crack.forEach((segment,i)=>segment.visible=i<2);
    crackPaint.opacity=.56;
    updateGlow(-1);
    branchAge.value=-1;
    for(const batch of batches)batch.count=0;
    for(const gift of gifts)gift.visible=false;
  }
  function touchTree(){
    if(bloom>=0)return false;
    bloom=0;
    nextPetal=5.7;
    return true;
  }
  function offer(){
    if(giftCount===gifts.length)return false;
    const gift=gifts[giftCount];
    gift.userData.age=0;
    gift.position.set(1.23+giftCount*.12,1.32,-.82+giftCount*.32);
    gift.rotation.set(0,.58*giftCount,-1.48);
    gift.scale.setScalar(.57);
    for(const part of gift.children)part.material.opacity=0;
    gift.visible=true;
    giftCount++;
    return true;
  }
  function update(dt,scored=false){
    if(bloom>=0){
      const wasOpening=bloom<15.1;
      bloom+=dt;
      updateGlow(bloom);
      branchAge.value=Math.min(bloom,21);
      crown.intensity=142*smooth(bloom,5,13);
      crackPaint.opacity=.63+.32*smooth(bloom,0,3)-.36*smooth(bloom,8,14);
      crack.forEach((segment,i)=>segment.visible=bloom>=i*.36||i<2);
      if(wasOpening)updateCrown(bloom);
      const opening=bloom<15.1;
      const firstShower=!opening&&!shower;
      if(collapse<0&&(firstShower||bloom>=nextPetal)){
        const count=firstShower?6:1;
        for(let i=0;i<count;i++){
          for(let tries=0;tries<blossoms.length;tries++){
            const flower=blossoms[petalIndex++*71%blossoms.length];
            if(bloom<flower.delay+1.4)continue;
            point.copy(flower.socket).y+=.37*flower.size;
            releasePetal(tree.localToWorld(point),flower.ivory,!opening&&petalIndex%19===0);
            break;
          }
        }
        if(firstShower)shower=true;
        nextPetal=bloom+(opening?2.25:scored?1.55:3.15);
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
  return {reset,update,passingBlooms,treeAnchor,treeHit,flowerAnchor,swordAnchor,touchTree,offer,
    cemeteryCenter:cemetery.localToWorld(new THREE.Vector3(0,0,0)),
    get opening(){return bloom>=0&&bloom<15.1;},
    get treeTouched(){return bloom>=0;},
    get offered(){return giftCount>0;},
    canOffer:()=>giftCount<gifts.length,
    pull(){if(collapse<0)collapse=0;},
    get collapse(){return collapse;},
  };
}
