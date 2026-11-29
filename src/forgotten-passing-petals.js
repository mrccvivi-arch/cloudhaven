import { Vector3 } from "three";

export function createPassingPetals(blooms, release) {
  const origin=new Vector3(), cooldowns=new Map();
  const nearby=[];
  let clock=0, inspectAt=0;
  return {
    reset(){
      clock=inspectAt=0;
      cooldowns.clear();
    },
    advance(dt, player, dx, dz, running){
      clock+=dt;
      const distance=Math.hypot(dx,dz);
      if(distance<.003||clock<inspectAt)return;
      inspectAt=clock+(running?.15:.24);
      nearby.length=0;
      const reach=running?3.65:3.1;
      for(const bloom of blooms){
        const p=bloom.position;
        if(Math.abs(p.y-player.y)>1.45||(cooldowns.get(bloom)??0)>clock)continue;
        const squared=(p.x-player.x)**2+(p.z-player.z)**2;
        if(squared>reach**2||bloom.eligible?.()===false)continue;
        nearby.push({bloom,squared});
      }
      nearby.sort((a,b)=>a.squared-b.squared);
      const drift=(running?2.15:.76)/distance;
      for(let i=0;i<Math.min(nearby.length,running?4:2);i++){
        const {bloom}=nearby[i];
        bloom.origin(origin);
        if(release(origin,bloom.ivory,-dx*drift,-dz*drift)){
          cooldowns.set(bloom,clock+2.5+(i%3)*.43);
          if(running&&i===0)release(origin,bloom.ivory,-dx*drift,-dz*drift);
        }
      }
    },
  };
}
