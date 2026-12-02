// Place recordings in public/assets/audio and list paths relative to public/.
export const winterWhaleVoice = { tracks: ["assets/audio/snow-whale-call.mp3"], volume: .48 };
const startupTimeout = 6000;

export function createWinterWhaleVoice(mixer, settings, config = winterWhaleVoice, onPlayback = () => {}, note = () => {}) {
  const tracks = new Map();
  let playing;

  function stop(request = playing, reason = "scene-or-audio-stop") {
    if (!request || request !== playing) return;
    note("cleanup-start", reason);
    playing = undefined;
    clearTimeout(request.timeout);
    try {
      if (request.track) {
        note("pause-start");
        request.track.pause();
        note("pause-returned");
        if (request.track.readyState) {
          note("rewind-start");
          request.track.currentTime = 0;
          note("rewind-returned");
        }
      }
    } catch (error) {
      note("cleanup-error", String(error.stack || error).slice(0, 1600));
      console.warn("Could not reset the winter whale audio", error);
    }
    note("cleanup-returned", reason);
  }

  const canPlay = () => !playing && config.tracks.length > 0 && settings.enabled && settings.volume > 0 && !document.hidden;

  return {
    canPlay,
    get busy() { return Boolean(playing); },
    stop: () => stop(),
    play() {
      if (!canPlay()) return;
      const request = {};
      playing = request;
      note("requested");
      try {
        const path = config.tracks[Math.floor(Math.random() * config.tracks.length)];
        let entry = tracks.get(path);
        if (!entry) {
          const track = new Audio(`${import.meta.env.BASE_URL}${path}`);
          entry = { track };
          for (const event of ["ended", "error", "abort"]) {
            track.addEventListener(event, () => {
              if (playing?.track !== track || (event === "ended" && !track.ended)) return;
              note("media-" + event, { currentTime: track.currentTime, readyState: track.readyState });
              stop(playing, event);
              note("media-handler-returned", event);
            });
          }
          tracks.set(path, entry);
        }
        const { track } = entry;
        request.track = track;
        // Safari requires the media play call to stay in the original tap.
        const unlocking = mixer.activate();
        entry.gain ??= mixer.connectMusic(track, config.volume);
        if (!entry.gain) track.volume = config.volume * settings.volume * .65;
        request.timeout = setTimeout(() => stop(request, "startup-timeout"), startupTimeout);
        const playback = track.play();
        Promise.all([unlocking, playback]).then(([unlocked]) => {
          if (playing !== request) return;
          if (track.paused || (entry.gain && !unlocked)) {
            stop(request, "playback-not-ready");
            return;
          }
          clearTimeout(request.timeout);
          note("playback-started");
          onPlayback();
          note("playback-notification-returned");
        }).catch(error => {
          if (playing !== request) return;
          note("playback-rejected", String(error?.stack || error).slice(0, 1600));
          stop(request, "playback-rejected");
        });
      } catch (error) {
        note("playback-error", String(error?.stack || error).slice(0, 1600));
        stop(request, "playback-error");
      }
    },
  };
}
