import { Box3, Vector3 } from "three";
import { createObjectTutorial } from "./object-touch.js";

export function createFeatherPrompt(element, feather, moonMeshes, speech, camera, occludes, layer) {
  const screen = element.parentElement;
  const box = new Box3(), point = new Vector3();
  const gap = 6;

  function projectBounds(width, height) {
    const rect = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          point.set(x, y, z).project(camera);
          if (point.z < -1 || point.z > 1) continue;
          rect.left = Math.min(rect.left, (point.x + 1) * width / 2);
          rect.right = Math.max(rect.right, (point.x + 1) * width / 2);
          rect.top = Math.min(rect.top, (1 - point.y) * height / 2);
          rect.bottom = Math.max(rect.bottom, (1 - point.y) * height / 2);
        }
      }
    }
    return rect;
  }

  const place = () => {
    const view = screen.getBoundingClientRect();
    const { width, height } = view;
    feather.bounds(box);
    const body = projectBounds(width, height);
    box.makeEmpty();
    for (const mesh of moonMeshes) {
      mesh.updateWorldMatrix(true, false);
      box.expandByObject(mesh);
    }
    const avatar = projectBounds(width, height);
    const obstacles = [body, avatar].filter(rect => Number.isFinite(rect.left));
    if (!speech.hidden) {
      const bubble = speech.getBoundingClientRect();
      obstacles.push({
        left: bubble.left - view.left, right: bubble.right - view.left,
        top: bubble.top - view.top, bottom: bubble.bottom - view.top,
      });
    }
    const halfWidth = element.offsetWidth / 2, halfHeight = element.offsetHeight / 2;
    if(!Number.isFinite(body.top))return false;
    const midX=(body.left+body.right)/2;
    const above=body.top-gap-halfHeight;
    const candidates=[[midX,above],[midX-25,above],[midX+25,above],[midX,above-43]];
    const margin = 16;
    for (const [cx, cy] of candidates) {
      const x = Math.max(margin + halfWidth, Math.min(width - margin - halfWidth, cx));
      const y = Math.max(margin + halfHeight, Math.min(height - margin - halfHeight, cy));
      const overlaps = obstacles.some(rect =>
        x + halfWidth > rect.left - gap && x - halfWidth < rect.right + gap &&
        y + halfHeight > rect.top - gap && y - halfHeight < rect.bottom + gap);
      if(overlaps || y+halfHeight>body.top-gap || body.top-y>halfHeight+gap+46)continue;
      const leftPx = x.toFixed(1) + "px", top = y.toFixed(1) + "px";
      if (element.style.left !== leftPx) element.style.left = leftPx;
      if (element.style.top !== top) element.style.top = top;
      return true;
    }
    return false;
  };

  const tutorial = createObjectTutorial(element, camera, occludes, 0, place);
  return (eligible, time) => {
    const visible = tutorial(eligible, feather.anchor, feather.target, layer, time);
    if (element.disabled !== !visible) element.disabled = !visible;
  };
}
