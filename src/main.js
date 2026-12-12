import { createDreamFlightDialogue } from "./dream-flight-dialogue.js";
import { createWinterWhaleDiagnostics } from "./winter-whale-diagnostics.js";
import { createWinterWhaleVoice } from "./winter-whale-voice.js";
import { bindAltarInteraction, createAltarDialogue } from "./energy-altar.js";
import { WINTER, WINTER_ENTRY, WINTER_NAME, WINTER_RETURN, WINTER_VIEW_DISTANCE, winterCanopy } from "./winter-layout.js";
import { createWinterGateTrigger } from "./winter-gate.js";
import { createWinterDialogue } from "./winter-dialogue.js";
import { createWinterFeather } from "./winter-feather.js";
import { createFeatherMusic } from "./winter-feather-music.js";
import { createFeatherPrompt } from "./winter-feather-prompt.js";
import { createObjectTap, createObjectTutorial } from "./object-touch.js";
import { PETAL_DREAM, DREAM_VIEW_DISTANCE } from "./petal-dream-layout.js";
import { canReachSpringSeat, createSpringDialogue, createSpringSeat, insideSpring, nearSpringFalls } from "./spring-interaction.js";
import { canReachSummerSwing, createSummerSwingRide } from "./summer-swing.js";
import { createSpringMusic } from "./spring-music.js";
import { acquaintanceDays, beijingDialogueTime } from "./beijing-time.js";
import { MOON_STORAGE, canReachMoon, cloudFloat, cloudFloor } from "./cloud-house-layout.js";
import { AFFECTION_RULES, AFFINITY_TEST_MODE, LEVELS, affectionLevel, createAffection } from "./affection.js";
import { createGinkgoInteraction } from "./ginkgo-interaction.js";
import { createCompanionBubble, renderAffection } from "./companion-ui.js";
import { createCompanionEffects } from "./companion-effects.js";
import { createFirstMeeting, FIRST_GREETING, FIRST_TOUCH, GREETING_DURATION } from "./first-meeting.js";
import { createLivingDialogue } from "./living-dialogue.js";
import { PRIORITY_DAILY_DIALOGUE } from "./dialogue.js";
import { createDiary } from "./diary.js";
import { RUNE_INTERVAL } from "./lookout.js";
import { createAudio } from "./audio.js";
import { createPiano } from "./piano.js";
import { completePianoLevel } from "./piano-rules.js";
import * as THREE from "three";
import { createCameraRig } from "./camera.js";
import { createPracticeWorld, practiceHalfWidth } from "./fallback.js";
import { createControls } from "./controls.js";
import { DAILY_WORLD, HOME, SKY_GATE, availableSpot, canReadDailyWorld, cloudActivationPoint, hasMoonlight, regionFor, skyStartPoint, terrainHeight } from "./map.js";
import { BODY_RADIUS, createCottonCandy } from "./cotton-candy.js";
import { createSkyGateTrigger } from "./sky-gate.js";
import { createSummerDialogue, createSummerSkyDialogue, SUMMER_NIGHT_DIALOGUE, SUMMER_WEATHER_DIALOGUE } from "./summer-dialogue.js";
import { createSummerRunGuide, summerSpeechDuration } from "./summer-run-guide.js";
import { atTowerLookout, createTowerView } from "./summer-tower-view.js";
import { createTowerReturn } from "./summer-tower-return.js";
import { nearSummerLantern } from "./summer-beacon.js";
import { summerNightGlow } from "./summer-glow.js";
import { createSummerWeather } from "./summer-weather.js";
import { createFireworkMusic } from "./summer-firework-music.js";
import { atFireworkLookout, createFireworkView } from "./summer-firework-view.js";
import { createSummerRun } from "./summer-run.js";
import { FOREST_RETURN, SUMMER, SUMMER_ENTRY, SUMMER_NAME, SUMMER_VIEW_DISTANCE, TOWER_EXIT,
  canReturnFromTower, coastDistance, onIslandRainbowDeck, onPierDeck, summerSurface } from "./summer-layout.js";
import { createMinimap } from "./minimap.js";
import { MOVE_SPEED, floorAt, jump, movePlayer, spawnPlayer } from "./motion.js";
import { loadGame, readSave, saveGame } from "./save.js";
import { createGatheringDialogue, createMaterialPrompt } from "./material-guidance.js";
import { GATHERING, MATERIALS, advanceGatheringCycle, collectMaterial, materialCount, refreshGathering, transferMaterial } from "./materials.js";
import { nearbyConstruction, prepareConstruction, recipeStatus } from "./construction.js";
import { facilityGeometry } from "./construction-sites.js";
import { createAuroraSchedule } from "./winter-aurora.js";
import { CYCLE_LENGTH, DAY_LENGTH, NIGHT_LENGTH, TRANSITION_SECONDS, advanceCycle, isNight, nightBlend, normalizeWorldTime } from "./day-night.js";
import { createMoonlight } from "./moonlight.js";

const canvas = document.querySelector("#view");
const forestGateLanding = { x: SKY_GATE.x, z: SKY_GATE.z + 3.5, layer: "ground" };
const gateGlow = document.querySelector("#gate-glow");
const failure = document.querySelector("#failure");
const chest = document.querySelector("#chest");
const pianoDialog = document.querySelector("#piano");
const settings = document.querySelector("#settings");
const newsDialog = document.querySelector("#daily-world");
const game = document.querySelector("#game");
const bag = document.querySelector("#bag");
const buildDialog = document.querySelector("#construction");
const buildTitle = document.querySelector("#construction-title");
const buildPreview = document.querySelector("#construction-preview");
const buildCosts = document.querySelector("#construction-costs");
const buildStatus = document.querySelector("#construction-status");
const buildConfirm = document.querySelector("#construction-confirm");
const relationship = document.querySelector("#affection-info");
const relationshipToggle = document.querySelector("#affection-toggle");
const interactButton = document.querySelector("#interact");
const towerViewButton = document.querySelector("#tower-view");
const towerReturnButton = document.querySelector("#tower-return");
const feedback = document.querySelector("#feedback");
const summerRunHint = document.querySelector("#summer-run-hint");
const regionPanel = document.querySelector("#region-panel");
const regionStrip = regionPanel.querySelector(".region-strip");
const regionDetails = document.querySelector("#region-details");
const regionToggle = document.querySelector("#region-toggle");
const regionHide = document.querySelector("#region-hide");
const regionShow = document.querySelector("#region-show");
const regionName = document.querySelector("#region-name");
const destination = document.querySelector("#destination");
const worldTime = document.querySelector("#world-time");
const fireworksHint = document.querySelector("#summer-fireworks-hint");
const moonlightHud = document.querySelector("#moonlight-hud");
const energyBar = document.querySelector("#moonlight-energy");
const energyPercent = document.querySelector("#moonlight-percent");

