import * as THREE from "three";
import { CYCLE_LENGTH, DAY_LENGTH } from "./day-night.js";

const vertexShader = `
precision highp float;
uniform float time,layer;
out vec2 st;out float fold;
void main(){
 float u=uv.x,v=uv.y, t=time*.19;
 float p=layer*2.13;
 float wave=sin(u*(8.6-layer*.85)+p+t+.92*sin(u*7.2-t*.42+p))+.38*sin(u*(17.-layer*1.9)-t*.69+p);
 float slope=layer==0.?.24:layer==1.?-.48:.36;
 float edge=-.34+layer*.20+.15*wave+.12*sin(u*3.2-.4+p*.62)+slope*(u-.46);
 float height=(.81+.24*sin(u*7.4+p+t*.6)+.10*sin(u*19.6-t*.6+p))*(1.-.25*layer);
 float x=mix(-1.18,1.18,u)+.080*sin(u*11.+p+t)+v*(.13*sin(u*11.+p+t*.57)-.055);
 // Wrap the V3 silhouette onto a fixed sector of the northern sky.
 float azimuth=x*1.02;
 float radius=151.+layer*5.+3.*sin(u*8.+p);
 vec3 worldPoint=vec3(radius*sin(azimuth),47.+49.*(edge+height*v),-radius*cos(azimuth));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(worldPoint,1.);
 st=uv;
 fold=.57+.43*sin(u*23.+p+t+1.7*sin(u*8.));
}
`;
const fragmentShader = `
precision highp float;in vec2 st;in float fold;
uniform float time,layer,visibility;out vec4 frag;
float hash(float x){return fract(sin(x*127.1+17.)*43758.5453);}
float noise(float x){float i=floor(x),t=fract(x);return mix(hash(i),hash(i+1.),t*t*(3.-2.*t));}
void main(){
 float u=st.x,v=st.y,t=time*.19;
 float x=u+.020*sin(v*3.+t*.4+u*12.)+.015*v*sin(u*52.+t*.54);
 float broad=noise(x*23.+layer*4.+t*.44);
 float textile=noise(x*159.+layer*6.+t*.66);
 float filament=pow(noise(x*275.+layer*9.+t*.38),2.8);
 float fiberLength=.44+.48*noise(x*78.+layer*8.);
 float threads=(.64*textile+.36*filament)*(1.-smoothstep(fiberLength-.14,fiberLength+.11,v));
 float top=.66+.22*noise(u*33.+t*.5)+.13*noise(x*86.-t*.32);
 float veil=smoothstep(0.,.09,v)*(1.-smoothstep(.23,top,v));
 float hem=exp(-pow((v-.16)*6.6,2.));
 float extent=smoothstep(.015,.13,u)*(1.-smoothstep(.87,.999,u));
 float sweep=noise(u*9.+2.*layer+t*.67);
 vec3 cyan=vec3(.46,.86,.85), lilac=vec3(.74,.61,.92), silver=vec3(.94,.99,1.);
 float colorFlow=smoothstep(.12,.77,v*.81+.38*sweep);
 vec3 curtain=mix(cyan,lilac,colorFlow);
 float rim=exp(-pow((v-.095-.028*sweep)*19.,2.));
 float highlight=rim*smoothstep(.30,.85,.72*broad+.28*sweep);
 vec3 color=mix(curtain,silver,clamp(.25*hem+.74*highlight,0.,1.));
 float amount=veil*extent*(.52+.25*broad+.23*threads)*(.64+.36*fold)*(.60+.40*hem);
 amount*=1.+.45*highlight;
 frag=vec4(color,min(amount*(layer==0.?.97:layer==1.?.31:.20),.94)*visibility);

}
`;

export function readWinterAurora(raw) {
  const aurora = { experienced: raw?.experienced === true, night: null };
  const night = raw?.night;
  if (night === "spent") aurora.night = night;
  else if ([night?.start, night?.fadeIn, night?.hold, night?.fadeOut].every(Number.isFinite)
      && night.start >= DAY_LENGTH && night.fadeIn >= 8 && night.fadeIn <= 12
      && night.hold >= 40 && night.hold <= 60 && night.fadeOut >= 10 && night.fadeOut <= 15
      && night.start + night.fadeIn + night.hold + night.fadeOut <= CYCLE_LENGTH) {
    aurora.night = { ...night, started: night.started === true };
  }
  return aurora;
}

export function createWinterAurora(parent) {
  const root = new THREE.Group();
  root.name = "Snow Sea aurora";
  root.visible = false;
  const geometry = new THREE.PlaneGeometry(1, 1, 220, 14);
  const time = { value: 0 };
  const visibility = { value: 0 };
  for (const layer of [2, 1, 0]) {
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, glslVersion: THREE.GLSL3,
      uniforms: { time, visibility, layer: { value: layer } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      toneMapped: false,
    });
    const ribbon = new THREE.Mesh(geometry, material);
    // The vertex shader places the curtain beyond the source geometry bounds.
    ribbon.frustumCulled = false;
    ribbon.renderOrder = -3 - layer;
    root.add(ribbon);
  }
  parent.add(root);
  return (age, opacity) => {
    root.visible = opacity > 0;
    if (root.visible) {
      time.value = age;
      visibility.value = opacity;
    }
  };
}

export function createAuroraSchedule(random = Math.random) {
  let activeNight;
  const between = (min, max) => min + random() * (max - min);
  const ease = (t) => t * t * (3 - 2 * t);
  return (state, elapsed, draw) => {
    const { worldTime, winterAurora } = state;
    if (worldTime < DAY_LENGTH || elapsed > worldTime) {
      winterAurora.night = null;
      activeNight = undefined;
      if (worldTime < DAY_LENGTH) return draw?.(0, 0);
    }
    if (!draw) {
      activeNight = undefined;
      return;
    }
    if (winterAurora.night === null) {
      const available = CYCLE_LENGTH - 1 - worldTime;
      if (available < 58 || (winterAurora.experienced && random() >= .4)) {
        winterAurora.night = "spent";
        return draw?.(0, 0);
      }
      const fadeIn = between(8, Math.min(12, available - 50));
      const fadeOut = between(10, Math.min(15, available - fadeIn - 40));
      const hold = between(40, Math.min(60, available - fadeIn - fadeOut));
      const latest = CYCLE_LENGTH - 1 - fadeIn - hold - fadeOut;
      winterAurora.night = {
        start: Math.min(worldTime + between(1, 6), latest), fadeIn, hold, fadeOut, started: false,
      };
    }

    const night = winterAurora.night;
    if (night === "spent" || worldTime < night.start) return draw?.(0, 0);
    const age = worldTime - night.start;
    const fadeAt = night.fadeIn + night.hold;
    if (age >= fadeAt + night.fadeOut) {
      winterAurora.experienced ||= activeNight === night;
      winterAurora.night = "spent";
      activeNight = undefined;
      return draw?.(0, 0);
    }
    if (!night.started) {
      if (age >= night.fadeIn) {
        winterAurora.night = "spent";
        return draw?.(0, 0);
      }
      night.started = true;
      activeNight = night;
    }
    if (activeNight !== night) return draw?.(0, 0);
    const opacity = age < night.fadeIn ? ease(age / night.fadeIn)
      : age > fadeAt ? ease(1 - (age - fadeAt) / night.fadeOut) : 1;
    draw(age, opacity);
  };
}
