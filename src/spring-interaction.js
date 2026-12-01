import { NIGHT_LENGTH } from "./day-night.js";
import { terrainHeight } from "./map.js";
import { SPRING_FALLS, SPRING_POOL, SPRING_REST_ROCK, insideSpringClearing } from "./spring-layout.js";

export const SPRING_WELCOME = "被你发现啦。";
export const SPRING_DAILY_LINES = [
  "你什么都不用做，春天也会慢慢发生。",
  "春天有很多个，和你在一起的却只有这一个。",
];

export const SPRING_LINES = [
  "原来这里还有春天。",
  "水一直在走，我们可以不用走。",
  "人类，你也喜欢发呆吗？",
  "我刚刚数到第十七片花瓣，然后忘了。",
  "你说，水会不会也有记忆？",
  "春天的声音原来是这样的。",
  "有一片花瓣落在我头上了。",
  "我怀疑这些树在偷偷下雪。",
  "如果你不说话，我也可以不说话。",
  "我们今天就浪费一点时间吧。",
  "我喜欢这里，没有什么事情非做不可。",
  "人类为什么总是急着去下一个地方？",
  "你看，花瓣比我还轻。",
  "不知道水里的月亮摸起来是什么感觉。",
  "再坐一小会儿吧。",
  "今天的春天，和昨天的不太一样。",
  "我什么都没想，你呢？",
  "这里可以是我们的秘密。",
  "这里很适合发呆。",
  "我还以为你找不到这里呢。",
  "你来得正好，花还没落完。",
  "我喜欢这里，也喜欢你来这里。",
  ...SPRING_DAILY_LINES,
];

export const SPRING_ENVIRONMENT_LINES = {
  rising: "起风了。",
  peak: "你看，春天在下雪。",
  calm: "刚才好像做了一场很短的梦。",
  dusk: "原来春天也会有夜晚。",
  dawn: "我们好像坐了很久。",
};

const facing = Math.atan2(
  SPRING_REST_ROCK.x - (SPRING_FALLS.x * .78 + SPRING_POOL.x * .22),
  SPRING_REST_ROCK.z - (SPRING_FALLS.z * .78 + SPRING_POOL.z * .22),
);

export function insideSpring(player, alreadyInside = false) {
  return player.layer === "ground" && insideSpringClearing(player.x, player.z, alreadyInside ? .055 : 0);
}

export function canReachSpringSeat(player) {
  return player.layer === "ground" && player.grounded &&
    Math.hypot(player.x - SPRING_REST_ROCK.x, player.z - SPRING_REST_ROCK.z) <= 3 &&
    Math.abs(player.y - terrainHeight(SPRING_REST_ROCK.x, SPRING_REST_ROCK.z)) <= 1.1;
}

export function nearSpringFalls(player) {
  return insideSpring(player) &&
    Math.hypot(player.x - SPRING_FALLS.x, player.z - SPRING_FALLS.z) <= 8.5;
}

const PHASE_DIALOGUE_INTERVAL = 20 * 60_000;

