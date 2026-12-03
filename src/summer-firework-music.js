import { Vector3 } from "three";
import { createMusicTrack } from "./music-track.js";

const level = .60;
const url = `${import.meta.env.BASE_URL}assets/audio/summer-fireworks.mp3`;

export function createFireworkMusic(template, settings, mixer) {
  const note = template.cloneNode(true);
  note.id = "firework-music-control";
  template.after(note);

  let active = false, mode = "idle", track, gain, request, stopTimer, volumeTimer, press;
  const anchor = new Vector3(), right = new Vector3();

  function show(next) {
    mode = next;
    note.classList.toggle("playing", next === "playing");
    const label = next === "idle" || next === "fading" ? "播放烟花音乐" : "停止烟花音乐";
    note.setAttribute("aria-label", label);
    note.title = label;
  }

  function reset(release = !active) {
    request = undefined;
    clearTimeout(stopTimer);
    clearInterval(volumeTimer);
    show("idle");
    if (!track) return;
    track.pause();
    if (release) {
      gain?.disconnect();
      gain = undefined;
      track.removeAttribute("src");
      track.load();
      track = undefined;
    } else if (track.currentTime !== 0) track.currentTime = 0;
  }

  function prepare() {
    if (track) return;
    const media = createMusicTrack(url);
    track = media;
    media.preload = "auto";
    for (const event of ["ended", "error"]) {
      media.addEventListener(event, () => {
        if (track === media) reset(event === "error" || !active);
      }, { once: event === "error" });
    }
  }

  function fade(target, seconds) {
    clearInterval(volumeTimer);
    if (gain) {
      gain.fade(target, seconds);
      return;
    }
    const from = track.volume;
    const start = performance.now();
    volumeTimer = setInterval(() => {
      const t = Math.min(1, (performance.now() - start) / (seconds * 1000));
      track.volume = from + (target * settings.volume - from) * t;
      if (t === 1) clearInterval(volumeTimer);
    }, 30);
  }

  function stop(seconds) {
    request = undefined;
    clearTimeout(stopTimer);
    if (!track || track.paused || mode === "loading") { reset(); return; }
    show("fading");
    fade(0, seconds);
    stopTimer = setTimeout(() => reset(), seconds * 1000);
  }

  async function toggle() {
    if (!active || document.hidden || !settings.enabled || !settings.volume) return;
    if (mode === "playing" || mode === "loading") { stop(1.5); return; }

    prepare();
    const restarting = mode === "fading";
    clearTimeout(stopTimer);
    const attempt = {};
    request = attempt;
    show("loading");
    try {
      const unlock = mixer.activate();
      gain ??= mixer.connectMusic(track, 0);
      if (!restarting && !gain) track.volume = 0;
      const playing = track.play();
      const [unlocked] = await Promise.all([unlock, playing]);
      if (request !== attempt) return;
      if (gain && !unlocked) { reset(true); return; }
      fade(level, 2);
      show("playing");
    } catch {
      if (request === attempt) reset(true);
    }
  }

  note.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    press = { id: event.pointerId, x: event.clientX, y: event.clientY };
    note.setPointerCapture(event.pointerId);
  });
  note.addEventListener("pointerup", event => {
    if (press?.id !== event.pointerId) return;
    const tapped = Math.hypot(event.clientX - press.x, event.clientY - press.y) < 12;
    press = undefined;
    if (tapped) void toggle();
  });
  note.addEventListener("lostpointercapture", () => { press = undefined; });
  note.addEventListener("click", event => {
    event.stopPropagation();
    if (event.detail === 0) void toggle();
  });
  show("idle");

  function setActive(next) {
    if (next === active) return;
    active = next;
    if (active) prepare();
    else {
      press = undefined;
      note.disabled = true;
      note.classList.remove("visible");
      stop(3);
    }
  }

  return {
    setActive,
    interrupt() { setActive(false); reset(true); },
    setVolume() { if (!settings.enabled || !settings.volume) reset(); },
    position(camera, avatar, speech) {
      if (!active || press) return;
      camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      const view = note.parentElement.getBoundingClientRect();
      const bubble = speech.hidden ? null : speech.getBoundingClientRect();
      let visible = false;
      for (const side of [1, -1]) {
        anchor.copy(avatar.position).addScaledVector(right, side * 1.55);
        anchor.y += 1.1;
        anchor.project(camera);
        const x = (anchor.x + 1) * view.width / 2;
        const y = (1 - anchor.y) * view.height / 2;
        if (anchor.z < -1 || anchor.z > 1 || x < 24 || y < 24 ||
            x > view.width - 24 || y > view.height - 24) continue;
        if (bubble && x + view.left + 24 > bubble.left && x + view.left - 24 < bubble.right &&
            y + view.top + 24 > bubble.top && y + view.top - 24 < bubble.bottom) continue;
        note.style.left = `${x}px`;
        note.style.top = `${y}px`;
        visible = true;
        break;
      }
      note.disabled = !visible;
      note.classList.toggle("visible", visible);
    },
  };
}
