import * as THREE from "three";
import { dreamDistance, dreamHeight } from "./petal-dream-layout.js";

const { clamp, smoothstep } = THREE.MathUtils;
const textureRoot = `${import.meta.env.BASE_URL}assets/dream/`;

function terrain() {
  const geometry = new THREE.PlaneGeometry(264, 152, 132, 76).rotateX(-Math.PI / 2).translate(56, 0, 0);
  const points = geometry.attributes.position;
  const borders = [];
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i);
    points.setY(i, dreamHeight(x, z));
    borders.push(dreamDistance(x, z));
  }
  geometry.setAttribute("border", new THREE.Float32BufferAttribute(borders, 1));
  return geometry;
}

function nebulaSurface(scene, photo, geometry, position, vapor) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: !vapor,
    side: THREE.DoubleSide,
    uniforms: {
      orion: { value: photo },
      age: { value: 0 },
      feet: { value: position },
      stride: { value: 0 },
      vapor: { value: vapor ? 1 : 0 },
    },
    vertexShader: `
      attribute float border;
      varying vec3 world;
      varying float boundary;
      void main(){
        world = (modelMatrix * vec4(position,1.)).xyz;
        boundary = border;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      uniform sampler2D orion;
      uniform float age, stride, vapor;
      uniform vec2 feet;
      varying vec3 world;
      varying float boundary;
      void main(){
        vec2 p = world.xz;
        float ripple = sin(p.x*.13+p.y*.061)*.035 + sin(p.y*.23-p.x*.117)*.022;
        float margin = 1. - smoothstep(.84, 1.09, boundary + ripple);
        float mistEdge = 1. - smoothstep(.98, 1.26, boundary + ripple);
        if (mistEdge < .003) discard;
        vec2 uv = vec2(.48,.54) + mat2(.92,.39,-.39,.92) *
          ((p-vec2(56.,0.))/vec2(222.,135.));
        vec2 dist = p - feet;
        float contact = exp(-dot(dist,dist) * .66) * stride;
        vec2 bend = vec2(sin(p.y*.083+age*.16),cos(p.x*.09-age*.12))*.019;
        bend += dist * contact * .025;
        uv += bend;
        vec3 sky = texture2D(orion, clamp(uv, .025,.975)).rgb;
        vec2 turned = mat2(-.54,.84,-.84,-.54) * (uv-.5) * .70 + vec2(.48,.48);
        vec3 lace = texture2D(orion, clamp(turned+vec2(age*.0012,-age*.00063),.04,.96)).rgb;
        float column = smoothstep(-.85,.88,sin(p.x*.038+p.y*.054)+.42*cos(p.y*.11-p.x*.062));
        vec2 swirl = vec2(p.x*.044+p.y*.074, p.y*.064-p.x*.057);
        vec2 filamentUV = .5 + .405 * sin(swirl + vec2(.8,-.7) + bend * 5.);
        vec3 filament = texture2D(orion,filamentUV).rgb;
        float vein = smoothstep(.028,.60,dot(filament,vec3(.25,.67,.08)));
        float dust = dot(sky,vec3(.22,.68,.10));
        vec3 blue = vec3(.23,.39,.96);
        vec3 rose = vec3(.93,.22,.44);
        vec3 mist = mix(blue,rose,column);
        vec3 color = sky * vec3(1.06,.78,1.30) * 1.22;
        color = color * (.46 + .54 * vein) + filament * mix(vec3(.36,.55,1.6),vec3(1.38,.48,.85),column) * .85;
        color += lace * mist * (.07 + column*.13);
        color += mist * .046 * smoothstep(.012,.35,dust);
        color *= .66 + .34*margin;
        color += contact * vec3(.09,.12,.24);
        float farDim = 1. - .47*smoothstep(32.,180.,distance(world,cameraPosition));
        if (vapor < .5) {
          float alpha = margin * .99 + .15*(mistEdge-margin) * smoothstep(.06,.52,dust);
          gl_FragColor = vec4(color*farDim, alpha);
        } else {
          float seam = .70+.30*sin(p.x*.12+p.y*.069-age*.44);
          float threads = smoothstep(.17,.73,dot(lace,vec3(.3,.6,.1)) + vein * .52);
          float alpha = threads * seam * mistEdge * (1.-contact*.65) * .43;
          if (alpha<.004) discard;
          gl_FragColor = vec4(mix(mist,lace,.57)*farDim,alpha);
        }
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = vapor ? "Orion drifting gas" : "Orion Nebula ground";
  mesh.renderOrder = vapor ? 3 : -4;
  scene.add(mesh);
  return material.uniforms;
}

function skyStars(scene, reduced) {
  const vertices = [], seeds = [];
  let state = 28141;
  const random = () => ((state = (Math.imul(1664525,state) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < (reduced ? 740 : 1170); i++) {
    const phi = random() * 2 * Math.PI, y = random() * 1.80 - .80;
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
  const shape = new THREE.PlaneGeometry(112,62);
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
        gl_FragColor=vec4(color,mask*smoothstep(.018,.50,light)*.45);
        #include <colorspace_fragment>
      }`,
  });
  const cloud = new THREE.Mesh(shape,material);
  cloud.name = "Distant Orion glow";
  cloud.position.set(75,21,-120);
  cloud.rotation.z = -.18;
  cloud.renderOrder = -8;
  scene.add(cloud);
  const gold = new THREE.Mesh(shape, material.clone());
  gold.material.uniforms.orion.value = carina;
  gold.name = "Distant Carina glow";
  gold.scale.set(.64,.72,1);
  gold.position.set(-89, 26, -76);
  gold.rotation.set(.03,.58,.26);
  gold.renderOrder = -8;
  scene.add(gold);
}

