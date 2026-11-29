import * as THREE from "three";
import { growth, tubes } from "../previews/forgotten-tree/variants.js";

const smooth=THREE.MathUtils.smoothstep;

export function createFlowerGlowMaterial(source, geometry, glow) {
  const material=source.clone();
  const original=source.onBeforeCompile;
  material.customProgramCacheKey=()=>source.customProgramCacheKey()+"-causal-flower-gold";
  const count=geometry.attributes.position.count;
  const mask=new Float32Array(count*2);
  // Small rose geometry retains an 8-by-8 grid for each original petal.
  const grid=count%64===0?8:15;
  const patch=grid*grid;
  for(let i=0;i<count;i++){
    const petal=Math.floor(i/patch), row=Math.floor(i%patch/grid), column=i%grid;
    const edge=Math.max(Math.abs(column/(grid-1)*2-1),row/(grid-1));
    mask[2*i]=petal<5 ? 1-petal*.13 : 0;
    mask[2*i+1]=(petal%5<3?1:.28)*smooth(edge,.70,1)*smooth(row/(grid-1),.32,.80);
  }
  geometry.setAttribute("causalPetalGold",new THREE.BufferAttribute(mask,2));
  material.onBeforeCompile=(shader,renderer)=>{
    original.call(source,shader,renderer);
    shader.uniforms.causalFlowerGlow=glow;
    shader.vertexShader=shader.vertexShader
      .replace("#include <common>","#include <common>\nattribute vec2 causalPetalGold;\nvarying vec2 vCausalGold;")
      .replace("#include <begin_vertex>","#include <begin_vertex>\nvCausalGold=causalPetalGold;");
    shader.fragmentShader=shader.fragmentShader
      .replace("#include <common>","#include <common>\nvarying vec2 vCausalGold;\nuniform float causalFlowerGlow;")
      .replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
        vec3 flowerGold=vec3(1.,.62,.25);
        totalEmissiveRadiance+=flowerGold*causalFlowerGlow*(.44*vCausalGold.x+.33*vCausalGold.y);`);
  };
  return material;
}

export function createTreeGlow(tree, wood, trace, blossoms, flowerGlow) {
  const root=new THREE.Group();
  root.name="因果树金色光层";
  tree.add(root);
  const front=new THREE.Vector3(.15,.12,1).normalize();
  const positions=wood.geometry.attributes.position;
  const sample=new THREE.Vector3();
  const branches=tubes(wood.geometry).slice(10).filter(tube=>tube.sides>=10)
    .map(tube=>{
      const points=[];
      for(let ring=0;ring<tube.rings;ring++){
        let best=-Infinity;
        const point=new THREE.Vector3();
        for(let side=0;side<tube.sides;side++){
          sample.fromBufferAttribute(positions,tube.vertex+ring*tube.sides+side);
          const score=sample.dot(front);
          if(score>best){best=score;point.copy(sample);}
        }
        if(point.y>3&&growth(point)>1.25)points.push(point.addScaledVector(front,.12));
      }
      return points;
    }).filter(points=>points.length>=4)
    .sort((a,b)=>b[0].distanceTo(b.at(-1))-a[0].distanceTo(a.at(-1)))
    .slice(0,5);

  const routes=[trace.map(p=>p.clone().addScaledVector(front,.14)),...branches];
  const paths=routes.map((points,i)=>{
    const curve=new THREE.CatmullRomCurve3(points);
    const divisions=i?18:28, sides=5;
    const core=new THREE.Mesh(new THREE.TubeGeometry(curve,divisions,i?.072:.098,sides,false),
      new THREE.MeshBasicMaterial({
        color:i?0xffbf69:0xffe2a4,transparent:true,opacity:0,depthWrite:false,toneMapped:false,
        blending:THREE.AdditiveBlending,
      }));
    core.renderOrder=4;
    core.frustumCulled=false;
    root.add(core);
    return {core,curve,divisions,stride:sides*6,delay:i?2.8+(i-1)*.74:0};
  });

  const points=[];
  paths.forEach(({curve,delay},route)=>{
    const count=route?5:13;
    for(let i=0;i<count;i++){
      const t=(i+.3)/count;
      points.push({base:curve.getPointAt(t).addScaledVector(front,.32),
        delay:delay+t*(route?4.4:2.4),size:route?1.65:1.15,strength:route?.47:.50,drift:false});
    }
  });
  const byHeight=[[],[],[]];
  for(const flower of blossoms)byHeight[flower.socket.y<10?0:flower.socket.y<17?1:2].push(flower);
  byHeight.forEach((zone,index)=>{
    if(!zone.length)return;
    const centroid=new THREE.Vector3();
    for(const flower of zone)centroid.add(flower.socket);
    centroid.multiplyScalar(1/zone.length);
    // Use an actual bloom nearest the center so the halo stays on the living side.
    const middle=zone.reduce((best,flower)=>flower.socket.distanceToSquared(centroid)<
      best.socket.distanceToSquared(centroid)?flower:best);
    points.push({base:middle.socket.clone().addScaledVector(front,1.65),
      delay:middle.delay,size:7.4+index*.65,strength:.36,drift:false,crown:true,soft:true});
    const count=Math.min(zone.length,10);
    for(let i=0;i<count;i++){
      const flower=zone[Math.floor((i+.45)/count*zone.length)];
      points.push({base:flower.socket.clone().addScaledVector(front,.80).add(new THREE.Vector3(0,flower.size*.33,0)),
        delay:flower.delay+.6,size:1.92+flower.size*.42,strength:.55,drift:false,crown:true,soft:true});
    }
  });
  for(let i=0;i<26;i++){
    const flower=blossoms[Math.floor((i+.4)/26*blossoms.length)];
    points.push({base:flower.socket.clone().addScaledVector(front,.88).add(new THREE.Vector3(0,flower.size*.42,0)),
      delay:flower.delay+1,size:.26+(i%5)*.069,strength:.81,drift:true,crown:true});
  }

  const geometry=new THREE.BufferGeometry();
  const position=new THREE.BufferAttribute(new Float32Array(points.length*3),3).setUsage(THREE.DynamicDrawUsage);
  const intensity=new THREE.BufferAttribute(new Float32Array(points.length),1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position",position);
  geometry.setAttribute("intensity",intensity);
  geometry.setAttribute("diameter",new THREE.Float32BufferAttribute(points.map(point=>point.size),1));
  geometry.setAttribute("softHalo",new THREE.Float32BufferAttribute(points.map(point=>point.soft?1:0),1));
  const viewport=new THREE.Vector4();
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
    uniforms:{screenHeight:{value:1}},
    vertexShader:`attribute float intensity, diameter, softHalo;
      uniform float screenHeight;
      varying float opacity, softness;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*view;
        opacity=intensity;
        softness=softHalo;
        gl_PointSize=clamp(diameter*screenHeight*projectionMatrix[1][1]/max(1.,-2.*view.z),3.,112.);
      }`,
    fragmentShader:`varying float opacity, softness;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float falloff=(1.-smoothstep(0.,1.,r));
        gl_FragColor=vec4(mix(vec3(1.,.48,.14),vec3(1.,.87,.61),exp(-r*r*13.)),
          opacity*mix(falloff*falloff,falloff,softness));
        #include <colorspace_fragment>
      }`,
  });
  const halos=new THREE.Points(geometry,material);
  halos.frustumCulled=false;
  halos.renderOrder=5;
  halos.onBeforeRender=renderer=>{
    material.uniforms.screenHeight.value=renderer.getCurrentViewport(viewport).w;
  };
  root.add(halos);

  let lastAge=-Infinity;
  return age=>{
    if(age>=0&&age-lastAge<1/24)return;
    lastAge=age;
    paths.forEach(({core,divisions,stride,delay},i)=>{
      const grown=smooth(age,delay,delay+(i?4.4:2.4));
      core.geometry.setDrawRange(0,Math.max(i?0:stride*9,Math.ceil(grown*divisions)*stride));
      core.material.opacity=(i?.63:.9)*grown+(i?0:.49*(1-grown));
    });
    const breath=1-.065*smooth(age,14,17)*(.5+.5*Math.sin(age*.85));
    flowerGlow.value=smooth(age,3.4,13.5)*breath;
    points.forEach(({base,delay,strength,drift,crown},i)=>{
      const phase=age*.68+i*2.4;
      position.setXYZ(i,base.x+(drift?Math.sin(phase)*.48:0),
        base.y+(drift?Math.sin(phase*.72)*.64:0),base.z+(drift?Math.cos(phase)*.31:0));
      const initial=i<4?.34:0;
      intensity.setX(i,initial+strength*smooth(age,delay,delay+1.4)*(drift?.67+.33*Math.sin(phase):1)*(crown?breath:1));
    });
    position.needsUpdate=intensity.needsUpdate=true;
  };
}