export function createSpringDialogue(save, random = Math.random) {
  let inside = false, welcomePending = false;
  let windLineUntil = 0, welcomeChoice;
  let lastQuiet, sittingSince, sitLineAt;
  let previousNight, previousWindPhase, previousWindEvent;
  const events = [];
  const lastPhaseLineAt = { dusk: -Infinity, dawn: -Infinity };

  function quietLine(night) {
    const eligible = SPRING_LINES.filter((line, index) => line !== lastQuiet && (index !== 13 || night));
    lastQuiet = eligible[Math.floor(random() * eligible.length)];
    return lastQuiet;
  }

  return {
    get inside() { return inside; },
    reset() {
      inside = welcomePending = false;
      sittingSince = sitLineAt = previousNight = previousWindPhase = previousWindEvent = undefined;
      events.length = 0;
      windLineUntil = 0;
    },
    resume(player) { inside = insideSpring(player); },
    touch: quietLine,
    update(player, { time, wallTime, seated, night, wind, available, ready }) {
      const wasInside = inside;
      inside = insideSpring(player, inside);
      if (!inside || !wasInside) welcomePending = inside;
      const windChanged = previousWindPhase !== undefined &&
        (wind?.event !== previousWindEvent || wind?.phase !== previousWindPhase);
      const nightChanged = previousNight !== undefined && previousNight !== night;
      previousWindPhase = wind?.phase;
      previousWindEvent = wind?.event;
      previousNight = night;
      if (!inside || wind?.phase !== "rising") windLineUntil = 0;
      else if (windChanged && wind?.poetic) windLineUntil = time + 3900;

      if (!inside || !seated) {
        sittingSince = sitLineAt = undefined;
        events.length = 0;
      } else {
        if (sittingSince === undefined) {
          sittingSince = time;
          sitLineAt = time + 15_000 + random() * 15_000;
        }
        const canSpeakForWind = windChanged && wind?.event > 0 &&
          (wind.dialoguePhase === undefined || wind.dialoguePhase === wind.phase);
        const windLine = canSpeakForWind && !wind?.poetic ? SPRING_ENVIRONMENT_LINES[wind.phase] : undefined;
        if (windLine) {
          events.push(windLine);
          sitLineAt = undefined;
        }
        if (nightChanged && (night || time - sittingSince >= NIGHT_LENGTH * 500)) {
          const phase = night ? "dusk" : "dawn";
          if (time - lastPhaseLineAt[phase] >= PHASE_DIALOGUE_INTERVAL) {
            events.push(SPRING_ENVIRONMENT_LINES[phase]);
            lastPhaseLineAt[phase] = time;
          }
        }
      }

      if (welcomePending && ready) {
        welcomePending = false;
        save.discovered = true;
        save.lastEntryAt = wallTime;
        const nextWelcome = welcomeChoice === SPRING_WELCOME && random() >= .5
          ? "不到春境，怎知春色如许。" : SPRING_WELCOME;
        welcomeChoice = nextWelcome;
        return { text: nextWelcome, kind: "spring-entry" };
      }
      if (windLineUntil > time && available("spring-environment")) {
        windLineUntil = 0;
        return { text: "风没有说话，满树的花却都听见了。", kind: "spring-environment" };
      }
      if (events.length && available("spring-environment")) {
        return { text: events.shift(), kind: "spring-environment" };
      }
      if (time >= sitLineAt) {
        sitLineAt = undefined;
        if (available("spring-settled")) return { text: quietLine(night), kind: "spring-settled" };
      }
    },
  };
}

function ease(t) { return t * t * (3 - 2 * t); }

export function createSpringSeat() {
  let bank, perch, blend = 0, leaving = false, jumpOnExit = false;
  return {
    get active() { return Boolean(bank); },
    get settled() { return Boolean(bank) && blend === 1 && !leaving; },
    get poseForSave() { return bank; },
    get sitAmount() { return ease(Math.max(0, (blend - .55) / .45)); },
    get facing() { return facing; },
    get observing() { return Boolean(bank) && !leaving; },
    sit(player, position) {
      if (bank || !canReachSpringSeat(player)) return false;
      bank = { x: player.x, y: player.y, z: player.z, layer: player.layer };
      perch = position;
      return true;
    },
    stand(jumping = false) {
      if (!bank) return;
      leaving = true;
      jumpOnExit ||= jumping;
    },
    clear() {
      bank = perch = undefined;
      blend = 0;
      leaving = jumpOnExit = false;
    },
    update(player, dt) {
      if (!bank) return false;
      blend = Math.max(0, Math.min(1, blend + (leaving ? -1 : 1) * dt / .62));
      const horizontal = ease(Math.min(1, Math.max(0, (blend - .31) / .69)));
      const vertical = ease(Math.min(1, blend / .43));
      player.x = bank.x + (perch.x - bank.x) * horizontal;
      player.z = bank.z + (perch.z - bank.z) * horizontal;
      player.y = bank.y + (perch.y - bank.y) * vertical + .17 * Math.sin(Math.PI * vertical);
      if (!leaving || blend > 0) return false;
      const shouldJump = jumpOnExit;
      this.clear();
      return shouldJump;
    },
  };
}
