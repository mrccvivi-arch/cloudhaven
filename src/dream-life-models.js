import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const pearl = new T.Color(0xfff4e6);
const sphere = new T.SphereGeometry(1, 18, 12);
const ink = new T.MeshLambertMaterial({ color: 0x221839 });
const ivory = new T.MeshBasicMaterial({ color: 0xfff5da });
const vector = (x,y,z) => new T.Vector3(x,y,z);

function gem(parent, material, position, scale) {
  const mesh = new T.Mesh(sphere, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  parent.add(mesh);
  return mesh;
}

function surface(rows, cols, sample) {
  const points=[], colors=[], indices=[];
  for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++){
    const [p,c,a]=sample(i/rows,j/cols);
    points.push(...p);
    colors.push(c.r,c.g,c.b,a);
    if(i && j){
      const v=i*(cols+1)+j, u=v-cols-1;
      indices.push(u-1,v-1,u,u,v-1,v);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,4));
  geometry.computeVertexNormals();
  return geometry;
}

const silk = new T.MeshBasicMaterial({
  vertexColors: true, side: T.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
});

function fin(tint, tail) {
  const color=new T.Color(tint), blend=new T.Color();
  return surface(11,20,(r,v)=>{
    const u=2*v-1;
    const scallop=.86+.15*Math.cos(u*7.1)+.075*Math.cos(u*15);
    const fan=.025+.68*Math.sin(r*1.77);
    const p=tail ? [r*r*.22*Math.sin(u*4.2), u*fan, -r*(.49+.30*scallop)]
      : [r*(.37+.08*scallop), u*(.06+.20*r), -r*.33];
    const vein=Math.pow(Math.max(0,Math.cos(u*30)),6);
    blend.copy(color).lerp(pearl,r*.51+vein*.16);
    return [p,blend,(.81-r*.28)*(.94+vein*.06)];
  });
}

export function createGoldfishSchool(count) {
  const root=new T.Group();
  root.name="Wind goldfish";
  const fish=[];
  const bodyGeometry=sphere.clone();
  const p=bodyGeometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const t=p.getZ(i), fullness=.78+.27*t;
    p.setXYZ(i,p.getX(i)*.38*fullness,p.getY(i)*.46*fullness,t*.75);
  }
  bodyGeometry.computeVertexNormals();
  const colors=[0xf66c47,0xe99332,0xeb7f91,0xffeed7];
  const bodies=colors.map(color=>new T.MeshPhongMaterial({color,shininess:34,specular:0xffdfad,emissive:color,emissiveIntensity:.13}));
  const fins=colors.map(tint=>[fin(tint,true),fin(tint,false)]);
  for(let i=0;i<count;i++){
    const group=new T.Group();
    root.add(group);
    group.add(new T.Mesh(bodyGeometry,bodies[i%4]));
    const [tailMesh,small]=fins[i%4];
    const tail=new T.Group(); tail.position.z=-.66; group.add(tail);
    for(const side of [-1,1]){
      const lobe=new T.Mesh(tailMesh,silk);
      lobe.rotation.z=side*.57;
      lobe.rotation.y=side*.27;
      tail.add(lobe);
      gem(group,ink,[side*.227,.085,.49],[.078,.088,.079]);
      gem(group,ivory,[side*.278,.117,.525],[.018,.020,.017]);
    }
    const dorsal=new T.Mesh(small,silk);
    dorsal.position.set(0,.30,.05);
    dorsal.rotation.z=Math.PI*.5;
    dorsal.scale.set(1.08,.59,1.1);
    group.add(dorsal);
    const chest=new T.Group();
    for(const side of [-1,1]){
      const flap=new T.Mesh(small,silk);
      flap.position.set(side*.23,-.12,.16);
      flap.scale.x=side;
      chest.add(flap);
    }
    group.add(chest);
    fish.push({group,tail,dorsal,chest});
  }
  return {root,fish};
}

function tube(points,radius,segments=12) {
  return new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,radius,7,false);
}