export async function start() {
  const context = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!context) {
    failure.hidden = false;
    return;
  }

  let state;
  let storageReady = true;
  try {
    state = loadGame(localStorage);
  } catch {
    state = readSave(null);
    feedback.textContent = "存档暂时无法读取。";
  }

  const audio = createAudio(state.audio);
  const winterDialogue = createWinterDialogue(state.winterDiscovery, { onDiscover: () => { dirty = true; } });
  const whaleDiagnostics = createWinterWhaleDiagnostics(game, () => ({
    active: !practice && !inForgotten && !flightLayer && player.layer === WINTER,
    sceneAttached: Boolean(world?.winter?.root.parent),
    layer: player.layer, paused: paused(), failed, dream: Boolean(flightLayer),
    transitioning: Boolean(gateTransition || dreamTransition),
  }));
  const whaleVoice = createWinterWhaleVoice(audio, state.audio, undefined,
    () => winterDialogue.hearWhale(), whaleDiagnostics.whale);
  const winterFeather = createWinterFeather(winterDialogue.featherCue);
  const featherPrompt = document.querySelector("#feather-prompt");
  const featherControl = document.querySelector("#feather-music-control");
  const featherMusic = createFeatherMusic(featherPrompt, featherControl, state.audio, audio, winterDialogue.featherCue);
  const springMusicPanel = document.querySelector("#spring-music");
  const springMusic = createSpringMusic(springMusicPanel, state.audio);
  const seatAnchor = new THREE.Vector3();
  const seatRight = new THREE.Vector3();

  function positionSpringActions() {
    camera.updateMatrixWorld();
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const perch = world.spring.perch;
    seatRight.setFromMatrixColumn(camera.matrixWorld, 0);
    seatAnchor.copy(perch);
    seatAnchor.y += .72;
    seatAnchor.project(camera);
    const center = THREE.MathUtils.clamp((seatAnchor.x + 1) * width / 2, 116, width - 116);
    const y = THREE.MathUtils.clamp((1 - seatAnchor.y) * height / 2, 58, height - 120);
    seatAnchor.copy(perch).addScaledVector(seatRight, 2.2);
    seatAnchor.y += .72;
    seatAnchor.project(camera);
    const gap = THREE.MathUtils.clamp(Math.abs((seatAnchor.x + 1) * width / 2 - center), 62, 104);
    springMusicPanel.style.setProperty("--seat-x", `${center - gap}px`);
    springDreamButton.style.setProperty("--seat-x", `${center + gap}px`);
    for (const button of [springMusicPanel, springDreamButton]) button.style.setProperty("--seat-y", `${y}px`);
  }

  function showSpringDream(show) {
    springDreamButton.disabled = !show;
    springDreamButton.classList.toggle("visible", show);
  }
  const soundEnabled = document.querySelector("#sound-enabled");
  const soundVolume = document.querySelector("#sound-volume");
  soundEnabled.checked = state.audio.enabled;
  soundVolume.value = Math.round(state.audio.volume * 100);
  soundVolume.disabled = !state.audio.enabled;

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
  renderer.setClearColor(0xc5dfe4);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xc5dfe4);
  scene.fog = new THREE.Fog(0xc5dfe4, 28, 86);
  const moonlight = createMoonlight(scene);
  let updateCharge;
  let world;
  let updateCollisionDebug;
  let ecology;
  const avatar = createCottonCandy();
  const affection = createAffection(state.affection);
  const companionEffects = createCompanionEffects(avatar.root);
  const ginkgoInteraction = createGinkgoInteraction();
  const springSeat = createSpringSeat();
  const swingRide = createSummerSwingRide();
  const jumpButton = document.querySelector("#jump");
  const jumpContent = [...jumpButton.childNodes];
  const swingExitLabel = document.createTextNode("下来");
  const springDreamButton = document.querySelector("#spring-dream");
  const wakeButton = document.querySelector("#dream-wake");

  const dreamEye = new THREE.Vector3();
  const dreamFocus = new THREE.Vector3();
  let dreamTransition, dreamBank, dreamRide, dreamBubbleTiming, sampleDreamBubble, dreamFlight;
  let flightLayer, flightClock, summerDreamElapsed;
  const springHud = game.querySelectorAll(".top-bar, .minimap, .region");
  const speechElement = document.querySelector("#companion-bubble");
  const companionBubble = createCompanionBubble(speechElement);
  const dreamDialogue = createDreamFlightDialogue(companionBubble);
  const materialPrompt = createMaterialPrompt(document.querySelector("#material-prompt"), speechElement, interactButton);
  const gatheringDialogue = createGatheringDialogue(state);
  const firstMeeting = createFirstMeeting(state);
  const dailyWorld = createDiary(newsDialog, document.querySelector("#diary-preview"));
  avatar.registerAction("affection", .48, (pose, progress, weight) => {
    pose.rotation.z = Math.sin(progress * Math.PI * 2) * weight * .086;
    pose.scale.set(1 + weight * .018, 1 - weight * .045, 1 + weight * .018);
  });
  let lid = 0;
  let lidPhase = "closed";
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let practice = false;
  const updateMinimap = createMinimap(document.querySelector("#minimap"), practiceHalfWidth, state.minimapCollapsed, (collapsed) => {
    state.minimapCollapsed = collapsed;
    save();
  });
  const camera = new THREE.PerspectiveCamera(49, 1, .35, 100);
  const objectOccludes = (...args) => world.occludes(...args);
  const objectTapped = createObjectTap(camera, objectOccludes, matchMedia("(pointer: coarse)").matches ? 15 : 9);
  const whaleTapped = createObjectTap(camera, objectOccludes, matchMedia("(pointer: coarse)").matches ? 20 : 9);
  const whaleGuideRay = new THREE.Raycaster();
  let nextWhaleGuideCheck = 0;
  function whaleGuideReady(time) {
    if (time < nextWhaleGuideCheck || !whaleVoice.canPlay()) return false;
    nextWhaleGuideCheck = time + 200;
    let rect;
    return world.winter.whaleGuideReady(camera, (target, projected) => {
      rect ??= canvas.getBoundingClientRect();
      whaleGuideRay.setFromCamera(projected, camera);
      const hit = whaleGuideRay.intersectObjects(avatar.touchMeshes, false)[0];
      return whaleTapped(rect, projected, whaleGuideRay, hit, target, WINTER);
    });
  }
  const projectFeatherNote = createFeatherPrompt(featherControl, winterFeather, avatar.touchMeshes, speechElement, camera, objectOccludes, WINTER);
  const featherText=featherPrompt.querySelector("button");
  function showFeatherPrompt(near,time,playing=false){
    projectFeatherNote(near,time);
    const visible=near||playing;
    featherPrompt.classList.toggle("visible",visible);
    featherText.disabled=!visible;
  }
  const springStoneCaption = createObjectTutorial(document.querySelector("#spring-stone-caption"), camera, objectOccludes);
  const springCaptionAnchor = new THREE.Vector3();
  const springTutorial = createObjectTutorial(document.querySelector("#spring-seat-prompt"), camera, objectOccludes);
  const lanternTutorial = createObjectTutorial(document.querySelector("#lantern-prompt"), camera, objectOccludes);
  const lookoutTutorial = createObjectTutorial(document.querySelector("#lookout-prompt"), camera, objectOccludes, .39);
  const altarDialogue = createAltarDialogue(companionBubble);
  let atAltar = false;
  const altarInteraction = bindAltarInteraction({
    camera, occludes: objectOccludes, dialogue: altarDialogue,
    getState: () => ({ player, paused: practice || paused() }),
    clearControls: () => controls.clear(),
    setFacing(heading, elapsed) {
      const turn = heading - avatar.root.rotation.y;
      avatar.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, elapsed * 8);
    },
  });
  const dialogueSight = new THREE.Vector3();
  const materialSight = new THREE.Vector3();
  const materialVisibility = new Map();

  function canSeeMaterial(slot, time) {
    const previous = materialVisibility.get(slot);
    if (previous && time < previous.checkAt) return previous.visible;
    materialSight.set(slot.x, slot.y + (slot.id === "stardust" ? .6 : .34), slot.z).sub(camera.position);
    const distance = materialSight.length();
    ray.set(camera.position, materialSight.divideScalar(distance));
    const visible = !world.occludes(ray, "ground", distance);
    materialVisibility.set(slot, { visible, checkAt: time + 125 });
    return visible;
  }
  function canSeeMoon() {
    if (!companionBubble.canSee(avatar.root, camera)) return false;
    dialogueSight.copy(avatar.root.position);
    dialogueSight.y += .9;
    dialogueSight.sub(camera.position);
    const distance = dialogueSight.length();
    ray.set(camera.position, dialogueSight.divideScalar(distance));
    return !world.occludes(ray, player.layer, distance);
  }
  const livingDialogue = createLivingDialogue({
    storage: () => localStorage,
    canSee: canSeeMoon,
    canSeePriority: () => companionBubble.canSee(avatar.root, camera),
    priorityGroups: PRIORITY_DAILY_DIALOGUE,
    showPriority: (pages, time, onLastShown) => companionBubble.showSequence(pages, time, "ambient", onLastShown) === true,
    show: (line, time, source, duration = Math.min(5000, 3800 + line.length * 48)) =>
      companionBubble.show(line, time, duration, source) === true,
  });
  const rig = createCameraRig(camera, state.cameraYaw, state.cameraDistance);
  let cloudTime = 0;
  let cloudOffset = 0;
  let facilities = facilityGeometry(state.placements);
  let player = spawnPlayer(state.pose, 0, facilities);
  const springDialogue = createSpringDialogue(state.springDiscovery);
  const summerDialogue = createSummerDialogue();
  const towerReturn = createTowerReturn();
  const towerView = createTowerView();
  const nightSpeech = new Map();
  const firstBloomCue = "summer-firework-first-bloom";
  let lightingSpeech = false;
  const summerRunGuide = createSummerRunGuide();
  const summerSkyDialogue = createSummerSkyDialogue();
  const summerRun = createSummerRun();
  const fireworkView = createFireworkView();
  const fireworkMusic = createFireworkMusic(
    document.querySelector("#firework-music-control"),
    document.querySelector("#firework-music-hud"),
    state.audio, audio,
  );
  const fireworkSpot = { id: "watch-fireworks", label: "一起看烟花吧" };
  const viewingCues = new Set(["summer-firework-ready", "summer-firework-joined", "summer-firework-watch-peak"]);
  let inviteSpoken = false, lookoutSpoken = false, inviteAt, previousFireworkTime, previousFireworkFrame;
  const summerWeather = createSummerWeather(Math.random, {
    history: state.summerWeatherHistory,
    onSelection(history) {
      state.summerWeatherHistory = history;
      dirty = true;
    },
  });
  let buildSite;
  let renderFacilityPreview;
  const previews = new Map();
  let spot;
  let shownRegion;
  let frame;
  let previousTime;
  let lastSave = performance.now();
  let dirty = false;
  let notice;
  let nextGatheringCheck = 0;
  let gatheredAtNight;
  let restarting = false;
  let lastPickupTap;
  let strideDistance = 0;
  let failed = false;
  let ginkgoTouchAt = -Infinity;
  let lastTouchEffectAt = -Infinity;
  let pendingUpgradeDialogue = false;
  let summerGreetingUntil = 0;
  let lastMovedAt = -Infinity;
  const winterGate = createWinterGateTrigger();
  const skyGate = createSkyGateTrigger();
  let rainbowGate;
  let gateTransition;
  let forgotten, inForgotten = false, icePortal, portalLoad, landing, noticedRose = false;
  let runningForgotten = false;
  const portalHint = document.querySelector("#forgotten-portal-hint");
  const forgottenHud = document.querySelector("#forgotten-hud");
  const forgottenBlackout = document.querySelector("#forgotten-collapse");
  const panoramaButton = document.querySelector("#forgotten-panorama");
  const forgottenSpeech = document.querySelector("#forgotten-bubble");
  const showIcePortal = createObjectTutorial(portalHint,camera,objectOccludes);
  const tapIcePortal = createObjectTap(camera,objectOccludes,matchMedia("(pointer: coarse)").matches ? 27 : 12);

  function prepareIcePortal() {
    if (portalLoad) return;
    portalLoad = import("./forgotten-portal.js").then(module=>{
      landing = module.ICE_LANDING;
      icePortal = module.createForgottenPortal(true);
      world.winter.root.add(icePortal.root);
    }).catch(error=>{
      portalLoad = undefined;
      console.warn("Cloudhaven could not load the winter rose:",error);
    });
  }

  function clearPortalHint() {
    showIcePortal(false);
    portalHint.disabled = true;
  }

  function enterForgotten() {
    if (paused() || inForgotten || player.layer !== WINTER || !icePortal?.near(player)) return;
    startGateTransition(passage=>{
      if (passage.loadFailed) {
        tell("这里暂时无法进入，可以再试一次。");
        return;
      }
      // Do not tear down the active winter scene until the destination starts.
      try {
        forgotten.enter();
      } catch(error) {
        try { forgotten.stop(); } catch (cleanupError) {
          console.warn("Cloudhaven could not clean up the failed realm entry:",cleanupError);
        }
        scene.add(avatar.root);
        throw error;
      }
      winterDialogue.leave();
      winterFeather.leave();
      featherMusic.leave(false);
      whaleVoice.stop();
      world.winter.leave();
      showFeatherPrompt(false);
      companionBubble.dismiss("winter");
      companionBubble.dismiss("forgotten-discovery");
      speechElement.hidden = true;
      clearPortalHint();
      portalHint.textContent = "返回雪境";
      updateCharge(false,1);
      inForgotten = true;
      avatar.root.visible = true;
      state.pose = {...landing,y:floorAt(WINTER,landing.x,landing.z,player.y,cloudOffset,undefined,facilities).y};
      game.classList.add("forgotten-active");
      canvas.dataset.layer = "forgotten";
      syncWinterViewport();
      tell("被时间遗忘的地方",2600);
    },2.1,false,false,true);
    const passage = gateTransition;
    passage.waiting = true;
    passage.loadDeadline = performance.now()+15000;
    const load = forgotten ? Promise.resolve() : import("./forgotten-realm.js").then(({createForgottenRealm})=>{
      if(gateTransition!==passage||!passage.waiting)return;
      forgotten = createForgottenRealm({
        canvas,renderer,avatar,bubble:createCompanionBubble(forgottenSpeech),speech:forgottenSpeech,
        hud:forgottenHud,portalHint,panoramaButton,leave:leaveForgotten, collapseReturn:()=>leaveForgotten(true),
      });
    });
    load.catch(error=>{
      passage.loadFailed = true;
      console.warn("Cloudhaven could not load the forgotten realm:",error);
    }).finally(()=>{passage.waiting=false;});
  }

  function leaveForgotten(collapsed = false) {
    if (!inForgotten || gateTransition || (!collapsed && (paused() || !forgotten.nearExit()))) return;
    forgotten.fadeMusic();
    startGateTransition(()=>{
      try {
        forgotten.stop();
      } finally {
        inForgotten = false;
        clearForgottenPresentation();
        scene.add(avatar.root);
        teleport(landing,1.7);
        clearPortalHint();
        refreshInterface();
      }
    },1.95,false,false,true);
    if(collapsed){
      gateTransition.elapsed=gateTransition.duration*.5;
      gateGlow.style.opacity=1;
    }
  }

  portalHint.addEventListener("click",()=>{
    if (portalHint.disabled) return;
    if (inForgotten) leaveForgotten();
    else enterForgotten();
  });
  panoramaButton.addEventListener("click",()=>{
    if (!inForgotten || paused()) return;
    controls.clear({freshMovement:true});
    clearPortalHint();
    forgotten.togglePanorama();
  });
  window.addEventListener("keydown",event=>{if(event.key==="Shift")runningForgotten=true;});
  window.addEventListener("keyup",event=>{if(event.key==="Shift")runningForgotten=false;});
  window.addEventListener("blur",()=>{runningForgotten=false;});

  const initialFeedback = feedback.textContent;

  const regions = {
    home: ["悬浮栖息云", "跳上栖息云，点按云边的小月亮可打开储物舱。沿浅色小路可去森林。"],
    forest: ["森林探索区", "沿小路寻找材料，沿音符路牌可到月光演奏区。过木桥后，紫色拱门通往天空群岛。东北侧的彩虹桥通往夏日秘境，东南侧冰雪拱门通往雪之海。"],
    sky: ["天空群岛", "过桥后跳过岛间空隙，去点亮观景台。"],
    [WINTER]: [WINTER_NAME, "沿雪原环线自由奔跑，向天空寻找雪鲸，或去收藏冬天的树。冰蓝拱门通往森林。"],
    [SUMMER]: [SUMMER_NAME, "沿小路登上月光灯塔，或沿海岸走到日落栈道。彩虹桥通往森林。"],
  };

  function tell(text, duration = 4500) {
    clearTimeout(notice);
    feedback.textContent = text;
    notice = setTimeout(() => { feedback.textContent = ""; }, duration);
  }

  function save() { persist(state); }

  function persist(next) {
    if (practice || restarting) return false;
    if (!dreamBank) {
      next.cameraYaw = rig.getYaw();
      next.cameraDistance = rig.getDistance();
    }
    next.region = regionFor(next.pose);
    lastSave = performance.now();
    try {
      saveGame(localStorage, next);
      storageReady = true;
      dirty = false;
      return true;
    } catch {
      dirty = false;
      if (storageReady) tell("浏览器无法保存，本次进度只在当前页面保留。");
      storageReady = false;
      return false;
    }
  }

  function updateInfoPanel() {
    const mode = practice ? "expanded" : state.infoPanel;
    const expanded = mode === "expanded";
    regionPanel.dataset.mode = mode;
    regionStrip.hidden = mode === "hidden" || practice;
    regionDetails.hidden = !expanded;
    regionShow.hidden = mode !== "hidden";
    regionHide.hidden = mode !== "compact";
    regionToggle.setAttribute("aria-expanded", String(expanded));
    regionToggle.setAttribute("aria-label", expanded ? "折叠游戏信息" : "展开游戏信息");
    regionToggle.firstElementChild.textContent = expanded ? "⌃" : "⌄";
  }

  function setInfoPanel(mode, focus) {
    state.infoPanel = mode;
    updateInfoPanel();
    focus?.focus({ preventScroll: true });
    save();
  }

  function setPose() {
    if (practice || inForgotten || dreamBank || !player.grounded) return;
    const { x, y, z, layer } = springSeat.poseForSave ?? swingRide.poseForSave ?? player;
    state.pose = { x, y, z, layer };
  }

  function paused() {
    return failed || Boolean(dreamTransition) || gateTransition !== undefined || settings.open || newsDialog.open || altarInteraction.reader.open || pianoDialog.open || buildDialog.open || bag.open || !relationship.hidden || lidPhase !== "closed";
  }

  function showRelationship(open, restoreFocus = false) {
    if (open && paused()) return;
    relationship.hidden = !open;
    relationshipToggle.setAttribute("aria-expanded", String(open));
    if (open) {
      renderAffection(relationship, state.affection);
      controls.clear();
      livingDialogue.resetIdle();
      document.querySelector("#affection-close").focus();
    } else if (restoreFocus) {
      relationshipToggle.focus();
    }
  }

  function refreshRelationshipLevel() {
    const badge = `Lv.${affectionLevel(state.affection.affectionPoints)}`;
    relationshipToggle.querySelector("b").textContent = badge;
    relationshipToggle.setAttribute("aria-label", `我与月，${badge}`);
  }

  function relationshipContext() {
    return {
      level: affectionLevel(state.affection.affectionPoints),
      daysKnown: acquaintanceDays(state.affection.firstMetDate),
      met: state.hasMetMoon,
      lastTouchDate: state.affection.lastTouchDate,
      lastTouchAt: state.affection.lastTouchAt,
    };
  }

  function touchDialogueContext(time) {
    return { ...relationshipContext(), scene: regionFor(player), night: isNight(state.worldTime), moving: time - lastMovedAt < 2500 };
  }

  function showTouchDialogue(text, time, first = false) {
    const duration = Math.min(5100, 3600 + text.length * 55);
    if (player.layer === WINTER && !winterDialogue.touch(time, duration, !companionBubble.isActive(time))) return;
    companionBubble.show(text, time, duration, first ? "first-touch" : "touch");
    livingDialogue.rememberTouch(text);
  }

  function openBag() {
    showRelationship(false);
    if (paused()) return;
    const inventory = document.querySelector("#inventory");
    inventory.replaceChildren();
    for (const [id, { name, icon }] of Object.entries(MATERIALS)) {
      const item = document.createElement("li");
      const title = document.createElement("span");
      const quantity = document.createElement("strong");
      const symbol = document.createElement("span");
      symbol.setAttribute("aria-hidden", "true");
      symbol.textContent = icon + " ";
      title.append(symbol, name);
      quantity.textContent = "× " + materialCount(state, id);
      item.append(title, quantity);
      inventory.append(item);
    }
    controls.clear();
    if (!bag.open) bag.showModal();
  }

  const chestRows = Object.entries(MATERIALS).map(([id, { name }]) => {
    const row = document.createElement("li");
    const title = document.createElement("strong");
    title.textContent = name;
    const counts = document.createElement("div");
    counts.className = "chest-counts";
    const inBag = document.createElement("span");
    const inChest = document.createElement("span");
    counts.append(inBag, inChest);
    const buttons = document.createElement("div");
    buttons.className = "chest-actions";
    const deposit = document.createElement("button");
    const withdraw = document.createElement("button");
    deposit.type = withdraw.type = "button";
    deposit.textContent = "存入 1 个";
    withdraw.textContent = "取回 1 个";
    deposit.setAttribute("aria-label", "存入 1 个" + name);
    withdraw.setAttribute("aria-label", "取回 1 个" + name);
    for (const [button, storing] of [[deposit, true], [withdraw, false]]) {
      button.addEventListener("click", () => {
        if (!chest.open || failed || !transferMaterial(state, id, storing)) return;
        refreshChest();
        save();
      });
    }
    buttons.append(deposit, withdraw);
    row.append(title, counts, buttons);
    document.querySelector("#chest-items").append(row);
    return { id, inBag, inChest, deposit, withdraw };
  });

  function refreshChest() {
    for (const { id, inBag, inChest, deposit, withdraw } of chestRows) {
      const bagCount = materialCount(state, id);
      const chestCount = state.storedMaterials[id];
      inBag.textContent = "背包 × " + bagCount;
      inChest.textContent = "月牙储物舱 × " + chestCount;
      deposit.disabled = bagCount === 0 || chestCount === Number.MAX_SAFE_INTEGER;
      withdraw.disabled = chestCount === 0 || bagCount === Number.MAX_SAFE_INTEGER;
    }
  }

  function updateLid(dt) {
    if (lidPhase !== "opening" && lidPhase !== "closing") return;
    const opening = lidPhase === "opening";
    lid = THREE.MathUtils.clamp(lid + (opening ? dt : -dt) / .42, 0, 1);
    world.habitat.setOpen(lid);
    if (opening && lid === 1) {
      lidPhase = "open";
      refreshChest();
      chest.showModal();
    } else if (!opening && lid === 0) {
      lidPhase = "closed";
    }
  }

  const piano = createPiano(pianoDialog, {
    audio,
    progress: state.piano,
    onNote(index) { world?.piano.flash(index); },
    onClear() { world?.piano.clear(); },
    onComplete(level, fullRun) {
      const reward = completePianoLevel(state, level, fullRun);
      save();
      return reward;
    },
    onClose() {
      game.classList.remove("piano-active");
      controls.clear();
      rig.update(player, 0, true, world?.habitat.cloud);
    },
  });

  const swingSpot = { id: "ride-swing", label: "荡一会儿秋千" };

  function updateSwingButton() {
    if (swingRide.active) jumpButton.replaceChildren(swingExitLabel);
    else jumpButton.replaceChildren(...jumpContent);
    jumpButton.setAttribute("aria-label", swingRide.active ? "下来" : "跳跃");
  }

  const actions = {
    "ride-swing"() {
      if (!swingRide.mount(player, world.summerSwing)) return false;
      fireworkView.stop();
      summerRun.reset();
      controls.clear();
      updateSwingButton();
    },
    "watch-fireworks"() {
      if (!atFireworkLookout(player) || !isNight(state.worldTime)) return false;
      const now = performance.now();
      fireworkView.start(player, camera, moonlight.summerLook.moonDirection);
      nightSpeech.set(world.summerFireworksActive ? "summer-firework-joined" : "summer-firework-ready", now + 6500);
    },
    "daily-world"() {
      controls.clear();
      dailyWorld.open();
    },
    piano() {
      controls.clear();
      piano.open();
      game.classList.add("piano-active");
    },
    chest() { controls.clear(); lidPhase = "opening"; },
    end() {
      const lit = world.lookout.toggle();
      if (lit === null) return false;
      state.reachedLookout = lit;
      if (lit) rig.face(0);
      void audio.playLookout(lit, RUNE_INTERVAL);
      tell(lit ? "符文亮起来了。" : "观景台的光正在散去。");
    },
  };

  function startGateTransition(arrive, duration, rainbow = false, snow = false, dark = false) {
    gateTransition = { elapsed: 0, arrive, duration };
    gateGlow.classList.toggle("cloud-passage", rainbow);
    gateGlow.classList.toggle("snow-passage", snow);
    gateGlow.classList.toggle("forgotten-passage",dark);
    controls.clear({ freshMovement: true });
    clearTimeout(notice);
    feedback.textContent = "";
  }

  function enterGate(rainbow = false) {
    const returning = player.layer === (rainbow ? SUMMER : "sky");
    startGateTransition(() => {
      if (rainbow) {
        teleport(returning ? FOREST_RETURN : SUMMER_ENTRY, returning ? Math.PI : -.12);
      } else if (returning) {
        teleport(forestGateLanding, Math.PI);
      } else {
        state.checkpoint = skyStartPoint;
        teleport(skyStartPoint, 0);
      }
    }, rainbow ? .95 : .5, rainbow);
    if (!rainbow && returning) audio.stopLookout();
    audio.play("teleport");
  }

  function enterWinterGate() {
    const returning = player.layer === WINTER;
    startGateTransition(() => teleport(returning ? WINTER_RETURN : WINTER_ENTRY, 0), .84, false, true);
  }

  function returnFromTower() {
    if (practice || paused() || !towerReturn.available(player)) return;
    startGateTransition(() => teleport(TOWER_EXIT, Math.PI), .68);
    refreshInterface();
  }

  function finishGateTransition() {
    gateTransition = undefined;
    gateGlow.style.opacity = 0;
    gateGlow.classList.remove("cloud-passage","snow-passage","forgotten-passage");
  }

  function clearForgottenPresentation(){
    game.classList.remove("forgotten-active","forgotten-wide");
    forgottenHud.hidden=true;
    forgottenBlackout.hidden=true;
  }

  function restoreExplorationControls() {
    if(inForgotten || gateTransition || pianoDialog.open)return;
    const staleChest=player.layer===WINTER&&!chest.open&&lidPhase!=="closed";
    const stale=staleChest||game.classList.contains("forgotten-wide")||game.classList.contains("forgotten-active")||
      game.classList.contains("piano-active")||gateGlow.classList.contains("forgotten-passage");
    if(!stale)return;
    clearForgottenPresentation();
    game.classList.remove("piano-active");
    if(staleChest){
      lidPhase="closed";
      lid=0;
      world.habitat.setOpen(lid);
    }
    finishGateTransition();
    controls.clear();
  }

  function updateGateTransition(dt,time) {
    const passage=gateTransition;
    if(!passage)return;
    if(passage.waiting&&time>=passage.loadDeadline){
      passage.waiting=false;
      passage.loadFailed=true;
    }
    passage.elapsed+=dt;
    if(passage.waiting)passage.elapsed=Math.min(passage.elapsed,passage.duration*.5);
    const progress=Math.min(1,passage.elapsed/passage.duration);
    if(passage.arrive&&progress>=.5&&!passage.waiting){
      const arrive=passage.arrive;
      passage.arrive=undefined;
      try {
        arrive(passage);
        save();
      } catch(error) {
        console.warn("Cloudhaven interrupted a passage:",error);
        finishGateTransition();
        restoreExplorationControls();
        tell("场景切换暂时中断，可以再试一次。");
        return;
      }
    }
    if(progress===1)finishGateTransition();
    else gateGlow.style.opacity=Math.sin(progress*Math.PI);
  }

  function interactionTarget() {
    if (swingRide.active) return;
    if (world.summerSwing && canReachSummerSwing(player)) return swingSpot;
    if (!fireworkView.active && atFireworkLookout(player) && isNight(state.worldTime)) return fireworkSpot;
    return availableSpot(player) ?? nearbyConstruction(player, state);
  }

  function openConstruction(site) {
    controls.clear();
    buildSite = site;
    buildTitle.textContent = site.name;
    buildPreview.setAttribute("aria-label", site.name + "外观预览");
    const preview = buildPreview.getContext("2d");
    if (!previews.has(site.id)) {
      renderFacilityPreview(renderer, site, buildPreview);
      previews.set(site.id, preview.getImageData(0, 0, buildPreview.width, buildPreview.height));
    } else {
      preview.putImageData(previews.get(site.id), 0, 0);
    }
    let missingMaterials = false;
    buildCosts.replaceChildren(...recipeStatus(state, site).map(({ id, required, held, missing }) => {
      missingMaterials ||= missing > 0;
      const row = document.createElement("tr");
      const name = document.createElement("th");
      name.scope = "row";
      name.textContent = MATERIALS[id].icon + " " + MATERIALS[id].name;
      row.append(name);
      for (const value of [required, held, missing]) {
        const cell = row.insertCell();
        cell.textContent = value;
      }
      if (missing) row.lastElementChild.classList.add("construction-missing");
      return row;
    }));
    buildStatus.textContent = missingMaterials ? "背包里的材料还不足。" : "";
    buildConfirm.disabled = missingMaterials;
    buildDialog.showModal();
    refreshInterface();
  }

  function confirmConstruction() {
    if (!buildDialog.open || !buildSite || buildConfirm.disabled || failed || restarting) return;
    buildConfirm.disabled = true;
    setPose();
    const { site, next, error } = prepareConstruction(state, player, buildSite.id);
    if (error || !persist(next)) {
      buildStatus.textContent = error ?? "无法保存建造进度，请检查浏览器的存储设置后重试。";
      buildConfirm.disabled = false;
      return;
    }
    Object.assign(state, next);
    facilities = facilityGeometry(state.placements);
    world.construction.sync(state.placements);
    world.construction.complete(site);
    buildSite = undefined;
    buildDialog.close();
    refreshInterface();
    tell(site.name + "建成了。", 2600);
  }

  function interact() {
    if (player.layer === PETAL_DREAM) { if (nearWakeBubble()) beginWake(); return; }
    if (inForgotten) return;
    if (practice || paused() || !player.grounded || springSeat.active) return;
    const target = interactionTarget();
    if (target?.recipe) openConstruction(target);
    else activate(target);
  }

  function updateSpringHud() {
    game.classList.toggle("spring-resting", springSeat.active);
    for (const element of springHud) element.inert = springSeat.active;
  }

  function sitAtSpring() {
    if (practice || paused() || !springSeat.sit(player, world.spring.perch)) return;
    updateSpringHud();
    updateSpringPrompt();
    livingDialogue.resetIdle();
  }

  function updateSpringPrompt(time = performance.now(), elapsed = 0) {
    const spring = world?.spring;
    const eligible = !practice && !springSeat.active && !paused() && canReachSpringSeat(player);
    const show = springTutorial(eligible, spring?.perch, spring?.restRock, "ground", time);
    spring?.teach(show, elapsed, time / 1000);
    const rock = spring?.restRock;
    if (rock) springCaptionAnchor.copy(rock.position).y += rock.scale.y * .52;
    springStoneCaption(Boolean(rock) && !practice && !paused() && !springSeat.active && player.layer === "ground" &&
      Math.hypot(player.x - springCaptionAnchor.x, player.z - springCaptionAnchor.z) < 7.4,
      springCaptionAnchor, rock, "ground", time);
  }

  function canUseLookoutSwitch() {
    return player.layer === "sky" && player.grounded && !world.lookout.transitioning &&
      availableSpot(player) === cloudActivationPoint;
  }

  function updateLookoutPrompt(time, elapsed) {
    const lookout = world?.lookout;
    const eligible = !practice && !paused() && !state.reachedLookout && canUseLookoutSwitch();
    const show = lookoutTutorial(eligible, lookout?.switchGem, lookout?.switchTarget, "sky", time);
    lookout?.teach(show, elapsed, time / 1000);
  }

  function tapScene(x, y) {
    if (practice || paused() || player.layer === PETAL_DREAM) return;
    if (inForgotten) {forgotten.tap(x,y);return;}
    const rect = canvas.getBoundingClientRect();
    pointer.set(2 * (x - rect.left) / rect.width - 1, 1 - 2 * (y - rect.top) / rect.height);
    ray.setFromCamera(pointer, camera);
    const swing = world.summerSwing;
    if (swing && !swingRide.active && canReachSummerSwing(player)) {
      const hit = ray.intersectObject(swing.frame, true)[0];
      if (hit && !world.occludes(ray, SUMMER, hit.distance, swing.frame)) {
        activate(swingSpot);
        return;
      }
    }
    const fireworkMarker = world.summerFireworkMarker;
    if (!fireworkView.active && isNight(state.worldTime) && atFireworkLookout(player) &&
        fireworkMarker?.visible && ray.intersectObject(fireworkMarker).length) {
      activate(fireworkSpot);
      return;
    }
    if (player.layer === "ground" && player.grounded) {
      const now = Date.now();
      const hit = world.materials.pick(ray, player, state, now);
      if (hit && !world.occludes(ray, "ground", hit.distance)) {
        if (collectMaterial(state, hit.slot.key, player, now)) {
          lastPickupTap = { x, y, at: performance.now() };
          materialPrompt.collected(hit.slot);
          gatheringDialogue.collected(lastPickupTap.at);
          world.materials.sync(state, now);
          setPose();
          save();
          if (storageReady) tell(MATERIALS[hit.slot.id].name + " +1", 1800);
          void audio.activate().then((running) => { if (running) audio.play("pickup"); });
        }
        return;
      }
    }
    if (lastPickupTap && performance.now() - lastPickupTap.at < GATHERING.repeatTapMs &&
        Math.hypot(x - lastPickupTap.x, y - lastPickupTap.y) < GATHERING.repeatTapRadius) return;
    const hit = ray.intersectObjects(avatar.touchMeshes, false)[0];
    if (player.layer === WINTER && icePortal?.near(player) &&
      tapIcePortal(rect,pointer,ray,hit,icePortal.hit,WINTER)) {
      enterForgotten();
      return;
    }
    if (player.layer === WINTER && winterFeather.near(player) &&
        objectTapped(rect, pointer, ray, hit, winterFeather.target, WINTER)) {
      void featherMusic.toggle();
      return;
    }
    if (player.layer === WINTER && world.winter.touchWhale(
      (target) => whaleTapped(rect, pointer, ray, hit, target, WINTER), whaleVoice)) return;
    if (altarInteraction.tap(player, performance.now(), world.altar,
      (target) => objectTapped(rect, pointer, ray, hit, target, "ground"))) return;
    const beacon = world.summerBeacon;
    if (beacon && !beacon.lit && nearSummerLantern(player) &&
        objectTapped(rect, pointer, ray, hit, beacon.target, SUMMER) &&
        beacon.light(performance.now() / 1000, player)) {
      lightingSpeech = true;
      nightSpeech.delete("summer-lantern-near");
      return;
    }
    if (canUseLookoutSwitch() && objectTapped(rect, pointer, ray, hit, world.lookout.switchTarget, "sky")) {
      activate(cloudActivationPoint);
      return;
    }
    if (!springSeat.active && canReachSpringSeat(player) && objectTapped(rect, pointer, ray, hit, world.spring.restRock, "ground")) {
      sitAtSpring();
      return;
    }
    const nearChest = player.grounded && canReachMoon(player);
    const chestHit = nearChest ? ray.intersectObject(world.habitat.chest, true)[0] : undefined;
    if (player.grounded && canReadDailyWorld(player)) {
      const heart = world.diaryHeart;
      const boardHit = heart.hit(ray);
      if (boardHit && boardHit.distance < (hit?.distance ?? Infinity) &&
          boardHit.distance < (chestHit?.distance ?? Infinity) &&
          !world.occludes(ray, player.layer, boardHit.distance, heart.board)) {
        heart.press(performance.now());
        return;
      }
    }
    if (chestHit && (!hit || chestHit.distance < hit.distance) &&
        !world.occludes(ray, player.layer, chestHit.distance, world.habitat.chest)) {
      activate(MOON_STORAGE);
      return;
    }
    if (!hit || world.occludes(ray, player.layer, hit.distance)) return;
    const now = performance.now();
    if (ginkgoInteraction.inside) {
      if (!ginkgoInteraction.awaitingWelcome && now - ginkgoTouchAt >= AFFECTION_RULES.touchCooldown &&
          companionBubble.canPresent(now, "ginkgo-touch") &&
          (!AFFINITY_TEST_MODE || !companionBubble.isActive(now))) {
        ginkgoTouchAt = now;
        hideIntroduction();
        livingDialogue.resetIdle();
        const text = ginkgoInteraction.touch();
        companionBubble.show(text, now, Math.min(5100, 3600 + text.length * 55), "ginkgo-touch");
        livingDialogue.rememberTouch(text);
      }
      return;
    }
    if (atAltar) {
      const context = touchDialogueContext(now);
      const date = new Date(Date.now());
      const result = affection.touch({ night: context.night, energy: state.moonlightEnergy, now: date, context, quiet: true });
      if (result && !result.blocked) {
        if (firstMeeting.meet()) state.affection.firstMetDate ??= beijingDialogueTime(date).date;
        if (result.upgraded) {
          pendingUpgradeDialogue = true;
          refreshRelationshipLevel();
        }
        setPose();
        save();
      }
      hideIntroduction();
      livingDialogue.resetIdle();
      altarDialogue.touch(now, context.night);
      return;
    }
    const springTouch = springSeat.active || nearSpringFalls(player);
    if (!AFFINITY_TEST_MODE && !springTouch && companionBubble.isActive(now, "first-touch")) return;
    const firstTouch = !state.hasMetMoon;
    const context = touchDialogueContext(now);
    const allowDialogue = player.layer === WINTER ? !companionBubble.isActive(now) && !pendingUpgradeDialogue :
      !AFFINITY_TEST_MODE || firstTouch ||
        (!pendingUpgradeDialogue && (!companionBubble.isActive(now) || companionBubble.isActive(now, "summer")));
    const date = new Date(Date.now());
    const result = affection.touch({
      night: context.night, energy: state.moonlightEnergy, now: date, context, quiet: springTouch || !allowDialogue,
      pick: livingDialogue.pickTouch, prioritize: livingDialogue.freshTouch, isLast: livingDialogue.isLast,
      pending: firstTouch ? undefined : livingDialogue.pendingTouch,
      extra: firstTouch ? undefined : (level) => livingDialogue.ordinaryTouch(level, {
        ...context, features: player.layer === "ground" ? ecology.features(player) : {},
      }),
    });
    if (!result) return;
    const metNow = firstTouch && !result.blocked && firstMeeting.meet();
    if (metNow) state.affection.firstMetDate ??= beijingDialogueTime(date).date;
    if (springTouch) {
      if (metNow) hideIntroduction();
      if (companionBubble.canPresent(now, "spring-touch") && (!AFFINITY_TEST_MODE || !companionBubble.isActive(now, "spring-touch"))) {
        const text = springDialogue.touch(context.night);
        companionBubble.show(text, now, Math.min(5100, 3600 + text.length * 55), "spring-touch");
      }
      if (result.upgraded) refreshRelationshipLevel();
      setPose();
      save();
      return;
    }
    const text = metNow && !result.upgraded ? FIRST_TOUCH : result.text;
    if (text) showTouchDialogue(text, now, metNow);
    if (!result.blocked && (!AFFINITY_TEST_MODE || metNow || result.upgraded ||
        now - lastTouchEffectAt >= AFFECTION_RULES.touchCooldown)) {
      lastTouchEffectAt = now;
      avatar.playAction(metNow ? "first-touch" : "affection");
      if (metNow) companionEffects.playFirst(now);
      else companionEffects.play(result.level, now);
      void audio.activate().then((running) => { if (running) audio.play("affection"); });
    }
    if (result.upgraded) {
      pendingUpgradeDialogue = !allowDialogue;
      refreshRelationshipLevel();
      tell(`Lv.${result.level} · ${LEVELS[result.level - 1].name}`);
    }
    setPose();
    save();
  }

  function activate(target) {
    if (practice || !player.grounded || paused() || swingRide.active) return;
    if (!target) return;
    if (actions[target.id]() === false) return;
    setPose();
    refreshInterface();
    save();
  }

  const normalContactShadow = avatar.shadow.material;

  function updateAvatar(moving, dt, sitAmount = swingRide.active ? swingRide.sitAmount : springSeat.sitAmount) {
    avatar.root.position.set(player.x, player.y, player.z);
    avatar.update(dt, moving, player.grounded, player.vy, sitAmount, world?.spring.wind.strength,
      player.layer === SUMMER ? summerRun.poseWeight : 0);
    if (springSeat.active || swingRide.active) {
      avatar.shadow.visible = false;
      return;
    }
    const floor = practice ? 0 : floorAt(player.layer, player.x, player.z, player.y + .1, cloudOffset, undefined, facilities).y;
    avatar.shadow.visible = player.layer !== PETAL_DREAM && Number.isFinite(floor);
    if (avatar.shadow.visible) {
      const winter = player.layer === WINTER && world?.winter;
      avatar.shadow.material = winter ? winter.shadowMaterial : normalContactShadow;
      avatar.shadow.scale.setScalar(winter ? 1.33 : 1);
      avatar.shadow.position.set(player.x, floor + .035, player.z);
    }
  }

  function clearGinkgoSpeech() {
    companionBubble.dismiss("ginkgo-entry");
    companionBubble.dismiss("ginkgo-touch");
    companionBubble.dismiss("ginkgo-listen");
  }

  function clearSpringSpeech() {
    companionBubble.dismiss("spring-entry");
    companionBubble.dismiss("spring-touch");
    companionBubble.dismiss("spring-environment");
    companionBubble.dismiss("spring-settled");
  }

  function teleport(pose, yaw) {
    summerGreetingUntil = 0;
    if (swingRide.active) {
      swingRide.clear();
      avatar.root.rotation.x = 0;
      updateSwingButton();
    }
    springSeat.clear();
    springMusic.update(false, false);
    updateSpringHud();
    const fromWinter = canvas.dataset.layer === WINTER;
    const fromSummer = player.layer === SUMMER && canvas.dataset.layer === SUMMER;
    if (!insideSpring(pose)) world?.spring.leave();
    towerView.stop(true);
    player = spawnPlayer(pose, cloudOffset, facilities);
    summerRun.reset();
    towerReturn.reset();
    if (!practice && !fromSummer && player.layer === SUMMER) {
      summerDialogue.enter();
      summerRunGuide.enter();
    }
    if (fromSummer && player.layer !== SUMMER) {
      summerWeather.update(performance.now() / 1000, state.worldTime, false, false);
      summerDialogue.leave();
      lightingSpeech = false;
      nightSpeech.clear();
      fireworkView.stop();
      fireworkMusic.setActive(false);
      summerRunGuide.leave();
      companionBubble.dismiss("summer");
      companionBubble.dismiss(firstBloomCue);
    }
    hideIntroduction();
    companionBubble.dismiss("ambient");
    clearGinkgoSpeech();
    clearSpringSpeech();
    ginkgoInteraction.reset(player);
    springDialogue.reset();
    companionBubble.dismiss("touch");
    companionBubble.dismiss("first-touch");
    companionBubble.dismiss("gathering");
    livingDialogue.resetIdle();
    if (!practice && player.layer === "sky") livingDialogue.recordSkyVisit();
    strideDistance = 0;
    controls.clear();
    world?.showLayer(player.layer);
    if (player.layer === WINTER && !fromWinter && !practice) {
      prepareIcePortal();
      noticedRose = false;
      world.winter.enter();
      winterDialogue.enter(performance.now());
      winterFeather.enter(world.winter.root);
      featherMusic.enter();
    }
    if (fromWinter && player.layer !== WINTER) {
      companionBubble.dismiss("winter");
      companionBubble.dismiss("forgotten-discovery");
      clearPortalHint();
      winterDialogue.leave();
      showFeatherPrompt(false);
      winterFeather.leave();
      featherMusic.leave();
      whaleVoice.stop();
    }
    if (fromWinter && player.layer === WINTER) world?.winter?.clearMotion();
    camera.far = player.layer === WINTER ? WINTER_VIEW_DISTANCE : player.layer === SUMMER ? SUMMER_VIEW_DISTANCE : player.layer === PETAL_DREAM ? DREAM_VIEW_DISTANCE : 100;
    camera.updateProjectionMatrix();
    canvas.dataset.layer = player.layer;
    syncWinterViewport();
    avatar.root.rotation.y = yaw;
    rig.face(yaw, player.layer === WINTER ? .055 : fromWinter ? .28 : onIslandRainbowDeck(player) ? .015 : undefined);
    rig.align(yaw);
    rig.update(player, 0, true, world?.habitat.cloud, undefined, facilities);
    avatar.reset();
    updateAvatar(false, 0);
    setPose();
  }

  function hideIntroduction() {
    firstMeeting.hide();
    companionBubble.dismiss("introduction");
    companionEffects.introduction();
  }

  function refreshInterface() {
    const showFireworksHint = !practice && !dreamTransition && !flightLayer && player.layer === SUMMER;
    if (fireworksHint.hidden === showFireworksHint) fireworksHint.hidden = !showFireworksHint;
    if (practice) return;
    const night = isNight(state.worldTime);
    if (showFireworksHint) {
      const remaining = Math.ceil(DAY_LENGTH - state.worldTime);
      const label = night ? "✧ 夏夜烟花 · 正在绽放" :
        `✧ 距夏夜烟花 ${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;
      if (fireworksHint.textContent !== label) fireworksHint.textContent = label;
    }
    const phase = night ? "night" : "day";
    const energy = Math.round(state.moonlightEnergy);
    if (worldTime.dataset.phase !== phase) {
      worldTime.dataset.phase = phase;
      worldTime.setAttribute("aria-label", night ? "夜晚" : "白昼");
    }
    if (energyBar.value !== energy) {
      energyBar.value = energy;
      energyPercent.textContent = energy + "%";
    }
    const location = regionFor(player);
    if (shownRegion !== location) {
      shownRegion = location;
      [regionName.textContent, destination.textContent] = regions[location];
    }
    towerViewButton.hidden = practice || paused() || (!towerView.active && !atTowerLookout(player));
    const towerViewLabel = towerView.active ? "退出观景" : "看看远方";
    if (towerViewButton.textContent !== towerViewLabel) towerViewButton.textContent = towerViewLabel;
    towerReturnButton.hidden = practice || paused() || towerView.active || !towerReturn.available(player);
    const nearby = player.grounded && !paused() && !springSeat.active ? interactionTarget() : undefined;
    const target = nearby === cloudActivationPoint ? undefined : nearby;
    const label = target?.label ?? "";
    if (target !== spot || interactButton.textContent !== label) {
      spot = target;
      interactButton.hidden = !spot;
      interactButton.textContent = label;
    }
  }

  function jumpOrStand() {
    if (towerView.active) { towerView.stop(); return; }
    fireworkView.stop();
    if (inForgotten) {forgotten.jump();return;}
    if (swingRide.active) {
      swingRide.dismount();
    } else if (springSeat.active) {
      springSeat.stand(true);
    } else if (jump(player) && player.layer !== WINTER && player.layer !== PETAL_DREAM) {
      void audio.activate().then((running) => { if (running) audio.play("jump"); });
    }
  }

  const controls = createControls({
    canvas,
    joystick: document.querySelector("#joystick"),
    jumpButton,
    isPaused: paused,
    lookAnywhere: () => Boolean(flightLayer) || fireworkView.active || towerView.active || swingRide.active,
    onTap: (x, y) => { if (!flightLayer) tapScene(x, y); },
    onInteract: () => { if (!flightLayer) interact(); },
    onJump: () => { if (!flightLayer) jumpOrStand(); },
    onZoom(amount) {
      if (towerView.active) return;
      fireworkView.stop();
      if (flightLayer) { dreamFlight.zoom(amount); return; }
      if (inForgotten) {forgotten.zoom(amount);return;}
      livingDialogue.resetIdle();
      if (rig.zoom(amount)) {
        dirty = true;
        if (performance.now() - lastSave > 400) save();
      }
    },
    onLook(dx, dy) {
      if (towerView.active) { towerView.look(dx, dy); return; }
      if (fireworkView.active) { fireworkView.look(dx, dy); return; }
      if (flightLayer) { dreamFlight.look(dx, dy); return; }
      if (inForgotten) forgotten.look(dx,dy);
      else {rig.look(dx,dy);dirty=true;}
    },
    onSettle() { setPose(); if (dirty) save(); },
  });

  function syncWinterViewport(){
    const viewport=window.visualViewport;
    // Safari can retain page zoom/offset across tab restores even while the
    // canvas is still sized to the layout viewport.
    const shifted=canvas.dataset.layer===WINTER&&viewport&&
      (Math.abs(viewport.scale-1)>.01||Math.abs(viewport.offsetLeft)>.5||Math.abs(viewport.offsetTop)>.5);
    game.classList.toggle("winter-visible-viewport",Boolean(shifted));
    if(!shifted)return;
    for(const [name,value] of Object.entries({
      "--visible-left":viewport.offsetLeft,"--visible-top":viewport.offsetTop,
      "--visible-width":viewport.width,"--visible-height":viewport.height,
    }))game.style.setProperty(name,`${value}px`);
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width || window.innerWidth));
    const height = Math.max(1, Math.round(rect.height || window.innerHeight));
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1 ? 60 : 51;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (inForgotten) forgotten.resize();
  }

  const practiceArea = { x: HOME.x, z: HOME.z, halfWidth: practiceHalfWidth };

  function updateGathering(time) {
    const night = isNight(state.worldTime);
    const phaseChanged = night !== gatheredAtNight;
    if (!phaseChanged && time < nextGatheringCheck) return;
    nextGatheringCheck = time + GATHERING.checkMs;
    const now = Date.now();
    const expired = refreshGathering(state, now);
    if (phaseChanged || expired) world.materials.sync(state, now);
    if (expired) save();
    gatheredAtNight = night;
  }

  const updateAurora = createAuroraSchedule();

  function lockDream(mode) {
    fireworksHint.hidden = true;
    dreamDialogue.clear();
    dreamTransition = { mode, time: 0, eye: camera.position.clone(), orientation: camera.quaternion.clone(),
      orbit: camera.position.clone().sub(avatar.root.position), heading: avatar.root.rotation.y,
      offset: new THREE.Vector3() };
    controls.clear();
    game.classList.add("dream-in-motion");
    showSpringDream(false);
    wakeButton.hidden = interactButton.hidden = true;
  }

  function unlockDream() {
    dreamTransition = undefined;
    game.classList.remove("dream-in-motion");
    controls.clear();
  }

  async function beginDream() {
    if (paused() || practice || !springSeat.settled) return;
    setPose();
    save();
    dreamBank = { heading: avatar.root.rotation.y };
    lockDream("loading");
    const pending = dreamTransition;
    springMusic.pause();
    springMusic.update(false, false);
    clearSpringSpeech();
    materialPrompt.hide();
    companionBubble.dismiss("ambient");
    try {
      const [flight, bubble] = await Promise.all([import("./dream-flight.js"), import("./dream-bubble.js")]);
      if (dreamTransition !== pending) return;
      dreamFlight ??= flight.createDreamFlight();
      dreamRide ??= bubble.createDreamBubbleRide();
      sampleDreamBubble = bubble.sampleDreamBubble;
      dreamBubbleTiming = { ...bubble.DREAM_BUBBLE_TRAVEL, height: bubble.DREAM_BUBBLE_HEIGHT };
      pending.destination = flight.chooseDreamFlight(state.lastFlightDream);
      scene.add(dreamRide.root);
      pending.time = 0;
      pending.mode = "enter";
    } catch (error) {
      if (dreamTransition === pending) recoverDream(error);
    }
  }

  function beginWake() {
    if (paused() || !flightLayer) return;
    lockDream("wake");
    dreamFlight.events.suspend();
    scene.add(dreamRide.root);
  }

  springDreamButton.addEventListener("click", beginDream);
  wakeButton.addEventListener("click", beginWake);

  function showFlightLayer(layer) {
    flightLayer = layer;
    summerDreamElapsed = layer === SUMMER ? 0 : undefined;
    world.showLayer(layer ?? "ground");
    camera.far = layer === WINTER ? WINTER_VIEW_DISTANCE : layer === SUMMER ? SUMMER_VIEW_DISTANCE : 100;
    camera.updateProjectionMatrix();
    canvas.dataset.layer = layer ?? "ground";
    game.classList.toggle("dream-flight-mode", Boolean(layer));
    syncWinterViewport();
    if (layer) {
      flightClock = 0;
      dreamFlight.start(layer);
      scene.add(dreamFlight.root);
      if (layer === WINTER) world.winter.enter();
      avatar.setSpringRim(0);
    } else {
      dreamFlight?.stop();
      dreamDialogue.clear();
      flightClock = undefined;
      avatar.root.rotation.set(0, dreamBank.heading, 0);
      updateAvatar(false, 0);
      rig.update(player, 0, true, world.habitat.cloud, undefined, facilities, springSeat.facing);
      moonlight.update(state.worldTime, "ground", camera);
      avatar.setSpringRim(world.spring.restRim);
    }
  }

  function recoverDream(error) {
    console.error("Dream flight transition", error);
    try {
      showFlightLayer(undefined);
    } finally {
      dreamRide?.reset();
      dreamBank = undefined;
      unlockDream();
    }
    tell("梦境暂时无法开启。");
  }

  const dreamEase = (value) => THREE.MathUtils.smoothstep(value, 0, 1);

  function animateDream(dt) {
    const transition = dreamTransition;
    const time = transition.time += dt;
    if (transition.mode === "loading") {
      if (time > 15) recoverDream(new Error("Dream assets timed out"));
      return;
    }
    const enter = transition.mode === "enter";
    if (!transition.swapped && time >= dreamBubbleTiming.cut) {
      showFlightLayer(enter ? transition.destination : undefined);
      transition.swapped = true;
      transition.destinationHeading = avatar.root.rotation.y;
    }
    const travel = sampleDreamBubble(time);
    transition.travel = travel;
    if (travel.done) {
      dreamRide.reset();
      if (enter) {
        dreamFlight.events.start(scene, flightLayer, state.dreamButterflyCompletions);
        dreamDialogue.start();
        state.lastFlightDream = flightLayer;
        save();
      } else {
        avatar.root.rotation.y = dreamBank.heading;
        dreamBank = undefined;
      }
      unlockDream();
      return;
    }
    if (flightLayer) return;

    const orbit = transition.orbit;
    const angle = Math.atan2(orbit.x, orbit.z);
    transition.offset.set(Math.cos(angle) * travel.drift, travel.lift, -Math.sin(angle) * travel.drift);
    const sitting = enter ? 1 - travel.descent : 1;
    transition.sitting = sitting;
    const orbitBlend = dreamEase(time / 2.4);
    const settle = dreamEase((time - 8.75) / 2.05);
    dreamFocus.set(player.x, player.y + dreamBubbleTiming.height, player.z).add(transition.offset);
    const framing = Math.max(6.9, Math.min(10.2, Math.hypot(orbit.x, orbit.z) + 1.65));
    dreamEye.set(dreamFocus.x + Math.sin(angle) * framing,
      dreamFocus.y + 1.95, dreamFocus.z + Math.cos(angle) * framing);
    if (transition.swapped) rig.update(player, dt, true, world?.habitat.cloud, undefined, facilities,
      springSeat.observing ? springSeat.facing : undefined);
    const destination = transition.swapped ? camera.position : transition.eye;
    if (transition.swapped) camera.position.lerp(dreamEye, 1-settle);
    else camera.position.lerpVectors(destination,dreamEye,orbitBlend);
    if (transition.swapped) {
      const facing = Math.atan2(camera.position.x - player.x, camera.position.z - player.z) + Math.PI;
      const delta = transition.destinationHeading - facing;
      avatar.root.rotation.y = facing + Math.atan2(Math.sin(delta),Math.cos(delta)) * settle;
    } else {
      const facing = angle + Math.PI;
      const delta = facing - transition.heading;
      avatar.root.rotation.y = transition.heading + Math.atan2(Math.sin(delta),Math.cos(delta)) * dreamEase(time / 2.5);
    }
    const orientation = transition.swapped ? camera.quaternion.clone() : transition.orientation;
    camera.lookAt(dreamFocus);
    camera.quaternion.slerp(orientation,transition.swapped ? settle : 1-orbitBlend);
    dreamRide.update(time, travel, dreamFocus, undefined, enter);
  }

  function tickDreamFlight(dt, runningTime) {
    if (dreamTransition) animateDream(Math.min(.25, runningTime));
    const transition = dreamTransition;
    wakeButton.hidden = Boolean(transition) || !flightLayer;
    let completedButterfly = false;
    if (flightLayer) {
      flightClock += dt;
      avatar.update(dt, false, true, 0, 1);
      avatar.shadow.visible = false;
      const waking = transition?.mode === "wake";
      const travel = transition?.travel;
      const speed = !transition ? 1 : waking ? 1 - travel.rise : travel.descent;
      completedButterfly = dreamFlight.update(dt, camera, avatar.root, speed, !transition);
      if (travel) {
        const lift = waking ? travel.lift : travel.lift * (1 - dreamEase((transition.time - 8.4) / 1.5));
        avatar.root.position.y += lift;
        camera.position.y += lift;
        dreamFlight.fade(waking ? 1 - dreamEase((transition.time - .5) / 2.2) : dreamEase((transition.time - 8.9) / 1.4));
        dreamFocus.copy(avatar.root.position).y += dreamBubbleTiming.height;
        dreamRide.update(transition.time, travel, dreamFocus, undefined, true);
      } else {
        dreamFlight.fade(1);
      }
      const winter = flightLayer === WINTER;
      if (!winter && transition?.mode !== "enter") summerDreamElapsed += runningTime;
      const summerTime = winter ? undefined : normalizeWorldTime(DAY_LENGTH + summerDreamElapsed);
      // Start with the full night look while preserving the first night's full duration.
      const viewTime = winter ? DAY_LENGTH + NIGHT_LENGTH / 2 : summerDreamElapsed < NIGHT_LENGTH
        ? Math.max(summerTime, DAY_LENGTH + TRANSITION_SECONDS) : summerTime;
      moonlight.update(viewTime, flightLayer, camera, dt);
      const flightPose = { x: avatar.root.position.x, y: avatar.root.position.y, z: avatar.root.position.z,
        layer: flightLayer, grounded: false };
      if (winter) {
        world.winter.drawAurora(flightClock * .65 + 34, .84);
        world.winter.update(flightPose, camera, dt, 1);
        world.winter.takeWhaleCue();
      } else {
        world.updateSummer(performance.now() / 1000, nightBlend(viewTime), dt, undefined, {
          player: flightPose, camera, facing: avatar.root.rotation.y, interactive: false, bubbleClock: dt,
          look: moonlight.summerLook,
          fireworksTime: summerTime, fireworksNight: isNight(summerTime), fireworksPixels: canvas.height,
          summerDreamElapsed,
        });
      }
    } else {
      updateAvatar(false, dt, transition?.sitting);
      if (transition?.travel) avatar.root.position.add(transition.offset);
    }
    if (flightLayer && !transition) dreamDialogue.update(runningTime, completedButterfly, avatar.root, camera);
    if (transition?.travel) dreamRide.render(renderer, scene, camera, avatar.root, transition.travel.fog);
    else renderer.render(scene, camera);
    if (completedButterfly && state.dreamButterflyCompletions < 2) {
      state.dreamButterflyCompletions++;
      save();
    }
  }

  function tick(time) {
    const startedInWinter = !practice && !inForgotten && !flightLayer && !dreamTransition && player.layer === WINTER;
    if (startedInWinter) whaleDiagnostics.begin();
    if (document.hidden || failed) {
      if (startedInWinter) whaleDiagnostics.mark("frame-skipped");
      return;
    }
    const runningTime = Math.max(0, (time - (previousTime ?? time)) / 1000);
    const elapsed = Math.min(.08, runningTime);
    previousTime = time;
    updateGateTransition(elapsed,time);
    if(!inForgotten&&player.layer===WINTER)restoreExplorationControls();
    if (inForgotten) {
      if (!paused() && elapsed > 0) {
        advanceGatheringCycle(state.gathering,runningTime);
        advanceCycle(state,runningTime,false);
        updateAurora(state, runningTime);
        dirty=true;
        if(time-lastSave>2400)save();
      }
      forgotten.step(time,elapsed,runningTime,controls.movement(),runningForgotten,paused());
      frame=requestAnimationFrame(tick);
      return;
    }
    if (dreamTransition || flightLayer) {
      try {
        tickDreamFlight(elapsed, runningTime);
      } catch (error) {
        wakeButton.hidden = true;
        recoverDream(error);
      }
      frame = requestAnimationFrame(tick);
      return;
    }
    const trackWinterFrame = !practice && player.layer === WINTER;
    if (trackWinterFrame && !startedInWinter) whaleDiagnostics.begin();
    showSpringDream(springSeat.settled && !paused());
    if (!practice && player.layer === "ground") {
      const prior = cloudOffset;
      cloudTime += runningTime;
      cloudOffset = cloudFloat(cloudTime);
      if (paused() && player.grounded) {
        const surface = cloudFloor(player.x, player.z, prior);
        if (Math.abs(player.y - surface) < .025) player.y += cloudOffset - prior;
      }
    }
    const [horizontal, vertical] = controls.movement();
    const summer = !practice && player.layer === SUMMER;
    const winter = !practice && player.layer === WINTER;
    const movementPaused = paused();
    if (summer && movementPaused) {
      summerRun.reset();
      towerReturn.reset();
    }
    const moveInput = Math.hypot(horizontal, vertical);
    const wantsMovement = !movementPaused && moveInput > .08;
    if (towerView.active && (wantsMovement || movementPaused || !atTowerLookout(player))) towerView.stop();
    if (fireworkView.active && (wantsMovement || movementPaused || !atFireworkLookout(player) ||
        !isNight(state.worldTime))) fireworkView.stop();
    fireworkMusic.setActive(fireworkView.active);
    const riding = swingRide.active;
    const resting = springSeat.active || riding;
    if (springSeat.active && wantsMovement) springSeat.stand();
    const moving = wantsMovement && !resting;
    const angle = rig.getMovementYaw();
    const vx = moving ? (Math.cos(angle) * horizontal + Math.sin(angle) * vertical) * MOVE_SPEED : 0;
    const vz = moving ? (-Math.sin(angle) * horizontal + Math.cos(angle) * vertical) * MOVE_SPEED : 0;
    const steps = Math.max(1, Math.ceil(elapsed / (1 / 100)));
    const dt = elapsed / steps;
    let exposed = false;
    let charging = false;
    let summerStep;
    let winterStep, auroraCue;
    let winterRecovered = false;

    if (!movementPaused && elapsed > 0) {
      const { x, y, z, grounded } = player;
      let respawned = false;
      if (riding) {
        swingRide.update(player, elapsed);
        const turn = swingRide.facing - avatar.root.rotation.y;
        const heading = avatar.root.rotation.y + Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, elapsed * 9);
        avatar.root.rotation.set(swingRide.tilt, heading, 0, "YXZ");
        if (!swingRide.active) {
          controls.clear();
          updateSwingButton();
        }
      } else if (resting) {
        const shouldJump = springSeat.update(player, elapsed);
        const turn = springSeat.facing - avatar.root.rotation.y;
        avatar.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, elapsed * 9);
        if (!springSeat.active) {
          updateSpringHud();
          livingDialogue.resetIdle();
          if (shouldJump) jumpOrStand();
        }
      }
      for (let step = 0; !resting && step < steps; step++) {
        const before = !practice
          ? { ...player, y: player.y + BODY_RADIUS }
          : undefined;
        const { checkpoint, fell, recovered } = summer
          ? summerRun.move(player, vx, vz, dt, cloudOffset, facilities)
          : movePlayer(player, vx * dt, vz * dt, dt, practice ? practiceArea : undefined, cloudOffset, facilities);
        if (recovered) {
          respawned = winterRecovered = true;
          strideDistance = 0;
          break;
        }
        if (before) {
          const after = { ...player, y: player.y + BODY_RADIUS };
          if (winterGate.crossed(before, after, time)) {
            enterWinterGate();
            break;
          }
          const rainbow = rainbowGate?.crossed(before, after, time);
          if (rainbow || skyGate.crossed(before, after, time)) {
            enterGate(rainbow);
            break;
          }
        }
        if (checkpoint && (state.checkpoint.x !== checkpoint.x || state.checkpoint.z !== checkpoint.z)) {
          state.checkpoint = checkpoint;
          setPose();
          save();
        }
        if (fell) {
          respawned = true;
          teleport(player.layer === WINTER ? WINTER_ENTRY : player.layer === SUMMER ? SUMMER_ENTRY : player.layer === "sky" ? state.checkpoint : HOME, angle);
          tell("棉花糖安全回到了最近的落脚点。");
          save();
          break;
        }
      }
      if (winter && !resting && !gateTransition && !respawned) {
        winterStep = { dx: player.x - x, dz: player.z - z, dt: elapsed,
          landed: !grounded && player.grounded };
      }
      if (summer && !riding && !gateTransition && !respawned) {
        towerReturn.update(player, elapsed, moveInput, Math.hypot(player.x - x, player.y - y, player.z - z));
        summerStep = {
          x: player.x, z: player.z, grounded: player.grounded, dx: player.x - x, dz: player.z - z,
          landed: !grounded && player.grounded, running: summerRun.running,
          surface: summerSurface(player.x, player.z, 0, player.grounded ? player.y : undefined),
        };
      }
      if (!resting && !gateTransition && !respawned && player.grounded) {
        if (!grounded) {
          if (!winter) audio.play("land");
          strideDistance = 0;
        } else if (summer && summerRun.running) {
          strideDistance = 0;
        } else if (moving) {
          strideDistance += Math.hypot(player.x - x, player.z - z);
          if (strideDistance >= 2.55) {
            if (!winter) audio.play("step");
            strideDistance %= 2.55;
          }
        }
      }
      if (!practice) {
        const reachesNight = state.worldTime + runningTime >= DAY_LENGTH;
        exposed = reachesNight && hasMoonlight(player);
        advanceGatheringCycle(state.gathering, runningTime);
        advanceCycle(state, runningTime, exposed);
        auroraCue = updateAurora(state, runningTime, player.layer === WINTER ? world.winter.drawAurora : undefined);
        dirty = true;
      }
      if (moving && !gateTransition) {
        const heading = Math.atan2(-vx, -vz);
        const turn = heading - avatar.root.rotation.y;
        avatar.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, elapsed * 13);
      }
      setPose();
      if (winterRecovered || (dirty && time - lastSave > 2400)) save();
    }

    altarInteraction.face(player, time, elapsed, moving);
    updateAvatar(summer ? Boolean(summerStep && Math.hypot(summerStep.dx, summerStep.dz) > .001)
      : moving && !gateTransition, elapsed);
    updateCollisionDebug?.(player, practice);
    updateLid(elapsed);
    const closeUp = lidPhase !== "closed" ? world.habitat.chest.position : undefined;
    avatar.root.visible = !pianoDialog.open;
    if (pianoDialog.open) {
      avatar.shadow.visible = false;
      world.piano.frame(camera);
    } else if (fireworkView.active) {
      fireworkView.update(camera, avatar.root, elapsed);
    } else {
      rig.update(player, elapsed, winterRecovered, world?.habitat.cloud, closeUp, facilities,
        springSeat.observing ? springSeat.facing : undefined, swingRide.cameraAnchor);
      towerView.update(camera, elapsed);
    }

    if (fireworkView.settled) fireworkMusic.position(camera, avatar.root, speechElement);

    let summerSituation;
    if (!practice) {
      updateGathering(time);
      charging = exposed && isNight(state.worldTime) && state.moonlightEnergy < 100;
      updateCharge(charging, elapsed);
      const emitSummer = (situation) => {
        if (situation === "summer-bubble-meet") summerGreetingUntil = time + 4000;
        else if (situation === firstBloomCue) {
          if (!onPierDeck(player)) nightSpeech.set(situation, Infinity);
          return true;
        } else if (Object.hasOwn(SUMMER_NIGHT_DIALOGUE, situation) || Object.hasOwn(SUMMER_WEATHER_DIALOGUE, situation)) {
          const limit = situation === "summer-meteor-sighted" ? 650 : 8500;
          if (!nightSpeech.has(situation)) nightSpeech.set(situation, time + limit);
          return true;
        } else summerSituation ??= situation;
      };
      const onIsland = player.layer === SUMMER;
      if (inviteAt === undefined || previousFireworkTime === undefined || state.worldTime < previousFireworkTime ||
          time - previousFireworkFrame >= CYCLE_LENGTH * 1000 || !isNight(state.worldTime)) {
        inviteSpoken = lookoutSpoken = false;
        inviteAt = isNight(state.worldTime) ? DAY_LENGTH + 3 + Math.random() * 10 : undefined;
        nightSpeech.delete("summer-firework-invite");
        nightSpeech.delete(firstBloomCue);
        nightSpeech.delete("summer-firework-lookout");
      }
      previousFireworkTime = state.worldTime;
      previousFireworkFrame = time;
      const interactive = !paused();
      const weather = summerWeather.update(time / 1000, state.worldTime, onIsland, summerStep?.running,
        interactive ? emitSummer : undefined);
      moonlight.update(state.worldTime, player.layer, camera, runningTime, weather);
      const night = nightBlend(state.worldTime);
      world.updateGateMist(player.layer, time, night);
      if (onIsland) {
        world.updateSummer(time / 1000, night, elapsed, summerStep, {
          player, camera, facing: avatar.root.rotation.y, interactive, bubbleClock: runningTime,
          swingPrompt: interactive && !swingRide.active && canReachSummerSwing(player),
          look: moonlight.summerLook, weather, emit: emitSummer, fireworksNight: isNight(state.worldTime),
          fireworksPixels: canvas.height,
          fireworksTime: state.worldTime,
          lookoutMarker: interactive && !fireworkView.active,
          watchingFireworks: fireworkView.active,
        });
      }
      else if (player.layer === WINTER) {
        if (icePortal) {
          const near = icePortal.near(player);
          const expansion = gateTransition && gateGlow.classList.contains("forgotten-passage")
            ? Math.min(1,gateTransition.elapsed/(gateTransition.duration*.5)) : 0;
          icePortal.update(near,elapsed,expansion);
          portalHint.textContent = "触碰玫瑰";
          portalHint.disabled = !showIcePortal(interactive && near,icePortal.anchor,icePortal.hit,WINTER,time);
          if (near && interactive && !noticedRose && !companionBubble.isActive(time) && !portalHint.disabled) {
            noticedRose = true;
            companionBubble.show("这里怎么会有一朵花呢？",time,4900,"forgotten-discovery");
          } else if (!near) companionBubble.dismiss("forgotten-discovery");
        }
        whaleDiagnostics.mark("winter-update-start");
        const motion = world.winter.update(player, camera, Math.min(.25, runningTime), night,
          interactive ? winterStep : undefined);
        whaleDiagnostics.mark("winter-update-returned");
        winterDialogue.motion(motion);
        let cue;
        while ((cue = world.winter.takeWhaleCue())) winterDialogue.whaleCue(cue,time);
        winterFeather.update(Math.min(.25, runningTime), player, camera, night, featherMusic.playing);
      } else {
        const nearDiary = canReadDailyWorld(player);
        if (world.diaryHeart.update(time, elapsed, nearDiary, nearDiary && player.grounded && !paused())) activate(DAILY_WORLD);
      }
      if (player.layer === "ground") {
        dailyWorld.poll(time);
        world.updateDiaryStar(dailyWorld.unread, time);
        world.updateForestPalette(night, cloudTime);
        world.materials.update(time);
        world.piano.update(night, time);
        world.habitat.update(night, cloudOffset);
        world.ginkgo.update(player, camera, elapsed, night);
        world.spring.update(player, camera, elapsed, night, time / 1000, springSeat.settled);
      }
      avatar.setSpringRim(player.layer === "ground" ? world.spring.restRim :
        player.layer === WINTER ? .22 + .49 * winterCanopy(player.x, player.z) : 0);
      if (player.layer !== SUMMER) world.construction.update(night, elapsed, player.layer === "ground" ? player : undefined);
      if (player.layer === "sky" || (player.layer !== SUMMER && world.lookout.transitioning)) {
        const wasTransitioning = world.lookout.transitioning;
        world.lookout.update(runningTime, night);
        if (wasTransitioning && !world.lookout.transitioning && player.layer === "sky") {
          tell(state.reachedLookout ? "观景台点亮了。云海泛起了彩光。" : "观景台已熄灭。");
        }
      }
    }
    companionEffects.update(time);
    let nearbyMaterial;
    if (!practice) {
      const scenePaused = paused();
      const wasUnderGinkgo = ginkgoInteraction.inside;
      ginkgoInteraction.update(player);
      const night = isNight(state.worldTime);
      const sceneInteraction = scenePaused || Boolean(feedback.textContent) || world.lookout.transitioning;
      const wasAtAltar = atAltar;
      atAltar = altarDialogue.update(player, {
        time, night, charging, ready: !sceneInteraction,
        idle: player.grounded && !moving && !controls.interacting && !altarInteraction.commemorating(time),
      });
      if (atAltar !== wasAtAltar) {
        hideIntroduction();
        companionBubble.dismiss("ambient");
        companionBubble.dismiss("gathering");
        companionBubble.dismiss("touch");
        companionBubble.dismiss("first-touch");
        livingDialogue.resetIdle();
      }
      altarInteraction.update(world.altar, player, time, state.worldTime, scenePaused);
      const springLine = springDialogue.update(player, {
        time, wallTime: Date.now(), seated: springSeat.settled, night,
        wind: world.spring.wind,
        available: (kind) => !scenePaused && !companionBubble.isActive(time) && companionBubble.canPresent(time, kind),
        ready: !scenePaused && !companionBubble.isActive(time),
      });
      springMusic.update(springDialogue.inside, springSeat.settled);
      if (springLine) {
        companionBubble.show(springLine.text, time, 4200, springLine.kind);
        if (springLine.kind === "spring-entry") {
          livingDialogue.resetIdle();
          setPose();
          save();
        }
      }
      if (!springDialogue.inside) clearSpringSpeech();
      if (ginkgoInteraction.inside) {
        const welcome = ginkgoInteraction.welcome(!scenePaused && !companionBubble.isActive(time));
        if (welcome) {
          livingDialogue.resetIdle();
          companionBubble.show(welcome, time, 3650, "ginkgo-entry");
        }
        const line = ginkgoInteraction.listen(runningTime, !moving && player.grounded && !sceneInteraction, night,
          () => !companionBubble.isActive(time));
        if (line) {
          world.ginkgo.listen();
          companionBubble.show(line, time, 4600, "ginkgo-listen");
        }
      } else if (wasUnderGinkgo) {
        clearGinkgoSpeech();
      }
      if (sceneInteraction) companionBubble.dismiss("ambient");
      if (player.layer === "sky") livingDialogue.recordSkyVisit();
      if (moving) lastMovedAt = time;
      const interacting = atAltar || springSeat.active || sceneInteraction || (controls.interacting && !moving) || !player.grounded;
      // Returning near the starting area can show the invitation again until Moon is touched.
      const nearHome = !atAltar && !state.hasMetMoon && player.layer === "ground" &&
        Math.hypot(player.x - HOME.x, player.z - HOME.z) < 14;
      if (!state.hasMetMoon) {
        const showing = companionBubble.isActive(time, "introduction");
        const started = firstMeeting.update(time, {
          nearby: nearHome,
          idle: !controls.interacting && !moving && player.grounded,
          available: !sceneInteraction && !ginkgoInteraction.inside && !springDialogue.inside && (showing || !companionBubble.isActive(time)),
          canSee: canSeeMoon,
        });
        if (started) companionBubble.show(FIRST_GREETING, time, GREETING_DURATION, "introduction");
        const introduction = firstMeeting.elapsed(time);
        if (introduction === undefined) companionBubble.dismiss("introduction");
        companionEffects.introduction(introduction);
      }
      if (!springSeat.active && !scenePaused && player.layer === "ground" && player.grounded) {
        nearbyMaterial = world.materials.nearest(player, (slot) => canSeeMaterial(slot, time));
      }
      const sceneName = regionFor(player);
      if (player.layer !== SUMMER) ecology.update(player, elapsed, night, livingDialogue.forestDay);
      if (pendingUpgradeDialogue && !atAltar && !scenePaused && !ginkgoInteraction.inside &&
          !springSeat.active && !nearSpringFalls(player) &&
          !companionBubble.isActive(time) && canSeeMoon()) {
        pendingUpgradeDialogue = false;
        const text = affection.upgradeDialogue(touchDialogueContext(time), livingDialogue.pickTouch);
        if (text) {
          showTouchDialogue(text, time);
          save();
        }
      }
      if (winter) {
        whaleDiagnostics.mark("winter-dialogue");
        const whale=world.winter.whaleDialogueView(camera);
        const line = winterDialogue.line(player, time, {
          available: avatar.root.visible&&!paused()&&!sceneInteraction&&!pendingUpgradeDialogue&&!companionBubble.isActive(time),
          playing: featherMusic.playing, auroraCue, aurora: state.winterAurora,
          whaleVisible: whale.visible, patrol: whale.patrol,
          whaleReady: () => whaleGuideReady(time),
          featherVisible: winterFeather.visible, featherNear: winterFeather.near(player),
        });
        if (line&&companionBubble.show(line.text, time, line.duration, "winter"))line.commit?.();
      }
      if (summer && lightingSpeech && !sceneInteraction && !pendingUpgradeDialogue && !companionBubble.isActive(time)) {
        if (livingDialogue.summerSituation("summer-lantern-lit", time, { explicit: true })) lightingSpeech = false;
      }
      if (summer) {
        if (night && !scenePaused) {
          if (!inviteSpoken && state.worldTime >= inviteAt && state.worldTime < CYCLE_LENGTH - 8) {
            if (!nightSpeech.has("summer-firework-invite")) nightSpeech.set("summer-firework-invite", Infinity);
          }
          if (!lookoutSpoken && isNight(state.worldTime) && atFireworkLookout(player)) {
            if (!nightSpeech.has("summer-firework-lookout")) nightSpeech.set("summer-firework-lookout", Infinity);
          }
        }
        const canSpeak = (scripted) => !sceneInteraction && player.grounded && !companionBubble.isActive(time) &&
          !pendingUpgradeDialogue && !livingDialogue.continuing &&
          (scripted || livingDialogue.automaticReady()) && canSeeMoon();
        const guideLine = summerRunGuide.update(time, {
          running: summerRun.running, atTower: canReturnFromTower(player), canSpeak,
          glowingNight: night && summerNightGlow(0, moonlight.summerLook) > .55,
        });
        if (guideLine) companionBubble.show(guideLine, time, summerSpeechDuration(guideLine), "summer");
        if (nightSpeech.size) {
          const lookout = "summer-firework-lookout";
          const cues = nightSpeech.has(lookout) && atFireworkLookout(player)
            ? [[lookout, nightSpeech.get(lookout)], ...nightSpeech]
            : nightSpeech.has(firstBloomCue) ? [[firstBloomCue, nightSpeech.get(firstBloomCue)], ...nightSpeech] : nightSpeech;
          for (const [kind, until] of cues) {
            const viewing = viewingCues.has(kind);
            const firstBloom = kind === firstBloomCue;
            if (time > until || (firstBloom && onPierDeck(player)) || (viewing && !fireworkView.active) ||
                (!isNight(state.worldTime) && kind.startsWith("summer-firework-"))) {
              nightSpeech.delete(kind);
            } else if ((kind !== "summer-firework-lookout" || atFireworkLookout(player)) &&
                !sceneInteraction && !lightingSpeech && !summerRunGuide.holdsSpeech &&
                !pendingUpgradeDialogue && !companionBubble.isActive(time) &&
                (firstBloom || viewing || kind === lookout || time >= summerDialogue.quietUntil) &&
                livingDialogue.summerSituation(kind, time, { explicit: firstBloom || viewing || kind === lookout, avoid: summerDialogue.lastLine })) {
              nightSpeech.delete(kind);
              if (kind === "summer-firework-invite") inviteSpoken = true;
              if (kind === "summer-firework-lookout") lookoutSpoken = true;
              break;
            }
          }
        }
        const line = summerDialogue.update(time, {
          step: summerStep, dt: elapsed, night, paused: scenePaused,
          atSea: summerStep?.surface === "water" ||
            (summerStep?.surface === "sand" && coastDistance(summerStep.x, summerStep.z) > .88),
          canSpeak: (welcoming) => (welcoming || (!summerRunGuide.holdsSpeech && !livingDialogue.priorityPending)) &&
            canSpeak(welcoming),
          onWelcome: (line) => summerRunGuide.welcomed(time, line),
          avoidLine: livingDialogue.isLast,
        });
        if (line) companionBubble.show(line, time, summerSpeechDuration(line), "summer");
      }
      const showRunHint = summer && !scenePaused && summerRunGuide.showHint(time);
      if (summerRunHint.classList.contains("visible") !== showRunHint) {
        summerRunHint.classList.toggle("visible", showRunHint);
        summerRunHint.setAttribute("aria-hidden", String(!showRunHint));
      }
      if (summer && !summerRunGuide.holdsSpeech && time >= summerDialogue.quietUntil && (summerSituation || time < summerGreetingUntil) && !sceneInteraction &&
          !pendingUpgradeDialogue && !companionBubble.isActive(time)) {
        if (time < summerGreetingUntil) {
          if (livingDialogue.summerSituation("summer-bubble-meet", time)) summerGreetingUntil = 0;
        } else livingDialogue.summerSituation(summerSituation, time);
      }
      const canSpeakAboutSky = !sceneInteraction && player.grounded && !summerRunGuide.holdsSpeech && time >= summerDialogue.quietUntil &&
        !pendingUpgradeDialogue && !companionBubble.isActive(time);
      summerSkyDialogue(state.worldTime, summer, summer && coastDistance(player.x, player.z) > .84,
        (kind) => canSpeakAboutSky && livingDialogue.summerSituation(kind, time));
      const dialogueBusy = companionBubble.isActive(time) || (summer && time < summerDialogue.quietUntil);
      livingDialogue.update(time, {
        blocked: dialogueBusy || (summer && summerRunGuide.holdsSpeech) ||
          winter || interacting || ginkgoInteraction.inside || firstMeeting.hasPriority(nearHome),
        priorityBlocked: dialogueBusy || sceneInteraction,
        idle: !interacting && !moving && !ginkgoInteraction.inside,
        interrupted: sceneInteraction,
        moving: moving || time - lastMovedAt < 2500, profile: () => ({ ...relationshipContext(), openSky: !moving && hasMoonlight(player) }),
        night, scene: sceneName,
        features: () => player.layer === "ground" ? { ...ecology.features(player), spring: springDialogue.inside } : {},
      });
      const line = gatheringDialogue.update(time, nearbyMaterial, () =>
        player.layer === "ground" && !interacting && !moving && !ginkgoInteraction.inside &&
        !spot && !canReadDailyWorld(player) && !companionBubble.isActive(time) &&
        !livingDialogue.continuing && !firstMeeting.hasPriority(nearHome) && canSeeMoon());
      if (line) companionBubble.show(line, time, 4200, "gathering");
    }
    companionBubble.update(avatar.root, camera, time, practice || paused());
    if (winter) showFeatherPrompt(!paused() && winterFeather.near(player), time, !paused() && featherMusic.playing);
    if (springSeat.settled) positionSpringActions();
    refreshInterface();
    materialPrompt.update(nearbyMaterial, camera);
    updateSpringPrompt(time, elapsed);
    updateLookoutPrompt(time, elapsed);
    const beacon = world?.summerBeacon;
    lanternTutorial(!practice && !paused() && !!beacon && !beacon.lit && nearSummerLantern(player),
      beacon?.anchor, beacon?.target, SUMMER, time);
    updateMinimap(avatar.root.position, avatar.root.rotation.y, practice ? "practice" : player.layer, state.placements, summer && world.summerFireworksActive);
    if (trackWinterFrame) whaleDiagnostics.mark("render-start");
    renderer.render(scene, camera);
    if (trackWinterFrame) whaleDiagnostics.complete();
    frame = requestAnimationFrame(tick);
    if (trackWinterFrame) whaleDiagnostics.scheduled();
  }

  resize();

  try {
    const [{ createWorld }, { createRainbowGateTrigger }] = await Promise.all([import("./world.js"), import("./summer-island.js")]);
    rainbowGate = createRainbowGateTrigger();
    ({ renderFacilityPreview } = await import("./construction-models.js"));
    const { createForestEcology } = await import("./forest-ecology.js");
    const reducedEcology = matchMedia("(pointer: coarse)").matches ||
      matchMedia("(prefers-reduced-motion: reduce)").matches || (navigator.hardwareConcurrency ?? 8) <= 4;
    world = createWorld(scene, reducedEcology);
    world.construction.sync(state.placements);
    if (player.layer === "ground") world.construction.update(nightBlend(state.worldTime), 0, player);
    ecology = createForestEcology(world.ground, livingDialogue.seed, reducedEcology);
    if (new URLSearchParams(location.search).get("debug") === "collision") {
      const { createCollisionDebug } = await import("./collision-debug.js");
      updateCollisionDebug = createCollisionDebug(scene);
    }
    scene.add(avatar.root, avatar.shadow);
    updateGathering(performance.now());
    world.lookout.restore(state.reachedLookout);
    updateCharge = moonlight.attachCharge(avatar.root);
    teleport(state.pose, state.cameraYaw);
    updateCollisionDebug?.(player, practice);
    moonlight.update(state.worldTime, player.layer, camera);
    const night = nightBlend(state.worldTime);
    if (player.layer === SUMMER) world.updateSummer(performance.now() / 1000, night, 0, undefined, {
      look: moonlight.summerLook, fireworksTime: state.worldTime, player,
    });
    else if (player.layer === WINTER) world.winter.update(player, camera, 0, night);
    else {
      world.updateForestPalette(night, cloudTime);
      world.ginkgo.update(player, camera, 0, night);
      world.spring.update(player, camera, 0, night, performance.now() / 1000);
      world.piano.update(night, performance.now());
      world.habitat.update(night, cloudOffset);
      world.lookout.update(0, night);
    }
    refreshInterface();
    worldTime.hidden = moonlightHud.hidden = false;
    renderer.render(scene, camera);
  } catch (error) {
    if (context.isContextLost()) throw error;
    console.warn("Cloudhaven loaded the practice world after scene startup failed:", error);
    scene.clear();
    scene.add(...moonlight.objects);
    world = undefined;
    updateCollisionDebug = undefined;
    practice = true;
    createPracticeWorld(scene);
    scene.add(avatar.root, avatar.shadow);
    teleport(HOME, -.62);
    worldTime.hidden = moonlightHud.hidden = true;
    moonlight.update(DAY_LENGTH / 4, "ground", camera);
    renderer.render(scene, camera);
    regionName.textContent = "练习草地";
    destination.textContent = "主场景暂时无法加载。你仍可移动、转动镜头和跳跃。";
    interactButton.hidden = true;
  }
  updateInfoPanel();
  regionPanel.hidden = false;
  regionToggle.addEventListener("click", () => setInfoPanel(state.infoPanel === "expanded" ? "compact" : "expanded"));
  regionHide.addEventListener("click", () => setInfoPanel("hidden", regionShow));
  regionShow.addEventListener("click", () => setInfoPanel("compact", regionToggle));
  canvas.dataset.scene = practice ? "practice" : "world";
  refreshRelationshipLevel();

  for (const type of ["pointerdown", "pointerup"]) {
    game.addEventListener(type, () => { void audio.activate(); }, true);
  }
  window.addEventListener("keydown", (event) => {
    if (!event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) void audio.activate();
  }, true);
  game.addEventListener("click", (event) => {
    if (event.target.closest("button") && !event.target.closest("#forgotten-hud, #forgotten-portal-hint, .piano-note, #firework-music-control, #firework-music-hud") && !event.target.closest("#jump, #energy-altar-story, .altar-prompt")) {
      void audio.activate().then((running) => { if (running) audio.play("click"); });
    }
  }, true);
  relationshipToggle.addEventListener("click", () => showRelationship(relationship.hidden, !relationship.hidden));
  document.querySelector("#affection-close").addEventListener("click", () => showRelationship(false, true));
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !relationship.hidden) showRelationship(false, true);
  });
  document.querySelector("#settings-toggle").addEventListener("click", () => {
    showRelationship(false);
    if (paused()) return;
    controls.clear();
    settings.showModal();
  });
  document.querySelector("#settings-close").addEventListener("click", () => settings.close());
  for (const button of [featherPrompt.querySelector("button"), featherControl]) {
    button.addEventListener("click", () => {
      if (player.layer === WINTER && !paused()) void featherMusic.toggle();
    });
  }
  document.querySelector("#restart-game").addEventListener("click", () => {
    if (!window.confirm("重新开始会清除当前游戏进度，包括材料和已建设施。确定继续？")) return;
    try {
      const fresh = readSave(null);
      fresh.audio = state.audio;
      fresh.music = state.music;
      fresh.minimapCollapsed = state.minimapCollapsed;
      saveGame(localStorage, fresh);
      restarting = true;
      location.reload();
    } catch {
      settings.close();
      tell("无法重置存档，请检查浏览器的存储设置。");
    }
  });
  soundEnabled.addEventListener("change", () => {
    state.audio.enabled = soundEnabled.checked;
    soundVolume.disabled = !state.audio.enabled;
    if (!state.audio.enabled) {
      springMusic.pause();
      whaleVoice.stop();
    }
    audio.update();
    featherMusic.setVolume();
    fireworkMusic.setVolume();
    if (state.audio.enabled) void audio.activate().then((running) => { if (running) audio.play("click"); });
    save();
  });
  soundVolume.addEventListener("input", () => {
    state.audio.volume = Number(soundVolume.value) / 100;
    audio.update();
    springMusic.updateVolume();
    featherMusic.setVolume();
    fireworkMusic.setVolume();
    dirty = true;
  });
  soundVolume.addEventListener("change", save);
  document.querySelector("#bag-toggle").addEventListener("click", openBag);
  document.querySelector("#bag-close").addEventListener("click", () => bag.close());
  document.querySelector("#chest-close").addEventListener("click", () => chest.close());
  chest.addEventListener("close", () => { lidPhase = "closing"; });
  interactButton.addEventListener("click", interact);
  towerReturnButton.addEventListener("click", returnFromTower);
  towerViewButton.addEventListener("click", () => {
    if (towerView.active) towerView.stop();
    else if (!practice && !paused() && atTowerLookout(player)) {
      towerView.start(player, moonlight.summerLook.moonDirection);
    }
    refreshInterface();
  });
  buildConfirm.addEventListener("click", confirmConstruction);
  document.querySelector("#construction-cancel").addEventListener("click", () => buildDialog.close());
  buildDialog.addEventListener("close", () => {
    buildSite = undefined;
    controls.clear();
    refreshInterface();
    if (!interactButton.hidden) interactButton.focus({ preventScroll: true });
  });
  window.addEventListener("resize", resize);
  window.visualViewport?.addEventListener("resize",syncWinterViewport);
  window.visualViewport?.addEventListener("scroll",syncWinterViewport);
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
  window.addEventListener("pagehide", () => {
    if(inForgotten)forgotten.releaseMusic();
    springMusic.pause();
    featherMusic.interrupt();
    fireworkMusic.interrupt();
    whaleVoice.stop();
    audio.suspend();
    if (!failed) save();
  });
  function resumeFrames() {
    if(document.hidden||failed)return;
    previousTime=undefined;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(tick);
  }
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted || failed) return;
    syncWinterViewport();
    if (inForgotten && !gateTransition) forgotten.restoreMusic();
    audio.resume();
    resumeFrames();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if(inForgotten)forgotten.pauseMusic();
      altarDialogue.pauseIdle();
      summerRun.reset();
      materialPrompt.hide();
      world?.diaryHeart.cancel();
      companionBubble.dismiss("ambient");
      hideIntroduction();
      livingDialogue.resetIdle();
      ginkgoInteraction.listen(0, false);
      piano.interrupt();
      springMusic.pause();
      featherMusic.interrupt();
      fireworkMusic.interrupt();
      whaleVoice.stop();
      audio.suspend();
      controls.clear();
      if (!failed && dirty) save();
      cancelAnimationFrame(frame);
      previousTime = undefined;
    } else if (!failed) {
      syncWinterViewport();
      audio.resume();
      resumeFrames();
    }
  });
  whaleDiagnostics.start(canvas);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    if(inForgotten)forgotten.stop();
    save();
    failed = true;
    dreamRide?.reset();
    if (flightLayer) showFlightLayer(undefined);
    dreamBank = undefined;
    if (dreamTransition) unlockDream();
    piano.close();
    if (settings.open) settings.close();
    springMusic.update(false, false);
    showFeatherPrompt(false);
    winterDialogue.leave();
    winterFeather.leave();
    featherMusic.leave(false);
    fireworkMusic.interrupt();
    whaleVoice.stop();
    audio.suspend();
    cancelAnimationFrame(frame);
    document.querySelector("#failure-title").textContent = "3D 画面暂时中断";
    document.querySelector("#failure-text").textContent = "请重新加载页面，进度会从上次保存的位置恢复。";
    failure.hidden = false;
  });
  if (initialFeedback && !practice) tell(initialFeedback);
  frame = requestAnimationFrame(tick);
}
