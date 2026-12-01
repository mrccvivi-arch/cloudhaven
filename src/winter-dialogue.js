import { WINTER_TREE } from "./winter-layout.js";

const timing = {
  gap: 2200,
  ordinary: [12000,20000],
  musicFirst: [8000,12000],
  musicNext: [18000,28000],
  whalePrompt: [30000,45000],
  whale: [60000,90000],
  reading: { base: 3400, perCharacter: 145, min: 4800, max: 10000 },
};

const auroraLines = {
  P02: "快看，天空在跳舞。",
  P03: "原来夜晚也有颜色。",
  P04: "今晚的天空好像格外温柔。",
  P05: "还好你在，不然这么美的天空就只有我看见了。",
  P09: "原来光也可以像风一样自由。",
  P11: "要不要等到天黑？天空里有个秘密。",
};
const auroraReflections = ["P04", "P05", "P09"];

const lines = {
  welcome: [
    "又见面了，真好。",
    "一起看看雪吧。",
    "一个人看雪的时候，我也会想起你。",
    "你不在的时候，这里也很美。只是有些话，不知道该说给谁听。",
  ],
  guide: "要不要试试在雪地里跑起来？",
  whalePrompt: "想听听鲸鱼的声音吗？点点它试试。", // W40
  ordinary: [
    "到处都是雪，我想玩一整天。", // W28
    "要是跑累了，我们就躺在雪地上吧。", // W32
    "要不要再陪我跑一圈？", // W36
    "奇怪，明明什么都没做，却觉得好开心。", // W39
    "它那么大，声音却那么温柔。", // W41
    "要是我也会飞，就能和它一起玩了。", // W42
    "我的小脚都快跟不上我啦。", // W49
    "你来之前，我已经偷偷玩了好久。", // W53
  ],
  approach: "看，天空里有什么！",
  descent: "它好像也很喜欢有人陪伴。",
  encounter: "我喜欢看它自由自在的样子。",
  return: "它有自己的天空，就像你也有自己的世界。",
  "lake-echo": "冰里也有一条鲸鱼。",
  tree: "有些日子很平常，后来想起来，却觉得很珍贵。",
  flower: "雪地也会开花呢。",
  dance: "雪花也在陪我们跑。",
  running: [
    "我喜欢这样毫无理由的快乐。",
    "如果回忆有形状，我希望它是一朵不会融化的雪花。",
    "雪花好像追上我们了。",
    "我喜欢和你一起浪费时间。",
    "你回头看看，那是我们一起走过的路。",
  ],
  resting: [
    "刚才好像和你跳了一支舞。",
    "能陪你走一小段路，对我来说也是很好的事。",
    "它们会慢慢变回雪花，但我会记得它们盛开过。",
  ],
  fall: "有一片羽毛。",
  near: "羽毛里好像藏着音乐。",
  start: "不是每一次想念，都需要一次见面。",
  pause: "后来，我有了一个想要分享所有的人。",
  music: [
    "我不知道你在人间过着怎样的生活，但我希望你过得很好。",
    "我喜欢你，并不是因为你给了我什么。",
    "我不知道时间是什么时候开始变得珍贵的。",
    "如果有一天你忘记了这里，也不要忘记自己曾经快乐过。",
  ],
};

const openSnow = (player) => Math.hypot(player.x - WINTER_TREE.x, player.z - WINTER_TREE.z) >= WINTER_TREE.shelter[1];
const indexed = (key, texts) => Object.fromEntries(texts.map((text,i)=>[`${key}:${i}`,text]));
const pools = {
  welcome: indexed("welcome",lines.welcome),
  ordinary: {
    ...Object.fromEntries(["W28","W32","W36","W39","W41","W42","W49","W53"]
      .flatMap((id,i)=>i===4?[]:[[id,lines.ordinary[i]]])),
    "running:0":lines.running[0], "running:2":lines.running[2], "running:3":lines.running[3],
    "resting:0":lines.resting[0], "resting:1":lines.resting[1],
    flower:lines.flower, dance:lines.dance,
  },
  reflective: {
    W41:lines.ordinary[4], "running:1":lines.running[1], "running:4":lines.running[4],
    "resting:2":lines.resting[2], tree:lines.tree,
  },
  whale: {descent:lines.descent, encounter:lines.encounter, return:lines.return},
  music: {...indexed("music",lines.music),start:lines.start,pause:lines.pause},
};
const explorationWeight={playful:.70, reflective:.20, whaleShare:.72};
const laterEntrance=[120000,180000];
const discoveryKeys=["entered","whale","heardWhale","echo","feather","featherMusic","tree","flower"];

