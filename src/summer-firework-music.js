import { Vector3 } from "three";
import { createMusicTrack } from "./music-track.js";

// At the default master setting, -15.8 LUFS becomes about -27.9 LUFS,
// matching the winter feather and the Forgotten Realm's background music.
const level = .59;
const url = `${import.meta.env.BASE_URL}assets/audio/summer-fireworks.mp3`;

export function createFireworkMusic(panel, hud, settings, mixer) {
  const note = panel.querySelector("button");
  const button = hud.querySelector("button");
  const track = createMusicTrack(url);
  const anchor = new Vector3(), right = new Vector3();
  let active = false, request, gain, stopTimer, volumeTimer;
  const mediaVolume = () => level * settings.volume * .65;

  function show(state) {
    const label = state === "idle" ? "听一下音乐" : "停止音乐";
    panel.dataset.state = state;
    note.setAttribute("aria-label", label);
    button.textContent = label;
  }

  function reset() {
    request = undefined;
    clearTimeout(stopTimer);
    clearInterval(volumeTimer);
    stopTimer = volumeTimer = undefined;
    track.pause();
    if (track.currentTime !== 0) track.currentTime = 0;
    show("idle");
  }

  function stop(seconds) {
    if (stopTimer) return;
    if (track.paused || panel.dataset.state === "loading") {
      reset();
      return;
    }
    request = undefined;
    if (gain) gain.fade(0, seconds);
    else {
      const from = track.volume;
      const start = performance.now();
      volumeTimer = setInterval(() => {
        track.volume = from * Math.max(0, 1 - (performance.now() - start) / (seconds * 1000));
      }, 30);
    }
    stopTimer = setTimeout(reset, seconds * 1000);
  }

  async function toggle() {
    if (!active || document.hidden || !settings.enabled || !settings.volume) return;
    if (request || !track.paused) {
      stop(.30);
      return;
    }

    const attempt = {};
    request = attempt;
    show("loading");
    try {
      if (track.error) track.load();
      // Resume the shared mixer and start media inside the same user gesture.
      const unlocking = mixer.activate();
      gain ??= mixer.connectMusic(track, level);
      if (gain) {
        track.volume = 1;
        gain.set(level);
      } else track.volume = mediaVolume();
      const playing = track.play();
      const [unlocked] = await Promise.all([unlocking, playing]);
      if (request !== attempt) return;
      if (gain && !unlocked) reset();
      else show("playing");
    } catch {
      if (request === attempt) reset();
    }
  }

  note.addEventListener("click", toggle);
  button.addEventListener("click", toggle);
  track.addEventListener("ended", reset);
  track.addEventListener("error", reset);

  function setActive(next) {
    if (next === active) return;
    active = next;
    hud.classList.toggle("visible", active);
    button.disabled = !active;
    if (active) {
      if (track.preload === "none") {
        track.preload = "auto";
        track.load();
      }
    } else {
      note.disabled = true;
      panel.classList.remove("visible");
      stop(.65);
    }
  }

  return {
    setActive,
    interrupt() { setActive(false); reset(); },
    setVolume() {
      if (!settings.enabled || !settings.volume) reset();
      else if (!gain && !volumeTimer) track.volume = mediaVolume();
    },
    position(camera, avatar, speech) {
      if (!active) return;
      camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      const view = panel.parentElement.getBoundingClientRect();
      const bubble = speech.hidden ? null : speech.getBoundingClientRect();
      let visible = false;
      for (const side of [1, -1]) {
        anchor.copy(avatar.position).addScaledVector(right, side * 1.55);
        anchor.y += 1.1;
        anchor.project(camera);
        const x = (anchor.x + 1) * view.width / 2;
        const y = (1 - anchor.y) * view.height / 2;
        if (anchor.z < -1 || anchor.z > 1 || x < 30 || y < 26 ||
            x > view.width - 30 || y > view.height - 26) continue;
        if (bubble && x + view.left + 30 > bubble.left && x + view.left - 30 < bubble.right &&
            y + view.top + 26 > bubble.top && y + view.top - 26 < bubble.bottom) continue;
        panel.style.setProperty("--seat-x", `${x}px`);
        panel.style.setProperty("--seat-y", `${y}px`);
        visible = true;
        break;
      }
      note.disabled = !visible;
      panel.classList.toggle("visible", visible);
    },
  };
}
