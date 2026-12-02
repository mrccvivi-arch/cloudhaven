export const DREAM_FLIGHT_LINES = {
  D01: "刚才是我在飞，还是蝴蝶在飞？",
  D02: "如果这是一个梦，那是谁在做梦呢？",
  D03: "你会不会也是我梦见的？",
  D14: "我快要忘记自己是谁了。",
};

export function createDreamFlightDialogue(bubble, random = Math.random) {
  const ordinary = ["D02", "D03", "D14"];
  let time, nextAt, opening, butterflyPending, butterflySpoken, last;
  const spoken = new Set();
  const interval = () => 8000 + random() * 7000;

  return {
    start() {
      time = 0;
      nextAt = interval();
      opening = random() < .5 ? "D02" : "D03";
      butterflyPending = butterflySpoken = false;
      last = undefined;
      spoken.clear();
    },
    update(dt, completedButterfly, avatar, camera) {
      if (time === undefined) return;
      time += dt * 1000;
      butterflyPending ||= completedButterfly;
      if (time >= nextAt && !bubble.isActive(time)) {
        let id;
        if (!last) id = opening;
        else if (butterflyPending && !butterflySpoken) id = "D01";
        else if (last !== "D14" && !spoken.has("D14")) id = "D14";
        else {
          let choices = ordinary.filter(line => line !== last && !spoken.has(line));
          if (!choices.length) {
            spoken.clear();
            choices = ordinary.filter(line => line !== last);
          }
          id = choices[Math.floor(random() * choices.length)];
        }
        const text = DREAM_FLIGHT_LINES[id];
        const duration = Math.min(6000, 4000 + text.length * 95);
        bubble.show(text, time, duration, "flight-dream");
        if (id === "D01") butterflySpoken = true;
        spoken.add(id);
        last = id;
        nextAt = time + interval();
      }
      bubble.update(avatar, camera, time, false);
    },
    clear() {
      time = nextAt = last = undefined;
      butterflyPending = butterflySpoken = false;
      spoken.clear();
      bubble.dismiss();
    },
  };
}
