import * as THREE from "three";
import { dreamHeight } from "./petal-dream-layout.js";

const { clamp, smoothstep } = THREE.MathUtils;
const textureRoot = `${import.meta.env.BASE_URL}assets/dream/`;

// Each visit selects two existing photographs; cards share these textures.
const compositions = [
  ["orion-m42.webp", "carina.webp"],
  ["lagoon-m8.webp", "ring-m57.webp"],
  ["trifid-m20.webp", "crab-m1.webp"],
  ["eagle-m16.webp", "helix-ngc7293.webp"],
];

function nebulaCards(scene) {
  const geometry = new THREE.PlaneGeometry(1,1);
  const cards = [];
  const loader = new THREE.TextureLoader();
  const photographs = new Map();
  let previous = -1;
  const reference = [
    // x, y, z, size, tilt, bearing, opacity, texture index
    [20,-31,-42,111,-1.15,-.1,.93,0],
    [112,-33,-38,120,-1.16,.14,.87,0],
    [65,-32,62,108,-1.28,-.48,.62,1],
    [134,-17,-113,82,-.24,-.14,.38,1],
    [-52,-13,-100,68,-.28,.28,.42,1],
    [69,-49,-77,102,-.77,.35,.27,1],
    [-5,-10,-14,26,-1.36,.71,.13,1],
    [117,-11,-5,31,-1.33,-.58,.12,0],
  ];
  for(const [x,y,z,size,tilt,bearing,opacity,index] of reference){
    const material = new THREE.ShaderMaterial({
      transparent:true, depthWrite:false, side:THREE.DoubleSide, forceSinglePass:true,
      uniforms:{photo:{value:null}, opacity:{value:opacity}, phase:{value:0}},
      vertexShader:`varying vec2 imageUV;
        void main(){imageUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`
        varying vec2 imageUV;
        uniform sampler2D photo;
        uniform float opacity, phase;
        void main(){
          vec2 p=imageUV-.5;
          vec2 uv=imageUV+vec2(sin(phase)*.012,cos(phase*.79)*.009);
          vec3 cloud=texture2D(photo,uv).rgb;
          float light=dot(cloud,vec3(.25,.68,.07));
          float edge=1.-smoothstep(.29,.49,length(p*vec2(1.,1.04)));
          float threads=smoothstep(.006,.41,light);
          vec3 color=cloud*vec3(1.05,.87,1.19);
          float alpha=(.12+.88*threads)*edge*opacity;
          if(alpha<.003)discard;
          gl_FragColor=vec4(color,alpha);
          #include <colorspace_fragment>
        }`,
    });
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name="Suspended nebula photograph";
    mesh.position.set(x,y,z);
    mesh.rotation.set(tilt,bearing,.11*index);
    mesh.scale.setScalar(size);
    mesh.renderOrder=-10;
    mesh.visible=false;
    scene.add(mesh);
    cards.push({mesh,index});
  }
  return {
    select() {
      const n=compositions.length;
      previous=previous<0 ? Math.floor(Math.random()*n) : (previous+1+Math.floor(Math.random()*(n-1)))%n;
      const names=compositions[previous];
      for(const [name,texture] of photographs) {
        if(!names.includes(name)){ texture.dispose(); photographs.delete(name); }
      }
      const pair=names.map(name=>{
        const known=photographs.get(name);
        if(known)return known;
        const photo=loader.load(textureRoot+name);
        photo.colorSpace=THREE.SRGBColorSpace;
        photographs.set(name,photo);
        return photo;
      });
      for(const {mesh,index} of cards){
        mesh.material.uniforms.photo.value=pair[index];
        mesh.visible=true;
      }
    },
    update(age){cards.forEach(({mesh},i)=>mesh.material.uniforms.phase.value=age*(.06+i*.007)+i*.92);},
  };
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

// A thin scatter of fixed points below the walkable volume makes parallax legible.
function nearSpace(scene, reduced) {
  const values=[];
  for(let i=0;i<(reduced?104:166);i++){
    const x=-41+(i*.618034%1)*210, z=-72+(i*.414214%1)*146;
    values.push(x,-2.8-(i*.271828%1)*10,z);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(values,3));
  const points=new THREE.Points(geometry,new THREE.PointsMaterial({
    size:.075, color:0xa9bce7, transparent:true, opacity:.31, depthWrite:false,
  }));
  points.name="Near-space dust";
  points.renderOrder=-5;
  scene.add(points);
}

function landingGlow(scene){
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{power:{value:0}},
    vertexShader:`varying vec2 point;void main(){point=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 point;uniform float power;
      void main(){
        float r=length(point);
        float band=exp(-pow((r-.35)/.065,2.))*(1.-smoothstep(.41,.5,r));
        gl_FragColor=vec4(.66,.77,1.,band*power);
      }`,
  }));
  mesh.name="Landing starlight";
  mesh.renderOrder=4;
  mesh.visible=false;
  scene.add(mesh);
  let time=1;
  return {
    reset(){time=1;mesh.visible=false;},
    land(player){time=0;mesh.position.set(player.x,dreamHeight(player.x,player.z)+.045,player.z);},
    update(dt){
      time+=dt;
      mesh.visible=time<.60;
      if(!mesh.visible)return;
      mesh.scale.setScalar(.27+time*2.55);
      mesh.material.uniforms.power.value=.16*(1-smoothstep(time,.05,.59));
    },
  };
}

function stardust(scene, reduced) {
  const count = reduced ? 8 : 12, particles = Array.from({length:count},()=>({age:3,x:0,z:0,floor:0,energy:0}));
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage);
  const alpha = new THREE.BufferAttribute(new Float32Array(count),1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", positions);
  geometry.setAttribute("power", alpha);
  const points = new THREE.Points(geometry,new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader:`attribute float power; varying float strength;
      void main(){strength=power;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=1.4+power*2.4;}`,
    fragmentShader:`varying float strength;
      void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.68,.82,1.,strength*(1.-smoothstep(.04,.5,r)));}`,
  }));
  points.frustumCulled = false;
  points.renderOrder=5;
  points.name = "Stardust footsteps";
  scene.add(points);
  let cursor=0, since=0;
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
    reset(){for(const mote of particles)mote.age=3;points.visible=false;cursor=since=0;},
    update(dt,player,speed,landed){
      since+=dt;
      if(landed)emit(player,4,.24,.66);
      else if(speed>.14 && since>.19){since=0;emit(player,1,.21,.28+speed*.24);}
      points.visible=false;
      for(const [i,mote] of particles.entries()){
        mote.age+=dt;
        const power=mote.energy*(1-smoothstep(mote.age,.04,.52));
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
  const cards=nebulaCards(scene);
  const stars=skyStars(scene,reduced);
  nearSpace(scene,reduced);
  const dust=stardust(scene,reduced), glow=landingGlow(scene);
  let last=null, grounded;
  function clear(){last=null;grounded=undefined;dust.reset();glow.reset();}
  return {
    reset(){clear();cards.select();},
    stop:clear,
    update(age,dt,player,interactive){
      const distance=last?Math.hypot(last.x-player.x,last.y-player.z):0;
      const onGround=interactive&&player.grounded;
      const landed=onGround&&grounded===false;
      grounded=interactive?player.grounded:undefined;
      const speed=onGround&&distance<2?clamp(distance/Math.max(dt,.01)/7,0,1):0;
      last??=new THREE.Vector2();
      last.set(player.x,player.z);
      cards.update(age);
      stars.material.uniforms.age.value=age;
      stars.position.set(player.x*.94,0,player.z*.94);
      if(landed)glow.land(player);
      glow.update(dt);
      dust.update(dt,player,speed,landed);
    },
  };
}
