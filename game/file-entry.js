// GENERATED from game/src/main.js by tools/build-file-entry.mjs; do not hand edit.
(()=>{
"use strict";
const modules=Object.create(null);
modules["src/world.js"] = (()=>{
// Tideglass Reach — world data: one hand-placed coastal vale, no assets, no network.
// Coordinates are world pixels. The vale is 3600 x 2600, crossed by the Lantern Road.

const WORLD = { w: 3600, h: 2600, name: "Tideglass Reach" };

const BIOMES = [
  { id: "snow",    name: "Frostcap Heights", x: 0,    y: 0,    w: 3600, h: 520,  ground: "#dfe9f2", accent: "#b9cfe0" },
  { id: "pine",    name: "Whisperpine Wood", x: 0,    y: 430,  w: 1500, h: 1150, ground: "#3f7a4e", accent: "#2f613d" },
  { id: "meadow",  name: "Sunmeadow",        x: 1350, y: 430,  w: 1450, h: 1150, ground: "#79b657", accent: "#5f9c44" },
  { id: "dunes",   name: "Amber Dunes",      x: 2650, y: 430,  w: 950,  h: 1000, ground: "#e3c07c", accent: "#cda55c" },
  { id: "marsh",   name: "Bramblefen Marsh", x: 0,    y: 1500, w: 1200, h: 620,  ground: "#5d8a5a", accent: "#476e48" },
  { id: "shore",   name: "Saltshore",        x: 0,    y: 2050, w: 3600, h: 550,  ground: "#ecd9a8", accent: "#dcc488" },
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
];

const HOUSES = [
  [1300, 1150, "#b8543f"], [1520, 1120, "#c97b4a"], [1330, 1350, "#7a9e7e"],
  [1550, 1360, "#4a7a9e"], [1420, 1040, "#b8543f"], [1220, 1260, "#c9a44a"],
  [1640, 1240, "#8e5a9e"], [380, 2040, "#4a7a9e"], [520, 2060, "#b8543f"],
  [300, 2200, "#7a9e7e"], [2860, 1560, "#c97b4a"], [3000, 1680, "#c9a44a"],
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
    const x = 60 + rnd() * (WORLD.w - 120);
    const y = 60 + rnd() * (WORLD.h - 120);
    if (avoidWater && inWater(x, y)) continue;
    pts.push([x, y, rnd()]);
  }
  return pts;
}

function inWater(x, y) {
  if (y > SEA.y + 40) return true;
  return LAKES.some((l) => ((x - l.x) / l.rx) ** 2 + ((y - l.y) / l.ry) ** 2 < 1);
}

function biomeAt(x, y) {
  let best = BIOMES[1];
  for (const b of BIOMES) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) best = b;
  }
  return best;
}

const SHARDS = scatter("tideglass-shards", 24, true).map(([x, y], i) => ({ id: i, x, y, taken: false }));
const TREES = scatter("whisperpine", 420, true);
const ROCKS = scatter("reach-rocks", 140, true);
const FLOWERS = scatter("sunmeadow-flowers", 520, true);
const GRASS = scatter("reach-grass", 900, true);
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
modules["src/render.js"] = (()=>{
// Tideglass Reach — canvas renderer. Everything is drawn with paths and
// gradients at run time: no images, no fonts to load, no network requests.
const { WORLD, BIOMES, LAKES, SEA, ROAD, ROAD_NORTH, ROAD_WEST, LANDMARKS, HOUSES, TREES, ROCKS, FLOWERS, GRASS, biomeAt } = modules["src/world.js"];

const { paintGround, paintWater, paintSettlement, paintAir, paintConifer, paintStones, paintRoadMarks } = modules["src/atmosphere.js"];

function drawWorld(ctx, cam, view, state, t) {
  drawGround(ctx, cam, view);
  paintGround(ctx, cam, view, t);
  drawWater(ctx, cam, view, t);
  paintWater(ctx, cam, view, t, state.dayPhase);
  drawRoad(ctx, cam, ROAD, 34);
  drawRoad(ctx, cam, ROAD_NORTH, 26);
  drawRoad(ctx, cam, ROAD_WEST, 26);
  for (const [road, width] of [[ROAD, 34], [ROAD_NORTH, 26], [ROAD_WEST, 26]]) paintRoadMarks(ctx, cam, view, road, width);
  drawScatter(ctx, cam, view, t);
  paintSettlement(ctx, cam, view, t);
  for (const lm of LANDMARKS) drawLandmark(ctx, lm, cam, t, state);
  paintAir(ctx, cam, view, state, t);
  for (const s of state.shards) if (!s.taken) drawShard(ctx, s.x - cam.x, s.y - cam.y, t);
  for (const e of state.enemies) drawEnemy(ctx, e, cam, t);
  for (const n of state.npcs) drawPerson(ctx, n.x - cam.x, n.y - cam.y, n.color, n.name, t, false);
  drawVehicle(ctx, state.cart, cam, t);
  drawBoat(ctx, state.boat, cam, t);
  if (!state.player.inVehicle && !state.player.inBoat) {
    drawPerson(ctx, state.player.x - cam.x, state.player.y - cam.y, "#e4572e", "You · Courier", t, true, state.player.facing);
  }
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
  ctx.restore();
  label(ctx, `${lm.icon} ${lm.name}`, x, y - (lm.kind === "village" ? 148 : 96), "#ffffff", 17, true);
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
  label(ctx, "Stone Warden", 0, 44, "#ffe9b0", 15);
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

function drawEnemy(ctx, e, cam, t) {
  if (e.hp <= 0) return;
  const x = e.x - cam.x, y = e.y - cam.y;
  const squash = 1 + Math.sin(t / 220 + e.seed) * 0.12;
  ctx.fillStyle = "rgba(0,0,0,.22)";
  ctx.beginPath(); ctx.ellipse(x, y + 16, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = e.kind === "warden" ? "#5c6675" : "#58b368";
  ctx.beginPath(); ctx.ellipse(x, y, 26 * squash, 24 / squash, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(x - 9, y - 6, 6, 0, Math.PI * 2); ctx.arc(x + 9, y - 6, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#223";
  ctx.beginPath(); ctx.arc(x - 9, y - 5, 3, 0, Math.PI * 2); ctx.arc(x + 9, y - 5, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(x - 24, y - 40, 48, 7);
  ctx.fillStyle = "#7ee08a"; ctx.fillRect(x - 23, y - 39, 46 * Math.max(0, e.hp / e.maxHp), 5);
  if (e.kind === "warden") label(ctx, "Stone Warden", x, y - 52, "#ffe9b0", 15, true);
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

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shot = params.get("shot") || "";

function makeState() {
  const rnd = seededRandom("reach-enemies");
  const enemies = [];
  for (let i = 0; i < 26; i++) {
    const x = 300 + rnd() * 3000, y = 500 + rnd() * 1650;
    if (inWater(x, y)) continue;
    enemies.push({ x, y, hp: 30, maxHp: 30, kind: "slime", seed: rnd() * 9, home: [x, y] });
  }
  enemies.push({ x: 520, y: 690, hp: 140, maxHp: 140, kind: "warden", seed: 3, home: [520, 690] });
  return {
    player: { x: 430, y: 2020, vx: 0, vy: 0, hp: 100, maxHp: 100, stamina: 100, coins: 0, facing: 1, inVehicle: false, inBoat: false },
    cart: { x: 2820, y: 1740, angle: -0.4, speed: 0 },
    boat: { x: 620, y: 2340, angle: 0.15, speed: 0 },
    npcs: NPCS.map((n) => ({ ...n, phase: Math.random() * 9 })),
    shards: SHARDS.map((s) => ({ ...s })),
    enemies,
    questIndex: 0,
    collected: 0,
    discovered: new Set(["harbor"]),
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
  keys.add(e.key.toLowerCase());
  if (e.key.toLowerCase() === "m") state.showMap = !state.showMap;
  if (e.key.toLowerCase() === "q") state.showQuests = !state.showQuests;
  if (e.key.toLowerCase() === "e") interact();
  if (e.key === " ") { attack(); e.preventDefault(); }
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener("mousemove", (e) => { mouse.x = e.offsetX; mouse.y = e.offsetY; });
canvas.addEventListener("mousedown", (e) => { mouse.down = true; mouse.x = e.offsetX; mouse.y = e.offsetY; attack(); });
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
  const npc = state.npcs.find((n) => dist(p, n) < 95);
  if (npc) {
    state.dialogue = { name: npc.name, lines: npc.lines, until: performance.now() + 7000 };
    say(`${npc.name}: “${npc.lines[0]}”`, 7);
    return;
  }
  const lm = LANDMARKS.find((l) => dist(p, l) < 150);
  if (lm) say(`${lm.icon} ${lm.name} — ${lm.blurb}`, 7);
}

function attack() {
  const p = state.player;
  if (p.inVehicle || p.inBoat) return;
  let hit = false;
  for (const e of state.enemies) {
    if (e.hp > 0 && dist(p, e) < 105) {
      e.hp -= 16; hit = true;
      e.x += (e.x - p.x) * 0.16; e.y += (e.y - p.y) * 0.16;
      if (e.hp <= 0) {
        state.player.coins += e.kind === "warden" ? 60 : 6;
        say(e.kind === "warden" ? "The Stone Warden crumbles. The Sunken Court is quiet. (+60 coins)" : "Slime splashed! (+6 coins)", 5);
      }
    }
  }
  if (!hit) say("You swing your lantern staff. (Space / click near a slime)", 2.5);
}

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
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const d = dist(p, e);
    if (d < 300 && d > 54) { e.x += (p.x - e.x) / d * dt / 26; e.y += (p.y - e.y) / d * dt / 26; }
    if (d < 56 && !p.inVehicle && Math.random() < dt / 900) {
      p.hp = Math.max(1, p.hp - 4);
      say("A slime bumps you! Space / click to fight back.", 3);
    }
  }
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
      say("The Stone Warden blocks the throne. Fight it with Space / click!", 4);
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
  const sx = w / WORLD.w, sy = h / WORLD.h;
  ctx.font = "700 17px system-ui, sans-serif"; ctx.textAlign = "center";
  for (const lm of LANDMARKS) {
    label(ctx, `${lm.icon} ${lm.name}`, 80 + lm.x * sx, 64 + lm.y * sy - 16, "#ffffff", 16, true);
  }
  label(ctx, "You are the orange dot · golden dashes = quest route · M to close", canvas.width / 2, canvas.height - 34, "#ffe9b0", 18, true);
}

// Deterministic poses for the submission screenshots (shots.json).
function applyShot(name) {
  const p = state.player;
  if (name === "village") {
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
  if (!shot) step(dt, now);
  const cam = camera();
  drawWorld(ctx, cam, { w: canvas.width, h: canvas.height }, state, now);
  drawHud(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
return {makeState};
})();
})();
