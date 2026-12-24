// Eastreach: a tidal annex to the east of the original vale. All measurements
// are in world pixels; the chart, art and water tests share these same values.
export const EAST_BIOMES = [
  { id:"terraces", name:"Chalk Terraces", x:3600, y:0, w:1400, h:1050, ground:"#bdcbb1", accent:"#73998a" },
  { id:"kilnland", name:"Ochre Glasslands", x:3600, y:1000, w:1400, h:670, ground:"#e5bc79", accent:"#bf945e" },
  { id:"estuary", name:"Lowglass Estuary", x:3600, y:1620, w:1400, h:980, ground:"#c3c995", accent:"#97a97d" },
];
export const EAST_SITES = [
  { id:"gaugewheel", kind:"gaugewheel", name:"Chalkstep Waterworks", icon:"⚙", x:3800,y:760,
    blurb:"A survey wheel still turns. Walk up and press E to read the high-water mark." },
  { id:"glassward", kind:"glassward", name:"Cinderkiln Village", icon:"◇", x:4540,y:1050,
    blurb:"Lens-cutters trade coloured glass. Stand by the kiln and press E." },
  { id:"semaphore", kind:"semaphore", name:"Kestrel Signal Cape", icon:"⚑", x:4640,y:1970,
    blurb:"The old fog signal waits for a tide reading and a lens. Press E at the mast." },
];
// The High Lane makes a north loop; the crossing and the low lane ensure
// every site can be approached from both sides without swimming.
export const EAST_ROADS = [
  [[2920,1980],[3230,1810],[3460,1690],[3710,1680],[3800,1480],[3770,1080],[3800,760]],
  [[3800,760],[3970,570],[4190,540],[4380,730],[4540,1050]],
  [[4540,1050],[4740,1290],[4700,1550],[4620,1800],[4640,1970]],
  [[3710,1680],[3830,1800],[4340,1800],[4620,1800]],
  [[3220,2140],[3450,2150],[3650,2020],[3830,1800]],
];
export const EAST_HOUSES = [
  [4440,953,"#965944"],[4560,925,"#426f74"],[4690,970,"#a9783d"],
  [4700,1110,"#795666"],[4400,1090,"#a96d4c"],[3830,675,"#397e78"],
  [4520,2030,"#87734f"],
];
export const EAST_NPCS = [
  {name:"Ione the Lens-Cutter",x:4650,y:1140,home:[4650,1140],color:"#934b44",
    lines:["Our old coast signal is still cold. Press E at the village kiln for its lens.","Read the Chalkstep tide wheel, then carry both readings down to Kestrel Cape."]},
  {name:"Fen the Lockkeeper",x:3720,y:655,home:[3720,655],color:"#517b72",
    lines:["Stand at the wheel and press E to register a high-water mark.","Take a lens from Cinderkiln Village. When the coast sends gold, boats can come home."]},
];
// A tapered tidal channel. Interpolate banks continuously, no invisible
// rectangle. The straight raised towpath at y=1800 is a dry crossing.
export const TIDECUT = [[4010,1400,8],[4018,1465,22],[4070,1540,36],[4130,1665,50],
 [4140,1800,56],[4070,1950,77],[4080,2070,90],[4170,2180,106],[4240,2300,128]];
export const LOCK_SPAN = {x:4140,y:1800,w:156,h:38};
export function cutGeometry(x,y) {
  for(let i=1;i<TIDECUT.length;i++){
    const [xa,ya,ra]=TIDECUT[i-1],[xb,yb,rb]=TIDECUT[i];
    if(y<ya||y>yb) continue;
    const k=(y-ya)/(yb-ya);
    return Math.abs(x-(xa+(xb-xa)*k))<ra+(rb-ra)*k;
  }
  return false;
}
export function eastWater(x,y) {
  if(Math.abs(x-LOCK_SPAN.x)<=LOCK_SPAN.w/2 && Math.abs(y-LOCK_SPAN.y)<=LOCK_SPAN.h/2) return false;
  return cutGeometry(x,y);
}

export function relayPrompt(site, log={}) {
  if(site==="gaugewheel") return log.tide ? "High-water mark recorded" : "E  Read the brass gauge";
  if(site==="glassward") return log.lens ? "Amber lens packed" : "E  Collect the amber lens";
  if(site==="semaphore") return log.lit ? "Coast signal is flying" : "E  Tend the signal mast";
  return "";
}
export function workRelay(site, log) {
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
// The relay is a local, optional objective. It never overwrites the story's
// objective, which the quest engine still uses to advance the eight chapters.
export function eastRelayRoute(state) {
  const {player:p,eastRelay:r}=state;
  if(!r||r.lit||p.x<EAST_BIOMES[0].x||state.travel?.flight) return null;
  const options=[];
  if(!r.tide) options.push(EAST_SITES[0]);
  if(!r.lens) options.push(EAST_SITES[1]);
  if(!options.length) options.push(EAST_SITES[2]);
  const range=s=>Math.hypot(p.x-s.x,p.y-s.y);
  const target=options.reduce((best,s)=>range(s)<range(best)?s:best);
  const text=target.id==="gaugewheel"?"Chalkstep Waterworks: read the tide gauge (E).":
    target.id==="glassward"?"Cinderkiln Village: collect the amber lens (E).":
    "Kestrel Signal Cape: raise the fog signal (E).";
  return {target,text,progress:Number(!!r.tide)+Number(!!r.lens)};
}

// Optional adapters for the integration branch's save service. Returning
// null rejects contradictory progress instead of granting duplicate rewards.
export function encodeEastRelay(state){
  const r=state.eastRelay||{};
  return {tide:!!r.tide,lens:!!r.lens,lit:!!r.lit};
}
export function decodeEastRelay(_state,raw){
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
  const {tide,lens,lit}=raw;
  if([tide,lens,lit].some(v=>typeof v!=="boolean")||(lit&&!(tide&&lens)))return null;
  return {tide,lens,lit};
}
export function applyEastRelay(state,patch){state.eastRelay={...patch};}