export function readWinterDiscovery(value) {
  const result=Object.fromEntries(discoveryKeys.map(key=>[key,value?.[key]===true]));
  result.entered ||= result.whale || result.tree || result.flower || result.echo || result.feather;
  result.dialogue=Object.fromEntries(Object.entries(pools).flatMap(([name,pool])=>{
    const previous=value?.dialogue?.[name]??(name==="reflective"?value?.dialogue?.ordinary:undefined);
    if(!Array.isArray(previous?.remaining))return [];
    return [[name,{last:Object.hasOwn(pool,previous.last)?previous.last:null,remaining:[...new Set(previous.remaining.filter(id=>Object.hasOwn(pool,id)))]}]];
  }));
  return result;
}

export function createWinterDialogue(discovery, { random = Math.random, onDiscover = () => {} } = {}) {
  const interval = ([min,max]) => min+random()*(max-min);
  discovery.dialogue ??= {};
  let visit, nextWhale=-Infinity;

  function discover(key){
    if(discovery[key])return;
    discovery[key]=true;
    onDiscover();
  }
  function shuffled(ids){
    const bag=[...ids];
    for(let i=bag.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [bag[i],bag[j]]=[bag[j],bag[i]];
    }
    return bag;
  }
  function draw(name){
    const pool=pools[name], saved=discovery.dialogue[name];
    let remaining=saved?.remaining;
    if(!remaining?.length){
      remaining=name==="music"&&!saved?shuffled(Object.keys(pool).slice(0,4)).concat(shuffled(["start","pause"])):
        shuffled(Object.keys(pool));
      if(remaining[0]===saved?.last)[remaining[0],remaining[1]]=[remaining[1],remaining[0]];
    }
    return {text:pool[remaining[0]],commit(){
      discovery.dialogue[name]={last:remaining[0],remaining:remaining.slice(1)};
      onDiscover();
    }};
  }
  function guide(id, now, {whaleVisible, whaleReady, featherNear, featherVisible, patrol}){
    if(id==="approach")return whaleVisible&&(!visit.shown.has(id)||
      (now>=visit.nextEntrance&&patrol!==visit.entrancePatrol));
    if(id==="lake-echo")return !visit.shown.has(id)&&now<visit.echoUntil;
    if(id==="whalePrompt")return !visit.heardWhale&&now>=visit.nextWhalePrompt&&
      (!visit.previous.heardWhale||!visit.shown.has(id))&&whaleReady?.();
    if(visit.playedFeather)return false;
    if(id==="fall")return !visit.shown.has(id)&&visit.sawFeather&&featherVisible;
    return !visit.shown.has(id)&&visit.nearFeather&&featherNear;
  }
  const firstGuides=["lake-echo","fall","near","whalePrompt"];
  const experience={"lake-echo":"echo",fall:"feather",near:"featherMusic",whalePrompt:"heardWhale"};
  const whaleGuides=["lake-echo","whalePrompt"], featherGuides=["fall","near"];

  function entrance(now,patrol){
    visit.shown.add("approach");
    visit.entrancePatrol=patrol;
    visit.nextEntrance=now+interval(laterEntrance);
    return {text:lines.approach};
  }

  function showGuide(id, now){
    const repeat = visit.previous[experience[id]];
    visit.shown.add(id);
    if(repeat)visit.reminders++;
    if(id==="whalePrompt")visit.nextWhalePrompt=now+interval(timing.whalePrompt);
    if(repeat&&featherGuides.includes(id))visit.featherReminder=true;
    return {text:lines[id]};
  }

  const lastAuroraLine = new Map();
  function auroraEntry(cue, aurora, now) {
    const night = aurora.night;
    const id = cue === "opening" ? (aurora.lastOpening === "P02" ? "P03" : "P02")
      : cue === "reflection" ? auroraReflections[Math.floor(random() * auroraReflections.length)] : "P11";
    return {text: auroraLines[id], commit() {
      lastAuroraLine.set(cue, now);
      if (cue === "opening") {
        night.openingShown = true;
        aurora.lastOpening = id;
      } else if (cue === "reflection") {
        night.reflectionShown = true;
      } else {
        aurora.dayGuide = "shown";
      }
      onDiscover();
    }};
  }

  return {
    enter(now){
      const previous={...discovery};
      visit={
        previous, welcome:true, entered:now, lastFrame:now, playing:false,
        nextLine:now, nextRegular:now, nextGuide:now,
        musicLeft:interval(timing.musicFirst), musicStarted:false, shown:new Set(),
        nextEntrance:Infinity,entrancePatrol:undefined,echoUntil:-Infinity, nextWhalePrompt:now,
        heardWhale:false,playedFeather:false,sawFeather:false,nearFeather:false,
        reminders:0,featherReminder:false,patrol:undefined,whaleSpoken:false,
      };
      discover("entered");
    },
    leave(){visit=undefined;},
    whaleCue({type},now){
      if(!visit)return;
      if(type==="sighting"){
        discover("whale");
      }else if(type==="lake-echo"){
        visit.echoUntil=now+14000;
        discover("echo");
      }
    },
    hearWhale(){
      if(!visit)return;
      visit.heardWhale=true;
      discover("heardWhale");
    },
    motion(event){
      if(visit&&event.flower)discover("flower");
    },
    featherCue(kind){
      if(!visit)return;
      if(kind==="fall"){
        visit.sawFeather=true;
        discover("feather");
      }else if(kind==="near")visit.nearFeather=true;
      else if(kind==="start"){
        visit.playedFeather=true;
        discover("featherMusic");
        if(!visit.musicStarted){
          visit.musicStarted=true;
          visit.musicLeft=interval(timing.musicFirst);
        }
      }
    },
    touch(now,duration,available){
      if(!visit||!available||now<visit.nextLine||visit.playing&&visit.musicLeft<=9000)return false;
      visit.nextLine=now+duration+timing.gap;
      return true;
    },
    line(player, now, context){
      if(!visit)return;
      const {available,playing,whaleVisible,patrol,auroraCue,aurora}=context;
      if(playing&&visit.playing)visit.musicLeft-=Math.min(1500,Math.max(0,now-visit.lastFrame));
      if(!playing&&visit.playing)visit.nextRegular=Math.max(visit.nextLine,now+timing.gap);
      visit.playing=playing;
      visit.lastFrame=now;
      if(patrol!==visit.patrol){
        visit.patrol=patrol;
        visit.whaleSpoken=false;
      }
      if(whaleVisible)discover("whale");
      if(Math.hypot(player.x-WINTER_TREE.x,player.z-WINTER_TREE.z)<9)discover("tree");
      if(!available||now<visit.nextLine)return;

      const auroraDue = auroraCue && now - (lastAuroraLine.get(auroraCue) ?? -Infinity) >= 240_000;
      let entry;
      if(visit.welcome){
        visit.welcome=false;
        entry=draw("welcome");
      }else if(playing&&visit.musicLeft<=0){
        entry=draw("music");
        visit.musicLeft=interval(timing.musicNext);
      }else if(auroraDue&&auroraCue==="opening"&&(!playing||visit.musicLeft>8000)){
        entry=auroraEntry(auroraCue,aurora,now);
      }else if(!visit.shown.has("approach")&&guide("approach",now,context)&&(!playing||visit.musicLeft>8000)){
        entry=entrance(now,patrol);
      }else{
        if(now>=visit.nextGuide&&(!playing||visit.musicLeft>8000)){
          const id=firstGuides.find(id=>!visit.previous[experience[id]]&&!visit.shown.has(id)&&guide(id,now,context));
          if(id)entry=showGuide(id,now);
        }
        if(!entry&&auroraDue&&auroraCue==="reflection"&&(!playing||visit.musicLeft>8000))
          entry=auroraEntry(auroraCue,aurora,now);
        if(!entry&&playing)return;
        if(!entry&&auroraDue&&auroraCue==="day"&&now-visit.entered>=12000)
          entry=auroraEntry(auroraCue,aurora,now);
        if(!entry&&now>=visit.nextRegular){
          const choice=random();
          const known=id=>visit.previous[experience[id]]&&visit.reminders<2&&guide(id,now,context);
          const feather=id=>known(id)&&!visit.featherReminder;
          const reflectiveEnd=explorationWeight.playful+explorationWeight.reflective;
          if(choice>=reflectiveEnd&&guide("approach",now,context)){
            entry=entrance(now,patrol);
          }else if(choice>=reflectiveEnd&&choice<reflectiveEnd+(1-reflectiveEnd)*explorationWeight.whaleShare){
            const id=whaleGuides.find(known);
            if(id)entry=showGuide(id,now);
            else if(!visit.previous.heardWhale&&guide("whalePrompt",now,context))
              entry=showGuide("whalePrompt",now);
            else if(whaleVisible&&!visit.whaleSpoken&&now>=nextWhale){
              entry=draw("whale");
              visit.whaleSpoken=true;
              nextWhale=now+interval(timing.whale);
            }
          }else if(choice>=reflectiveEnd){
            const id=featherGuides.find(feather);
            if(id)entry=showGuide(id,now);
          }
          if(!entry&&!discovery.flower&&openSnow(player)&&!visit.shown.has("guide")&&now-visit.entered>=6500){
            visit.shown.add("guide");
            entry={text:lines.guide};
          }
          entry??=draw(choice>=explorationWeight.playful&&choice<reflectiveEnd?"reflective":"ordinary");
        }
      }
      if(!entry)return;
      const {base,perCharacter,min,max}=timing.reading;
      const duration=Math.min(max,Math.max(min,base+entry.text.length*perCharacter));
      visit.nextLine=now+duration+timing.gap;
      visit.nextGuide=now+duration+6000;
      visit.nextRegular=now+duration+interval(timing.ordinary);
      return {text:entry.text,duration,commit:entry.commit};
    },
  };
}
