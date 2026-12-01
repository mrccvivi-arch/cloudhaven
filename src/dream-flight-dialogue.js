export const DREAM_FLIGHT_LINES = {
  D01: "刚才是我在飞，还是蝴蝶在飞？",
  D02: "如果这是一个梦，那是谁在做梦呢？",
  D03: "你会不会也是我梦见的？",
  D14: "我快要忘记自己是谁了。",
};

export function createDreamFlightDialogue(bubble, random = Math.random) {
  let time, nextAt, opening, butterflyPending;
  const spoken = new Set();

  return {
    start() {
      time = 0;
      nextAt = 1400;
      opening = random() < .5 ? "D02" : "D03";
      butterflyPending = false;
      spoken.clear();
    },
    update(dt, completedButterfly, avatar, camera) {
      if (time === undefined) return;
      time += dt * 1000;
      butterflyPending ||= completedButterfly;
      if (time >= nextAt) {
        let id;
        if (!spoken.size) id = opening;
        else if (butterflyPending && !spoken.has("D01")) id = "D01";
        else if (!spoken.has("D14")) id = "D14";
        else id = ["D02", "D03"].find(line => !spoken.has(line));
        if (id) {
          const text = DREAM_FLIGHT_LINES[id];
          const duration = Math.min(6000, 4000 + text.length * 95);
          bubble.show(text, time, duration, "flight-dream");
          spoken.add(id);
          nextAt = time + duration + 8000;
        }
      }
      bubble.update(avatar, camera, time, false);
    },
    clear() {
      time = undefined;
      bubble.dismiss();
    },
  };
}