export function createPearlSnail() {
  const root=new T.Group(); root.name="Pearl snail";
  const body=new T.Group(); root.add(body);
  const cream=new T.MeshPhongMaterial({color:0xffe6bd,shininess:30,emissive:0xf1aa78,emissiveIntensity:.12});
  gem(body,cream,[0,.35,-.35],[.98,.41,3.28]);
  gem(body,cream,[0,.64,1.29],[.79,.64,1.42]);
  const head=gem(body,cream,[0,1.22,2.22],[.65,.73,.81]);
  for(const side of [-1,1]){
    gem(body,ink,[side*.41,1.41,2.74],[.084,.111,.093]);
    gem(body,ivory,[side*.43,1.45,2.807],[.026,.026,.021]);
  }
  const antennae=[-1,1].map(side=>{
    const group=new T.Group(); group.position.set(side*.37,1.65,2.27);
    group.add(new T.Mesh(tube([vector(0,0,0),vector(side*.23,.55,.24),vector(side*.35,1,.38)],.094),cream));
    gem(group,cream,[side*.35,1,.38],[.14,.14,.14]);
    body.add(group);
    return group;
  });
  const shellColor=new T.Color(), lilac=new T.Color(0xa48fc5), pink=new T.Color(0xf5b9c8);
  const shell = surface(68,21,(s,v)=>{
    const phi=s*Math.PI*4.8, turn=v*2*Math.PI;
    const r=.08+1.65*s**1.24;
    const width=(.12+.76*s**1.45)*(1-.98*T.MathUtils.smoothstep(s,.983,1));
    const radial=r+width*.75*Math.cos(turn);
    shellColor.copy(lilac).lerp(pink,.5+.38*Math.sin(phi*.52+turn*.53)).lerp(pearl,.13+.27*Math.sin(turn)**2);
    return [[width*Math.sin(turn)*1.33,1.99+Math.sin(phi)*radial,-.71+Math.cos(phi)*radial],shellColor,1];
  });
  const shellMat=new T.MeshPhongMaterial({color:0xffffff,vertexColors:true,shininess:52,specular:0xffedf3,
    emissive:0x74528c,emissiveIntensity:.22,side:T.DoubleSide});
  const belly = new T.MeshPhongMaterial({color:0xc5aecf,shininess:43,specular:0xffe9ed,
    emissive:0x916eaa,emissiveIntensity:.20});
  gem(root,belly,[0,1.93,-.65],[.24,1.45,1.54]);
  root.add(new T.Mesh(shell,shellMat));
  const petals = new T.MeshPhongMaterial({color:0xebacf7,shininess:12,emissive:0xb75ace,emissiveIntensity:.22});
  const corns = [];
  for(let i=0;i<4;i++){
    const x=(i%2 ? 1 : -1)*(.29+.12*i), y=3.64-i*.10, z=-1.31+.38*i;
    for(let j=0;j<5;j++){
      const a=j*Math.PI*2/5;
      corns.push(sphere.clone().scale(.15,.09,.15).translate(x+Math.sin(a)*.18,y,z+Math.cos(a)*.18));
    }
    gem(root,ivory,[x,y+.09,z],[.12,.08,.12]);
  }
  root.add(new T.Mesh(mergeGeometries(corns),petals));
  corns.forEach(g=>g.dispose());
  return {root,body,head,antennae};
}

function wingShape(front) {
  const s=new T.Shape();
  s.moveTo(.04,.04);
  if(front){
    s.bezierCurveTo(.91,.47,1.69,2.26,3.29,2.55);
    s.bezierCurveTo(4.43,2.69,4.54,1.37,3.67,.65);
    s.bezierCurveTo(3.02,.06,1.55,-.36,.04,.04);
  } else {
    s.bezierCurveTo(1.5,-.12,3.19,.15,3.14,-1.02);
    s.bezierCurveTo(3.10,-2.11,2.15,-2.23,1.38,-1.84);
    s.bezierCurveTo(.68,-1.59,.31,-.78,.04,.04);
  }
  return s;
}

function wing() {
  const pale=new T.Color(0xfff7ef), blue=new T.Color(0x87c9ef), lilac=new T.Color(0xaf95e3), pink=new T.Color(0xecc5e7), tint=new T.Color();
  const group=new T.Group();
  for(const front of [true,false]){
    const shape=wingShape(front);
    const outline=shape.getPoints(15);
    const geo=surface(12,outline.length-1,(r,v)=>{
      const edge=outline[Math.round(v*(outline.length-1))];
      const x=edge.x*r+.07*(1-r), z=edge.y*r;
      const curve=.27*Math.sin(r*Math.PI)*Math.min(1,x)+.03*z;
      const vein=Math.pow(Math.max(0,Math.cos(v*74 + r*.64)),10)*r;
      tint.copy(pale).lerp(blue,T.MathUtils.smoothstep(r,.04,.65)*.83)
        .lerp(front?lilac:pink,T.MathUtils.smoothstep(r,.47,1)*.78).lerp(pearl,vein*.40+T.MathUtils.smoothstep(r,.95,1)*.36);
      return [[x,curve,z],tint,.90-r*.12];
    });
    group.add(new T.Mesh(geo,silk));
  }
  return group;
}

export function createSkyButterfly(){
  const root=new T.Group(); root.name="Pearl butterfly";
  const right=wing(), left=right.clone();
  left.scale.x=-1;
  root.add(left,right);
  const body=new T.MeshPhongMaterial({color:0x9a84ac,shininess:19,emissive:0x72588c,emissiveIntensity:.22});
  gem(root,body,[0,.03,-.30],[.24,.25,1.03]);
  gem(root,body,[0,.071,.55],[.28,.31,.49]);
  for(const side of [-1,1]){
    root.add(new T.Mesh(tube([vector(side*.10,.16,.79),vector(side*.28,.65,1.07),vector(side*.42,.93,1.27)],.029),body));
    gem(root,ivory,[side*.42,.93,1.27],[.064,.069,.062]);
  }
  return {root,left,right};
}
