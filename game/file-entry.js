// GENERATED from game/src/main.js by tools/build-file-entry.mjs; do not hand edit.
(()=>{
"use strict";
const modules=Object.create(null);
modules["src/eastreach.js"] = (()=>{
// Eastreach: a tidal annex to the east of the original vale. All measurements
// are in world pixels; the chart, art and water tests share these same values.
const EAST_BIOMES = [
  { id:"terraces", name:"Chalk Terraces", x:3600, y:0, w:1400, h:1050, ground:"#bdcbb1", accent:"#73998a" },
  { id:"kilnland", name:"Ochre Glasslands", x:3600, y:1000, w:1400, h:670, ground:"#e5bc79", accent:"#bf945e" },
  { id:"estuary", name:"Lowglass Estuary", x:3600, y:1620, w:1400, h:980, ground:"#c3c995", accent:"#97a97d" },
];
const EAST_SITES = [
  { id:"gaugewheel", kind:"gaugewheel", name:"Chalkstep Waterworks", icon:"⚙", x:3800,y:760,
    blurb:"A survey wheel still turns. Walk up and press E to read the high-water mark." },
  { id:"glassward", kind:"glassward", name:"Cinderkiln Village", icon:"◇", x:4540,y:1050,
    blurb:"Lens-cutters trade coloured glass. Stand by the kiln and press E." },
  { id:"semaphore", kind:"semaphore", name:"Kestrel Signal Cape", icon:"⚑", x:4640,y:1970,
    blurb:"The old fog signal waits for a tide reading and a lens. Press E at the mast." },
];
// The High Lane makes a north loop; the crossing and the low lane ensure
// every site can be approached from both sides without swimming.
const EAST_ROADS = [
  [[2920,1980],[3230,1810],[3460,1690],[3710,1680],[3800,1480],[3770,1080],[3800,760]],
  [[3800,760],[3970,570],[4190,540],[4380,730],[4540,1050]],
  [[4540,1050],[4740,1290],[4700,1550],[4620,1800],[4640,1970]],
  [[3710,1680],[3830,1800],[4340,1800],[4620,1800]],
  [[3220,2140],[3450,2150],[3650,2020],[3830,1800]],
];
const EAST_HOUSES = [
  [4440,953,"#965944"],[4560,925,"#426f74"],[4690,970,"#a9783d"],
  [4700,1110,"#795666"],[4400,1090,"#a96d4c"],[3830,675,"#397e78"],
  [4520,2030,"#87734f"],
];
const EAST_NPCS = [
  {name:"Ione the Lens-Cutter",x:4650,y:1140,home:[4650,1140],color:"#934b44",
    lines:["Our old coast signal is still cold. Press E at the village kiln for its lens.","Read the Chalkstep tide wheel, then carry both readings down to Kestrel Cape."]},
  {name:"Fen the Lockkeeper",x:3720,y:655,home:[3720,655],color:"#517b72",
    lines:["Stand at the wheel and press E to register a high-water mark.","Take a lens from Cinderkiln Village. When the coast sends gold, boats can come home."]},
];
// A tapered tidal channel. Interpolate banks continuously, no invisible
// rectangle. The straight raised towpath at y=1800 is a dry crossing.
const TIDECUT = [[4010,1400,8],[4018,1465,22],[4070,1540,36],[4130,1665,50],
 [4140,1800,56],[4070,1950,77],[4080,2070,90],[4170,2180,106],[4240,2300,128]];
const LOCK_SPAN = {x:4140,y:1800,w:156,h:38};
function cutGeometry(x,y) {
  for(let i=1;i<TIDECUT.length;i++){
    const [xa,ya,ra]=TIDECUT[i-1],[xb,yb,rb]=TIDECUT[i];
    if(y<ya||y>yb) continue;
    const k=(y-ya)/(yb-ya);
    return Math.abs(x-(xa+(xb-xa)*k))<ra+(rb-ra)*k;
  }
  return false;
}
function eastWater(x,y) {
  if(Math.abs(x-LOCK_SPAN.x)<=LOCK_SPAN.w/2 && Math.abs(y-LOCK_SPAN.y)<=LOCK_SPAN.h/2) return false;
  return cutGeometry(x,y);
}

function relayPrompt(site, log={}) {
  if(site==="gaugewheel") return log.tide ? "High-water mark recorded" : "E  Read the brass gauge";
  if(site==="glassward") return log.lens ? "Amber lens packed" : "E  Collect the amber lens";
  if(site==="semaphore") return log.lit ? "Coast signal is flying" : "E  Tend the signal mast";
  return "";
}
function workRelay(site, log) {
  if(site==="gaugewheel"){
    if(log.tide) return {text:"Gauge reads three notches above low tide. Reading already logged.", coins:0};
    log.tide=true;
    return {text:log.lens?"High-water mark logged. The amber lens is ready: head to Kestrel Cape.":"High-water mark logged. Pick up the signal lens at Cinderkiln Village.", coins:0};
  }
  if(site==="glassward"){
    if(log.lens) return {text:"You already carry the amber lens from Ione's kiln.",coins:0};
    log.lens=true;
    return {text:log.tide?"Amber lens packed. Both readings are ready for Kestrel Signal Cape.":"Amber lens packed. Read the gauge at Chalkstep Waterworks.",coins:0};
  }
  if(site==="semaphore"){
    if(log.lit) return {text:"The cape flies amber. Through the mist a pilot answers your signal.",coins:0};
    if(!log.tide||!log.lens) return {text:!log.lens&&!log.tide?"Fogbound Cape: visit Chalkstep's gauge and Cinderkiln's kiln, in either order.":!log.tide?"The lens is in place. Read the gauge at Chalkstep Waterworks.":"Tide known. Fetch the amber lens at Cinderkiln Village.",coins:0};
    log.lit=true;
    return {text:"You hoist amber for high tide. The missing pilot signals back! +35 coins.",coins:35};
  }
  return null;
}
// Optional adapters for the integration branch's save service. Returning
// null rejects contradictory progress instead of granting duplicate rewards.
function encodeEastRelay(state){
  const r=state.eastRelay||{};
  return {tide:!!r.tide,lens:!!r.lens,lit:!!r.lit};
}
function decodeEastRelay(_state,raw){
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
  const {tide,lens,lit}=raw;
  if([tide,lens,lit].some(v=>typeof v!=="boolean")||(lit&&!(tide&&lens)))return null;
  return {tide,lens,lit};
}
function applyEastRelay(state,patch){state.eastRelay={...patch};}
return {EAST_BIOMES, EAST_SITES, EAST_ROADS, EAST_HOUSES, EAST_NPCS, TIDECUT, LOCK_SPAN, cutGeometry, eastWater, relayPrompt, workRelay, encodeEastRelay, decodeEastRelay, applyEastRelay};
})();
modules["src/world.js"] = (()=>{
// Tideglass Reach — world data: one hand-placed coastal vale, no assets, no network.
// Original vale coordinates stay unchanged; Eastreach begins at x=3600.
const { EAST_BIOMES, EAST_SITES, EAST_HOUSES, EAST_NPCS, eastWater } = modules["src/eastreach.js"];

const WORLD = { w: 5000, h: 2600, name: "Tideglass Reach" };

const BIOMES = [
  { id: "snow",    name: "Frostcap Heights", x: 0,    y: 0,    w: 3600, h: 520,  ground: "#dfe9f2", accent: "#b9cfe0" },
  { id: "pine",    name: "Whisperpine Wood", x: 0,    y: 430,  w: 1500, h: 1150, ground: "#3f7a4e", accent: "#2f613d" },
  { id: "meadow",  name: "Sunmeadow",        x: 1350, y: 430,  w: 1450, h: 1150, ground: "#79b657", accent: "#5f9c44" },
  { id: "dunes",   name: "Amber Dunes",      x: 2650, y: 430,  w: 950,  h: 1000, ground: "#e3c07c", accent: "#cda55c" },
  { id: "marsh",   name: "Bramblefen Marsh", x: 0,    y: 1500, w: 1200, h: 620,  ground: "#5d8a5a", accent: "#476e48" },
  { id: "shore",   name: "Saltshore",        x: 0,    y: 2050, w: 3600, h: 550,  ground: "#ecd9a8", accent: "#dcc488" },
  ...EAST_BIOMES,
];

const LAKES = [
  { name: "Mirror Lake", x: 2050, y: 980, rx: 430, ry: 260 },
  { name: "Fen Pool",    x: 520,  y: 1780, rx: 330, ry: 190 },
  { name: "Dune Oasis",  x: 3120, y: 1180, rx: 210, ry: 140 },
];

const SEA = { y: 2280 };

// The Lantern Road: the route every screenshot and quest points along.
const ROAD = [
  [420, 2180], [760, 1980], [980, 1720], [1150, 1420], [1420, 1280],
  [1750, 1330], [1980, 1560], [2250, 1780], [2580, 1900], [2920, 1980],
  [3220, 2140],
];
const ROAD_NORTH = [
  [1420, 1280], [1500, 980], [1620, 700], [1800, 470], [2050, 330],
];
const ROAD_WEST = [
  [1150, 1420], [880, 1180], [640, 920], [520, 640],
];

const LANDMARKS = [
  { id: "harbor",    name: "Saltshore Harbor",  x: 420,  y: 2120, icon: "⚓", kind: "harbor",
    blurb: "Fishing boats, gulls and the ferry bell. Your journey starts here." },
  { id: "village",   name: "Lanternwick Village", x: 1420, y: 1240, icon: "🏠", kind: "village",
    blurb: "Twelve crooked houses around a well, lit by tideglass lanterns." },
  { id: "lighthouse", name: "Tideglass Lighthouse", x: 3300, y: 2050, icon: "🗼", kind: "lighthouse",
    blurb: "Its beam is cut from a single shard of sea-glass. It has gone dark." },
  { id: "windmill",  name: "Miller's Windmill", x: 2380, y: 760,  icon: "✿", kind: "windmill",
    blurb: "Sails turn even on windless days. Nobody asks why." },
  { id: "ruins",     name: "Sunken Court Ruins", x: 520,  y: 600,  icon: "🏛", kind: "ruins",
    blurb: "A drowned throne room in the pines. The Warden still keeps court." },
  { id: "shrine",    name: "Frostcap Shrine",   x: 2050, y: 300,  icon: "❄", kind: "shrine",
    blurb: "Bells frozen mid-ring above the snowline." },
  { id: "cave",      name: "Crystal Hollow",    x: 3050, y: 760,  icon: "◆", kind: "cave",
    blurb: "Tideglass grows here like frost on a window." },
  { id: "bridge",    name: "Mirror Bridge",     x: 2050, y: 1290, icon: "🌉", kind: "bridge",
    blurb: "Planks over Mirror Lake, humming faintly in the wind." },
  { id: "market",    name: "Dune Market",       x: 2920, y: 1620, icon: "⛺", kind: "market",
    blurb: "Spice tents and a cartwright who owes everyone money." },
  { id: "tower",     name: "Watchtower of Bells", x: 900, y: 1620, icon: "🔔", kind: "tower",
    blurb: "Ring it and every bird in the marsh answers." },
  ...EAST_SITES,
];

const HOUSES = [
  [1300, 1150, "#b8543f"], [1520, 1120, "#c97b4a"], [1330, 1350, "#7a9e7e"],
  [1550, 1360, "#4a7a9e"], [1420, 1040, "#b8543f"], [1220, 1260, "#c9a44a"],
  [1640, 1240, "#8e5a9e"], [380, 2040, "#4a7a9e"], [520, 2060, "#b8543f"],
  [300, 2200, "#7a9e7e"], [2860, 1560, "#c97b4a"], [3000, 1680, "#c9a44a"],
  ...EAST_HOUSES,
];

const NPCS = [
  { name: "Mara the Ferryman", x: 470, y: 2080, color: "#2e6f8e", home: [470, 2080],
    lines: ["The lighthouse went dark three nights ago.", "Take the road north, courier. Mind the marsh bells."] },
  { name: "Old Tobin", x: 1430, y: 1210, color: "#8e5a2e", home: [1430, 1210],
    lines: ["Tideglass shards fell all over the vale.", "Gather them, and the beam can be cut anew."] },
  { name: "Pip the Cartwright", x: 2920, y: 1590, color: "#a03e5c", home: [2920, 1590],
    lines: ["My cart! Fastest wheels in the dunes.", "Press E beside it and drive. Mind the oasis."] },
  { name: "Sister Wren", x: 2040, y: 360, color: "#5c7aa0", home: [2040, 360],
    lines: ["The shrine bells froze mid-ring.", "Warm hands, warm heart, courier."] },
  { name: "Captain Lio", x: 3220, y: 2100, color: "#33415c", home: [3220, 2100],
    lines: ["No beam, no ships. No ships, no salt.", "Bring me a whole shard, not splinters."] },
  ...EAST_NPCS,
];

const QUESTS = [
  { id: "q1", title: "The Dark Lighthouse", giver: "Mara the Ferryman",
    text: "Reach Lanternwick Village along the Lantern Road.", target: "village", reward: 10 },
  { id: "q2", title: "Shards of the Vale", giver: "Old Tobin",
    text: "Collect 5 tideglass shards scattered across the vale.", collect: 5, reward: 20 },
  { id: "q3", title: "Bells in the Marsh", giver: "Old Tobin",
    text: "Ring the Watchtower of Bells west of the village.", target: "tower", reward: 15 },
  { id: "q4", title: "The Sunken Court", giver: "Sister Wren",
    text: "Face the Stone Warden in the Sunken Court Ruins.", target: "ruins", reward: 30 },
  { id: "q5", title: "Wheels of the Dunes", giver: "Pip the Cartwright",
    text: "Drive the sail-cart to the Dune Market.", target: "market", reward: 20 },
  { id: "q6", title: "Crystal Hollow", giver: "Pip the Cartwright",
    text: "Take a whole shard from Crystal Hollow in the dunes.", target: "cave", reward: 25 },
  { id: "q7", title: "Frostcap Bells", giver: "Sister Wren",
    text: "Climb to the Frostcap Shrine above the snowline.", target: "shrine", reward: 25 },
  { id: "q8", title: "Relight the Reach", giver: "Captain Lio",
    text: "Carry the whole shard to the Tideglass Lighthouse.", target: "lighthouse", reward: 50 },
];

function seededRandom(seed) {
  let s = 2166136261;
  for (const ch of String(seed)) { s ^= ch.charCodeAt(0); s = Math.imul(s, 16777619); }
  return function next() {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function scatter(seed, count, avoidWater) {
  const rnd = seededRandom(seed);
  const pts = [];
  let guard = 0;
  while (pts.length < count && guard++ < count * 40) {
    // Retain the exact locations of all original seed-driven sets.
    const x = 60 + rnd() * (3600 - 120);
    const y = 60 + rnd() * (WORLD.h - 120);
    if (avoidWater && inWater(x, y)) continue;
    pts.push([x, y, rnd()]);
  }
  return pts;
}

function inWater(x, y) {
  if (y > SEA.y + 40 || (x >= 3600 && eastWater(x,y))) return true;
  return LAKES.some((l) => ((x - l.x) / l.rx) ** 2 + ((y - l.y) / l.ry) ** 2 < 1);
}

function biomeAt(x, y) {
  let best = BIOMES[1];
  for (const b of BIOMES) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) best = b;
  }
  return best;
}

function eastScatter(seed, count) {
  const r=seededRandom("eastreach-"+seed), out=[];
  for(let i=0;i<count*6 && out.length<count;i++){
    const x=3620+r()*1320, y=45+r()*2190, n=r();
    if(inWater(x,y) || EAST_SITES.some(s=>Math.hypot(s.x-x,s.y-y)<130) ||
      EAST_HOUSES.some(([hx,hy])=>Math.abs(hx-x)<58 && Math.abs(hy-y)<54)) continue;
    out.push([x,y,n]);
  }
  return out;
}

const SHARDS = scatter("tideglass-shards", 24, true).map(([x, y], i) => ({ id: i, x, y, taken: false }));
const TREES = scatter("whisperpine", 420, true).concat(eastScatter('whisperpine', 42));
const ROCKS = scatter("reach-rocks", 140, true).concat(eastScatter('reach-rocks', 28));
const FLOWERS = scatter("sunmeadow-flowers", 520, true).concat(eastScatter('sunmeadow-flowers', 78));
const GRASS = scatter("reach-grass", 900, true).concat(eastScatter('reach-grass', 135));
return {WORLD, BIOMES, LAKES, SEA, ROAD, ROAD_NORTH, ROAD_WEST, LANDMARKS, HOUSES, NPCS, QUESTS, seededRandom, scatter, inWater, biomeAt, SHARDS, TREES, ROCKS, FLOWERS, GRASS};
})();
modules["src/atmosphere.js"] = (()=>{
// Painter's layers for Tideglass Reach. All geometry is original; state is read-only.
const { HOUSES, LAKES, SEA, ROAD, ROAD_NORTH, ROAD_WEST, biomeAt, inWater } = modules["src/world.js"];

const TAU = Math.PI*2;
const fract = v => v-Math.floor(v);
function seed(x,y,k=0){return fract(Math.sin(x*127.1+y*311.7+k*74.7)*43758.5453);}
const visible=(x,y,c,v,p=100)=>x>=c.x-p&&x<=c.x+v.w+p&&y>=c.y-p&&y<=c.y+v.h+p;
function line(c,color,w,p){
  c.beginPath(); c.moveTo(p[0],p[1]); for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]); c.lineWidth=w;c.strokeStyle=color;c.stroke();
}
function poly(c,fill,p){c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fillStyle=fill;c.fill();}
function oval(c,fill,x,y,rx,ry){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=fill;c.fill();}
function box(c,col,x,y,w,h){c.fillStyle=col;c.fillRect(x,y,w,h);}
function glow(c,x,y,r,rgb,a){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,"rgba("+rgb+","+a+")");g.addColorStop(.34,"rgba("+rgb+","+(a*.45)+")");g.addColorStop(1,"rgba("+rgb+",0)");c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function skyAt(phase){
  const p=fract(phase), sun=Math.sin((p-.12)*TAU);
  return {night:Math.max(0,Math.min(1,.15-sun)),gold:Math.pow(1-Math.min(1,Math.abs(sun)),2),sun};
}

// Short marks follow terrain rather than sticking to the screen as the camera pans.
function paintGround(c,cam,v,t){
  c.save();c.lineCap="round"; const grid=62;
  for(let j=Math.floor(cam.y/grid)-1;j<=(cam.y+v.h)/grid+1;j++)for(let i=Math.floor(cam.x/grid)-1;i<=(cam.x+v.w)/grid+1;i++){
    let a=seed(i,j), b=seed(i,j,2), wx=(i+.18+b*.62)*grid, wy=(j+.13+a*.71)*grid;
    if(inWater(wx,wy)||wy>SEA.y-12)continue;
    const x=wx-cam.x,y=wy-cam.y,id=biomeAt(wx,wy).id;
    if(id==="snow"||id==="dunes"||id==="shore"){
      const ice=id==="snow",w=13+27*b; c.beginPath();c.moveTo(x-w,y+1);c.quadraticCurveTo(x,y-4-b*4,x+w,y-b);c.lineWidth=1.5;c.strokeStyle=ice?"#abc5d388":"#a67d4d55";c.stroke();
      if(a>.4){c.beginPath();c.moveTo(x-5,y+3);c.quadraticCurveTo(x+5,y,x+15,y+1);c.strokeStyle=ice?"#fff9":"#fff2c888";c.stroke();}
    }else{
      let n=id==="marsh"?6:3+Math.floor(3*b);let dark=id==="pine"?"#1c543b88":"#49714199";
      for(let q=0;q<n;q++){let dx=(q-n*.5)*4, h=4+10*seed(i,j,q+5),sway=Math.sin(t/960+a*9)*1.7;
        line(c,dark,1.3,[x+dx,y+q%2,x+dx+dx*.24+sway,y-h]);
        if(q%3===0)line(c,"#e3e8a17d",1,[x+dx+sway+1,y-h,x+dx+sway+3,y-h-2]);}
    }
  } c.restore();
}

// Inked wave bands and moving sun glints, clipped exactly to real water.
function paintWater(c,cam,v,t,phase){
  c.save();c.beginPath();if(cam.y+v.h>=SEA.y)c.rect(0,SEA.y-cam.y,v.w,v.h);
  for(const l of LAKES){const x=l.x-cam.x,y=l.y-cam.y;c.moveTo(x+l.rx,y);c.ellipse(x,y,l.rx,l.ry,0,0,TAU);}
  c.clip();let sky=skyAt(phase);
  c.lineCap="round";let waveT=t*.00065;
  for(let j=Math.floor(cam.y/34)-1;j<=(cam.y+v.h)/34+1;j++)for(let i=Math.floor(cam.x/83)-1;i<=(cam.x+v.w)/83+1;i++){
    const a=seed(i,j),axis=i*83+a*57,wy=j*34+seed(j,i)*22;
    const x=axis-cam.x+Math.sin(waveT+a*13)*5,y=wy-cam.y,w=10+29*seed(i,j,3);
    let shimmer=(Math.sin(waveT+axis*.012+wy*.026)*.5+.5);
    c.beginPath();c.moveTo(x-w,y);c.bezierCurveTo(x-w*.3,y-2.5,x+w*.3,y+2.5,x+w,y);c.strokeStyle="rgba(199,245,239,"+(.13+.30*shimmer)+")";c.lineWidth=1+a;c.stroke();
    if(shimmer>.69){line(c,sky.night>.6?"#c1e6ffcc":"#fff0a9c7",1.6,[x-5,y-1,x+6,y-1]);}
  }

  c.restore();
}

function barrel(c,x,y){
  oval(c,"#3b383255",x+3,y+6,10,3);box(c,"#985e39",x-7,y-7,14,13);oval(c,"#ce9660",x,y-7,7,3);
  for(const dy of [-3,3])box(c,"#464c49",x-7,y+dy,14,1.7);
}
function chimney(c,x,y,t,r){
  box(c,"#674b47",x-2,y+2,10,22);box(c,"#a56750",x-1,y,8,19);box(c,"#523e3a",x-4,y-2,14,4);
  for(let i=0;i<5;i++){let p=fract(t*.00013+i*.2+r);
    oval(c,"rgba(255,236,205,"+(.24*(1-p))+")",x+3+p*16+Math.sin(p*7+r)*4,y-4-p*36,3+p*7,2.3+p*6);}
}
function cottage(c,x,y,roof,t,variant){
  c.save();c.translate(x,y); c.lineCap="round";c.lineJoin="round";
  poly(c,"#333a3938",[-44,27,28,10,83,42,60,55,-18,48]); 
  // An oblique side wall and two roof planes give the buildings a shared sun direction.
  poly(c,"#b49778",[28,-7,52,-22,52,19,28,36]);poly(c,"#f1d7ac",[-43,-9,29,-9,29,35,-43,35]);
  box(c,"#ceb68f",-43,27,72,8);box(c,"#725b45",-43,32,73,3);
  chimney(c,variant%2===0?-1:13,-52,t,variant*.11);
  poly(c,"#514446",[-53,-7,-15,-57,7,-64,61,-23,31,-1]); 
  poly(c,roof,[-51,-10,-15,-55,7,-62,59,-24,30,-7]); 
  poly(c,"#ffde9d35",[-14,-54,6,-60,54,-24,32,-16]);
  // Offset courses suggest hand-split slate instead of a flat triangle.
  for(let j=1;j<=4;j++){const f=j/5;let ax=-14-36*f,ay=-54+42*f,bx=8+44*f,by=-60+38*f;
    line(c,"#59404568",1.1,[ax,ay,bx,by]); for(let k=1;k<=4;k++){let h=(k-.3*(j%2))/4.8;
    if(h<1)line(c,"#ffe6b53d",.9,[ax+(bx-ax)*h,ay+(by-ay)*h,ax+(bx-ax)*h-3,ay+(by-ay)*h+4]);}}
  line(c,"#fee4b4ae",1.8,[-51,-11,-15,-55,7,-62]);line(c,"#493e3b",3,[-51,-7,30,-5,60,-23]);
  for(const dx of [-42,28])box(c,"#745740",dx,-6,3,38);
  box(c,"#6d493b",-9,10,15,23);box(c,"#a06c49",-7,12,11,20);box(c,"#f0c277",2,22,2,2);
  for(const dx of [-32,11]){
    box(c,"#77533d",dx-3,4,15,16);box(c,"#ffd297",dx-1,6,11,12);box(c,"#795a42",dx+4,6,1.2,12);box(c,"#795a42",dx-1,11,11,1.3);
    box(c,"#52756a",dx-6,5,3,14);box(c,"#52756a",dx+12,5,3,14);box(c,"#5e4940",dx-4,19,18,2);}
  line(c,"#795c48",1.4,[37,-3,48,-9]);line(c,"#795c48",1.4,[37,4,48,-2]);
  if(variant%3===0)barrel(c,42,32);else{box(c,"#76533e",-38,27,17,4);
    for(let i=0;i<4;i++)oval(c,i%2?"#d56f58":"#80945c",-36+i*4,25-(i%2)*2,2.7,2.5);}
  c.restore();
}
function bunting(c,x1,y1,x2,y2,t){
  const sag=10, point=u=>[x1+(x2-x1)*u,y1+(y2-y1)*u+4*sag*u*(1-u)];
  c.beginPath();c.moveTo(x1,y1);c.quadraticCurveTo((x1+x2)/2,(y1+y2)/2+2*sag,x2,y2);c.strokeStyle="#5d554a";c.lineWidth=1.4;c.stroke();
  const colors=["#c75e48","#f1be68","#498d88","#eee1b9"];
  let n=Math.floor(Math.hypot(x2-x1,y2-y1)/15);for(let i=1;i<n;i++){let [x,y]=point(i/n);poly(c,colors[i%4],[x-4,y,x+4,y,x+Math.sin(t*.0019+i)*1.8+1,y+8+i%3]);}
}
function paintSettlement(c,cam,v,t){
  c.save();
  for(const [ax,ay,bx,by] of [[1325,1150,1501,1112],[1528,1132,1621,1223],[1241,1252,1308,1332],[523,2043,397,2022],[2860,1540,3010,1658]]){
    if(!visible((ax+bx)/2,(ay+by)/2,cam,v,160))continue;
    bunting(c,ax-cam.x,ay-cam.y-16,bx-cam.x,by-cam.y-16,t);}
  HOUSES.forEach(([wx,wy,roof],i)=>{if(visible(wx,wy,cam,v,112))cottage(c,wx-cam.x,wy-cam.y,roof,t,i);});c.restore();
}

const LANTERNS=[];
for(const road of [ROAD,ROAD_NORTH,ROAD_WEST])for(let i=1;i<road.length;i++){
  const [x,y]=road[i-1],[x2,y2]=road[i],steps=Math.floor(Math.hypot(x2-x,y2-y)/190);
  for(let k=1;k<=steps;k++){let s=k/(steps+1);LANTERNS.push([x+(x2-x)*s,y+(y2-y)*s-30]);}
}

function paintAir(c,cam,v,state,t){
  c.save(); const sky=skyAt(state.dayPhase),id=biomeAt(state.player.x,state.player.y).id;
  const wash=c.createLinearGradient(0,0,v.w*.85,v.h);
  wash.addColorStop(0,"rgba(255,200,118,"+(.065+.22*sky.gold)+")");
  wash.addColorStop(1,"rgba(66,87,131,.085)");c.fillStyle=wash;c.fillRect(0,0,v.w,v.h);
  if(sky.night>.002){c.fillStyle="rgba(28,37,78,"+(.45*sky.night)+")";c.fillRect(0,0,v.w,v.h);}
  for(const [wx,wy] of LANTERNS){if(!visible(wx,wy,cam,v,80))continue;const x=wx-cam.x,y=wy-cam.y;
    if(sky.night>.02)glow(c,x,y,28+37*sky.night,"255,188,93",sky.night*.55);
    box(c,"#6a4c3a",x-4,y-4,8,9);box(c,"#ffe49d",x-2.5,y-2.5,5,5.5);poly(c,"#54483e",[x-6,y-4,x,y-9,x+6,y-4]);}
  if(sky.night>.02){for(const [wx,wy] of HOUSES)if(visible(wx,wy,cam,v))for(const dx of [-28,15])glow(c,wx-cam.x+dx,wy-cam.y+11,21,"255,182,81",sky.night*.45);}
  const coast=id==="shore"||state.player.inBoat;
  if(coast){
    const tm=t*.00018;
    for(let i=0;i<5;i++){const x=fract(.15+tm*.04+i*.151)*v.w,
      y=v.h*(.2+.16*Math.sin(tm+i*.8))+(i%2)*23,flap=3+3*Math.sin(t*.005+i);
      c.beginPath();c.moveTo(x-10,y-flap);c.quadraticCurveTo(x-5,y-2,x,y+1);c.quadraticCurveTo(x+4,y-3,x+11,y-flap);
      c.strokeStyle="#3a5668bb";c.lineWidth=2;c.stroke();}
  }
  const snow=id==="snow",leaves=id==="pine",motes=id==="marsh"||id==="meadow";
  if(snow||leaves||(motes&&sky.night>.08)){
    const count=snow?52:leaves?17:22;
    for(let i=0;i<count;i++){
      const a=seed(i,1),b=seed(i,7),speed=.55+a;
      const x=fract(a+t*(snow?.000038:.000015)*speed-cam.x*.00017)*v.w;
      const y=fract(b+t*(snow?.000075:leaves?.000033:.000009)*speed-cam.y*.00023)*v.h;
      if(snow)oval(c,"#fffaf0ad",x,y,1+a,1.5+a);
      else if(leaves)poly(c,"#efc885ac",[x-3,y,x+1,y-2.6,x+4,y-1,x,y+2]);
      else oval(c,"rgba(255,228,147,"+(sky.night*(.55+.38*Math.sin(t*.0018+i)))+")",x,y,1.8,1.8);}
  }
  if(state.lit&&visible(3300,2280,cam,v,220)){
    for(let j=0;j<20;j++){const y=SEA.y-cam.y+6+j*5,x=3300-cam.x+Math.sin(j*.42+t*.001)*9;
      line(c,"rgba(253,221,143,"+(.34*(1-j/21))+")",1.6,[x-4-j*.6,y,x+4+j*.6,y]);}
  }
  c.restore();
}
function paintConifer(c,x,y,r,biome,t){
  const s=.72+r*.83; c.save();c.translate(x,y);c.scale(s,s);
  oval(c,"#294b413a",9,4,27,7);poly(c,"#70553c",[-3,-27,4,-27,5,3,-4,3]);box(c,"#a07d4f",-2,-14,1.7,12);
  const ice=biome==="snow",reed=biome==="marsh";
  if(biome==="dunes"){
    const wind=Math.sin(t*.0008+r*6)*1.8;
    poly(c,"#8b6948",[-5,2,2,-28,7,-49,11,-47,6,-24,3,3]);
    for(let i=0;i<7;i++){let ang=-Math.PI*.95+i*.44,dx=Math.cos(ang)*31,dy=Math.sin(ang)*18;
      c.beginPath();c.moveTo(8,-48);c.quadraticCurveTo(8+dx*.55,-60+dy,8+dx+wind,-42+dy);c.quadraticCurveTo(8+dx*.35,-53+dy*.64,8,-48);
      c.fillStyle=i%2?"#5b8a59":"#376c50";c.fill();}c.restore();return;
  }
  if(reed){
    const sway=Math.sin(t*.0007+r*6)*2;
    poly(c,"#846950",[-5,4,-3,-32,2,-39,4,-32,3,4]);
    for(let k=0;k<4;k++){let dx=(-1.5+k)*10,yy=-35-(k%2)*8;oval(c,["#4c7562","#789565","#638359","#89a670"][k],dx+sway*.4,yy,15,14);
      for(let z=0;z<3;z++){c.beginPath();c.moveTo(dx-13+z*8,yy+2);c.quadraticCurveTo(dx-16+z*8+sway,yy+17,dx-11+z*8+sway,yy+21+(z%2)*5);c.strokeStyle="#58795d";c.lineWidth=2.1;c.stroke();}}
    c.restore();return;
  }
  for(let j=0;j<3;j++){let w=32-j*7,base=-7-j*16,peak=-39-j*17;
    const silhouette=[0,peak,w*.26,peak+12,w*.2,peak+12,w*.62,base-10,w*.45,base-11,w,base-1,w*.65,base-2,w*.73,base+1,w*.27,base,w*.14,base+3,-w*.12,base+1,-w*.55,base+2,-w*.46,base-1,-w,base+1,-w*.53,base-11,-w*.69,base-9,-w*.25,peak+11,-w*.36,peak+13];
    poly(c,ice?["#7099a8","#9bb8c1","#c0d5db"][j]:["#254e43","#2e624c","#40795a"][j],silhouette);
    poly(c,ice?"#eff6eb": ["#54835e","#619467","#77a573"][j],[-1,peak,-w*.17,peak+15,-w*.09,peak+13,-w*.5,base-6,-w*.3,base-8,-w*.58,base-2,-w*.88,base,-w*.48,base-11,-w*.62,base-10,-w*.2,peak+10]);
    if(!ice)line(c,"#a6b78088",1,[0,peak+3,-w*.29,peak+15]);
    for(let k=0;k<3;k++){let xx=-w*.5+k*w*.38;line(c,ice?"#dce9eccc":"#85a77a77",1,[xx,base-5,xx+3,base-6]);}
  }
  c.restore();
}
function paintStones(c,x,y,s,variant){
  c.save();c.translate(x,y);c.scale(s,s);
  oval(c,"#35443b32",.18,.49,1.13,.29);
  const slate=variant>.5;
  poly(c,slate?"#81949e":"#8d978f",[-1,.46,-.73,-.08,-.3,-.66,.49,-.48,1,.42,.61,.59,-.54,.63]);
  poly(c,slate?"#a8bac0":"#b7baab",[-1,.46,-.73,-.08,-.3,-.66,.49,-.48,.13,-.14,-.34,.05]);
  poly(c,slate?"#617983":"#697c75",[.49,-.48,1,.42,.61,.59,.13,-.14]);
  line(c,"#dce0c4",.04,[-.7,-.03,-.27,-.59,.12,-.49]);c.restore();
}

function paintRoadMarks(c,cam,v,points,width){
  c.save();c.lineCap="round";
  for(let i=1;i<points.length;i++){
    const [ax,ay]=points[i-1],[bx,by]=points[i],len=Math.hypot(bx-ax,by-ay), nx=(ay-by)/len,ny=(bx-ax)/len;
    let n=Math.floor(len/14);for(let k=1;k<=n;k++){
      const u=k/(n+1),r=seed(i,k), offset=(k%2?1:-1)*(width*(.16+r*.24)), wx=ax+(bx-ax)*u+nx*offset,wy=ay+(by-ay)*u+ny*offset;
      if(!visible(wx,wy,cam,v,12))continue;
      const x=wx-cam.x,y=wy-cam.y;
      line(c,r>.48?"#a9885b88":"#f4d9abcc",1.2,[x-2,y+1,x+2+r*3,y-1]);}
  } c.restore();
}
return {skyAt, paintGround, paintWater, paintSettlement, paintAir, paintConifer, paintStones, paintRoadMarks};
})();
modules["src/combat.js"] = (()=>{
// Lantern Oath: deterministic combat simulation in world coordinates; dt is milliseconds.
const TAU = Math.PI * 2;
const cap = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const CREATURES = {
  slime:   { name: "Reed Glop", hp: 30, speed: 48, watch: 205, reach: 77, cool: 1650, reward: 6 },
  wisp:    { name: "Prism Moth", hp: 28, speed: 57, watch: 255, reach: 200, cool: 2450, reward: 8 },
  skipper: { name: "Salt Skipper", hp: 36, speed: 75, watch: 245, reach: 139, cool: 1950, reward: 8 },
  warden:  { name: "Stone Warden", hp: 144, speed: 43, watch: 275, reach: 185, cool: 1300, reward: 60 },
};
function makeFoe(kind, x, y, seed = 0) {
  const v = CREATURES[kind];
  return {kind,x,y,home:[x,y],hp:v.hp,maxHp:v.hp,seed,cool:450,cycle:0,tell:null,hitTime:0};
}
function roster(rnd, water) {
  const list = [];
  for (let i = 0; i < 26; ++i) {
    const x = 300 + rnd()*3000, y = 500 + rnd()*1650;
    if (water(x,y) || Math.hypot(x-430,y-2020)<250 || Math.hypot(x-520,y-690)<265) continue;
    const kind = ["slime","wisp","skipper"][i%3];
    list.push(makeFoe(kind,x,y,rnd()*9));
  }
  list.push(makeFoe("slime",680,2000,2),makeFoe("warden",520,690,3));
  return list;
}
function newCombat() {
  return { swing:0, dash:0, roll:0, dx:1, dy:0, aimX:1, aimY:0, guard:0, pips:0,
    kills:0, level:0, types:{}, effects:[], notice:"", noticeMs:0, danger:false };
}
const tier = c => Math.min(2, (c.kills >= 2 ? 1 : 0) + (c.kills >= 5 && Object.keys(c.types).length >= 2 ? 1 : 0));
function note(c, text) { c.notice=text; c.noticeMs=4500; }
function effect(c, type, x,y, r, duration, angle=0) {
  c.effects.push({type,x,y,r,angle,left:duration,total:duration});
}
function wound(s,e,amount) {
  if(e.hp<=0) return;
  e.hp=Math.max(0,e.hp-amount); e.hitTime=140;
  if(e.hp>0) return;
  e.tell=null;
  const c=s.combat, spec=CREATURES[e.kind];
  s.player.coins+=spec.reward; c.kills++; c.types[e.kind]=true;
  effect(c,"mote",e.x,e.y,34,480);
  const next=tier(c);
  if(next>c.level) {
    c.level=next;
    note(c,next===1?"Gear forged: Split-glass Lens  |  stronger staff + pulse":"Gear forged: Foamstep Boots  |  cheaper, faster dodge");
  } else note(c,spec.name+" stilled   +"+spec.reward+" coins");
}
function canAct(s) {
  const p=s.player; return !p.inVehicle&&!p.inBoat&&!s.showMap&&!s.showQuests;
}
function act(s,action) {
  const p=s.player, c=s.combat;
  if(!canAct(s)) return false;
  if(action==="dodge") {
    const cost=c.level>1?13:22;
    if(c.dash>0||p.stamina<cost) return false;
    p.stamina-=cost; c.dx=c.aimX; c.dy=c.aimY; c.roll=210; c.guard=270; c.dash=c.level>1?740:1100;
    effect(c,"dodge",p.x,p.y,42,350,Math.atan2(c.dy,c.dx));
    return true;
  }
  if(c.roll>0) return false;
  if(action==="pulse") {
    if(c.pips<3){note(c,"Pulse needs 3 sparks. Each staff hit lights one.");return false;}
    c.pips=0; const radius=c.level?170:150;
    effect(c,"pulse",p.x,p.y,radius,390);
    for(const e of s.enemies) if(e.hp>0 && gap(e,p)<=radius) wound(s,e,c.level?35:28);
    return true;
  }
  if(action!=="swing"||c.swing>0) return false;
  c.swing=330;
  effect(c,"swing",p.x,p.y,93,210,Math.atan2(c.aimY,c.aimX));
  let madeContact=false;
  for(const e of s.enemies) if(e.hp>0&&gap(e,p)<=96) {
    wound(s,e,c.level?21:16); madeContact=true;
  }
  if(madeContact)c.pips=Math.min(3,c.pips+1);
  return true;
}
// Warnings lock their origin/target at cast time. Only the filled/warned shape can hit.
function disk(x,y,r,inner=0){return {shape:"disk",x,y,r,inner};}
function stripe(x,y,angle,length,width){return {shape:"stripe",x,y,angle,length,width};}
function contains(zone,p){
  if(zone.shape==="disk"){
    const d=gap(zone,p);
    return d<=zone.r && (zone.inner===0 || d>=zone.inner);
  }
  const dx=p.x-zone.x,dy=p.y-zone.y,co=Math.cos(zone.angle),si=Math.sin(zone.angle);
  const u=dx*co+dy*si, v=dy*co-dx*si;
  return u>=0&&u<=zone.length&&Math.abs(v)<=zone.width/2;
}
function warning(e,p) {
  const a=Math.atan2(p.y-e.y,p.x-e.x), n=e.cycle++;
  let zones, label, time, damage;
  if(e.kind==="slime"){zones=[disk(e.x,e.y,78)];label="BUMP";time=650;damage=6;}
  else if(e.kind==="wisp"){zones=[disk(p.x,p.y,46)];label="FALLING GLASS";time=960;damage=9;}
  else if(e.kind==="skipper"){zones=[stripe(e.x,e.y,a,160,49)];label="SKIP";time=780;damage=9;}
  else if(e.hp<=e.maxHp/2 && n%3===2){
    zones=[-1,0,1].map(i=>disk(p.x+Math.cos(a+TAU/4)*i*95,p.y+Math.sin(a+TAU/4)*i*95,43));
    label="THREE CHIMES";time=1060;damage=17;
  }else if(n%2){
    zones=[disk(e.x,e.y,172,72)];label="HOLLOW RING";time=1080;damage=13;
  }else{
    zones=[stripe(e.x,e.y,a,210,72)];label="RIVEN SEAM";time=920;damage=13;
  }
  return {zones,label,left:time,total:time,damage,angle:a};
}
const norm=(x,y)=>Math.hypot(x,y)||1;
function tickCombat(s,dt,dx,dy,bounds) {
  const p=s.player,c=s.combat; const {w,h}=bounds;
  for(const key of ["swing","dash","guard","noticeMs"])c[key]=Math.max(0,c[key]-dt);
  if(dx||dy){const l=norm(dx,dy);c.aimX=dx/l;c.aimY=dy/l;}
  if(c.roll>0){
    const move=Math.min(dt,c.roll)*0.49;
    if(!p.inVehicle&&!p.inBoat){
      p.x=cap(p.x+move*c.dx,40,w-40); p.y=cap(p.y+move*c.dy,40,h-40);
    }
    c.roll=Math.max(0,c.roll-dt);
  }
  c.effects=c.effects.filter(f=>(f.left-=dt)>0); c.danger=false;
  const active=!p.inVehicle&&!p.inBoat&&!s.showMap&&!s.showQuests;
  for(const e of s.enemies){
    if(e.hp<=0)continue;
    e.hitTime=Math.max(0,e.hitTime-dt);
    const v=CREATURES[e.kind], d=gap(e,p);
    const engaged=active && d<v.watch && Math.hypot(p.x-e.home[0],p.y-e.home[1])<330;
    c.danger ||= engaged;
    if(!engaged){
      e.tell=null; e.cool=Math.max(320,e.cool-dt);
      const hx=e.home[0]-e.x,hy=e.home[1]-e.y,l=norm(hx,hy),k=Math.min(l,dt*.08);
      e.x+=hx/l*k;e.y+=hy/l*k;
      continue;
    }
    if(e.tell){
      const t=e.tell; t.left-=dt;
      if(t.left>0)continue;
      if(c.guard<=0 && t.zones.some(z=>contains(z,p))){
        // A courier can recover by disengaging; simultaneous strikes cannot stack.
        p.hp=Math.max(1,p.hp-t.damage);c.guard=450;
        effect(c,"hurt",p.x,p.y,34,300);
      }
      c.effects.push({type:"echo",zones:t.zones,left:260,total:260});
      if(e.kind==="skipper"){e.x+=Math.cos(t.angle)*70;e.y+=Math.sin(t.angle)*70;}
      e.tell=null;e.cool=v.cool;continue;
    }
    e.cool=Math.max(0,e.cool-dt);
    if(d<=v.reach && e.cool===0){e.tell=warning(e,p);continue;}
    if(d>v.reach*.84){
      const k=Math.min(v.speed*dt/1000, d-v.reach*.84)/norm(p.x-e.x,p.y-e.y);
      e.x+=(p.x-e.x)*k;e.y+=(p.y-e.y)*k;
    }
  }
}

// Whole-game save owns the fixed roster's positions/HP. Derive progression
// from its already-applied defeated enemies; no reward is granted on load.
function encodeCombat(s) { return {version:1,sparks:s.combat.pips}; }
function decodeCombat(s,raw) {
  if(!raw||raw.version!==1||!Number.isInteger(raw.sparks)||raw.sparks<0||raw.sparks>3)
    throw Error("Invalid lantern charge");
  return raw.sparks;
}
function applyCombat(s,sparks) {
  const c=newCombat();c.pips=sparks;
  for(const e of s.enemies){
    e.hitTime=0;e.tell=null;e.cycle=0;e.cool=650;
    if(e.hp<=0){c.kills++;c.types[e.kind]=true;}
  }
  c.level=tier(c);s.combat=c;
}
return {CREATURES, makeFoe, roster, newCombat, act, contains, warning, tickCombat, encodeCombat, decodeCombat, applyCombat};
})();
modules["src/combat-art.js"] = (()=>{
// Hand-drawn shore creatures, cast footprints, and combat feedback. No assets.
const { CREATURES } = modules["src/combat.js"];
const TAU=Math.PI*2;
const C={ink:"#182738",mint:"#8ef2ca",amber:"#ffd177",coral:"#ffad86",white:"#f4faef"};
function poly(g,points,fill,edge=C.ink,lw=2){
  g.beginPath();g.moveTo(points[0][0],points[0][1]);for(const [x,y] of points.slice(1))g.lineTo(x,y);g.closePath();
  g.fillStyle=fill;g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=lw;g.stroke();}
}
function oval(g,x,y,rx,ry,col){g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fillStyle=col;g.fill();}
function rune(g,x,y,r,color){poly(g,[[x,y-r],[x+r*.68,y],[x,y+r],[x-r*.68,y]],color,null);}
function title(g,str,x,y,color="#fff"){
  g.font="bold 11px system-ui, sans-serif";g.textAlign="center";g.textBaseline="middle";
  g.fillStyle=C.ink;g.fillRect(x-g.measureText(str).width/2-5,y-8,g.measureText(str).width+10,16);
  g.fillStyle=color;g.fillText(str,x,y);
}
function footprint(g,z,cam,f,echo){
  g.save();g.translate(z.x-cam.x,z.y-cam.y);
  g.strokeStyle=echo?C.white:C.coral;g.fillStyle=echo?"rgba(255,235,185,.20)":"rgba(171,57,55,.27)";g.lineWidth=2;
  if(z.shape==="disk"){
    g.beginPath();g.arc(0,0,z.r,0,TAU);if(z.inner){g.moveTo(z.inner,0);g.arc(0,0,z.inner,0,TAU,true);}g.fill("evenodd");g.stroke();
    g.strokeStyle=C.amber;g.lineWidth=4;
    g.beginPath();g.arc(0,0,z.r-4,-Math.PI/2,-Math.PI/2+Math.max(.01,f)*TAU);g.stroke();
  }else{
    g.rotate(z.angle);g.fillRect(0,-z.width/2,z.length,z.width);g.strokeRect(0,-z.width/2,z.length,z.width);
    g.strokeStyle=C.amber;g.lineWidth=2;g.beginPath();
    for(let x=12;x<z.length*f;x+=23){g.moveTo(x,-7);g.lineTo(x+7,0);g.lineTo(x,7);}g.stroke();
  }
  g.restore();
}
function moth(g,t,k){
  const beat=Math.cos(t/145+k)*4;g.translate(0,Math.sin(t/440+k)*4-14);
  for(const s of [-1,1]){
    g.save();g.scale(s,1);
    poly(g,[[0,0],[15,-18-beat],[31,-22-beat],[28,-1],[13,7]],"#78c9ca");
    poly(g,[[3,4],[20,3],[15,18],[7,14]],"#bf9adb");
    poly(g,[[8,1],[20,-13-beat],[25,-14-beat],[18,-3]],"#c7ffe6",null);
    g.restore();
  }
  oval(g,0,1,5,13,"#33465c");rune(g,0,-10,6,C.amber);
}
function skipper(g,t,k){
  const lift=Math.max(0,Math.sin(t/450+k))*4;g.translate(0,-lift);
  for(const s of [-1,1]){
    g.save();g.scale(s,1);
    poly(g,[[8,3],[21,-2],[29,-12],[26,1],[19,9],[9,13]],"#b6b3a5");
    poly(g,[[10,-7],[22,-13],[24,-22],[31,-15],[25,-6],[15,-2]],"#f5a779");
    g.restore();
  }
  poly(g,[[-18,2],[-12,-17],[-4,-25],[13,-20],[21,-5],[13,10],[-9,13]],"#ca715a");
  poly(g,[[-11,-15],[-5,-22],[7,-18],[1,-2]],"#efbd8c",null);
  oval(g,-4,-5,2.7,3,C.ink);oval(g,7,-6,2.7,3,C.ink);
}
function glop(g,t,k){
  g.scale(1+.04*Math.sin(t/220+k),1-.04*Math.sin(t/220+k));
  oval(g,0,0,22,18,"#315e59");oval(g,-1,-4,19,17,"#68ae82");
  poly(g,[[-4,-18],[-8,-31],[-1,-26],[2,-16]],C.mint);poly(g,[[1,-17],[9,-28],[10,-22],[4,-15]],"#d9df91");
  oval(g,-6,-5,3,4,C.ink);oval(g,7,-5,3,4,C.ink);
}
function warden(g,e,t){
  const hot=e.hp<=e.maxHp*.5, light=hot?"#ffb583":C.mint, pulse=(Math.sin(t/330)+1)*2;
  for(const s of [-1,1]){
    g.save();g.scale(s,1);poly(g,[[5,4],[24,4],[23,26],[4,28]],"#425461");
    poly(g,[[20,-37],[39,-30],[46,-3],[37,10],[25,4]],"#586c72");
    poly(g,[[26,-30],[44,-23],[40,-16],[24,-22]],"#aab5a4");
    g.restore();
  }
  poly(g,[[-28,-37],[-13,-51],[15,-52],[29,-37],[23,1],[6,15],[-18,8]],"#627478");
  poly(g,[[-23,-37],[-11,-46],[15,-47],[21,-38],[7,-32]],"#a4b29e",null);
  poly(g,[[-17,-54],[-13,-71],[0,-81],[16,-71],[18,-53],[5,-43]],"#829490");
  g.fillStyle=C.ink;g.fillRect(-12,-63,24,6);g.fillStyle=light;g.fillRect(-9,-62,16,2.5);
  rune(g,1,-15,11+pulse,"#273f4c");rune(g,1,-15,6+pulse,light);
  if(hot)poly(g,[[2,-32],[-4,-24],[2,-22],[-4,-15],[6,-23],[0,-25]],light,null);
}
function paintFoe(g,e,cam,t){
  if(e.hp<=0)return;
  const x=e.x-cam.x,y=e.y-cam.y;
  if(x < -235 || y < -235 || x > g.canvas.width+235 || y>g.canvas.height+235)return;
  const v=CREATURES[e.kind], boss=e.kind==="warden";
  if(e.tell)for(const z of e.tell.zones)footprint(g,z,cam,1-e.tell.left/e.tell.total,false);
  g.save();g.translate(x,y);oval(g,0,14,boss?42:24,boss?11:7,"rgba(25,40,38,.24)");
  g.save(); if(e.hitTime>0)g.translate(Math.sin(e.hitTime*.18)*2,0);
  if(boss)warden(g,e,t);else if(e.kind==="wisp")moth(g,t,e.seed);else if(e.kind==="skipper")skipper(g,t,e.seed);else glop(g,t,e.seed);
  g.restore();
  const y0=boss?-88:-44;
  if(boss||e.hp<e.maxHp||e.tell){g.fillStyle=C.ink;g.fillRect(-22,y0,44,5);g.fillStyle=boss?C.amber:C.mint;g.fillRect(-21,y0+1,42*e.hp/e.maxHp,3);}
  if(boss||e.tell)title(g,e.tell?e.tell.label:(boss&&e.hp<=e.maxHp*.5?"WARDEN  /  FRACTURED":v.name),0,y0-12,e.tell?C.amber:C.white);
  g.restore();
}
function paintCombat(g,cam,s,t){
  const c=s.combat,p=s.player;g.save();
  for(const f of c.effects){
    const r=1-f.left/f.total;g.save();g.globalAlpha=Math.max(0,1-r);
    if(f.type==="echo"){for(const z of f.zones)footprint(g,z,cam,1,true);}
    else {
      g.translate(f.x-cam.x,f.y-cam.y);g.strokeStyle=({swing:C.amber,pulse:C.mint,dodge:C.mint,hurt:"#ff9370",mote:C.amber})[f.type];g.lineWidth=f.type==="swing"?6:3;
      if(f.type==="dodge"){g.rotate(f.angle);for(let n=-1;n<=1;n++){g.beginPath();g.moveTo(6,n*7);g.lineTo(-20-17*r,n*7);g.stroke();}}
      else if(f.type==="mote"){for(let i=0;i<6;i++)rune(g,Math.cos(i*TAU/6)*f.r*r,Math.sin(i*TAU/6)*f.r*r,3,C.amber);}
      else {g.beginPath();g.arc(0,0,f.r*(.44+.56*r),0,TAU);g.stroke();
        if(f.type==="swing"){g.lineWidth=9;g.beginPath();g.arc(0,0,f.r*(.44+.56*r),f.angle-1.05,f.angle+1.05);g.stroke();}}
    }
    g.restore();
  }
  if(!p.inBoat&&!p.inVehicle&&(c.danger||c.noticeMs>0)){
    const x=p.x-cam.x,y=p.y-cam.y+41;title(g,"Z  "+(c.dash>0?"...":"DODGE")+"    X  "+(c.pips===3?"PULSE!":c.pips+"/3"),x,y,c.pips===3?C.mint:C.white);
    if(c.noticeMs>0)title(g,c.notice,x,y+20,C.amber);
  }g.restore();
}
return {paintFoe, paintCombat};
})();
modules["src/activities.js"] = (()=>{
// Optional shore economy. Cargo is plain save data; timers and open overlays are transient.
const TRADE_STOPS = [
  {id:"net", name:"Bell Net", place:"Saltshore Harbor", x:528, y:2242, color:"#8de1e6", sigil:"N"},
  {id:"hearth", name:"Lanternwick Hearth", place:"Lanternwick Village", x:1398, y:1368, color:"#f3b974", sigil:"H"},
  {id:"lode", name:"Ochre Seam", place:"Crystal Hollow", x:3050, y:858, color:"#c5b2f6", sigil:"O"},
  {id:"stall", name:"Packet Exchange", place:"Dune Market", x:2808, y:1626, color:"#ffda87", sigil:"P"},
];
const COMMISSIONS = [
  {name:"The ferry lunch", who:"Mara", meals:1, ore:0, coins:18},
  {name:"Lantern ballast", who:"Old Tobin", meals:1, ore:2, coins:32},
  {name:"The keeper’s winter parcel", who:"Captain Lio", meals:2, ore:2, coins:45},
];
const HOLD = 12, REACH = 108;
function newManifest(){return {fish:0,ore:0,meals:0,delivered:0};}
function newTradeSession(){return {clock:0,round:null,ledger:false,notice:"",until:0};}
function cargo(state){return state.provisions ??= newManifest();}
function nearestTradeStop(p){
  if(p.inBoat || p.inVehicle) return null;
  return TRADE_STOPS.find(s=>Math.hypot(s.x-p.x,s.y-p.y)<=REACH) ?? null;
}
function tell(s,text){s.notice=text;s.until=s.clock+5600;}
const WINDOWS={net:[0.36,0.63],lode:[0.57,0.82]};
function tradeDial(s){
  if(!s.round) return null;
  const span=s.round.id==="net"?1950:1500, elapsed=Math.max(0,s.clock-s.round.start);
  return {pos:elapsed%span/span, live:elapsed>=380 && elapsed<span*3, range:WINDOWS[s.round.id]};
}
function advanceTrade(state,s,dt){
  s.clock+=Math.max(0,dt);
  if(s.round && (nearestTradeStop(state.player)?.id!==s.round.id || !tradeDial(s).live && s.clock-s.round.start>=380)){
    s.round=null; tell(s,"Try again when you are beside the work station.");
  }
}
function work(state,s){
  const stop=nearestTradeStop(state.player), bag=cargo(state);
  if(!stop){tell(s,"Stand beside a marked work station on foot. B opens the route card.");return;}
  if(stop.id==="net"||stop.id==="lode"){
    const item=stop.id==="net"?"fish":"ore";
    if(bag[item]>=HOLD){s.round=null;tell(s,"This pocket is full. Process or deliver its contents first.");return;}
    if(!s.round || s.round.id!==stop.id){s.round={id:stop.id,start:s.clock}; s.notice="";return;}
    const dial=tradeDial(s); s.round=null;
    if(!dial.live || dial.pos<dial.range[0] || dial.pos>dial.range[1]){
      tell(s,stop.id==="net"?"A silver tail escapes. Cast again with F.":"A dull knock. Try F again and strike inside the amber band.");return;
    }
    const qty=Math.min(HOLD-bag[item],bag.delivered>=2?2:1);
    bag[item]+=qty;tell(s,item==="fish"?("Caught "+qty+" silverfin. Smoke it at the village hearth."):("Packed "+qty+" ochre ore for the Packet Exchange."));return;
  }
  s.round=null;
  if(stop.id==="hearth"){
    if(bag.fish===0){tell(s,"The hearth needs a silverfin from the Bell Net, south of the harbor.");return;}
    if(bag.meals>=HOLD){tell(s,"Your ration pocket is full. Eat or trade a ration first.");return;}
    bag.fish--;bag.meals++;tell(s,"Silverfin smoked. R eats a ration; the market accepts it as cargo.");return;
  }
  const order=COMMISSIONS[bag.delivered];
  if(!order){
    if(!bag.meals){tell(s,"All commissions sealed. The exchange buys surplus rations for 8 coins each.");return;}
    bag.meals--;state.player.coins+=8;tell(s,"Surplus ration sold for 8 coins.");return;
  }
  if(bag.meals<order.meals||bag.ore<order.ore){
    tell(s,order.name+": bring "+recipe(order)+" here. No cargo spent.");return;
  }
  bag.meals-=order.meals;bag.ore-=order.ore;bag.delivered++;state.player.coins+=order.coins;
  tell(s,bag.delivered===2?"+32 coins. Fitted tools earned: each catch or strike now yields two.":order.name+" sealed. +"+order.coins+" coins.");
}
function recipe(o){return o.meals+" ration"+(o.meals===1?"":"s")+(o.ore?" + "+o.ore+" ore":"");}
function tradeKey(state,s,key){
  if(!["b","f","r","escape"].includes(key)) return false;
  if(key==="escape"){if(!s.ledger) return false;s.ledger=false;return true;}
  if(state.showMap||state.showQuests)return false;
  if(key==="b"){s.ledger=!s.ledger;s.round=null;return true;}
  if(s.ledger)return true;
  if(key==="r"){
    const p=state.player, bag=cargo(state);
    if(!bag.meals)tell(s,"No smoked ration. Cook a silverfin at Lanternwick Hearth.");
    else if(p.hp>=p.maxHp && p.stamina>=100)tell(s,"Already rested. Your ration stays packed.");
    else{bag.meals--;p.hp=Math.min(p.maxHp,p.hp+32);p.stamina=Math.min(100,p.stamina+45);tell(s,"A warm smoked ration restores up to 32 health and 45 stamina.");}
  }else work(state,s);return true;
}
function tradeInstruction(stop){
  return {net:"F cast / reel",hearth:"F smoke a fish",lode:"F prospect / strike",stall:"F fill order"}[stop.id];
}
function currentTradeGoal(bag){
  const o=COMMISSIONS[bag.delivered];if(!o)return {id:"stall",line:"All consignments sealed. Trade spare rations."};
  if(bag.meals<o.meals && bag.fish)return {id:"hearth",line:"Smoke your silverfin at the village hearth."};
  if(bag.meals+bag.fish<o.meals)return {id:"net",line:"Catch a silverfin south of Saltshore Harbor."};
  if(bag.ore<o.ore)return {id:"lode",line:"Chip ochre ore below Crystal Hollow."};
  return {id:"stall",line:"Hand over the parcel at the Dune Market."};
}

// Pure adapters for a host checkpoint registry. Missing segment is an old save.
// Reject inconsistent shapes before mutating the live state; never resume a minigame.
function decodeTradeCargo(_state, data){
  if(data===undefined)return newManifest();
  if(!data || typeof data!=="object" || Array.isArray(data))return null;
  const out={};
  for(const [key,limit] of [["fish",HOLD],["ore",HOLD],["meals",HOLD],["delivered",COMMISSIONS.length]]){
    const n=data[key];if(!Number.isInteger(n)||n<0||n>limit)return null;out[key]=n;
  }
  return out;
}
function serializeTradeCargo(state){return decodeTradeCargo(state,state.provisions);}
return {TRADE_STOPS, COMMISSIONS, newManifest, newTradeSession, nearestTradeStop, tradeDial, advanceTrade, tradeKey, tradeInstruction, currentTradeGoal, decodeTradeCargo, serializeTradeCargo};
})();
modules["src/trade-render.js"] = (()=>{
const { TRADE_STOPS, COMMISSIONS, nearestTradeStop, tradeDial, tradeInstruction, currentTradeGoal } = modules["src/activities.js"];

const INK="#142d36", CREAM="#ffefce", TEAL="#91d6c8", GOLD="#f8c675";
function box(c,x,y,w,h,r,fill,edge){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
  if(edge){c.strokeStyle=edge;c.lineWidth=1.5;c.stroke();}
}
function line(c,pts,color,w=2){
  c.strokeStyle=color;c.lineWidth=w;c.lineCap="round";c.lineJoin="round";
  c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
}
function poly(c,pts,color){
  c.fillStyle=color;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();
}
function txt(c,s,x,y,size,color=CREAM,weight=600,align="left",max=900){
  c.fillStyle=color;c.textAlign=align;c.textBaseline="alphabetic";c.font=weight+" "+size+"px system-ui, sans-serif";c.fillText(s,x,y,max);
}
function drawNet(c,t){
  line(c,[[-38,1],[-35,-31],[-11,-19],[21,-14],[32,-36],[34,4]],"#734e37",4);
  for(let i=0;i<=6;i++){
    const x=-34+i*11,y=-25+Math.sin(i*Math.PI/6)*10;
    line(c,[[x,y],[x+1,y+14],[x+5,y+18]],"#d8c8a0",1.6);
    if(i<6)line(c,[[x+1,y+8],[x+9,y+13]],"#d8c8a0",1.4);
  }
  const bob=Math.sin(t/440)*2;line(c,[[31,-34],[45,-28],[58,9+bob]],"#e6d9b7",1.4);
  box(c,54,7+bob,8,8,3,"#f17855","#203e41");
}
function drawHearth(c,t){
  box(c,-24,-41,46,43,7,"#826b66","#403e41");box(c,11,-59,10,22,2,"#9b7973","#403e41");
  box(c,-14,-21,25,23,9,"#392f37");poly(c,[[-11,-1],[-7,-12],[0,-7],[4,-17+Math.sin(t/310)*4],[8,-1]],"#ffc96c");
  for(let i=0;i<3;i++){const u=(t/2300+i/3)%1;c.globalAlpha=.32*(1-u);c.beginPath();c.arc(16+u*9,-59-27*u,3+5*u,0,7);c.fillStyle="#ece7d2";c.fill();}c.globalAlpha=1;
}
function drawLode(c){
  poly(c,[[-31,0],[-22,-19],[-10,-26],[5,-10],[15,-27],[27,-21],[34,0]],"#63556a");
  for(const [x,y,h] of [[-15,-3,28],[3,0,20],[18,-3,31]]){
    poly(c,[[x-6,y],[x-7,y-h+6],[x,y-h],[x+6,y-h+4],[x+4,y]],"#bf9cdd");
    poly(c,[[x,y-h],[x+6,y-h+4],[x+4,y],[x,y]],"#8870b0");
    line(c,[[x-5,y-h+8],[x-1,y-h+4]],"#f9d4a0",1.5);
  }
}
function drawStall(c,t){
  for(const x of [-27,26])line(c,[[x,1],[x,-42]],"#664a36",4);
  poly(c,[[-38,-34],[-25,-49],[24,-48],[37,-34]],"#2f6666");
  for(let i=0;i<5;i++)poly(c,[[-36+i*14,-34],[-22+i*14,-34],[-24+i*14,-26+Math.sin(t/800+i)],[-30+i*14,-24],[-36+i*14,-27]],i%2?"#eac187":"#4f8781");
  box(c,-27,-13,54,14,2,"#916144","#644b3c");for(const x of [-21,-5,11])box(c,x,-23,13,10,1,"#d4af7a","#6b5747");
}
// Main renderer draws these before characters, so a courier can stand in front.
function drawTradeStations(c,cam,view,state,t){
  c.save();
  for(const stop of TRADE_STOPS){
    const x=stop.x-cam.x,y=stop.y-cam.y;if(x< -90||x>view.w+90||y< -30||y>view.h+100)continue;
    c.save();c.translate(x,y);c.beginPath();c.ellipse(0,2,36,7,0,0,7);c.fillStyle="rgba(25,34,34,.3)";c.fill();
    ({net:drawNet,hearth:drawHearth,lode:drawLode,stall:drawStall})[stop.id](c,t);
    const near=Math.hypot(state.player.x-stop.x,state.player.y-stop.y)<=108;
    const title=near?stop.name+"  ·  "+tradeInstruction(stop):stop.name;
    c.font="700 12px system-ui, sans-serif";const w=c.measureText(title).width+19;
    box(c,-w/2,-85,w,23,7,INK,stop.color);txt(c,title,0,-69,12,CREAM,700,"center");c.restore();
  }c.restore();
}
function drawLedger(c,view,state){
  const bag=state.provisions||{fish:0,ore:0,meals:0,delivered:0};
  const goal=currentTradeGoal(bag), order=COMMISSIONS[bag.delivered];
  const scale=Math.min(1,(view.w-16)/624,(view.h-16)/390);if(scale<=0)return;
  c.fillStyle="rgba(7,19,28,.58)";c.fillRect(0,0,view.w,view.h);
  c.translate((view.w-624*scale)/2,(view.h-390*scale)/2);c.scale(scale,scale);
  box(c,0,0,624,390,16,"#162e39","#77aca4");box(c,10,10,604,370,11,"#f5e6c7","#c4ad82");
  txt(c,"S A L T S H O R E    /    P O S T A L    G U I L D",28,38,11,"#40645f",800);
  txt(c,"The Shore Ledger",27,72,31,INK,850);txt(c,"B / Esc  ·  close",594,39,12,"#385856",700,"right");
  txt(c,"Optional courier work    |    Story objectives are unchanged",29,93,13,"#40645f");
  box(c,28,110,568,38,6,"#dcd1b1");txt(c,"CARGO",40,134,12,"#48655c",850);
  txt(c,bag.fish+" silverfin    /    "+bag.ore+" ore    /    "+bag.meals+" rations",113,135,16,INK,760);
  const points=TRADE_STOPS.map(p=>[29+p.x/3600*201,164+p.y/2600*148]);
  box(c,28,163,203,151,6,"#d8e3ca","#adbda2");
  poly(c,[[29,280],[60,278],[90,281],[118,273],[166,277],[230,269],[230,312],[29,312]],"#96c4bf");
  line(c,[points[0],points[1],points[3],points[2]],"#a99060",3);txt(c,"N ↑",39,181,11,"#496e66",800);
  TRADE_STOPS.forEach((stop,i)=>{const [x,y]=points[i];c.fillStyle=stop.id===goal.id?"#bb5f37":"#335d60";c.beginPath();c.arc(x,y,10,0,7);c.fill();txt(c,stop.sigil,x,y+4,11,"#fff4d8",800,"center");});
  // Projection matches locations used in this little hand-drawn inset.
  const xp=29+(Math.max(0,Math.min(3600,state.player.x))/3600)*201,yp=164+(Math.max(0,Math.min(2600,state.player.y))/2600)*148;
  c.fillStyle="#fff8da";c.strokeStyle="#283e45";c.lineWidth=2;c.beginPath();c.arc(xp,yp,4,0,7);c.fill();c.stroke();
  txt(c,"○ You     ● Next work station",30,334,12,"#47655d");
  txt(c,"CONSIGNMENT  "+Math.min(3,bag.delivered+1)+" / 3",252,178,12,"#60766c",850);
  txt(c,order?order.name:"All orders delivered",251,207,23,INK,800,"left",334);
  txt(c,order?(order.who+"   /   "+order.coins+" coin reward"):"The Packet Exchange buys spare rations.",252,231,14,"#40655f",680);
  const details=order?(order.meals+" smoked ration"+(order.meals>1?"s":"")+(order.ore?" + "+order.ore+" ore":"")):"Complete · "+bag.delivered+" seals";
  txt(c,details,252,258,16,INK,700);
  txt(c,goal.line,252,283,14,"#754a2e",740,"left",336);
  txt(c,bag.delivered>=2?"Fitted tools: double harvest":"Two seals unlock double harvest.",252,306,13,"#4f6862");
  txt(c,"N  Net    H  Hearth    O  Ochre seam    P  Packet Exchange",30,356,13,INK,700);
  txt(c,"F works on foot   ·   R eats a ration for health and stamina",30,374,12,"#4f6862");
}
function drawTradeHud(c,view,state,s){
  if(state.showMap||state.showQuests)return;c.save();
  if(s.ledger){drawLedger(c,view,state);c.restore();return;}
  const dial=tradeDial(s);
  if(dial){
    const w=Math.min(342,view.w-28),x=(view.w-w)/2,y=Math.max(28,view.h*.62-54);
    box(c,x,y,w,88,10,INK,TEAL);txt(c,s.round.id==="net"?"REEL THE BELL NET":"CHIP THE OCHRE SEAM",x+14,y+23,14,CREAM,850);
    const left=x+14,width=w-28;box(c,left,y+35,width,14,5,"#526567");
    box(c,left+width*dial.range[0],y+35,width*(dial.range[1]-dial.range[0]),14,3,GOLD);
    line(c,[[left+dial.pos*width,y+30],[left+dial.pos*width,y+54]],"#fff9df",3);
    txt(c,"Tap F when the needle crosses the amber band.",x+14,y+74,13,TEAL,650,"left",w-28);
  }else if(s.notice && s.clock<s.until){
    const w=Math.min(595,view.w-28),x=(view.w-w)/2,y=Math.max(20,view.h-179);
    box(c,x,y,w,32,8,INK,TEAL);txt(c,s.notice,x+w/2,y+21,14,CREAM,690,"center",w-20);
  }
  if(view.w>=1050){
    const x=view.w-191;box(c,x,view.h-55,173,31,8,INK,"#5c8d85");
    txt(c,"B  Shore ledger    R  Eat",x+12,view.h-34,13,TEAL,720);
  }else if(nearestTradeStop(state.player)){
    txt(c,"B · Shore ledger",view.w-16,view.h-65,13,GOLD,800,"right");
  }c.restore();
}
return {drawTradeStations, drawTradeHud};
})();
modules["src/east-art.js"] = (()=>{
// Original vector artwork for Eastreach. Drawn directly at each camera scale.
const { EAST_ROADS, TIDECUT, LOCK_SPAN, EAST_SITES, relayPrompt } = modules["src/eastreach.js"];

function polygon(c,pts,col) {
  c.fillStyle=col; c.beginPath(); pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();
}
function path(c,pts,col,w) {
  c.lineCap="round";c.lineJoin="round";c.strokeStyle=col;c.lineWidth=w;c.beginPath();
  pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
}
function ellipse(c,x,y,rx,ry,col) {
  c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
}
function chartWater(c){
  polygon(c,[...TIDECUT.map(([x,y,r])=>[x-r,y]),...TIDECUT.slice().reverse().map(([x,y,r])=>[x+r,y])],"#3b91a4");
}
const TERRACES=[
 [[3580,220],[3800,250],[3990,210],[4190,260],[4450,200],[4700,110],[5040,90]],
 [[3590,380],[3800,420],[3960,380],[4170,430],[4430,385],[4640,280],[5040,300]],
 [[3600,550],[3770,590],[3950,530],[4130,590],[4380,540],[4670,470],[5040,480]]
];
function drawEastGround(c,cam,view,t){
  if(cam.x+view.w<3480)return;
  c.save();c.translate(-cam.x,-cam.y);
  // Raised edges of three generations of cut chalk terraces, not random noise.
  for(const pts of TERRACES){
    path(c,pts,"#779788",24);path(c,pts,"#cdd3bd",15);
    path(c,pts.map(([x,y])=>[x,y-5]),"#e1e1cb",3);
  }
  chartWater(c);
  for(const side of [-1,1]){
    path(c,TIDECUT.map(([x,y,r])=>[x+r*side,y]),"#e4d6ad",6);
    path(c,TIDECUT.map(([x,y,r])=>[x+(r-6)*side,y]),"#99d4c9",2);
  }
  for(let i=1;i<TIDECUT.length-1;i++){
    const [x,y,r]=TIDECUT[i];const d=Math.sin(t/1200+i)*.18*r;
    path(c,[[x-r*.45+d,y+5],[x+d,y+7],[x+r*.3+d,y+4]],"#a7d8d2",2);
  }
  // Old vineyard rows make the cultivated land readable even in transit.
  for (const [ox,oy,flip] of [[4300,861,1],[4780,1240,-1],[3870,1160,-1]]) {
    for(let row=0;row<7;row++){
      const yy=oy+row*13;
      path(c,[[ox,yy],[ox+108,yy-14*flip]],"#a1845e",6);
      for(let k=0;k<6;k++)ellipse(c,ox+6+k*18,yy-1-k*2*flip,5,3,row%2?"#819367":"#648879");
    }
  }
  c.restore();
}
function drawEastBridge(c,cam){
  const {x,y,w,h}=LOCK_SPAN;c.save();c.translate(x-cam.x,y-cam.y);
  c.fillStyle="#775a48";c.fillRect(-w/2,-h/2,w,h);
  for(let i=-w/2+3;i<w/2;i+=9){c.fillStyle=i%2?"#b49870":"#c9af85";c.fillRect(i,-h/2+4,8,h-8);}
  for(const yy of [-h/2,h/2]){path(c,[[-w/2,yy],[w/2,yy]],"#604d42",4);
    for(let j=-72;j<78;j+=24)c.fillRect(j,yy-5,4,9);}
  c.restore();
}
function drawEastChart(c,x,y,sx,sy) {
  c.save();c.translate(x,y);c.scale(sx,sy);chartWater(c);
  for(const road of EAST_ROADS)path(c,road,"#f4d89b",Math.max(5,1.4/sx));
  c.restore();
}
function waterworks(c,t,log){
  ellipse(c,7,22,105,19,"#54685c");
  // Masonry aqueduct bays and wash from the turn-wheel.
  polygon(c,[[-112,-36],[-95,-46],[-50,-36],[-47,15],[-112,18]],"#97aea0");
  c.fillStyle="#c9d0b3";c.fillRect(-109,-37,70,7);
  for(let i=0;i<4;i++){c.fillStyle="#607c72";c.fillRect(-102+i*14,-15,9,27);}
  polygon(c,[[-42,-52],[3,-75],[41,-52],[41,4],[-42,8]],"#bcad87");
  polygon(c,[[-54,-50],[1,-92],[51,-53],[42,-45],[1,-74],[-44,-43]],"#406563");
  c.fillStyle="#705744";c.fillRect(-23,-42,19,48);
  path(c,[[37,-16],[87,-20],[96,8]],"#594d43",5);
  const angle=t/1500;c.save();c.translate(50,-10);c.rotate(angle);
  for(let i=0;i<10;i++){c.rotate(Math.PI/5);
    path(c,[[0,0],[0,-34]],"#654d40",4);c.fillStyle="#dbab72";c.fillRect(-9,-38,19,7);}
  c.strokeStyle="#845e40";c.lineWidth=5;c.beginPath();c.arc(0,0,31,0,7);c.stroke();
  ellipse(c,0,0,6,6,"#d4a94b");c.restore();
  c.fillStyle="#ece3c0";c.fillRect(-74,-64,9,60);
  for(let i=0;i<7;i++){c.fillStyle=i%2?"#494e41":"#b75f4c";c.fillRect(-74,-60+i*8,7,3);}
  if(log.tide)polygon(c,[[-73,-64],[-58,-68],[-72,-73]],"#ffca5b");
}
function villageKiln(c,t,log){
  ellipse(c,4,22,102,22,"#866e55");
  for(const [xx,yy,hh] of [[-32,-55,42],[18,-60,57]]){
    polygon(c,[[xx-10,yy],[xx-6,yy-hh],[xx+9,yy-hh],[xx+13,yy]],"#8a503c");
    c.fillStyle="#c98657";c.fillRect(xx-8,yy-hh,21,7);
  }
  polygon(c,[[-76,11],[-76,-16],[-61,-51],[-29,-71],[6,-73],[42,-63],[66,-37],[76,-5],[69,15]],"#b96347");
  for(let row=0;row<4;row++)for(let k=0;k<5;k++){
    const xx=-49+k*21+(row%2)*8,yy=-45+row*13;
    if(Math.abs(xx)>46&&row<1)continue;path(c,[[xx,yy],[xx+10,yy-1]],"#df9467",2);
  }
  ellipse(c,3,-4,28,27,"#613c3a");c.fillStyle="#60413e";c.fillRect(-25,-5,56,19);
  ellipse(c,3,1,20,15,"#f09351");ellipse(c,3,3,13+Math.sin(t/300)*2,9,"#ffcf68");
  path(c,[[57,16],[90,16]],"#624c43",5);
  if(!log.lens){polygon(c,[[75,-2],[84,7],[75,15],[66,7]],"#90e8de");path(c,[[75,0],[79,6]],"#e9fff0",2);}
}
function capeSignal(c,t,log){
  ellipse(c,3,23,109,22,"#7e8166");
  polygon(c,[[-49,12],[-34,-10],[37,-9],[56,13],[40,24],[-38,24]],"#aaa386");
  path(c,[[-28,10],[-4,-136],[26,10]],"#625748",8);path(c,[[-4,-143],[-4,10]],"#514e42",7);
  for(let i=0;i<9;i++){const y=-108+i*13;path(c,[[-12,y],[2,y]],"#d4bb8b",2);}
  path(c,[[-66,-99],[61,-99]],"#6b5944",6);
  for(const [x,n] of [[-46,0],[-22,1],[24,2],[45,3]]){
    const top=log.lit?-99:-38-(n%2)*9;
    path(c,[[x,-98],[x,9]],"#a79c78",1.6);
    const wind=2*Math.sin(t/500+n);
    polygon(c,[[x,top],[x+12,top+wind],[x+11,top+15+wind],[x,top+19]],log.lit?["#ffd064","#c95744","#ffe1a0","#ef9c4d"][n]:"#8c9c83");
  }
  c.fillStyle="#665243";c.fillRect(-11,-151,15,14);c.fillStyle=log.lit?"#ffe08b":"#98b7ac";c.fillRect(-8,-149,9,9);
  if(log.lit){c.strokeStyle="#ffe4a1";c.lineWidth=2;c.beginPath();c.arc(-3,-145,10+(1+Math.sin(t/560))*4,0,7);c.stroke();}
}
function drawEastSite(c,lm,t,state) {
  const log=state.eastRelay||{};
  if(lm.kind==="gaugewheel")waterworks(c,t,log);
  if(lm.kind==="glassward")villageKiln(c,t,log);
  if(lm.kind==="semaphore")capeSignal(c,t,log);
  if(!EAST_SITES.some(s=>s.id===lm.id)||Math.hypot(lm.x-state.player.x,lm.y-state.player.y)>110)return;
  if(state.player.inVehicle||state.player.inBoat)return;
  const hint=relayPrompt(lm.id,log);c.font="bold 14px system-ui";c.textAlign="center";
  const w=c.measureText(hint).width+22;c.fillStyle="#254a46";c.fillRect(-w/2,36,w,25);
  c.fillStyle="#fff1bd";c.fillText(hint,0,53);
}
// Plan full-map label boxes against the actual font and chart size. A new
// eastern coast should not crowd out Crystal Hollow's name or hide an icon.
function chartLabels(c, sites, x, y, w, h, world, writeLabel) {
  const fs=w<700?11:w<1000?13:15,sx=w/world.w,sy=h/world.h,boxes=[],placed=[];
  const overlap=(a,b)=>Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t));
  for(const site of sites){
    const text=site.icon+" "+site.name,px=x+site.x*sx,py=y+site.y*sy;
    c.font="700 "+fs+"px system-ui, sans-serif";
    const radius=Math.min(w/2-4,c.measureText(text).width/2+9);
    let best=null,min=Infinity;
    for(const off of [-17,fs+19,-48,fs+48,-78,fs+78]){
      for(const shift of [0,-36,36,-72,72]){
        const cx=Math.max(x+radius+3,Math.min(x+w-radius-3,px+shift));
        const by=Math.max(y+fs+16,Math.min(y+h-9,py+off));
        const b={l:cx-radius-1,r:cx+radius+1,t:by-fs-6,b:by+7};
        const collisions=boxes.reduce((n,stored)=>n+overlap(b,stored),0);
        const score=collisions*100+Math.abs(cx-px)+Math.abs(by-py+17)*0.8;
        if(score<min){min=score;best={cx,by,b};}
      }
    }
    boxes.push(best.b);placed.push({text,px,py,...best});
  }
  c.save();for(const a of placed){
    if(Math.abs(a.cx-a.px)>14 || Math.abs(a.by-a.py+17)>9)
      path(c,[[a.px,a.py],[a.cx,a.by-fs/2]],"rgba(39,66,63,.68)",1);
  }
  for(const a of placed)writeLabel(c,a.text,a.cx,a.by,"#ffffff",fs,true);
  c.restore();
}
return {drawEastGround, drawEastBridge, drawEastChart, drawEastSite, chartLabels};
})();
modules["src/render.js"] = (()=>{
// Tideglass Reach — canvas renderer. Everything is drawn with paths and
// gradients at run time: no images, no fonts to load, no network requests.
const { WORLD, BIOMES, LAKES, SEA, ROAD, ROAD_NORTH, ROAD_WEST, LANDMARKS, HOUSES, TREES, ROCKS, FLOWERS, GRASS, biomeAt } = modules["src/world.js"];

const { paintGround, paintWater, paintSettlement, paintAir, paintConifer, paintStones, paintRoadMarks } = modules["src/atmosphere.js"];
const { paintFoe, paintCombat } = modules["src/combat-art.js"];
const { drawTradeStations } = modules["src/trade-render.js"];
const { EAST_ROADS } = modules["src/eastreach.js"];
const { drawEastGround, drawEastBridge, drawEastChart, drawEastSite } = modules["src/east-art.js"];

function drawWorld(ctx, cam, view, state, t) {
  drawGround(ctx, cam, view);
  paintGround(ctx, cam, view, t);
  drawWater(ctx, cam, view, t);
  paintWater(ctx, cam, view, t, state.dayPhase);
  drawEastGround(ctx,cam,view,t);
  if(cam.x+view.w>2880) for(const road of EAST_ROADS) drawRoad(ctx,cam,road,19);
  drawRoad(ctx, cam, ROAD, 34);
  drawRoad(ctx, cam, ROAD_NORTH, 26);
  drawRoad(ctx, cam, ROAD_WEST, 26);
  for (const [road, width] of [[ROAD, 34], [ROAD_NORTH, 26], [ROAD_WEST, 26]]) paintRoadMarks(ctx, cam, view, road, width);
  drawScatter(ctx, cam, view, t);
  paintSettlement(ctx, cam, view, t);
  if(cam.x+view.w>4000) drawEastBridge(ctx,cam);
  for (const lm of LANDMARKS) drawLandmark(ctx, lm, cam, t, state);
  paintAir(ctx, cam, view, state, t);
  drawTradeStations(ctx, cam, view, state, t);
  for (const s of state.shards) if (!s.taken) drawShard(ctx, s.x - cam.x, s.y - cam.y, t);
  for (const e of state.enemies) paintFoe(ctx, e, cam, t);
  for (const n of state.npcs) drawPerson(ctx, n.x - cam.x, n.y - cam.y, n.color, n.name, t, false);
  drawVehicle(ctx, state.cart, cam, t);
  drawBoat(ctx, state.boat, cam, t);
  if (!state.player.inVehicle && !state.player.inBoat) {
    drawPerson(ctx, state.player.x - cam.x, state.player.y - cam.y, "#e4572e", "You · Courier", t, true, state.player.facing);
  }
  paintCombat(ctx, cam, state, t);
  drawRouteToObjective(ctx, cam, state, t);
  drawVignette(ctx, view);
}

function onScreen(x, y, cam, view, pad = 120) {
  return x > cam.x - pad && x < cam.x + view.w + pad && y > cam.y - pad && y < cam.y + view.h + pad;
}

function drawGround(ctx, cam, view) {
  ctx.fillStyle = "#79b657";
  ctx.fillRect(0, 0, view.w, view.h);
  for (const b of BIOMES) {
    const x = b.x - cam.x, y = b.y - cam.y;
    if (x + b.w < 0 || y + b.h < 0 || x > view.w || y > view.h) continue;
    const g = ctx.createLinearGradient(x, y, x, y + b.h);
    g.addColorStop(0, b.ground); g.addColorStop(1, b.accent);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y, b.w, b.h, 90);
    ctx.fill();
  }
  // soft meadow mottling so large fields never look flat
  ctx.globalAlpha = 0.10;
  for (let i = 0; i < GRASS.length; i += 6) {
    const [x, y, r] = GRASS[i];
    if (!onScreen(x, y, cam, view, 160)) continue;
    ctx.fillStyle = i % 12 ? "#ffffff" : "#1d4d2b";
    ctx.beginPath();
    ctx.ellipse(x - cam.x, y - cam.y, 60 + r * 90, 26 + r * 40, r * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWater(ctx, cam, view, t) {
  const seaY = SEA.y - cam.y;
  const g = ctx.createLinearGradient(0, seaY, 0, seaY + 420);
  g.addColorStop(0, "#3fa7c4"); g.addColorStop(0.5, "#22779e"); g.addColorStop(1, "#14506e");
  ctx.fillStyle = g;
  if (seaY < view.h) ctx.fillRect(0, Math.max(0, seaY), view.w, view.h - Math.max(0, seaY) + 4);
  ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= view.w; x += 24) {
    const y = seaY + Math.sin((x + cam.x) / 90 + t / 600) * 5;
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  for (const l of LAKES) {
    if (!onScreen(l.x, l.y, cam, view, 520)) continue;
    const x = l.x - cam.x, y = l.y - cam.y;
    const lg = ctx.createRadialGradient(x, y, 20, x, y, l.rx);
    lg.addColorStop(0, "#7fd4e8"); lg.addColorStop(0.75, "#3d9dc4"); lg.addColorStop(1, "#2a7ba3");
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.ellipse(x, y, l.rx, l.ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 2.5;
    for (let i = 0; i < 5; i++) {
      const a = t / 1400 + i * 1.27;
      ctx.beginPath();
      ctx.ellipse(x, y, l.rx * (0.35 + i * 0.13), l.ry * (0.35 + i * 0.13), 0, a, a + 1.4);
      ctx.stroke();
    }
    label(ctx, l.name, x, y - l.ry - 14, "#eaf7ff", 15);
  }
}

function drawRoad(ctx, cam, pts, width) {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const [w, style] of [[width + 10, "rgba(120,86,50,.55)"], [width, "#d9b77c"], [1.2, "rgba(245,218,175,.38)"]]) {
    ctx.strokeStyle = style; ctx.lineWidth = w;
    ctx.beginPath();
    pts.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x - cam.x, y - cam.y) : ctx.lineTo(x - cam.x, y - cam.y));
    ctx.stroke();
  }
  // lantern posts along the road — the route reads at a glance in screenshots
  ctx.fillStyle = "#5a4230";
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const steps = Math.floor(Math.hypot(x2 - x1, y2 - y1) / 190);
    for (let s = 1; s <= steps; s++) {
      const x = x1 + (x2 - x1) * s / (steps + 1) - cam.x;
      const y = y1 + (y2 - y1) * s / (steps + 1) - cam.y - 26;
      ctx.fillRect(x - 2, y, 4, 26);
      const glow = ctx.createRadialGradient(x, y - 4, 1, x, y - 4, 20);
      glow.addColorStop(0, "rgba(255,214,120,.95)"); glow.addColorStop(1, "rgba(255,214,120,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y - 4, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#5a4230";
    }
  }
}

function drawScatter(ctx, cam, view, t) {
  for (const [x, y, r] of FLOWERS) {
    if (!onScreen(x, y, cam, view, 30)) continue;
    ctx.fillStyle = ["#ffd166", "#ef6f9c", "#ffffff", "#b388ff"][Math.floor(r * 4)];
    ctx.beginPath(); ctx.arc(x - cam.x, y - cam.y, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  for (const [x, y, r] of ROCKS) {
    if (!onScreen(x, y, cam, view, 60)) continue;
    const s = 10 + r * 22;
    paintStones(ctx, x - cam.x, y - cam.y, s, r);
  }
  const sorted = TREES.filter(([x, y]) => onScreen(x, y, cam, view, 90)).sort((a, b) => a[1] - b[1]);
  for (const [x, y, r] of sorted) drawTree(ctx, x - cam.x, y - cam.y, r, biomeAt(x, y).id, t);
}

function drawTree(ctx, x, y, r, biome, t) {
  paintConifer(ctx, x, y, r, biome, t);
}

function drawHouse(ctx, x, y, roof) {
  ctx.fillStyle = "rgba(0,0,0,.20)";
  ctx.beginPath(); ctx.ellipse(x + 6, y + 30, 52, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f3e5cf"; ctx.fillRect(x - 42, y - 8, 84, 44);
  ctx.fillStyle = "#e2cfae"; ctx.fillRect(x - 42, y + 24, 84, 12);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(x - 54, y - 6); ctx.lineTo(x, y - 52); ctx.lineTo(x + 54, y - 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.25)";
  ctx.beginPath(); ctx.moveTo(x, y - 52); ctx.lineTo(x + 54, y - 6); ctx.lineTo(x + 8, y - 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#6b4a2f"; ctx.fillRect(x - 9, y + 8, 18, 28);
  ctx.fillStyle = "#ffd98a";
  ctx.fillRect(x - 32, y + 6, 14, 14); ctx.fillRect(x + 18, y + 6, 14, 14);
  ctx.strokeStyle = "#6b4a2f"; ctx.lineWidth = 2;
  ctx.strokeRect(x - 32, y + 6, 14, 14); ctx.strokeRect(x + 18, y + 6, 14, 14);
}

function drawLandmark(ctx, lm, cam, t, state) {
  const x = lm.x - cam.x, y = lm.y - cam.y;
  if (x < -260 || y < -320 || x > 1600 || y > 1200) return;
  ctx.save(); ctx.translate(x, y);
  if (lm.kind === "lighthouse") drawLighthouse(ctx, t, state.lit);
  else if (lm.kind === "windmill") drawWindmill(ctx, t);
  else if (lm.kind === "ruins") drawRuins(ctx, t);
  else if (lm.kind === "shrine") drawShrine(ctx, t);
  else if (lm.kind === "cave") drawCave(ctx, t);
  else if (lm.kind === "bridge") drawBridge(ctx);
  else if (lm.kind === "tower") drawTower(ctx, t);
  else if (lm.kind === "harbor") drawHarbor(ctx, t);
  else if (lm.kind === "market") drawMarket(ctx, t);
  else if (lm.kind === "village") drawWell(ctx, t);
  else drawEastSite(ctx,lm,t,state);
  ctx.restore();
  label(ctx, `${lm.icon} ${lm.name}`, x, y - (lm.id==="semaphore"?166:lm.id==="glassward"?129:lm.kind==="village"?148:96), "#ffffff", 17, true);
}

function drawLighthouse(ctx, t, lit) {
  if (lit) {
    const a = Math.sin(t / 1600) * 0.7;
    const g = ctx.createRadialGradient(0, -150, 6, 0, -150, 340);
    g.addColorStop(0, "rgba(255,240,170,.85)"); g.addColorStop(1, "rgba(255,240,170,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, -150);
    ctx.arc(0, -150, 340, Math.PI + a - 0.16, Math.PI + a + 0.16); ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? "#e4572e" : "#f7f3e8";
    const w = 46 - i * 5;
    ctx.fillRect(-w / 2, -i * 30 - 30, w, 30);
  }
  ctx.fillStyle = "#33415c"; ctx.fillRect(-17, -178, 34, 30);
  ctx.fillStyle = lit ? "#ffe98a" : "#7d8aa0";
  ctx.beginPath(); ctx.arc(0, -163, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e4572e";
  ctx.beginPath(); ctx.moveTo(-24, -178); ctx.lineTo(0, -206); ctx.lineTo(24, -178); ctx.closePath(); ctx.fill();
}

function drawWindmill(ctx, t) {
  ctx.fillStyle = "#efe3cc";
  ctx.beginPath(); ctx.moveTo(-30, 30); ctx.lineTo(-16, -90); ctx.lineTo(16, -90); ctx.lineTo(30, 30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#b8543f";
  ctx.beginPath(); ctx.moveTo(-22, -88); ctx.lineTo(0, -122); ctx.lineTo(22, -88); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.translate(0, -78); ctx.rotate(t / 2400);
  ctx.fillStyle = "#f7f3e8"; ctx.strokeStyle = "#8a6a45"; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.save(); ctx.rotate(i * Math.PI / 2);
    ctx.beginPath(); ctx.rect(6, -11, 74, 22); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = "#6b4a2f"; ctx.fillRect(-9, 2, 18, 28);
}

function drawRuins(ctx, t) {
  ctx.fillStyle = "#aab4c0";
  for (const dx of [-86, -44, 44, 86]) {
    ctx.fillRect(dx - 11, -96 + Math.abs(dx) / 4, 22, 110 - Math.abs(dx) / 4);
    ctx.fillRect(dx - 16, -104 + Math.abs(dx) / 4, 32, 12);
  }
  ctx.fillRect(-104, -118, 208, 18);
  ctx.fillStyle = "#8d99ae"; ctx.fillRect(-30, -46, 60, 62);
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(0, -64, 13 + Math.sin(t / 500) * 2, 0, Math.PI * 2); ctx.fill();
  label(ctx, "Warden plinth", 0, 44, "#ffe9b0", 15);
}

function drawShrine(ctx, t) {
  ctx.fillStyle = "#cfe0ee"; ctx.fillRect(-70, 8, 140, 22);
  ctx.fillStyle = "#9fc2d8"; ctx.fillRect(-52, -14, 104, 24);
  ctx.fillStyle = "#7a4a35";
  ctx.fillRect(-58, -92, 12, 84); ctx.fillRect(46, -92, 12, 84); ctx.fillRect(-72, -106, 144, 15);
  ctx.fillStyle = "#ffd166";
  for (const dx of [-34, 0, 34]) {
    ctx.beginPath(); ctx.arc(dx, -66 + Math.sin(t / 700 + dx) * 3, 10, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCave(ctx, t) {
  ctx.fillStyle = "#6e5a4e";
  ctx.beginPath(); ctx.ellipse(0, -6, 108, 74, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#241a2e";
  ctx.beginPath(); ctx.ellipse(0, 0, 58, 58, 0, Math.PI, 0); ctx.fill();
  for (let i = 0; i < 7; i++) {
    const dx = -72 + i * 24, h = 34 + (i % 3) * 22;
    ctx.fillStyle = i % 2 ? "#7fd4e8" : "#b388ff";
    ctx.globalAlpha = 0.75 + Math.sin(t / 600 + i) * 0.25;
    ctx.beginPath();
    ctx.moveTo(dx - 10, 16); ctx.lineTo(dx, 16 - h); ctx.lineTo(dx + 10, 16); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBridge(ctx) {
  ctx.fillStyle = "#8a6a45";
  for (let i = -8; i <= 8; i++) ctx.fillRect(i * 26 - 11, -14 - Math.cos(i / 8 * Math.PI / 2) * 16, 22, 30);
  ctx.strokeStyle = "#6b4a2f"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-220, -34); ctx.quadraticCurveTo(0, -74, 220, -34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-220, 22); ctx.quadraticCurveTo(0, -14, 220, 22); ctx.stroke();
}

function drawTower(ctx, t) {
  ctx.fillStyle = "#9aa7b8"; ctx.fillRect(-28, -120, 56, 150);
  ctx.fillStyle = "#7d8aa0";
  for (let i = 0; i < 5; i++) ctx.fillRect(-28, -120 + i * 30, 56, 4);
  ctx.fillStyle = "#b8543f";
  ctx.beginPath(); ctx.moveTo(-42, -118); ctx.lineTo(0, -166); ctx.lineTo(42, -118); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(Math.sin(t / 800) * 8, -96, 15, 0, Math.PI * 2); ctx.fill();
}

function drawHarbor(ctx, t) {
  ctx.fillStyle = "#8a6a45"; ctx.fillRect(-150, 26, 320, 20);
  for (let i = 0; i < 7; i++) ctx.fillRect(-140 + i * 48, 26, 8, 44);
  for (const dx of [-90, 30, 130]) {
    const bob = Math.sin(t / 700 + dx) * 4;
    ctx.fillStyle = "#7a4a35";
    ctx.beginPath(); ctx.moveTo(dx - 42, 66 + bob); ctx.lineTo(dx + 42, 66 + bob); ctx.lineTo(dx + 26, 88 + bob); ctx.lineTo(dx - 26, 88 + bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#5a4230"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(dx, 66 + bob); ctx.lineTo(dx, 6 + bob); ctx.stroke();
    ctx.fillStyle = "#f7f3e8";
    ctx.beginPath(); ctx.moveTo(dx, 10 + bob); ctx.lineTo(dx, 58 + bob); ctx.lineTo(dx + 34, 58 + bob); ctx.closePath(); ctx.fill();
  }
}

function drawMarket(ctx, t) {
  const colors = ["#e4572e", "#f2a541", "#2e8b8b", "#a03e5c"];
  colors.forEach((c, i) => {
    const dx = -110 + i * 72;
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(dx - 38, 26); ctx.lineTo(dx, -44); ctx.lineTo(dx + 38, 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.35)";
    ctx.beginPath(); ctx.moveTo(dx, -44); ctx.lineTo(dx + 38, 26); ctx.lineTo(dx + 8, 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd98a"; ctx.fillRect(dx - 16, 12, 32, 14);
  });
}

function drawWell(ctx, t) {
  ctx.fillStyle = "#9aa7b8";
  ctx.beginPath(); ctx.ellipse(0, 12, 42, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3d9dc4";
  ctx.beginPath(); ctx.ellipse(0, 8, 32, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#6b4a2f"; ctx.fillRect(-38, -52, 7, 58); ctx.fillRect(31, -52, 7, 58);
  ctx.fillStyle = "#b8543f";
  ctx.beginPath(); ctx.moveTo(-50, -50); ctx.lineTo(0, -82); ctx.lineTo(50, -50); ctx.closePath(); ctx.fill();
}

function drawShard(ctx, x, y, t) {
  const bob = Math.sin(t / 450 + x) * 5;
  const g = ctx.createRadialGradient(x, y + bob, 2, x, y + bob, 34);
  g.addColorStop(0, "rgba(127,212,232,.9)"); g.addColorStop(1, "rgba(127,212,232,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y + bob, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#aee9f7";
  ctx.beginPath();
  ctx.moveTo(x, y - 20 + bob); ctx.lineTo(x + 11, y + bob); ctx.lineTo(x, y + 20 + bob); ctx.lineTo(x - 11, y + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.moveTo(x, y - 20 + bob); ctx.lineTo(x + 11, y + bob); ctx.lineTo(x, y + bob); ctx.closePath(); ctx.fill();
}

function drawPerson(ctx, x, y, color, name, t, isPlayer, facing = 1) {
  const bob = Math.abs(Math.sin(t / 180 + x / 40)) * 3;
  ctx.fillStyle = "rgba(0,0,0,.25)";
  ctx.beginPath(); ctx.ellipse(x, y + 20, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#33415c";
  ctx.fillRect(x - 10, y + 4 - bob, 8, 16); ctx.fillRect(x + 3, y + 4 - bob, 8, 16);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x - 14, y - 22 - bob, 28, 30, 9); ctx.fill();
  ctx.fillStyle = "#f2c79b";
  ctx.beginPath(); ctx.arc(x, y - 34 - bob, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = isPlayer ? "#e4572e" : "#5a4230";
  ctx.beginPath(); ctx.arc(x, y - 40 - bob, 13, Math.PI, 0); ctx.fill();
  ctx.fillRect(x - 16, y - 42 - bob, 32, 5);
  if (isPlayer) {
    ctx.fillStyle = "#ffd166"; ctx.fillRect(x + facing * 14 - 3, y - 12 - bob, 7, 12);
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y - 8, 30 + Math.sin(t / 400) * 3, 0, Math.PI * 2); ctx.stroke();
  }
  if (name) label(ctx, name, x, y - 58 - bob, isPlayer ? "#ffe9b0" : "#ffffff", 14, isPlayer);
}

function drawVehicle(ctx, cart, cam, t) {
  const x = cart.x - cam.x, y = cart.y - cam.y;
  ctx.save(); ctx.translate(x, y); ctx.rotate(cart.angle);
  ctx.fillStyle = "rgba(0,0,0,.25)";
  ctx.beginPath(); ctx.ellipse(4, 20, 52, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#a03e5c"; ctx.beginPath(); ctx.roundRect(-46, -20, 92, 40, 12); ctx.fill();
  ctx.fillStyle = "#c9557c"; ctx.beginPath(); ctx.roundRect(-46, -20, 92, 16, 8); ctx.fill();
  ctx.fillStyle = "#33415c";
  for (const [dx, dy] of [[-30, -22], [30, -22], [-30, 22], [30, 22]]) {
    ctx.beginPath(); ctx.arc(dx, dy, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(dx, dy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#33415c";
  }
  ctx.strokeStyle = "#5a4230"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-6, -86); ctx.stroke();
  ctx.fillStyle = "#f7f3e8";
  ctx.beginPath(); ctx.moveTo(-6, -86); ctx.lineTo(-6, -16); ctx.lineTo(44, -16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e4572e";
  ctx.beginPath(); ctx.moveTo(-6, -86); ctx.lineTo(22, -52); ctx.lineTo(-6, -52); ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, "Sail-cart · E to drive", x, y - 104, "#ffe9b0", 15, true);
}

function drawBoat(ctx, boat, cam, t) {
  const x = boat.x - cam.x, y = boat.y - cam.y + Math.sin(t / 650) * 3;
  ctx.save(); ctx.translate(x, y); ctx.rotate(boat.angle);
  ctx.fillStyle = "#7a4a35";
  ctx.beginPath(); ctx.moveTo(-58, -18); ctx.lineTo(58, -18); ctx.lineTo(36, 20); ctx.lineTo(-36, 20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#a06a45"; ctx.fillRect(-58, -24, 116, 10);
  ctx.strokeStyle = "#5a4230"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, -96); ctx.stroke();
  ctx.fillStyle = "#f7f3e8";
  ctx.beginPath(); ctx.moveTo(0, -96); ctx.lineTo(0, -26); ctx.lineTo(48, -26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#3fa7c4";
  ctx.beginPath(); ctx.moveTo(0, -96); ctx.lineTo(26, -62); ctx.lineTo(0, -62); ctx.closePath(); ctx.fill();
  ctx.restore();
  label(ctx, "Ferry skiff · E to sail", x, y - 116, "#dff4ff", 15, true);
}

function drawRouteToObjective(ctx, cam, state, t) {
  const target = state.objective;
  if (!target) return;
  const px = state.player.x - cam.x, py = state.player.y - cam.y;
  const tx = target.x - cam.x, ty = target.y - cam.y;
  ctx.save();
  ctx.strokeStyle = "rgba(255,209,102,.95)"; ctx.lineWidth = 5;
  ctx.setLineDash([16, 14]); ctx.lineDashOffset = -t / 40;
  ctx.beginPath(); ctx.moveTo(px, py - 10);
  ctx.quadraticCurveTo((px + tx) / 2, Math.min(py, ty) - 90, tx, ty - 30);
  ctx.stroke();
  ctx.setLineDash([]);
  const pulse = 26 + Math.sin(t / 320) * 7;
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(tx, ty - 30, pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.moveTo(tx, ty - 86); ctx.lineTo(tx + 15, ty - 58); ctx.lineTo(tx - 15, ty - 58);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawVignette(ctx, view) {
  const g = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.45, view.w / 2, view.h / 2, view.h * 0.95);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(10,18,38,.28)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
}

function label(ctx, text, x, y, color = "#fff", size = 15, bold = false) {
  ctx.font = `${bold ? "700 " : ""}${size}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = "rgba(16,26,44,.62)";
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - size - 5, w, size + 11, 8); ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawMinimap(ctx, x, y, w, h, state, t) {
  const sx = w / WORLD.w, sy = h / WORLD.h;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.clip();
  ctx.fillStyle = "#79b657"; ctx.fillRect(x, y, w, h);
  for (const b of BIOMES) { ctx.fillStyle = b.ground; ctx.fillRect(x + b.x * sx, y + b.y * sy, b.w * sx, b.h * sy); }
  ctx.fillStyle = "#22779e"; ctx.fillRect(x, y + SEA.y * sy, w, h);
  ctx.fillStyle = "#3d9dc4";
  for (const l of LAKES) { ctx.beginPath(); ctx.ellipse(x + l.x * sx, y + l.y * sy, l.rx * sx, l.ry * sy, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = "#f3d9a0"; ctx.lineWidth = 3; ctx.lineJoin = "round";
  for (const road of [ROAD, ROAD_NORTH, ROAD_WEST]) {
    ctx.beginPath();
    road.forEach(([px, py], i) => i === 0 ? ctx.moveTo(x + px * sx, y + py * sy) : ctx.lineTo(x + px * sx, y + py * sy));
    ctx.stroke();
  }
  drawEastChart(ctx,x,y,sx,sy);
  if (state.objective) {
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -t / 60;
    ctx.beginPath();
    ctx.moveTo(x + state.player.x * sx, y + state.player.y * sy);
    ctx.lineTo(x + state.objective.x * sx, y + state.objective.y * sy);
    ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.font = "13px system-ui, sans-serif"; ctx.textAlign = "center";
  for (const lm of LANDMARKS) ctx.fillText(lm.icon, x + lm.x * sx, y + lm.y * sy + 4);
  ctx.fillStyle = "#e4572e";
  ctx.beginPath(); ctx.arc(x + state.player.x * sx, y + state.player.y * sy, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.stroke();
  label(ctx, "Tideglass Reach · M for map", x + w / 2, y + 22, "#fff", 14, true);
}
return {drawWorld, drawTree, drawHouse, drawShard, drawPerson, label, drawMinimap};
})();
modules["src/main.js"] = (()=>{
// Tideglass Reach — game logic: walk, sprint, drive the sail-cart, sail the
// skiff, talk, fight slimes and the Stone Warden, and relight the lighthouse.
const { WORLD, LANDMARKS, NPCS, QUESTS, SHARDS, SEA, inWater, biomeAt, seededRandom } = modules["src/world.js"];
const { drawWorld, drawMinimap, label } = modules["src/render.js"];

const { roster, newCombat, act, tickCombat, warning } = modules["src/combat.js"];
const { newManifest, newTradeSession, tradeKey, advanceTrade } = modules["src/activities.js"];
const { drawTradeHud } = modules["src/trade-render.js"];
const { EAST_SITES, workRelay } = modules["src/eastreach.js"];
const { chartLabels } = modules["src/east-art.js"];

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shot = params.get("shot") || "";

function makeState() {
  const rnd = seededRandom("reach-enemies");
  const enemies = roster(rnd, inWater);
  return {
    player: { x: 430, y: 2020, vx: 0, vy: 0, hp: 100, maxHp: 100, stamina: 100, coins: 0, facing: 1, inVehicle: false, inBoat: false },
    cart: { x: 2820, y: 1740, angle: -0.4, speed: 0 },
    boat: { x: 620, y: 2340, angle: 0.15, speed: 0 },
    npcs: NPCS.map((n) => ({ ...n, phase: Math.random() * 9 })),
    shards: SHARDS.map((s) => ({ ...s })),
    enemies,
    combat: newCombat(),
    provisions: newManifest(),
    questIndex: 0,
    collected: 0,
    discovered: new Set(["harbor"]),
    eastRelay: {tide:false,lens:false,lit:false},
    lit: false,
    won: false,
    dayPhase: 0.22,
    message: "Mara: “The lighthouse went dark. Follow the Lantern Road to Lanternwick Village.”",
    messageUntil: 0,
    dialogue: null,
    showMap: false,
    showQuests: false,
    objective: LANDMARKS.find((l) => l.id === "village"),
    startedAt: performance.now(),
  };
}

const state = makeState();
const tradeSession = newTradeSession();
const keys = new Set();
let mouse = { x: 0, y: 0, down: false };
let last = performance.now();

function resize() {
  canvas.width = Math.min(innerWidth, 1600);
  canvas.height = Math.min(innerHeight, 1000);
}
addEventListener("resize", resize);
resize();

addEventListener("keydown", (e) => {
  if (!shot && !e.repeat && tradeKey(state, tradeSession, e.key.toLowerCase())) { e.preventDefault(); return; }
  if (!shot && tradeSession.ledger) return;
  keys.add(e.key.toLowerCase());
  if (e.key.toLowerCase() === "m") state.showMap = !state.showMap;
  if (e.key.toLowerCase() === "q") state.showQuests = !state.showQuests;
  if (e.key.toLowerCase() === "e") interact();
  if (!e.repeat && e.key.toLowerCase() === "z") act(state, "dodge");
  if (!e.repeat && e.key.toLowerCase() === "x") act(state, "pulse");
  if (e.key === " ") { attack(); e.preventDefault(); }
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener("mousemove", (e) => { mouse.x = e.offsetX; mouse.y = e.offsetY; });
canvas.addEventListener("mousedown", (e) => { if (tradeSession.ledger) return; mouse.down = true; mouse.x = e.offsetX; mouse.y = e.offsetY; attack(); });
addEventListener("mouseup", () => { mouse.down = false; });

function say(text, seconds = 6) {
  state.message = text;
  state.messageUntil = performance.now() + seconds * 1000;
}

function currentQuest() { return QUESTS[state.questIndex] || null; }

function refreshObjective() {
  const q = currentQuest();
  if (!q) { state.objective = null; return; }
  if (q.collect) {
    const near = state.shards.filter((s) => !s.taken)
      .sort((a, b) => dist(state.player, a) - dist(state.player, b))[0];
    state.objective = near || null;
  } else {
    state.objective = LANDMARKS.find((l) => l.id === q.target) || null;
  }
}

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function completeQuest() {
  const q = currentQuest();
  if (!q) return;
  state.player.coins += q.reward;
  say(`Quest complete: ${q.title}  (+${q.reward} coins)`, 7);
  state.questIndex++;
  const next = currentQuest();
  if (next) setTimeout(() => say(`${next.giver}: “${next.text}”`, 7), 2600);
  else { state.won = true; state.lit = true; }
  refreshObjective();
}

function interact() {
  const p = state.player;
  if (p.inVehicle) { p.inVehicle = false; p.x = state.cart.x + 60; p.y = state.cart.y + 30; say("You hop off the sail-cart."); return; }
  if (p.inBoat) { p.inBoat = false; p.x = state.boat.x; p.y = Math.min(state.boat.y - 70, SEA.y - 30); say("You step ashore."); return; }
  if (dist(p, state.cart) < 110) { p.inVehicle = true; say("Driving the sail-cart — WASD to steer, E to hop off. It flies on roads!"); return; }
  if (dist(p, state.boat) < 150) { p.inBoat = true; say("Sailing the ferry skiff — WASD to steer, E to step ashore."); return; }
  const station = EAST_SITES.find(s=>dist(p,s)<=110);
  if(station){
    const action=workRelay(station.id,state.eastRelay);
    state.player.coins+=action.coins;say(action.text,7);return;
  }
  const npc = state.npcs.find((n) => dist(p, n) < 95);
  if (npc) {
    state.dialogue = { name: npc.name, lines: npc.lines, until: performance.now() + 7000 };
    say(`${npc.name}: “${npc.lines[0]}”`, 7);
    return;
  }
  const lm = LANDMARKS.find((l) => dist(p, l) < 150);
  if (lm) say(`${lm.icon} ${lm.name} — ${lm.blurb}`, 7);
}

function attack() { act(state, "swing"); }

function step(dt, t) {
  const p = state.player;
  state.dayPhase = (state.dayPhase + dt / 240000) % 1;
  let dx = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
  let dy = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0);
  if (mouse.down && !p.inVehicle && !p.inBoat) {
    const cam = camera();
    dx = Math.sign(mouse.x + cam.x - p.x);
    dy = Math.sign(mouse.y + cam.y - p.y);
  }
  const len = Math.hypot(dx, dy) || 1;
  dx /= len; dy /= len;
  if (dx) p.facing = Math.sign(dx);

  if (p.inVehicle) {
    const cart = state.cart;
    cart.speed += ((keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 0.6 : 0)) * dt * 0.55;
    cart.speed *= Math.pow(0.35, dt / 1000);
    cart.angle += ((keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0)) * dt / 620 * Math.sign(cart.speed || 1);
    cart.x = clamp(cart.x + Math.cos(cart.angle) * cart.speed * dt / 16, 60, WORLD.w - 60);
    cart.y = clamp(cart.y + Math.sin(cart.angle) * cart.speed * dt / 16, 60, SEA.y - 40);
    p.x = cart.x; p.y = cart.y;
  } else if (p.inBoat) {
    const boat = state.boat;
    boat.speed += ((keys.has("w") ? 1 : 0) - (keys.has("s") ? 0.6 : 0)) * dt * 0.4;
    boat.speed *= Math.pow(0.4, dt / 1000);
    boat.angle += ((keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0)) * dt / 760;
    boat.x = clamp(boat.x + Math.cos(boat.angle) * boat.speed * dt / 16, 80, WORLD.w - 80);
    boat.y = clamp(boat.y + Math.sin(boat.angle) * boat.speed * dt / 16, SEA.y + 30, WORLD.h - 70);
    p.x = boat.x; p.y = boat.y;
  } else {
    const sprint = keys.has("shift") && p.stamina > 2;
    const speed = (sprint ? 5.6 : 3.4) * (inWater(p.x, p.y) ? 0.45 : 1);
    p.stamina = clamp(p.stamina + (sprint && (dx || dy) ? -dt / 28 : dt / 45), 0, 100);
    p.x = clamp(p.x + dx * speed * dt / 16, 40, WORLD.w - 40);
    p.y = clamp(p.y + dy * speed * dt / 16, 40, WORLD.h - 40);
  }

  for (const n of state.npcs) {
    n.x = n.home[0] + Math.sin(t / 2600 + n.phase) * 46;
    n.y = n.home[1] + Math.cos(t / 3100 + n.phase) * 30;
  }
  tickCombat(state, dt, dx, dy, WORLD);
  for (const s of state.shards) {
    if (!s.taken && dist(p, s) < 52) {
      s.taken = true; state.collected++;
      say(`Tideglass shard collected (${state.collected} / 24). It hums like a struck bell.`, 4);
      const q = currentQuest();
      if (q && q.collect && state.collected >= q.collect) completeQuest();
      refreshObjective();
    }
  }
  for (const lm of LANDMARKS) {
    if (dist(p, lm) < 190 && !state.discovered.has(lm.id)) {
      state.discovered.add(lm.id);
      say(`Discovered: ${lm.icon} ${lm.name} — ${lm.blurb}`, 7);
    }
  }
  const q = currentQuest();
  if (q && q.target && state.objective && dist(p, state.objective) < 175) {
    if (q.id === "q4" && state.enemies.find((e) => e.kind === "warden").hp > 0) {
      say("Stone Warden: leave the marked ground. Space strikes, Z dodges, X releases 3 sparks.", 4);
    } else if (q.id === "q5" && !p.inVehicle) {
      say("Pip: “Drive my sail-cart here, courier — press E beside it in the dunes.”", 5);
    } else {
      if (q.id === "q8") state.lit = true;
      completeQuest();
    }
  }
  p.hp = clamp(p.hp + dt / 2600, 0, p.maxHp);
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function camera() {
  const p = state.player;
  return {
    x: clamp(p.x - canvas.width / 2, 0, Math.max(0, WORLD.w - canvas.width)),
    y: clamp(p.y - canvas.height / 2, 0, Math.max(0, WORLD.h - canvas.height)),
  };
}

function drawHud(t) {
  const p = state.player, q = currentQuest();
  ctx.fillStyle = "rgba(13,24,43,.78)";
  ctx.beginPath(); ctx.roundRect(18, 18, 430, 118, 16); ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,.7)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd166"; ctx.font = "800 25px system-ui, sans-serif";
  ctx.fillText("✦ Tideglass Reach", 38, 52);
  ctx.fillStyle = "#eaf2ff"; ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillText(`${biomeAt(p.x, p.y).name} · ${state.discovered.size}/${LANDMARKS.length} landmarks`, 38, 78);
  bar(38, 90, 180, 13, p.hp / p.maxHp, "#7ee08a", `HP ${Math.round(p.hp)}`);
  bar(232, 90, 180, 13, p.stamina / 100, "#7fd4e8", "Stamina");
  ctx.fillStyle = "#ffe9b0"; ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillText(`◆ ${state.collected}/24 shards    ● ${p.coins} coins`, 38, 126);

  if (q) {
    const d = state.objective ? Math.round(dist(p, state.objective) / 10) : 0;
    ctx.fillStyle = "rgba(13,24,43,.78)";
    ctx.beginPath(); ctx.roundRect(18, 150, 430, 108, 16); ctx.fill();
    ctx.strokeStyle = "rgba(127,212,232,.65)"; ctx.stroke();
    ctx.fillStyle = "#7fd4e8"; ctx.font = "800 15px system-ui, sans-serif";
    ctx.fillText(`QUEST ${state.questIndex + 1}/${QUESTS.length} · ${q.title.toUpperCase()}`, 38, 178);
    ctx.fillStyle = "#ffffff"; ctx.font = "600 17px system-ui, sans-serif";
    wrapText(q.text, 38, 203, 392, 21);
    ctx.fillStyle = "#ffd166"; ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillText(`➤ follow the golden route · ${d} m`, 38, 248);
  } else {
    ctx.fillStyle = "rgba(13,24,43,.85)";
    ctx.beginPath(); ctx.roundRect(canvas.width / 2 - 330, 120, 660, 120, 20); ctx.fill();
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3; ctx.stroke();
    ctx.textAlign = "center"; ctx.fillStyle = "#ffd166";
    ctx.font = "800 34px system-ui, sans-serif";
    ctx.fillText("🗼 The lighthouse burns again!", canvas.width / 2, 172);
    ctx.fillStyle = "#fff"; ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillText(`Free-roam the Reach · ${state.collected}/24 shards · ${p.coins} coins`, canvas.width / 2, 206);
  }

  drawMinimap(ctx, canvas.width - 338, 18, 320, 232, state, t);

  ctx.fillStyle = "rgba(13,24,43,.72)";
  ctx.beginPath(); ctx.roundRect(18, canvas.height - 58, 760, 42, 12); ctx.fill();
  ctx.fillStyle = "#dbe9ff"; ctx.font = "600 16px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText("WASD / arrows move · Shift sprint · E talk / drive / sail · Space or click fight · M map · Q quests", 36, canvas.height - 31);

  if (state.message && performance.now() < state.messageUntil + 6000) {
    ctx.fillStyle = "rgba(20,16,8,.82)";
    const w = Math.min(900, ctx.measureText(state.message).width + 260);
    ctx.beginPath(); ctx.roundRect(canvas.width / 2 - w / 2, canvas.height - 128, w, 54, 14); ctx.fill();
    ctx.strokeStyle = "rgba(255,209,102,.8)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#fff3d6"; ctx.font = "600 18px system-ui, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(state.message, canvas.width / 2, canvas.height - 94);
  }
  if (state.showQuests) drawQuestLog();
  if (state.showMap) drawFullMap(t);
}

function bar(x, y, w, h, frac, color, text) {
  ctx.fillStyle = "rgba(255,255,255,.18)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, w * clamp(frac, 0, 1), h, 7); ctx.fill();
  ctx.fillStyle = "#10203a"; ctx.font = "700 11px system-ui, sans-serif"; ctx.textAlign = "left";
  ctx.fillText(text, x + 8, y + 11);
}

function wrapText(text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxWidth) { ctx.fillText(line, x, yy); line = ""; yy += lineHeight; }
    line += word + " ";
  }
  ctx.fillText(line, x, yy);
}

function drawQuestLog() {
  ctx.fillStyle = "rgba(10,18,34,.9)";
  ctx.beginPath(); ctx.roundRect(canvas.width / 2 - 360, 90, 720, 520, 20); ctx.fill();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = "left"; ctx.fillStyle = "#ffd166";
  ctx.font = "800 28px system-ui, sans-serif";
  ctx.fillText("Quest Log — Relight the Reach", canvas.width / 2 - 320, 142);
  QUESTS.forEach((q, i) => {
    const y = 190 + i * 52;
    const done = i < state.questIndex, now = i === state.questIndex;
    ctx.fillStyle = done ? "#7ee08a" : now ? "#ffffff" : "#8fa3bf";
    ctx.font = `${now ? "800" : "600"} 19px system-ui, sans-serif`;
    ctx.fillText(`${done ? "✓" : now ? "➤" : "○"} ${q.title} — ${q.text}`, canvas.width / 2 - 320, y);
  });
}

function drawFullMap(t) {
  ctx.fillStyle = "rgba(8,16,30,.88)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const w = canvas.width - 160, h = canvas.height - 150;
  drawMinimap(ctx, 80, 64, w, h, state, t);
  chartLabels(ctx,LANDMARKS,80,64,w,h,WORLD,label);
  label(ctx, "You are the orange dot · golden dashes = quest route · M to close", canvas.width / 2, canvas.height - 34, "#ffe9b0", 18, true);
}

// Deterministic poses for the submission screenshots (shots.json).
function applyShot(name) {
  const p = state.player;
  if (name === "warden") {
    p.x = 660; p.y = 735; state.questIndex = 3;
    state.collected = 5; p.coins = 45;
    state.discovered = new Set(["harbor", "village", "tower", "ruins"]);
    const e = state.enemies.find((enemy) => enemy.kind === "warden");
    e.hp = 62; e.cycle = 1; e.tell = warning(e, p); e.tell.left = 420;
    state.combat.danger = true; state.combat.pips = 3;
    say("The hollow ring rings out. Shelter inside the unlit center, or dodge beyond the amber edge.", 60);
  } else if(name === "eastreach"){
    p.x=4390;p.y=1110;state.discovered.add("glassward");
    say("Eastreach: read the tide gauge, collect an amber lens, and signal the missing pilot.",60);
  } else if (name === "village") {
    p.x = 1420; p.y = 1420; state.questIndex = 1; state.collected = 3; p.coins = 46;
    state.discovered = new Set(["harbor", "village", "tower", "bridge"]);
    say("Old Tobin: “Gather 5 tideglass shards — the golden route points to the nearest.”", 60);
  } else if (name === "drive") {
    state.cart.x = 2250; state.cart.y = 1780; state.cart.angle = -0.32;
    p.x = state.cart.x; p.y = state.cart.y; p.inVehicle = true;
    state.questIndex = 4; state.collected = 9; p.coins = 128;
    state.discovered = new Set(["harbor", "village", "tower", "bridge", "ruins", "market"]);
    say("Driving the sail-cart along the Lantern Road to the Dune Market.", 60);
  } else if (name === "map") {
    p.x = 1980; p.y = 1560; state.questIndex = 5; state.collected = 14; p.coins = 210;
    state.discovered = new Set(LANDMARKS.map((l) => l.id));
    state.showMap = true;
    say("The whole Reach: snow, pinewood, lake, dunes, marsh and sea.", 60);
  } else if (name === "lighthouse") {
    p.x = 2960; p.y = 2030; state.questIndex = 7; state.collected = 21; p.coins = 320;
    state.cart.x = 2720; state.cart.y = 1860;
    state.boat.x = 3180; state.boat.y = 2380;
    state.discovered = new Set(LANDMARKS.map((l) => l.id));
    say("Captain Lio: “A whole shard! Carry it up — relight the Reach!”", 60);
  }
  refreshObjective();
}

if (shot) applyShot(shot); else refreshObjective();
say(state.message, shot ? 60 : 9);

function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  if (!shot && !tradeSession.ledger) { step(dt, now); advanceTrade(state, tradeSession, dt); }
  const cam = camera();
  drawWorld(ctx, cam, { w: canvas.width, h: canvas.height }, state, now);
  drawHud(now);
  if (!shot) drawTradeHud(ctx, { w: canvas.width, h: canvas.height }, state, tradeSession);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
return {makeState};
})();
})();
