const stallAfter = 2000;
const pollEvery = 400;
const eventLimit = 32;
const version = import.meta.env?.VITE_DEPLOY_VERSION || (import.meta.env?.DEV ? "local-dev" : "local-build");

function describeError(value) {
  return String(value?.stack || value?.message || value || "Unknown error").slice(0, 1800);
}

export function createWinterWhaleDiagnostics(host, readState) {
  const events = [];
  const heartbeat = { frame: 0, completedFrame: 0, phase: "waiting" };
  let lastState, episode, runningSince, panel, timer;
  let foreground = true, contextLost = false;
  let audioStartedAt = null, audioEndedAt = null;

  const stamp = () => Math.round(performance.now());

  function record(event, detail) {
    if (events.length === eventLimit) events.shift();
    events.push({ at: stamp(), event, detail });
  }

  function whale(event, detail) {
    if (event === "requested") {
      audioStartedAt = audioEndedAt = null;
    }
    if (event === "playback-started") audioStartedAt = stamp();
    if (event === "media-ended") audioEndedAt = stamp();
    record("whale:" + event, detail);
  }

  function report() {
    return JSON.stringify({
      version, capturedAt: new Date().toISOString(), timeOrigin: performance.timeOrigin,
      browser: navigator.userAgent,
      currentState: readState(), stall: episode, contextLost,
      heartbeat: { ...heartbeat }, audioStartedAt, audioEndedAt, events,
    }, null, 2);
  }

  function showPanel() {
    if (!panel) {
      panel = document.createElement("aside");
      panel.className = "winter-frame-diagnostics";
      panel.setAttribute("aria-label", "冬日秘境故障诊断");
      const message = document.createElement("p");
      message.setAttribute("role", "status");
      message.textContent = "3D 画面暂未更新。可以复制诊断信息反馈。";
      const copy = document.createElement("button");
      copy.type = "button";
      copy.textContent = "复制诊断信息";
      const fallback = document.createElement("textarea");
      fallback.readOnly = true;
      fallback.hidden = true;
      fallback.setAttribute("aria-label", "可手动复制的诊断信息");
      copy.addEventListener("click", async () => {
        const text = report();
        try {
          await navigator.clipboard.writeText(text);
          copy.textContent = "已复制";
        } catch {
          fallback.value = text;
          fallback.hidden = false;
          fallback.focus();
          fallback.select();
          fallback.setSelectionRange(0, text.length);
          copy.textContent = "请手动复制";
          try {
            if (document.execCommand?.("copy")) copy.textContent = "已复制";
          } catch { /* The selected text remains available. */ }
        }
      });
      panel.append(message, copy, fallback);
      host.append(panel);
    }
    panel.hidden = false;
  }

  function resetGrace() {
    runningSince = undefined;
  }

  function poll() {
    const state = readState();
    const relevant = state.active;
    if (!relevant && !episode) {
      lastState = undefined;
      resetGrace();
      return;
    }
    const visible = foreground && !document.hidden;
    const summary = { ...state, visible };
    const key = JSON.stringify(summary);
    if (key !== lastState) {
      lastState = key;
      record("scene-state", summary);
    }
    if (!visible || !relevant || (state.paused && !state.failed && !contextLost)) {
      resetGrace();
      return;
    }
    const now = stamp();
    runningSince ??= now;
    const gap = now - Math.max(runningSince, heartbeat.completedAt ?? runningSince);
    if (gap >= stallAfter && !episode) {
      episode = { at: now, gap, state: summary };
      record("frame-timeout", { gap, phase: heartbeat.phase });
      showPanel();
    }
  }

  // These hooks only write primitive timestamps. The UI watchdog runs on its own timer.
  return {
    start(canvas) {
      if (timer !== undefined) return;
      window.addEventListener("error", event => {
        if (readState().active && (event.error || event.message)) {
          record("javascript-error", describeError(event.error || event.message));
        }
      });
      window.addEventListener("unhandledrejection", event => {
        if (readState().active) record("unhandled-rejection", describeError(event.reason));
      });
      canvas.addEventListener("webglcontextlost", event => {
        if (!readState().active) return;
        contextLost = true;
        record("webgl-context-lost", event.statusMessage || undefined);
      });
      canvas.addEventListener("webglcontextrestored", () => {
        if (!contextLost) return;
        contextLost = false;
        record("webgl-context-restored");
      });
      document.addEventListener("visibilitychange", resetGrace);
      window.addEventListener("pagehide", () => { foreground = false; resetGrace(); });
      window.addEventListener("pageshow", () => { foreground = true; resetGrace(); });
      timer = setInterval(poll, pollEvery);
    },
    whale,
    begin() {
      heartbeat.frame++;
      heartbeat.startedAt = stamp();
      heartbeat.phase = "frame-start";
    },
    mark(phase) {
      heartbeat.phase = phase;
      if (phase === "winter-update-returned") heartbeat.updatedAt = stamp();
      if (phase === "render-start") heartbeat.renderStartedAt = stamp();
    },
    scheduled() { heartbeat.scheduledAt = stamp(); },
    complete() {
      heartbeat.phase = "render-returned";
      heartbeat.renderReturnedAt = heartbeat.completedAt = stamp();
      heartbeat.completedFrame = heartbeat.frame;
      if (episode) {
        record("frame-recovered");
        episode = undefined;
        panel.hidden = true;
      }
    },
  };
}
