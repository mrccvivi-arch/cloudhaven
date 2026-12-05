import * as THREE from "three";
import { createObjectTap, createObjectTutorial } from "./object-touch.js";
import { jump, MOVE_SPEED } from "./motion.js";
import { createWalker } from "../previews/forgotten-space/layout.js";
import { s2 } from "../previews/forgotten-space/loop-layout.js";
import { createForgottenWorld, forgottenView } from "../previews/forgotten-space/world-content.js";
import { createFinalArt, finalLight } from "../previews/forgotten-space/final-art.js";
import { createDepartedLife } from "../previews/forgotten-space/departed-life.js";
import { createPlantLife } from "../previews/forgotten-space/plant-life.js";
import { createGoldenBreeze } from "./forgotten-golden-breeze.js";
import { createPassingPetals } from "./forgotten-passing-petals.js";
import { createRoseSway, getPassingBlooms, getGrowthAssets } from "../previews/forgotten-space/plantings.js";
import { createHumanDialogue, humanTiming } from "../previews/forgotten-space/human-dialogue.js";
import { createMusicTrack } from "./music-track.js";
import bloomUrl from "./causal-tree-bloom.mp3";
import { bindHumanMusic } from "../previews/forgotten-space/human-music.js";
import { expandForgottenCanopy } from "./forgotten-canopy.js";
import { createForgottenChoices } from "./forgotten-choices.js";
import { returnHeading } from "./forgotten-wayfinding.js";
import { createForgottenPortal } from "./forgotten-portal.js";
import { createPanoramaFrame, panoramaFog, panoramaLifeFade, panoramaZoom } from "./forgotten-panorama.js";

const realmLighting={
  sky:0xd4deeb, ground:0x79747b, ambient:.47,
  key:2.23,keyColor:0xffdfb5,keyPosition:[62,83,102],keyTarget:[-13,9,-4],
  fill:.79,fillColor:0x9db7e4,fillPosition:[-64,30,18],
  crown:110,crownColor:0xffca8b,crownPosition:[-15.7,13.5,8.2],crownRange:11.3,
  shadow:.61,shadowRadius:3.1,
};

