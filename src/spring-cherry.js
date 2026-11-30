import * as THREE from "three";
import { seeded, terrainHeight } from "./map.js";
import { SPRING_TREES, cherryScale } from "./spring-layout.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const bark = new THREE.MeshLambertMaterial({ color: 0x826a58 });
const clusterMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x513341, emissiveIntensity: .12 });
const flowerMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide });
const palette = [0xfbeaf0, 0xf4d4df, 0xedbed1, 0xe8b0c8, 0xdfa6be].map(hex => new THREE.Color(hex));
function roundedCluster(columns, rows) {
  const geometry = new THREE.SphereGeometry(1, columns, rows);
  const positions = geometry.attributes.position;
  // Keep the sphere's continuous normals across the UV seam for this shallow distortion.
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const radius = 1 + .067 * Math.sin(4 * x + 3 * y) * Math.sin(3 * z - y) + .036 * Math.cos(7 * y - 4 * z);
    positions.setXYZ(i, x * radius, y * radius, z * radius);
  }
  return geometry;
}

const clusterGeometry = roundedCluster(8, 4);
const featuredClusterGeometry = roundedCluster(10, 6);

function blossomGeometry() {
  const positions = [], colors = [], indices = [];
  const pink = new THREE.Color(0xf8dde3), blush = new THREE.Color(0xd995ad), heart = new THREE.Color(0xf0d396);
  const color = new THREE.Color();
  const outline = [[0,.09],[.19,.20],[.29,.48],[.27,.68],[.16,.82],[.05,.86],
    [0,.82],[-.08,.86],[-.20,.79],[-.29,.63],[-.29,.43],[-.16,.19]];
  function vertex(x, y, z, shade) {
    positions.push(x, y, z);
    colors.push(shade.r, shade.g, shade.b);
  }
  for (let petal = 0; petal < 5; petal++) {
    const angle = petal * Math.PI * 2 / 5, c = Math.cos(angle), s = Math.sin(angle);
    const a = positions.length / 3;
    vertex(-s * .42, c * .42, .053, pink);
    for (const [x,y] of outline) {
      color.copy(blush).lerp(pink, THREE.MathUtils.smoothstep(y,.10,.58));
      vertex(x*c-y*s, x*s+y*c, y*y*.19, color);
    }
    for (let i = 0; i < outline.length; i++) indices.push(a,a+1+i,a+1+(i+1)%outline.length);
  }
  const middle = positions.length / 3;
  vertex(0,0,.075,heart);
  for (let i=0;i<10;i++) {
    const angle=i*Math.PI/5;
    vertex(.126*Math.cos(angle),.126*Math.sin(angle),.036,heart);
  }
  for (let i=0;i<10;i++) indices.push(middle,middle+1+i,middle+1+(i+1)%10);
  const result = new THREE.BufferGeometry();
  result.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  result.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  result.setIndex(indices);
  result.computeVertexNormals();
  return result;
}

const flowerGeometry = blossomGeometry();

function taperedTube(curve, base, tip, segments, sides) {
  const tube = new THREE.TubeGeometry(curve, segments, 1, sides);
  const p = tube.attributes.position;
  for (let row = 0; row <= segments; row++) {
    const t = row / segments, center = curve.getPointAt(t);
    const radius = THREE.MathUtils.lerp(base, tip, t ** .79) * (1 + .13 * Math.exp(-t*20));
    for (let side = 0; side <= sides; side++) {
      const at = row * (sides + 1) + side;
      p.setXYZ(at, center.x + (p.getX(at) - center.x)*radius,
        center.y + (p.getY(at) - center.y)*radius, center.z + (p.getZ(at) - center.z)*radius);
    }
  }
  tube.computeVertexNormals();
  return tube;
}

const limbs = [
  { t:.39, elbow:[-2.38,3.34,.61], tip:[-5.15,4.5,1.16], width:.26, spread:1.23 },
  { t:.47, elbow:[1.21,3.62,1.45], tip:[3.79,4.48,2.70], width:.235, spread:1.09 },
  { t:.58, elbow:[1.56,4.19,-.04], tip:[5.37,5.46,-.83], width:.245, spread:1.32 },
  { t:.66, elbow:[-1.55,4.34,-1.07], tip:[-3.95,5.59,-2.74], width:.206, spread:1.22 },
  { t:.76, elbow:[.13,4.64,-1.57], tip:[.98,6.14,-3.37], width:.174, spread:1.17 },
  { t:.83, elbow:[-1.19,5.03,.69], tip:[-2.40,6.29,1.40], width:.148, spread:.98 },
  { t:.94, elbow:[.08,5.7,.02], tip:[1.51,6.96,.37], width:.143, spread:1.07 },
];

