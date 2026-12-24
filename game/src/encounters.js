import { inWater, seededRandom } from "./world.js";

// Wandering incidents are optional, independent of the lighthouse route.
export const ENCOUNTER_SITES = [
  {id:"harbor-flotsam",kind:"salvage",x:445,y:2162,place:"Saltshore strand"},
  {id:"dune-flotsam",kind:"salvage",x:2500,y:2205,place:"Dune strand"},
  {id:"pine-caravan",kind:"escort",x:1090,y:1485,dx:190,dy:-120,place:"Lantern Road"},
  {id:"meadow-caravan",kind:"escort",x:1550,y:1310,dx:210,dy:50,place:"Sunmeadow Road"},
  {id:"meadow-fall",kind:"survey",x:1820,y:615,place:"North Sunmeadow"},
  {id:"chalk-fall",kind:"survey",x:3980,y:555,place:"Chalk Terraces"},
];
export const INCIDENTS = {
  salvage:{title:"The washing tide",brief:"Recover three tide crates with G.",reward:12,span:36000,color:"#9ce0d8"},
  escort:{title:"The lantern caravan",brief:"Walk with the stalled courier cart.",reward:15,span:43000,color:"#ffd28a"},
  survey:{title:"A fallen star",brief:"Read the green afterglow with G.",reward:14,span:33000,color:"#c3d7a4"},
};
const clampEvent=(v,a,b)=>Math.max(a,Math.min(v,b)), gapEvent=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const duration=8000, settle=2800;
export function newEncounters(seed=0xc0a57){
  return {seed:seed>>>0,serial:0,completed:0,cooldown:2600,lastSite:null,active:null,notice:"",noticeMs:0};
}
function note(log,msg){log.notice=msg;log.noticeMs=4300;}
function disabled(state){
  return !!(state.travel?.open || state.travel?.flight || state.showMap || state.showQuests || state.player.inBoat || state.player.inVehicle || state.combat?.danger);
}
function makeIncident(site,index) {
  return {site:site.id,id:index,left:INCIDENTS[site.kind].span,progress:0,mask:0,started:false};
}
export function encounterSite(active){return ENCOUNTER_SITES.find(s=>s.id===active?.site)??null;}
function nextWait(log,success){
  const random=seededRandom(log.seed+"/wait/"+log.serial);
  return (success?52000:32000)+Math.floor(random()*24000);
}
function finishIncident(state,ok){
  const log=state.encounters,a=log.active,site=encounterSite(a);
  if(!a||!site)return;
  log.active=null;log.lastSite=site.id;log.cooldown=nextWait(log,ok);
  if(ok){log.completed++;state.player.coins+=INCIDENTS[site.kind].reward;note(log,INCIDENTS[site.kind].title+" complete  +"+INCIDENTS[site.kind].reward+" coins");}
  else note(log,"The opportunity has passed. The Reach keeps moving.");
}
export function eventTargets(active){
  const site=encounterSite(active);if(!site)return [];
  if(site.kind==="salvage"){
    return [[-67,37],[0,0],[82,28]].map(([dx,dy],i)=>({x:site.x+dx,y:site.y+dy,id:i,open:!(active.mask&(1<<i))}));
  }
  if(site.kind==="escort"){
    const u=clampEvent(active.progress/duration,0,1);
    return [{x:site.x+u*site.dx,y:site.y+u*site.dy,id:0,open:true}];
  }
  return [{x:site.x,y:site.y,id:0,open:true}];
}
export function tickEncounters(state,dt,paused=false){
  if(paused||disabled(state))return;
  const log=state.encounters,p=state.player;
  // Full simulation frames are bounded by the caller. A paused or airborne
  // journey cannot spend the time budget, trigger incidents or earn rewards.
  if(!Number.isFinite(dt)||dt<=0)return;
  log.noticeMs=Math.max(0,log.noticeMs-dt);
  if(!log.active){
    log.cooldown=Math.max(0,log.cooldown-dt);if(log.cooldown>0)return;
    const near=ENCOUNTER_SITES.filter(s=>gapEvent(s,p)<320&&!inWater(s.x,s.y));
    if(!near.length)return;
    const options=near.length>1?near.filter(s=>s.id!==log.lastSite):near;
    const random=seededRandom(log.seed+"/incident/"+(log.serial+1));
    log.serial++;const site=options[Math.floor(random()*options.length)];
    log.active=makeIncident(site,log.serial);
    note(log,"Chance encounter: "+INCIDENTS[site.kind].title+". Follow the green marker.");
    return;
  }
  const a=log.active,s=encounterSite(a);a.left=Math.max(0,a.left-dt);
  if(!a.left){finishIncident(state,false);return;}
  const near=eventTargets(a)[0];
  if(s.kind==="escort"&&a.started&&gapEvent(p,near)<=118){
    a.progress=Math.min(duration,a.progress+dt);
    if(a.progress>=duration){finishIncident(state,true);return;}
  }
  if(s.kind==="survey"&&a.started){
    if(gapEvent(p,near)>32){a.started=false;a.progress=0;note(log,"Alignment slipped. Return to the glowing stone and press G.");}
    else{
      a.progress=Math.min(settle,a.progress+dt);
      if(a.progress>=settle)finishIncident(state,true);
    }
  }
}
export function encounterKey(state,key){
  if(key!=="g"||disabled(state))return false;
  const a=state.encounters.active,p=state.player;if(!a)return false;
  const s=encounterSite(a);if(!s)return false;
  const targets=eventTargets(a).filter(c=>c.open&&gapEvent(c,p)<=64).sort((x,y)=>gapEvent(x,p)-gapEvent(y,p));
  if(!targets.length){note(state.encounters,"Approach the green encounter marker before using G.");return true;}
  if(s.kind==="salvage"){
    a.mask|=(1<<targets[0].id);
    // A single G action opens exactly one crate.
    if(a.mask===7)finishIncident(state,true);
    else note(state.encounters,"Crate safe. Save the remaining "+(3-bitCount(a.mask))+" before the tide turns.");
  }else if(s.kind==="escort"){
    if(a.started)note(state.encounters,"Keep the cart company until its destination.");
    else{a.started=true;note(state.encounters,"Escort underway. Stay within the green ring.");}
  }else if(gapEvent(p,targets[0])<=32){
    if(!a.started){a.started=true;a.progress=0;note(state.encounters,"Read the afterglow: stay inside the small ring.");}
  }else note(state.encounters,"Step into the small survey ring and press G.");
  return true;
}
export function bitCount(mask){return Number(!!(mask&1))+Number(!!(mask&2))+Number(!!(mask&4));}
export function incidentProgress(active){
  const s=encounterSite(active);
  return !s?0:s.kind==="salvage"?bitCount(active.mask)/3:s.kind==="escort"?active.progress/duration:active.progress/settle;
}

