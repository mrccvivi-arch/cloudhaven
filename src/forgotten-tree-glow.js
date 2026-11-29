import * as THREE from "three";
import { growth, tubes } from "../previews/forgotten-tree/variants.js";

const smooth=THREE.MathUtils.smoothstep;

export function createTreeGlow(tree, wood, trace) {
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
  for(let i=0;i<10;i++){
    const path=paths[1+i%Math.max(1,paths.length-1)]??paths[0];
    points.push({base:path.curve.getPointAt(.55+.38*(i%3)/2).addScaledVector(front,.68),
      delay:5.8+i*.36,size:.30+(i%4)*.086,strength:.83,drift:true});
  }

  const geometry=new THREE.BufferGeometry();
  const position=new THREE.BufferAttribute(new Float32Array(points.length*3),3).setUsage(THREE.DynamicDrawUsage);
  const intensity=new THREE.BufferAttribute(new Float32Array(points.length),1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position",position);
  geometry.setAttribute("intensity",intensity);
  geometry.setAttribute("diameter",new THREE.Float32BufferAttribute(points.map(point=>point.size),1));
  const viewport=new THREE.Vector4();
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
    uniforms:{screenHeight:{value:1}},
    vertexShader:`attribute float intensity, diameter;
      uniform float screenHeight;
      varying float opacity;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*view;
        opacity=intensity;
        gl_PointSize=clamp(diameter*screenHeight*projectionMatrix[1][1]/max(1.,-2.*view.z),3.,112.);
      }`,
    fragmentShader:`varying float opacity;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float falloff=(1.-smoothstep(0.,1.,r));
        gl_FragColor=vec4(mix(vec3(1.,.48,.14),vec3(1.,.87,.61),exp(-r*r*13.)),
          opacity*falloff*falloff);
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
    points.forEach(({base,delay,strength,drift},i)=>{
      const phase=age*.68+i*2.4;
      position.setXYZ(i,base.x+(drift?Math.sin(phase)*.48:0),
        base.y+(drift?Math.sin(phase*.72)*.64:0),base.z+(drift?Math.cos(phase)*.31:0));
      const initial=i<4?.34:0;
      intensity.setX(i,initial+strength*smooth(age,delay,delay+1.4)*(drift?.75+.25*Math.sin(phase):1));
    });
    position.needsUpdate=intensity.needsUpdate=true;
  };
}