function batch(name, geometry, material, items) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  mesh.name = name;
  const object = new THREE.Object3D();
  const forward = V(0,0,1);
  for (const [index, item] of items.entries()) {
    object.position.copy(item.position);
    object.scale.copy(item.scale);
    if (item.normal) {
      object.quaternion.setFromUnitVectors(forward,item.normal);
      object.rotateZ(item.roll);
    } else object.rotation.copy(item.rotation);
    object.updateMatrix();
    mesh.setMatrixAt(index,object.matrix);
    mesh.setColorAt(index,item.color);
  }
  return mesh;
}

function createCherryTree(seed, featured = false, reduced = false) {
  const random = () => {
    seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
    return seed / 4294967296;
  };
  const range = (min,max) => min + (max-min)*random();
  const tree = new THREE.Group();
  tree.name = "Spring S3.1.1 cherry tree";
  const leader = new THREE.CatmullRomCurve3([V(0,-.21,0),V(-.19,1.05,.13),V(-.47,2.32,.18),V(-.22,3.54,-.1),V(.18,4.45,-.38),V(-.05,5.68,-.42)]);
  const trunk = new THREE.Mesh(taperedTube(leader,.53,.09,16,9),bark);
  trunk.name = "Trunk";
  tree.add(trunk);
  for (const [index, limb] of limbs.entries()) {
    const origin = leader.getPoint(limb.t);
    const group = new THREE.Group();
    group.name = `Main limb ${index+1}`;
    group.position.copy(origin);
    tree.add(group);
    const elbow = V(...limb.elbow).sub(origin), tip = V(...limb.tip).sub(origin);
    const axis = tip.clone().sub(elbow);
    const sideways = V(-axis.z,0,axis.x).normalize();
    const main = new THREE.CatmullRomCurve3([V(0,0,0),elbow.clone().multiplyScalar(.53).add(V(0,.14,0)),elbow,tip]);
    const branches = [taperedTube(main,limb.width,.022,featured ? 11 : 8,featured ? 8 : 6)], sprigs = [];
    const drawClusters = [], drawFlowers = [];
    let canopySeed = 9241 + index * 7187;
    const canopyRandom = () => {
      canopySeed = (Math.imul(canopySeed, 1664525) + 1013904223) >>> 0;
      return canopySeed / 4294967296;
    };

    function spray(at, width, drift, count) {
      for (let i=0;i<count;i++) {
        const angle = i*2.39996+range(-.30,.30), r=width*Math.sqrt(random());
        const x=Math.cos(angle)*r*1.15, z=Math.sin(angle)*r*.72;
        const height=range(-.22,.31) + .14*(1-r/width);
        const position=at.clone().addScaledVector(drift,x*.92).addScaledVector(sideways,z*.90).add(V(0,height*.78,0));
        const size=width*range(.18,.31)*(1.06-.22*r/width);
        const tone=random();
        const color=palette[height<-.07?(tone<.52?3:4):tone<.23?0:tone<.70?1:2];
        sprigs.push({position, sample: i, scale:V(size*range(.95,1.65),size*range(.63,.95),size*range(.9,1.43)),
          rotation:new THREE.Euler(range(-.46,.46),angle,range(-.42,.42)),color});

        if ((i + index) % 3 === 0) {
          const normal=V(Math.cos(angle)*.81,range(-.38,.83),Math.sin(angle)*.86).normalize();
          const bloomSize=range(.115,.205)*(index < 3 ? 1.11 : .92);
          sprigs.at(-1).flower = {normal, size: bloomSize, roll: range(0,6.28),
            color: palette[random()<.65?0:1]};
        }
      }
    }
    const drift=V(axis.x,0,axis.z).normalize();
    spray(tip.clone().add(V(0,.16,0)),limb.spread,drift,23);
    for (let j=0;j<3;j++) {
      const side = j===1?-1:1, t=[.46,.62,.77][j];
      const start = main.getPoint(t);
      const end = start.clone().addScaledVector(drift,range(.79,1.45))
        .addScaledVector(sideways,side*range(.60,1.43))
        .add(V(0,range(.35,.84)+(j===2?-.20:0),0));
      const bend = start.clone().lerp(end,.52).add(V(0,.11,0)).addScaledVector(drift,.19);
      const branch = new THREE.QuadraticBezierCurve3(start,bend,end);
      branches.push(taperedTube(branch,limb.width*(.41-t*.25),.011,featured ? 6 : 4,featured ? 6 : 5));
      spray(end,limb.spread*range(.61,.85),drift,12);
      if (j !== 1) {
        const fork = branch.getPoint(.62);
        const shortTip = fork.clone().addScaledVector(sideways,side*.46)
          .addScaledVector(drift,.64).add(V(0,range(-.24,.28),0));
        branches.push(taperedTube(new THREE.QuadraticBezierCurve3(fork,fork.clone().lerp(shortTip,.52).add(V(0,.10,0)),shortTip),.029,.007,featured ? 4 : 3,5));
        spray(shortTip,limb.spread*.36,drift,5);
      }
    }
    // A few openly visible blooms on the lower, forward-facing sprigs.
    if(index < 3) {
      for(let j=0;j<5;j++) {
        const at=main.getPoint(.74+j*.055).add(V(range(-.12,.12),range(-.12,.15),.22+j*.034));
        const normal=V(range(-.32,.33),range(.04,.42),1).normalize();
        const size=range(.14,.22);
        const blossom = {normal, size, roll: range(0,6.28), color: palette[j%2]};
        // Keep the original branch seed sequence, then place the detail on the nearest cluster.
        const nearest = sprigs.reduce((best, item) =>
          item.position.distanceToSquared(at) < best.position.distanceToSquared(at) ? item : best);
        nearest.edgeFlower = blossom;
      }
    }
    for (const [i, sprig] of sprigs.entries()) {
      const roll = canopyRandom();
      if (featured ? (i % 2 !== 0 && roll > .28 && !sprig.edgeFlower)
          : ((sprig.sample + index) % (reduced ? 5 : 4) !== 0 && !sprig.edgeFlower)) continue;
      const angle = sprig.rotation.y + canopyRandom() * .7;
      const tangent = V(Math.cos(angle),0,Math.sin(angle));
      const cross = V(-tangent.z,0,tangent.x);
      const neighboring = [];
      const lobes = featured && i % 3 !== 0 ? 2 : 1;
      for (let lobe = 0; lobe < lobes; lobe++) {
        const along = [0, .64, -.68, .15][lobe];
        const across = [0, .27, .20, -.69][lobe];
        const reach = Math.max(sprig.scale.x, sprig.scale.z);
        const position = sprig.position.clone().addScaledVector(tangent,along*reach*.93)
          .addScaledVector(cross,across*reach);
        const drape = .58 * Math.cos(position.x * 1.73 + position.z * .91 + index * .71)
          + .19 * Math.sin(position.z * 2.76 - index);
        position.y += drape + [.15, -.18, .23][lobe] + (index >= 4 ? -.20 : .10);
        const variation = (featured ? .74 : .96) + .16 * canopyRandom();
        const scale = sprig.scale.clone().multiplyScalar(variation);
        scale.y *= 1.22 + canopyRandom() * .42;
        const rotation = sprig.rotation.clone();
        rotation.z += (canopyRandom()-.5)*.85;
        const tone = lobe === 0 ? sprig.color : palette[Math.floor(canopyRandom()*4)];
        const detail = {position, scale, rotation, color:tone};
        neighboring.push(detail);
        drawClusters.push(detail);
      }
      const hints = [sprig.flower, sprig.edgeFlower];
      if (featured && i % 3 === 0 && (index < 3 || i % 2 === 0)) {
        const phi = i * 2.39996;
        hints.push({normal:V(Math.cos(phi)*.72,-.32,
          index < 3 ? .64 + Math.sin(phi)*.28 : Math.sin(phi)).normalize(),
          size:.096 + canopyRandom()*.060,roll:phi,color:palette[i%2]});
      }
      if (!featured && i % (reduced ? 17 : 11) !== 0 && !sprig.edgeFlower) continue;
      for (const hint of hints) {
        if (!hint) continue;
        const direction = hint.normal;
        const support = ({position,scale,rotation}) => {
          const quaternion = new THREE.Quaternion().setFromEuler(rotation);
          const local = direction.clone().applyQuaternion(quaternion.clone().invert());
          const length = Math.hypot(local.x*scale.x,local.y*scale.y,local.z*scale.z);
          return position.clone().add(V(local.x*scale.x**2,local.y*scale.y**2,local.z*scale.z**2)
            .multiplyScalar(1.02/length).applyQuaternion(quaternion));
        };
        const position = neighboring.map(support).reduce((front,point) =>
          point.dot(direction) > front.dot(direction) ? point : front);
        drawFlowers.push({position,normal:direction,roll:hint.roll,
          scale:V(1.2,1.2,1.2).multiplyScalar(hint.size),color:hint.color});
      }
    }
    const branchMesh = new THREE.Mesh(mergeGeometries(branches),bark);
    branchMesh.name = "Branches";
    group.add(branchMesh,batch("Rounded blossom clusters",clusterGeometry,clusterMaterial,drawClusters),
      batch("Five-petal blossoms",flowerGeometry,flowerMaterial,drawFlowers));
    branches.forEach(geometry => geometry.dispose());
  }
  return tree;
}