function stardust(scene, reduced) {
  const count = reduced ? 16 : 26, particles = Array.from({length:count},()=>({age:2,x:0,z:0}));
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
  let cursor = 0, since = 0;
  return {
    reset() { for(const mote of particles)mote.age=2;points.visible=false;cursor=since=0; },
    update(dt, player, running) {
      since += dt;
      if (running && since > .083) {
        since = 0;
        for(let i=0;i<2;i++){
          const mote=particles[cursor];
          const turn=cursor*2.399;
          mote.age=0;mote.x=player.x+Math.cos(turn)*(.23+i*.28);mote.z=player.z+Math.sin(turn)*(.23+i*.28);
          mote.floor=dreamHeight(mote.x,mote.z);
          cursor=(cursor+1)%count;
        }
      }
      points.visible=false;
      for(const [i,mote] of particles.entries()){
        mote.age+=dt;
        const power=.74*(1-smoothstep(mote.age,.03,.84));
        alpha.setX(i,power);
        if(power<.003)continue;
        points.visible=true;
        positions.setXYZ(i,mote.x+.16*Math.cos(i)*mote.age,mote.floor+.082+mote.age*.53,mote.z+.16*Math.sin(i)*mote.age);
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
  const geometry=terrain(), feet=new THREE.Vector2();
  const bed=nebulaSurface(scene,photo,geometry,feet,false);
  const cloudGeometry=geometry.clone();
  const cloud=cloudGeometry.attributes.position;
  for(let i=0;i<cloud.count;i++){
    const x=cloud.getX(i), z=cloud.getZ(i);
    cloud.setY(i,cloud.getY(i)+.43+.23*Math.sin(x*.12+z*.15)+.12*Math.cos(z*.2-x*.10));
  }
  const gas=nebulaSurface(scene,photo,cloudGeometry,feet,true);
  const stars=skyStars(scene,reduced);
  distantCloud(scene,photo,carina);
  const dust=stardust(scene,reduced);
  let last=null, velocity=0;
  return {
    reset(){ last=null;velocity=0;dust.reset(); },
    update(age, dt, player, interactive) {
      const distance=last ? last.distanceTo(feet.set(player.x,player.z)) : 0;
      const moving=interactive && player.grounded && distance > .025 && distance < 2.0;
      const strength=moving ? clamp(distance/Math.max(dt,.013)/5,0,1) : 0;
      velocity += (strength-velocity)*Math.min(1,dt*8);
      feet.set(player.x,player.z);
      last ??= new THREE.Vector2();
      last.copy(feet);
      bed.age.value=gas.age.value=stars.material.uniforms.age.value=age;
      bed.stride.value=gas.stride.value=velocity;
      stars.position.set(player.x*.90,0,player.z*.90);
      dust.update(dt,player,moving);
    },
  };
}