// Every running encounter, clock and crate bit is part of the same local
// checkpoint as the coins; no partly collected or paid event can be replayed.
export function encodeEncounters(state){
  const {seed,serial,completed,cooldown,lastSite,active}=state.encounters||newEncounters();
  return {seed,serial,completed,cooldown,lastSite,active:active?{...active}:null};
}
const numberBetween=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const wholeBetween=(x,a,b)=>Number.isSafeInteger(x)&&numberBetween(x,a,b);
export function decodeEncounters(_state,data){
  if(data===undefined)return newEncounters();
  if(!data||typeof data!=="object"||Array.isArray(data))return null;
  const {seed,serial,completed,cooldown,lastSite,active}=data;
  if(!wholeBetween(seed,0,0xffffffff)||!wholeBetween(serial,0,1e9)||!wholeBetween(completed,0,serial)||!numberBetween(cooldown,0,76000)||
    !(lastSite===null||ENCOUNTER_SITES.some(s=>s.id===lastSite)))return null;
  let parsed=null;
  if(active!==null){
    const s=encounterSite(active);
    if(!active||!s||active.id!==serial||serial<1||completed>=serial||!numberBetween(active.left,0,INCIDENTS[s.kind].span)||active.left===0||
      typeof active.started!=="boolean"||!wholeBetween(active.mask,0,6)||!numberBetween(active.progress,0,s.kind==="escort"?duration:settle)||cooldown!==0)return null;
    if(s.kind==="salvage"&&(active.started||active.progress!==0))return null;
    if(s.kind!=="salvage"&&(active.mask!==0||!active.started&&active.progress!==0||active.progress>=(s.kind==="escort"?duration:settle)))return null;
    parsed={site:s.id,id:serial,left:active.left,progress:active.progress,mask:active.mask,started:active.started};
  }
  return {...newEncounters(seed),serial,completed,cooldown,lastSite,active:parsed};
}
export function applyEncounters(state,patch){state.encounters=patch;}