export function addSpringCherryTrees(root, reduced) {
  const canopy = [], pondCanopy = [], flowers = [];
  const barkMaterial = bark.clone();
  const canopyMaterial = clusterMaterial.clone();
  const blossomsMaterial = flowerMaterial.clone();
  const random = seeded(32610);
  const frame = new THREE.Object3D();
  const instance = new THREE.Matrix4();
  const color = new THREE.Color();
  const variants = [[], [], [], []];
  for (const [index, tree] of SPRING_TREES.entries()) {
    variants[tree.featured ? 3 : index % 3].push(tree);
  }

  for (const [index, trees] of variants.entries()) {
    const featured = index === 3;
    const template = createCherryTree(24731 + index * 7159, featured, reduced);
    template.updateMatrixWorld(true);
    const wood = [], foliage = [], blossoms = [];
    template.traverse(mesh => {
      if (!mesh.isMesh) return;
      if (mesh.isInstancedMesh) {
        const destination = mesh.geometry === flowerGeometry ? blossoms : foliage;
        for (let n = 0; n < mesh.count; n++) {
          mesh.getMatrixAt(n, instance);
          mesh.getColorAt(n, color);
          destination.push({ matrix: new THREE.Matrix4().multiplyMatrices(mesh.matrixWorld, instance), color: color.clone() });
        }
        mesh.dispose();
      } else {
        wood.push(mesh.geometry.clone().applyMatrix4(mesh.matrixWorld));
        mesh.geometry.dispose();
      }
    });

    const branches = new THREE.InstancedMesh(mergeGeometries(wood), barkMaterial, trees.length);
    branches.name = featured ? "Spring cherry · pond tree trunk" : "Spring cherry · trunk batch";
    root.add(branches);
    wood.forEach(geometry => geometry.dispose());
    for (const [n, tree] of trees.entries()) {
      frame.position.set(tree.x, terrainHeight(tree.x, tree.z), tree.z);
      frame.rotation.y = tree.overhang === undefined ? random() * Math.PI * 2 : -tree.overhang;
      frame.scale.fromArray(cherryScale(tree));
      frame.updateMatrix();
      branches.setMatrixAt(n, frame.matrix);
      for (const [source, target] of [[foliage, featured ? pondCanopy : canopy], [blossoms, flowers]]) {
        for (const part of source) {
          target.push({ matrix: new THREE.Matrix4().multiplyMatrices(frame.matrix, part.matrix), color: part.color });
        }
      }
    }
  }

  function addLayer(name, parts, geometry, material) {
    const layer = new THREE.InstancedMesh(geometry, material, parts.length);
    layer.name = name;
    layer.userData.ignoreTouchOcclusion = true;
    for (const [n, { matrix, color: tint }] of parts.entries()) {
      layer.setMatrixAt(n, matrix);
      layer.setColorAt(n, tint);
    }
    root.add(layer);
  }
  addLayer("Spring cherry · blossom clusters", canopy, clusterGeometry, canopyMaterial);
  addLayer("Spring cherry · pond canopy", pondCanopy, featuredClusterGeometry, canopyMaterial);
  addLayer("Spring cherry · five-petal blossoms", flowers, flowerGeometry, blossomsMaterial);
  return { bark: barkMaterial, canopy: canopyMaterial, flowers: blossomsMaterial };
}
