import { Vector3 } from "three";
import { acquaintanceDays } from "./beijing-time.js";
import { MOON_LINES } from "./moon-lines.js";
import { affectionLevel, LEVELS } from "./affection.js";

const scenePriority = {
  "human-interaction": 2,
  altar: 4, "altar-idle": 3.5,
  winter: 2, "flight-dream": 2, "summer-firework-first-bloom": 2,
  "spring-entry": 3, "ginkgo-entry": 3,
  "spring-environment": 2, "spring-settled": 2, "ginkgo-listen": 2,
  "spring-touch": 1, "ginkgo-touch": 1,
};

export function createCompanionBubble(element) {
  const speech = element.querySelector("span");
  const hint = element.querySelector("small");
  const anchor = new Vector3();
  let expires = 0;
  let kind;
  let remaining = [], onLastShown;

  function canSee(avatar, camera) {
    if (!avatar.visible) return false;
    camera.updateMatrixWorld();
    anchor.copy(avatar.position);
    anchor.y += 1.92;
    anchor.project(camera);
    return anchor.z >= -1 && anchor.z <= 1 && Math.abs(anchor.x) <= 1 && Math.abs(anchor.y) <= 1;
  }

  function canPresent(time, source) {
    if (remaining.length && source === kind) return false;
    const active = scenePriority[kind] ?? 0;
    const next = scenePriority[source] ?? 0;
    return (time >= expires && !remaining.length) || (source === "altar" && kind === source) ||
      next > active || (next <= 1 && active === next);
  }

  function show(text, time, duration = 3650, source = "touch") {
    if (!canPresent(time, source)) return;
    element.style.opacity = "";
    speech.textContent = text;
    hint.hidden = source !== "introduction";
    element.classList.toggle("introducing", source === "introduction");
    expires = time + duration;
    kind = source;
    remaining = [];
    onLastShown = undefined;
    return true;
  }

  return {
    canSee, canPresent, show,
    isActive(time, source) { return (time < expires || remaining.length > 0) && (source === undefined || source === kind); },
    showSequence([first, ...rest], time, source, onShown) {
      if (!first || !show(first.text, time, first.duration, source)) return;
      remaining = rest;
      if (rest.length) onLastShown = onShown;
      else onShown?.();
      return true;
    },
    dismiss(source) {
      if (source !== undefined && kind !== source) return;
      if (source === undefined) {
        element.hidden = true;
        element.style.opacity = "";
      }
      expires = 0;
      kind = undefined;
      remaining = [];
      onLastShown = undefined;
      element.classList.remove("introducing");
    },
    update(avatar, camera, time, suppressed) {
      if (suppressed || (time >= expires && !remaining.length)) {
        element.hidden = true;
        return;
      }
      if (kind === "flight-dream" || kind === "summer-firework-first-bloom") element.style.opacity = Math.min(1, (expires - time) / 650).toFixed(3);
      const anchored = canSee(avatar, camera);
      element.hidden = !anchored && (!scenePriority[kind] || !avatar.visible);
      if (element.hidden) return;
      if (time >= expires) {
        const next = remaining.shift();
        speech.textContent = next.text;
        expires = time + next.duration;
        if (!remaining.length) {
          onLastShown?.();
          onLastShown = undefined;
        }
      }
      if (!anchored) anchor.set(0, .32, 0);
      const x = Math.max(35, Math.min(65, (anchor.x + 1) * 50));
      element.style.left = x.toFixed(2) + "%";
      element.style.top = Math.max(34, Math.min(68, (1 - anchor.y) * 50)).toFixed(2) + "%";
    },
  };
}

const panelLines = ["A60", "B3", "C28", "D29", "E11", "E30"].map((id) => MOON_LINES.find((line) => line.id === id));

export function relationshipDetails(state, now = Date.now()) {
  const points = state.affectionPoints;
  const level = affectionLevel(points);
  const current = LEVELS[level - 1];
  const next = LEVELS[level];
  return {
    level, points, current, next, progress: next ? points - current.minimum : undefined,
    span: next ? next.minimum - current.minimum : undefined,
    days: acquaintanceDays(state.firstMetDate, now),
    text: panelLines[level - 1].text,
  };
}

export function renderAffection(element, state) {
  const { level, points, current, next, progress, span, days, text } = relationshipDetails(state);
  element.querySelector("#affection-rank").textContent = `Lv.${level} · ${current.name}`;
  element.querySelector("#affection-points").textContent = next ? `亲密度：${points} / ${next.minimum}` : `亲密度：${points}`;
  const bar = element.querySelector("#affection-progress");
  bar.hidden = !next;
  if (next) {
    bar.max = span;
    bar.value = progress;
  }
  const following = element.querySelector("#affection-next");
  following.hidden = !next;
  following.textContent = next ? `下一阶段：${next.name}` : "";
  const elapsed = element.querySelector("#affection-days");
  elapsed.hidden = days === undefined;
  elapsed.textContent = days === undefined ? "" : `相识的第${days}天`;
  element.querySelector("#affection-line").textContent = `“${text}”`;
}
