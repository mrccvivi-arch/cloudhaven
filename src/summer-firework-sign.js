import * as THREE from "three";
import { part } from "./models.js";
import { islandHeight } from "./summer-layout.js";

function labelTexture(width, height, draw) {
  if (typeof document === "undefined") return new THREE.DataTexture(new Uint8Array(4), 1, 1);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createSummerFireworkSign(parent) {
  const sign = new THREE.Group();
  sign.name = "夏夜之约";
  sign.position.set(8, islandHeight(8, 41), 41);
  sign.rotation.y = Math.PI + .15;
  parent.add(sign);
  for (const x of [-.72, .72]) {
    part(sign, "box", 0xc49365, x, .66, -.09, .17, 1.45, .19);
  }
  part(sign, "box", 0xe4ba84, 0, 1.51, 0, 2.05, 1.13, .21);
  part(sign, "box", 0xf1ce9a, 0, 2.07, .015, 2.13, .10, .23);
  part(sign, "box", 0xd8ac76, 0, .96, .02, 2.08, .072, .22);

  const plaque = labelTexture(512, 256, ctx => {
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      ctx.strokeStyle = i % 2 ? "#93604022" : "#fff4cf66";
      ctx.beginPath();
      ctx.moveTo(0, i * 22);
      ctx.bezierCurveTo(151, i * 22 - 14, 294, i * 22 + 17, 512, i * 22 - 7);
      ctx.stroke();
    }
    ctx.textAlign = "center";
    ctx.font = '600 57px "Noto Sans CJK SC", sans-serif';
    ctx.fillStyle = "#65422f";
    ctx.fillText("夏夜之约", 256, 205);
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.98, 1.01),
    new THREE.MeshBasicMaterial({ map: plaque, transparent: true, depthWrite: false }));
  face.position.set(0, 1.52, .108);
  sign.add(face);

  const crescent = new THREE.Shape();
  crescent.moveTo(.12, .27);
  crescent.bezierCurveTo(-.43, .40, -.48, -.30, .03, -.29);
  crescent.quadraticCurveTo(.15, -.26, .23, -.15);
  crescent.bezierCurveTo(-.15, -.24, -.23, .19, .12, .27);
  const moonMat = new THREE.MeshStandardMaterial({ color: 0xffdf8c, emissive: 0xffb66a, emissiveIntensity: .09 });
  const moon = new THREE.Mesh(new THREE.ShapeGeometry(crescent, 15), moonMat);
  moon.position.set(.05, 2.24, .17);
  moon.material.side = THREE.DoubleSide;
  sign.add(moon);
  for (const [x, y, color] of [[-.62, 2.19, 0xef929a], [.47, 2.26, 0x78cdd7], [.70, 2.09, 0xc8a6ee]]) {
    const star = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4, radius = i % 2 ? .033 : .102;
      star[i ? "lineTo" : "moveTo"](Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    star.closePath();
    const ornament = new THREE.Mesh(new THREE.ShapeGeometry(star), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    ornament.position.set(x, y, .175);
    sign.add(ornament);
  }

  const messageTexture = (showing) => labelTexture(720, 348, ctx => {
    ctx.fillStyle = "#fff3dcd9";
    ctx.beginPath();
    ctx.moveTo(44, 9);
    ctx.arcTo(711, 9, 711, 339, 35);
    ctx.arcTo(711, 339, 9, 339, 35);
    ctx.arcTo(9, 339, 9, 9, 35);
    ctx.arcTo(9, 9, 711, 9, 35);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#c49c72";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#533d31";
    ctx.textAlign = "center";
    ctx.font = '700 49px "Noto Sans CJK SC", sans-serif';
    ctx.fillText("夏夜之约", 360, 78);
    ctx.font = '36px "Noto Sans CJK SC", sans-serif';
    for (const [line, y] of showing
      ? [["烟花已经开始啦。", 150], ["沿着亮起的栈桥走，", 233], ["就能找到属于我们的观赏位置。", 284]]
      : [["每当夜幕降临，", 135], ["这里的天空就会开满烟花。", 180], ["不妨留下来，看看夏天的夜晚。", 245], ["沿着栈桥走到尽头，回头看看小岛吧。", 302]]) {
      ctx.fillText(line, 360, y);
    }
  });
  const text = messageTexture(false), liveText = messageTexture(true);
  const message = new THREE.Sprite(new THREE.SpriteMaterial({
    map: text, transparent: true, depthWrite: false, opacity: 0,
  }));
  message.name = "Summer fireworks sign message";
  message.position.set(0, 3.67, 0);
  message.scale.set(5.14 * .85, 2.48 * .85, 1);
  message.renderOrder = 7;
  message.visible = false;
  sign.add(message);
  return {
    update(player, dt, night, showing) {
      message.material.map = showing ? liveText : text;
      const near = player && Math.hypot(player.x - sign.position.x, player.z - sign.position.z) < 6.4 && Math.abs(player.y - sign.position.y) < 2.6;
      message.material.opacity = THREE.MathUtils.damp(message.material.opacity, near ? 1 : 0, 6.5, dt);
      message.visible = message.material.opacity > .016;
      moonMat.emissiveIntensity = .09 + night * .36;
    },
    clear() { message.material.opacity = 0; message.visible = false; },
  };
}
