import * as THREE from "three";
import { dreamDistance, dreamHeight } from "./petal-dream-layout.js";

const { clamp, smoothstep } = THREE.MathUtils;
const textureRoot = `${import.meta.env.BASE_URL}assets/dream/`;

function cloudSurface(layer) {
  const geometry = new THREE.PlaneGeometry(264, 152, 110, 64).rotateX(-Math.PI / 2).translate(56, 0, 0);
  const points = geometry.attributes.position;
  const borders = [];
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i);
    const lift = [-.72,.14,.67][layer];
    const folds = (.27 + layer * .14) * Math.sin(x*.113+z*.087) * Math.cos(z*.104-x*.06);
    points.setY(i, dreamHeight(x, z) * .85 + lift + folds);
    borders.push(dreamDistance(x, z));
  }
  geometry.setAttribute("border", new THREE.Float32BufferAttribute(borders, 1));
  return geometry;
}

function nebulaSurface(scene, photo, carina, layer, feet, landing) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, forceSinglePass: true,
    uniforms: {
      orion: { value: photo }, carina: { value: carina }, age: { value: 0 },
      feet: { value: feet }, landing: { value: landing }, stride: { value: 0 },
      layer: { value: layer }, grounded: { value: 0 },
    },
    vertexShader: `
      attribute float border;
      varying vec3 world;
      varying float boundary;
      void main(){
        world=position;
        boundary=border;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D orion, carina;
      uniform float age, stride, layer, grounded;
      uniform vec2 feet;
      uniform vec3 landing;
      varying vec3 world;
      varying float boundary;
      float luma(vec3 c){return dot(c,vec3(.25,.65,.1));}
      float framing(vec2 p){
        vec2 q=abs(p-.5);
        return 1.-smoothstep(.36,.495,max(q.x,q.y));
      }
      void main(){
        vec2 p=world.xz;
        vec2 fromFeet=p-feet;
        float nearFeet=exp(-dot(fromFeet,fromFeet)*.63)*grounded;
        float ringDistance=length(p-landing.xy);
        float ringAge=landing.z;
        float ring=exp(-pow((ringDistance-ringAge*4.2)/(.14+ringAge*.32),2.)) *
          (1.-smoothstep(.0,1.08,ringAge))*smoothstep(.0,.13,ringDistance);
        float edge=boundary+.044*sin(p.x*.16+p.y*.11)+.024*cos(p.y*.21-p.x*.15);
        float taper=1.-smoothstep(.81,1.18,edge);
        if(taper<.003) discard;
        // Both axes share one world-space scale. The two overlapping crops have feathered bounds.
        vec2 drift=vec2(sin(age*(.09+layer*.021)+layer*2.4),cos(age*(.071+layer*.017)-layer))*.024;
        vec2 curl=vec2(sin(p.y*.11+p.x*.048+layer),cos(p.x*.089-p.y*.073-layer))*.049;
        curl+=fromFeet*nearFeet*(stride*.048-(1.-stride)*.012) + (p-landing.xy)*ring*.018;
        vec2 a=vec2(.50,.51)+mat2(.83,.55,-.55,.83)*(p-vec2(27.,-4.))/(120.+layer*12.)+curl+drift;
        vec2 b=vec2(.48,.52)+mat2(.50,-.866,.866,.50)*(p-vec2(111.,8.))/(142.+layer*14.)-curl*.64-drift;
        vec3 m42=texture2D(orion,a).rgb*framing(a);
        vec3 ngc=texture2D(carina,b).rgb*framing(b);
        // Use rotated crops of the existing photographs for the cool filaments and dusty pockets.
        vec2 fold=.50+.31*sin(mat2(.71,.71,-.71,.71)*p*.047 + vec2(1.3,1.9)+layer*.41+drift*4.);
        vec3 filaments=texture2D(orion,fold).rgb;
        float textureField=smoothstep(.025,.64,luma(filaments));
        float rose=1.-smoothstep(26.,76.,p.x+p.y*.34+textureField*13.);
        float gold=smoothstep(63.,135.,p.x-p.y*.75+textureField*15.);
        float cool=smoothstep(-11.,31.,p.y+9.*sin(p.x*.044))*(1.-gold*.78);
        float dust=(1.-cool)*(1.-rose)*(1.-gold);
        vec3 pigment=m42*vec3(1.28,.80,1.52)*(.30+.82*rose) +
          ngc*mix(vec3(.57,.83,1.08),vec3(1.62,.91,.50),gold)*(.27+.67*gold);
        pigment+=filaments*(vec3(.20,.92,1.26)*cool +vec3(.82,.62,.96)*rose*.24+vec3(.66,.44,.26)*dust*.50);
        float structure=smoothstep(.012,.59,luma(pigment)+textureField*.18);
        float ribbon=smoothstep(.01,.57,textureField*(.66+.34*cos(p.x*.064-p.y*.11+layer)));
        float farFade=1.-smoothstep(22.,138.,distance(world,cameraPosition));
        float alpha;
        if(layer<.5){
          alpha=taper*(.16+.72*structure)*(.28+.72*farFade);
          pigment=mix(vec3(.015,.023,.053),pigment,.75);
        }else if(layer<1.5){
          alpha=taper*structure*ribbon*(.27+.36*farFade);
          pigment*=1.3;
        }else{
          alpha=taper*ribbon*(.12+.24*farFade)*(1.-nearFeet*stride*.62);
          pigment=mix(pigment,vec3(.23,.32,.49),.22);
          alpha+=nearFeet*(1.-stride)*.08+ring*.20;
          pigment+=ring*vec3(.21,.28,.50);
        }
        gl_FragColor=vec4(pigment,alpha);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(cloudSurface(layer), material);
  mesh.name = ["Deep Orion cloud", "Colored nebula wisps", "Foot-level nebula mist"][layer];
  mesh.renderOrder = layer - 4;
  scene.add(mesh);
  return material.uniforms;
}

function skyStars(scene, reduced) {
  const vertices = [], seeds = [];
  let state = 28141;
  const random = () => ((state = (Math.imul(1664525,state) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < (reduced ? 740 : 1170); i++) {
    const phi = random() * 2 * Math.PI, y = Math.max(-.85, Math.min(.98, random()*1.8-.80 + (i%4===0 ? .2*Math.sin(phi*2.4) : 0)));
    const r = 104 + random() * 53;
    const h = Math.sqrt(1-y*y);
    vertices.push(r * h * Math.cos(phi), r * y, r * h * Math.sin(phi));
    seeds.push(random(), random(), random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute("seed", new THREE.Float32BufferAttribute(seeds,3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { age: { value: 0 } },
    vertexShader: `
      attribute vec3 seed;
      varying vec3 info;
      void main(){
        info=seed;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=1.55+pow(seed.x,6.)*6.5;
      }`,
    fragmentShader: `
      varying vec3 info;
      uniform float age;
      void main(){
        vec2 p=abs(gl_PointCoord-.5);
        float r=length(p);
        float glow=exp(-r*r*26.);
        float sparkle=(exp(-p.x*46.)+exp(-p.y*46.))*(1.-smoothstep(.06,.5,r));
        vec3 color=mix(vec3(.46,.65,1.),vec3(1.,.74,.57),info.z*.82);
        float flicker=.89+.11*sin(age*(.63+info.y*.27)+info.z*44.);
        gl_FragColor=vec4(color,(glow+sparkle*.24)*flicker*(.31+.71*info.x));
        #include <colorspace_fragment>
      }`,
  });
  const stars = new THREE.Points(geometry,material);
  stars.name = "Deep-space stars";
  stars.renderOrder = -9;
  stars.frustumCulled = false;
  scene.add(stars);
  return stars;
}

function distantCloud(scene, photo, carina) {
  const shape = new THREE.PlaneGeometry(135,81);
  const material = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{orion:{value:photo}},
    vertexShader:`varying vec2 imageUV; void main(){imageUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 imageUV; uniform sampler2D orion;
      void main(){
        vec2 uv=imageUV;
        vec2 oval=(uv-.5)*vec2(1.85,2.1);
        float mask=(1.-smoothstep(.18,.99,length(oval)));
        vec3 rgb=texture2D(orion,uv*.88+.06).rgb;
        float light=dot(rgb,vec3(.27,.64,.09));
        vec3 color=rgb*vec3(.69,.56,.95);
        gl_FragColor=vec4(color,mask*smoothstep(.018,.50,light)*.53);
        #include <colorspace_fragment>
      }`,
  });
  const cloud = new THREE.Mesh(shape,material);
  cloud.name = "Distant Orion glow";
  cloud.position.set(65,19,-113);
  cloud.rotation.z = -.18;
  cloud.renderOrder = -8;
  scene.add(cloud);
  const gold = new THREE.Mesh(shape, material.clone());
  gold.material.uniforms.orion.value = carina;
  gold.name = "Distant Carina glow";
  gold.scale.set(.64,.72,1);
  gold.position.set(-83, 17, -86);
  gold.rotation.set(.03,.58,.26);
  gold.renderOrder = -8;
  scene.add(gold);
}

function stardust(scene, reduced) {
  const count = reduced ? 26 : 40, particles = Array.from({length:count},()=>({age:3,x:0,z:0,floor:0,energy:0}));
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage);
  const alpha = new THREE.BufferAttribute(new Float32Array(count),1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", positions);
  geometry.setAttribute("power", alpha);
  const points = new THREE.Points(geometry,new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:`attribute float power; varying float strength;
      void main(){strength=power;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=2.+power*3.;}`,
    fragmentShader:`varying float strength;
      void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.68,.82,1.,strength*(1.-smoothstep(.04,.5,r)));}`,
  }));
  points.frustumCulled = false;
  points.renderOrder=5;
  points.name = "Stardust footsteps";
  scene.add(points);
  let cursor=0, since=0, idle=0;
  function emit(player, count, radius, energy){
    for(let i=0;i<count;i++){
      const mote=particles[cursor], turn=cursor*2.399;
      mote.age=0;mote.energy=energy;
      mote.x=player.x+Math.cos(turn)*(radius+i*.12);
      mote.z=player.z+Math.sin(turn)*(radius+i*.12);
      mote.floor=dreamHeight(mote.x,mote.z);
      cursor=(cursor+1)%particles.length;
    }
  }
  return {
    reset(){for(const mote of particles)mote.age=3;points.visible=false;cursor=since=idle=0;},
    update(dt,player,speed,landed,grounded){
      since+=dt;
      idle+=dt;
      if(landed)emit(player,6,.34,.80);
      else if(speed>.12 && since>.13){since=idle=0;emit(player,speed>.63?2:1,.22,.34+speed*.43);}
      else if(grounded && idle>2.7){idle=0;emit(player,1,.66,.32);}
      points.visible=false;
      for(const [i,mote] of particles.entries()){
        mote.age+=dt;
        const power=mote.energy*(1-smoothstep(mote.age,.09,2.55));
        alpha.setX(i,power);
        if(power<.003)continue;
        points.visible=true;
        positions.setXYZ(i,mote.x+.25*Math.cos(i)*mote.age,mote.floor+.09+mote.age*.38,mote.z+.25*Math.sin(i)*mote.age);
      }
      positions.needsUpdate=alpha.needsUpdate=true;
    },
  };
}

export function createDreamNebula(scene, reduced) {
  const loader = new THREE.TextureLoader();
  const photo = loader.load(textureRoot + "orion-m42.webp");
  const carina = loader.load(textureRoot + "carina.webp");
  photo.colorSpace = carina.colorSpace = THREE.SRGBColorSpace;
  photo.anisotropy = reduced ? 2 : 4;
  const feet=new THREE.Vector2(), landing=new THREE.Vector3(0,0,3);
  const layers=[0,1,2].map(layer=>nebulaSurface(scene,photo,carina,layer,feet,landing));
  const stars=skyStars(scene,reduced);
  distantCloud(scene,photo,carina);
  const dust=stardust(scene,reduced);
  let last=null, velocity=0, grounded;
  return {
    reset(){last=null;velocity=0;grounded=undefined;landing.z=3;dust.reset();},
    update(age,dt,player,interactive){
      feet.set(player.x,player.z);
      const distance=last?.distanceTo(feet)??0;
      const onGround=interactive&&player.grounded;
      const landed=onGround&&grounded===false;
      grounded=interactive?player.grounded:undefined;
      const speed=onGround&&distance<2?clamp(distance/Math.max(dt,.01)/7,0,1):0;
      velocity+=(speed-velocity)*Math.min(1,dt*8);
      if(landed)landing.set(player.x,player.z,0);
      else landing.z=Math.min(3,landing.z+dt);
      last??=new THREE.Vector2();
      last.copy(feet);
      for(const uniforms of layers){
        uniforms.age.value=age;
        uniforms.stride.value=velocity;
        uniforms.grounded.value=onGround?1:0;
      }
      stars.material.uniforms.age.value=age;
      stars.position.set(player.x*.94,0,player.z*.94);
      dust.update(dt,player,speed,landed,onGround);
    },
  };
}