export function createForgottenRealm({canvas,renderer,avatar,bubble,speech,hud,portalHint,panoramaButton,leave,collapseReturn}) {
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x0b0a09);
  scene.fog=new THREE.FogExp2(0x0b0a09,finalLight.depth);
  const explorationFar=390;
  const camera=new THREE.PerspectiveCamera(46,1,.09,explorationFar);
  const {world,rocks,plantGroup,plantVolumes,clock,motion,scenerySteps}=createForgottenWorld(s2,true,true,true);
  scene.add(world);
  const goldenBreeze=createGoldenBreeze(world);
  const sky=new THREE.HemisphereLight(realmLighting.sky,realmLighting.ground,realmLighting.ambient);
  const key=new THREE.DirectionalLight(realmLighting.keyColor,realmLighting.key);
  key.position.set(...realmLighting.keyPosition);
  key.target.position.set(...realmLighting.keyTarget);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-113,right:113,top:109,bottom:-105,near:1,far:300});
  key.shadow.mapSize.set(1536,1536);
  key.shadow.bias=-.00037;
  key.shadow.normalBias=.17;
  key.shadow.radius=realmLighting.shadowRadius;
  key.shadow.intensity=realmLighting.shadow;
  const fill=new THREE.DirectionalLight(realmLighting.fillColor,realmLighting.fill);
  fill.position.set(...realmLighting.fillPosition);
  // Soft local bounce for the living canopy and adjacent branches. It casts no shadow.
  const crown=new THREE.PointLight(realmLighting.crownColor,realmLighting.crown,realmLighting.crownRange);
  crown.position.set(...realmLighting.crownPosition);
  scene.add(sky,key,key.target,fill,crown);

  const life=createDepartedLife(world,1.825,Math.random,true);
  const canopy=expandForgottenCanopy(plantGroup.children[0]);
  const plants=createPlantLife(world,s2,getGrowthAssets(),canopy,Math.random,true);
  createFinalArt(world,plantGroup,plants.root)(true);
  const story=createForgottenChoices(world,plantGroup.children[0],getGrowthAssets(),crown,
    rocks.find(rock=>Array.isArray(rock.material)).material[0],motion.releaseTreePetal);
  const passingPetals=createPassingPetals([...getPassingBlooms(plantGroup),...plants.passingBlooms,...story.passingBlooms],
    motion.releasePassingPetal);
  const fitPanorama=createPanoramaFrame([...rocks,...scenerySteps,...plantGroup.children.slice(0,2),clock.root]);
  const swayRoses=createRoseSway(plantGroup);
  const exit=createForgottenPortal(false);
  world.add(exit.root);
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(2.2,2.2),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{amount:{value:.27}},
    vertexShader:"varying vec2 point;void main(){point=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"varying vec2 point;uniform float amount;void main(){gl_FragColor=vec4(.10,.073,.052,amount*(1.-smoothstep(.03,.50,length(point))));}",
  }));
  contact.rotation.x=-Math.PI/2;
  scene.add(contact);

  const music=bindHumanMusic(hud.querySelector("#forgotten-music"));
  let bloomTrack, gazeDelay=0, bloomLinePending=false;
  function stopBloom(){
    const track=bloomTrack;
    bloomTrack=undefined;
    if(track){
      track.pause();
      track.removeAttribute("src");
      track.load();
    }
    music.setDucked(false);
    gazeDelay=0;
    bloomLinePending=false;
  }

  function touchCausalTree(){
    if(gazeDelay>0)return;
    if(!story.touchTree()){
      setGaze(true);
      return;
    }
    guides[0].experienced=true;
    words.setQuiet(true);
    gazeDelay=2;
    const track=bloomTrack;
    if(!track)return;
    // Call play directly in the click/tap handler for Safari user activation.
    music.setDucked(true);
    void track.play().catch(()=>{
      if(bloomTrack===track)music.setDucked(false);
    });
  }

  const words=createHumanDialogue({
    show:(line,time,duration,source="human")=>bubble.show(line,time,duration,source),
    hide:()=>{bubble.dismiss("human");bubble.dismiss("human-interaction");speech.hidden=true;},
    updateCount:()=>{},
    storage:{getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)},
  });
  const ray=new THREE.Raycaster(), pointer=new THREE.Vector2(), hits=[];
  const occludes=(sight,_layer,distance)=>sight.intersectObjects(rocks,false).some(hit=>hit.distance<distance-.03);
  const touch=matchMedia("(pointer: coarse)").matches;
  const hitExit=createObjectTap(camera,occludes,touch?36:16);
  const showExit=createObjectTutorial(portalHint,camera,occludes);
  const gazeButton=hud.closest("#game").querySelector("#forgotten-gaze");
  const game=hud.closest("#game");
  const offerButton=game.querySelector("#forgotten-offer");
  const swordButton=game.querySelector("#forgotten-sword");
  const blackout=game.querySelector("#forgotten-collapse");
  const showOffer=createObjectTutorial(offerButton,camera,occludes);
  const showSword=createObjectTutorial(swordButton,camera,occludes);
  const promptPoint=new THREE.Vector3(), otherPrompt=new THREE.Vector3();
  const guide=hud.querySelector("#forgotten-wayfinder");
  const arrow=guide.querySelector("span");
  const stairNote=hud.querySelector("#forgotten-stair-note");
  const showGaze=createObjectTutorial(gazeButton,camera,occludes);
  const treeBase=story.treeAnchor;
  const lookAtTree=new THREE.Vector3(-24,13.2,5);
  const treeView=new THREE.Vector3();
  const endpointA=new THREE.Vector3(), endpointB=new THREE.Vector3(), closest=new THREE.Vector3();
  const stride=new THREE.Line3(endpointA,endpointB), playerPoint=new THREE.Vector3();
  let gazing=false,gazeBlend=0,seenStair=false,noteUntil=0,nextStairCheck=0,guideAngle;
  let active=false, panorama=false, walker, anchor, orbitClear, clockTime=0, lastRender=-Infinity;
  let oldExposure,oldShadows,oldAuto,oldShadowType, movingFrame=false, revealed=false;
  let orbit,wide,panoramaFrame=fitPanorama(camera.aspect,camera.fov);
  const target=new THREE.Vector3(), direction=new THREE.Vector3(), approach=new THREE.Vector3(), probe=new THREE.Vector3();

  function nearTree() {
    const p=walker.player;
    return Math.abs(p.y)<2.3 && Math.hypot(p.x-treeBase.x,p.z-treeBase.z)<9.5;
  }

  function setGaze(value){
    gazing=value;
    gazeButton.textContent=value?"继续探索":"触碰";
    gazeButton.setAttribute("aria-pressed",String(value));
    lastRender=-Infinity;
  }

  gazeButton.addEventListener("click",()=>{
    if(!active || panorama || gazeButton.disabled)return;
    if(gazing)setGaze(false);
    else if(nearTree()&&story.collapse<0)touchCausalTree();
  });

  function nearGrave(anchor){
    const p=walker.player;
    return Math.abs(p.y-story.cemeteryCenter.y)<1.6 && Math.hypot(p.x-anchor.x,p.z-anchor.z)<6.8;
  }
  const guides=[
    {text:"这棵树似乎暗藏玄机，要不要去摸一摸？",near:nearTree,done:()=>story.treeTouched},
    {text:"这里有一朵花，还有一把剑。",near:()=>nearGrave(story.cemeteryCenter),done:()=>story.offered},
  ];
  function updateGuides(eligible){
    for(const guide of guides){
      const near=guide.near();
      if(eligible&&near&&!guide.nearby&&!guide.done()&&words.time>=guide.next){
        if(words.guide(guide.text))guide.next=words.time+90000;
      }
      guide.nearby=near;
    }
  }
  offerButton.addEventListener("click",()=>{
    if(active&&!offerButton.disabled&&story.collapse<0&&nearGrave(story.flowerAnchor)){
      if(!story.offer())return;
      words.interaction("offering");
      guides[1].experienced=true;
    }
  });
  swordButton.addEventListener("click",()=>{
    if(!active||swordButton.disabled||story.collapse>=0||!nearGrave(story.swordAnchor))return;
    guides[1].experienced=true;
    words.setQuiet(true);
    story.pull();
    words.interaction("sword");
    fadeRealmMusic();
  });

  function showChoices(eligible,time){
    offerButton.disabled=!showOffer(eligible&&story.canOffer()&&nearGrave(story.flowerAnchor),story.flowerAnchor,null,"forgotten",time);
    swordButton.disabled=!showSword(eligible&&nearGrave(story.swordAnchor),story.swordAnchor,null,"forgotten",time);
    if(offerButton.disabled||swordButton.disabled)return;
    promptPoint.copy(story.flowerAnchor).project(camera);
    otherPrompt.copy(story.swordAnchor).project(camera);
    const width=game.clientWidth, height=game.clientHeight;
    if(Math.abs(promptPoint.x-otherPrompt.x)*width*.5<110 &&
       Math.abs(promptPoint.y-otherPrompt.y)*height*.5<54){
      const top=THREE.MathUtils.clamp((1-promptPoint.y)*height*.5-20,54,height-112);
      offerButton.style.top=`${top}px`;
      swordButton.style.top=`${top+52}px`;
    }
  }

  function checkStairs(p,time,eligible){
    if(!seenStair && eligible && time>=nextStairCheck){
      nextStairCheck=time+280;
      playerPoint.set(p.x,p.y+1,p.z);
      for(const stairs of scenerySteps){
        const [from,to]=stairs.userData.stairEnds;
        stairs.localToWorld(endpointA.copy(from));
        stairs.localToWorld(endpointB.copy(to));
        stride.closestPointToPoint(playerPoint,true,closest);
        if(Math.abs(closest.y-playerPoint.y)<3.05 && closest.distanceTo(playerPoint)<7.1){
          seenStair=true;
          noteUntil=time+4400;
          break;
        }
      }
    }
    stairNote.hidden=!eligible||time>=noteUntil;
  }

  function aim(dt){
    const yaw=panorama?panoramaFrame.yaw+wide.yaw:orbit.yaw;
    const pitch=panorama?panoramaFrame.pitch+wide.pitch:orbit.pitch;
    direction.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    const player=walker.player;
    if(panorama){
      target.copy(panoramaFrame.target);
      camera.position.copy(target).addScaledVector(direction,panoramaFrame.distance*wide.zoom);
    }else{
      const {distance}=orbit;
      approach.lerp(probe.set(player.x,player.y+1.12,player.z),1-Math.exp(-dt*13));
      target.copy(approach);
      ray.set(target,direction);
      ray.near=.02;ray.far=distance+.22;
      hits.length=0;
      ray.intersectObjects(rocks,false,hits);
      let clear=hits.length?Math.max(.48,hits[0].distance-.36):distance;
      for(let t=.55;t<clear;t+=.34){
        probe.copy(target).addScaledVector(direction,t);
        if(plantVolumes.some(v=>probe.y>v.bottom&&probe.y<v.top&&Math.hypot(probe.x-v.x,probe.z-v.z)<v.radius+.18)){
          clear=Math.max(.48,t-.22);
          break;
        }
      }
      orbitClear=clear<orbitClear?clear:THREE.MathUtils.damp(orbitClear,clear,8,dt);
      camera.position.copy(target).addScaledVector(direction,orbitClear);
    }
    if(!panorama){
      gazeBlend=THREE.MathUtils.damp(gazeBlend,gazing?1:0,3.8,dt);
      if(gazeBlend>.001){
        const fit=Math.max(1,1.04/camera.aspect);
        treeView.set(-15,10.2,5+57*fit);
        camera.position.lerp(treeView,gazeBlend);
        target.lerp(lookAtTree,gazeBlend);
      }
    }
    camera.lookAt(target);
    if(panorama)camera.rotateZ(panoramaFrame.roll);
  }

  function setPanorama(value){
    panorama=value;
    scene.fog.density=value?panoramaFog:finalLight.depth;
    camera.far=value?panoramaFrame.clip:explorationFar;
    camera.updateProjectionMatrix();
    if(value){setGaze(false);gazeBlend=0;}
    showGaze(false);
    gazeButton.classList.remove("gaze-docked");
    gazeButton.disabled=true;
    panoramaButton.textContent=value?"返回探索":"全景观察";
    panoramaButton.setAttribute("aria-pressed",String(value));
    hud.closest("#game").classList.toggle("forgotten-wide",value);
    showExit(false);
    lastRender=-Infinity;
  }
  function resize(){
    const {width,height}=canvas.getBoundingClientRect();
    if(width&&height){
      camera.aspect=width/height;
      panoramaFrame=fitPanorama(camera.aspect,camera.fov);
      if(panorama)camera.far=panoramaFrame.clip;
      camera.updateProjectionMatrix();
    }
    lastRender=-Infinity;
  }
  function enter(){
    if(active)return;
    active=true;
    revealed=false;
    walker=createWalker(s2.spawn,s2);
    const p=walker.player;
    anchor=p.y;
    approach.set(p.x,p.y+1.12,p.z);
    orbit={...forgottenView.orbit};
    wide={yaw:0,pitch:0,zoom:1};
    orbitClear=orbit.distance;
    gazeBlend=0;
    setGaze(false);
    noteUntil=nextStairCheck=0;
    avatar.root.position.set(p.x,p.y,p.z);
    avatar.root.rotation.y=orbit.yaw;
    avatar.reset();
    scene.add(avatar.root);
    oldExposure=renderer.toneMappingExposure;
    oldShadows=renderer.shadowMap.enabled;
    oldAuto=renderer.shadowMap.autoUpdate;
    oldShadowType=renderer.shadowMap.type;
    renderer.toneMappingExposure=1;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.type=THREE.PCFShadowMap;
    renderer.shadowMap.needsUpdate=true;
    setPanorama(false);
    resize();
    story.reset();
    motion.resetCollapse();
    passingPetals.reset();
    goldenBreeze.reset();
    blackout.hidden=true;
    motion.activate();
    life.activate();
    plants.activate();
    words.enter();
    for(const guide of guides){
      guide.next=guide.experienced?60000:0;
      guide.nearby=false;
    }
    music.enter();
    const track=createMusicTrack(bloomUrl);
    bloomTrack=track;
    track.preload="auto";
    const restoreBackground=()=>{if(bloomTrack===track)music.setDucked(false);};
    track.addEventListener("ended",()=>{
      restoreBackground();
      if(bloomTrack===track&&track.ended&&story.treeTouched)
        bloomLinePending=gazing||nearTree();
    });
    track.addEventListener("error",restoreBackground);
    track.load();
    hud.hidden=false;
  }

  function fadeRealmMusic(){
    music.fadeOut();
    stopBloom();
  }

  function stop(){
    if(!active)return;
    active=false;
    fadeRealmMusic();
    words.leave();
    speech.style.removeProperty("opacity");
    showChoices(false,0);
    blackout.hidden=true;
    motion.resetCollapse();
    passingPetals.reset();
    goldenBreeze.clear();
    motion.deactivate();
    life.deactivate();
    plants.deactivate();
    setGaze(false);
    setPanorama(false);
    hud.hidden=true;
    renderer.shadowMap.enabled=oldShadows;
    renderer.shadowMap.autoUpdate=oldAuto;
    renderer.shadowMap.type=oldShadowType;
    renderer.toneMappingExposure=oldExposure;
  }
  function tap(x,y){
    if(panorama||story.collapse>=0)return;
    const rect=canvas.getBoundingClientRect();
    pointer.set(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height);
    ray.setFromCamera(pointer,camera);
    ray.near=0;ray.far=Infinity;
    const moon=ray.intersectObjects(avatar.touchMeshes,false)[0];
    if(!gazing&&nearTree()&&hitExit(rect,pointer,ray,moon,story.treeHit,"forgotten")){
      touchCausalTree();
    }else if(!gazing && exit.near(walker.player) && hitExit(rect,pointer,ray,moon,exit.hit,"forgotten")){
      leave();
    }else if(moon && !occludes(ray,"forgotten",moon.distance))words.touch();
  }

  function step(time,elapsed,runningTime,movement,running,blocked){
    clockTime+=runningTime;
    story.update(runningTime,Boolean(bloomTrack&&!bloomTrack.paused&&!bloomTrack.ended));
    const collapse=story.collapse;
    const collapsing=collapse>=0;
    if(gazeDelay>0){
      gazeDelay=Math.max(0,gazeDelay-runningTime);
      if(gazeDelay===0&&!blocked&&!panorama&&!collapsing)setGaze(true);
    }
    const fall=Math.max(0,collapse-2);
    motion.update(runningTime,runningTime,!collapsing);
    swayRoses(runningTime);
    const p=walker.player;
    // The first buds wait for the entrance fade, including on slow devices.
    if(!blocked)revealed=true;
    if(revealed){
      life.advance(runningTime,!collapsing);
      if(!collapsing)plants.advance(runningTime,camera,p,false);
    }
    const [x,z]=blocked||panorama||collapsing?[0,0]:movement;
    const strength=Math.hypot(x,z);
    if(gazing&&strength>.075)setGaze(false);
    const moving=strength>.025 || !p.grounded;
    const quiet=collapsing||story.opening||Boolean(bloomTrack&&!bloomTrack.paused&&!bloomTrack.ended);
    words.setQuiet(quiet);
    if(bloomLinePending){
      if(collapsing||(!gazing&&!nearTree()))bloomLinePending=false;
      else if(!blocked&&!quiet&&!panorama){
        words.interaction("tree");
        bloomLinePending=false;
      }
    }
    if(!blocked)updateGuides(!quiet&&!panorama&&!gazing);
    words.advance(blocked?0:runningTime*1000,moving,panorama);
    goldenBreeze.update(runningTime,p,!blocked&&!panorama&&!collapsing&&!gazing);
    if(!moving && !movingFrame && time-lastRender<(panorama?58:42) && !blocked&&!collapsing)return;
    movingFrame=moving;
    const speed=(running||touch&&strength>.74)?MOVE_SPEED:MOVE_SPEED*.57;
    const dt=Math.min(.048,elapsed);
    const vx=(Math.cos(orbit.yaw)*x+Math.sin(orbit.yaw)*z)*speed;
    const vz=(-Math.sin(orbit.yaw)*x+Math.cos(orbit.yaw)*z)*speed;
    const steps=Math.max(1,Math.ceil(dt/.010));
    const beforeX=p.x,beforeZ=p.z;
    for(let i=0;i<steps;i++)walker.step(vx*dt/steps,vz*dt/steps,dt/steps);
    if(p.grounded)anchor=p.y;
    if(!blocked&&!panorama&&!collapsing){
      const canShed=p.grounded&&strength>.025;
      passingPetals.advance(runningTime,p,canShed?p.x-beforeX:0,canShed?p.z-beforeZ:0,running||touch&&strength>.74);
    }
    const moved=Math.hypot(p.x-beforeX,p.z-beforeZ)>.001;
    if(moved){
      const turn=Math.atan2(beforeX-p.x,beforeZ-p.z)-avatar.root.rotation.y;
      avatar.root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,13*dt);
    }
    avatar.root.position.set(p.x,p.y,p.z);
    avatar.update(dt,moved,p.grounded,p.vy,0,0,(running||touch&&strength>.74)&&moved?1:0);
    contact.position.set(p.x,anchor+.1,p.z);
    contact.material.uniforms.amount.value=.34/(1+Math.max(0,p.y-anchor)*.65);
    clock.update(clockTime);
    aim(dt);
    if(collapsing){
      const tremor=(1-THREE.MathUtils.smoothstep(collapse,4,6))*.16;
      camera.position.x+=Math.sin(collapse*18)*tremor;
      camera.position.y+=Math.sin(collapse*23)*tremor*.52;
      if(fall>0)motion.collapse(fall,p,camera);
      blackout.hidden=collapse<5;
      blackout.style.opacity=String(THREE.MathUtils.smoothstep(collapse,5,7));
      if(collapse>=7)collapseReturn();
    }
    const exploring=!blocked&&!panorama&&!collapsing;
    showChoices(exploring&&!gazing,time);
    const allowed=exploring&&!gazing&&exit.near(p);
    exit.update(allowed,dt);
    const visible=showExit(allowed,exit.anchor,exit.hit,"forgotten",time);
    portalHint.disabled=!visible;
    const canGaze=exploring&&(gazing||nearTree());
    const anchored=!gazing&&showGaze(canGaze,story.treeAnchor,story.treeHit,"forgotten",time);
    gazeButton.classList.toggle("gaze-docked",canGaze&&gazing);
    gazeButton.classList.toggle("visible",canGaze&&(gazing||anchored));
    gazeButton.disabled=!canGaze||(!gazing&&!anchored);
    guide.hidden=!exploring||gazing||visible;
    if(!guide.hidden){
      const heading=Math.round(returnHeading(p,orbit.yaw));
      if(heading!==guideAngle){
        guideAngle=heading;
        arrow.style.transform=`rotate(${heading}deg)`;
      }
    }
    checkStairs(p,time,exploring&&!gazing);

    bubble.update(avatar.root,camera,words.time,blocked||panorama||(collapsing&&words.current?.interaction!=="sword"));
    if(words.current&&!speech.hidden){
      const age=words.time-words.current.start;
      speech.style.opacity=Math.min(1,age/humanTiming.fade,(words.current.duration-age)/humanTiming.fade).toFixed(3);
    }
    life.draw(camera,panorama?panoramaLifeFade:finalLight.distantLife,fall);
    renderer.render(scene,camera);
    lastRender=time;
  }

  return {
    enter, stop, step, tap, resize, pauseMusic:music.pause,
    fadeMusic:fadeRealmMusic, releaseMusic(){stopBloom();music.leave();}, restoreMusic(){if(story.collapse<0)music.enter();},
    jump(){if(!panorama&&story.collapse<0){if(gazing)setGaze(false);jump(walker.player);}},
    togglePanorama(){if(story.collapse<0)setPanorama(!panorama);},
    look(dx,dy){
      if(gazing||story.collapse>=0)return;
      const view=panorama?wide:orbit;
      view.yaw-=dx*.0054;
      const basePitch=panorama?panoramaFrame.pitch:0;
      view.pitch=THREE.MathUtils.clamp(basePitch+view.pitch+dy*.0043,-.64,1.30)-basePitch;
      lastRender=-Infinity;
    },
    zoom(delta){
      if(gazing||story.collapse>=0)return;
      if(panorama)wide.zoom=THREE.MathUtils.clamp(wide.zoom*Math.exp(delta),panoramaZoom.min,panoramaZoom.max);
      else orbit.distance=THREE.MathUtils.clamp(orbit.distance*Math.exp(delta),3.2,34);
      lastRender=-Infinity;
    },
    nearExit(){return story.collapse<0&&!panorama&&!gazing&&exit.near(walker.player);},
  };
}
