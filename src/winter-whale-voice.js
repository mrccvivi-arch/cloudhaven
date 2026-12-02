// Place recordings in public/assets/audio and list paths relative to public/.
export const winterWhaleVoice = { tracks: ["assets/audio/snow-whale-call.mp3"], volume: .48 };
const startupTimeout = 6000;

export function createWinterWhaleVoice(mixer, settings, config = winterWhaleVoice, onPlayback = () => {}) {
  const tracks = new Map();
  let playing;

  function stop(request = playing) {
    if (!request || request !== playing) return;
    playing = undefined;
    clearTimeout(request.timeout);
    if (!request.track) return;
    try {
      request.track.pause();
      if (request.track.readyState) request.track.currentTime = 0;
    } catch (error) {
      console.warn("Could not reset the winter whale audio", error);
    }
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
      try {
        const path = config.tracks[Math.floor(Math.random() * config.tracks.length)];
        let entry = tracks.get(path);
        if (!entry) {
          const track = new Audio(`${import.meta.env.BASE_URL}${path}`);
          entry = { track };
          for (const event of ["ended", "error", "abort"]) {
            track.addEventListener(event, () => {
              if (playing?.track === track && (event !== "ended" || track.ended)) stop();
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
        request.timeout = setTimeout(() => stop(request), startupTimeout);
        const playback = track.play();
        Promise.all([unlocking, playback]).then(([unlocked]) => {
          if (playing !== request) return;
          if (track.paused || (entry.gain && !unlocked)) {
            stop(request);
            return;
          }
          clearTimeout(request.timeout);
          onPlayback();
        }).catch(() => stop(request));
      } catch {
        stop(request);
      }
    },
  };
}
