import * as THREE from "three";
import { SUMMER_MOON_X, SUMMER_MOON_Z } from "./summer-light.js";

const urls = [
  new URL("./summer-cloud-textures/01-cumulus.png", import.meta.url).href,
  new URL("./summer-cloud-textures/02-towering.png", import.meta.url).href,
  new URL("./summer-cloud-textures/03-cotton.png", import.meta.url).href,
  new URL("./summer-cloud-textures/04-small.png", import.meta.url).href,
];

const sites = [
  [-126, 37, -44, 56], [-75, 36, -146, 50], [104, 34, -129, 48],
  [140, 51, 39, 53], [28, 47, 149, 48], [-105, 31, 88, 54],
  [-135, 66, -106, 32], [122, 59, -92, 28], [-34, 36, 120, 28],
];

const day = new THREE.Color(0xffffff);
const rain = new THREE.Color(0xaab6c6);
const dusk = new THREE.Color(0xffbca6);
const night = new THREE.Color(0x66739d);
let textures;
const { lerp, smoothstep } = THREE.MathUtils;

export function createSummerCloudSprites(parent) {
  return createCloudBillboards(parent, sites, (x, z) => x * SUMMER_MOON_X + z * SUMMER_MOON_Z < 0 ? .16 : .30,
    "Summer sky cloud billboards");
}

export function createCloudBillboards(parent, layout, nightOpacity, name) {
  if (typeof document === "undefined") return null;

  const group = new THREE.Group();
  group.name = name;
  parent.add(group);
  textures ??= Promise.all(urls.map(async url => {
    const texture = await new THREE.TextureLoader().loadAsync(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }));

  const tint = new THREE.Color();
  let sprites = [];
  const ready = textures.then(maps => {
    const materials = new Map();
    sprites = layout.map(([x, y, z, width], index) => {
      const map = maps[index % maps.length];
      const opacity = nightOpacity(x, z);
      const key = `${map.id}:${opacity}`;
      if (!materials.has(key)) {
        materials.set(key, new THREE.SpriteMaterial({
          map, transparent: true, opacity: 0, depthTest: true,
          depthWrite: false, fog: false, toneMapped: false,
        }));
      }
      const sprite = new THREE.Sprite(materials.get(key));
      sprite.position.set(x, y, z);
      sprite.scale.set(width, width * map.image.height / map.image.width, 1);
      sprite.renderOrder = -2;
      group.add(sprite);
      return { sprite, x, z, phase: index * 1.64, opacity };
    });
  });

  return {
    ready,
    setVisible(visible) { group.visible = visible; },
    update(time, darkness, look, overcast = 0) {
      const nightAmount = look ? Math.max(look.star, look.moon) : darkness;
      tint.copy(day).lerp(dusk, (look?.sunGlow ?? 0) * .36)
        .lerp(rain, overcast * .65).lerp(night, nightAmount);
      for (const { sprite, x, z, phase, opacity } of sprites) {
        sprite.position.x = x + 5 * Math.sin(time * .025 + phase);
        sprite.position.z = z + 3 * Math.sin(time * .018 + phase * .72);
        sprite.material.color.copy(tint);
        sprite.material.opacity = lerp(1 - overcast * .12, opacity,
          smoothstep(nightAmount, .02, .92));
      }
    },
  };
}
