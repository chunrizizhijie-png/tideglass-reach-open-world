import assert from "node:assert/strict";
import { ENCOUNTER_SITES, INCIDENTS, newEncounters, eventTargets, tickEncounters, encounterKey, encounterSite, encodeEncounters, decodeEncounters, applyEncounters } from "../game/src/encounters.js";
import { SHARDS, inWater } from "../game/src/world.js";
import { newTravel } from "../game/src/travel-motion.js";
import { registerCheckpointPart, snapshot, restore } from "../game/src/travel-checkpoint.js";

function journey(seed=46){
  return {player:{x:430,y:2020,hp:70,maxHp:100,stamina:100,coins:7,facing:1,inVehicle:false,inBoat:false},
    encounters:newEncounters(seed),travel:newTravel(),combat:{danger:false},questIndex:0,dayPhase:.22,shards:SHARDS.map(s=>({...s})),
    cart:{x:2820,y:1740,angle:0},boat:{x:620,y:2340,angle:0},
    enemies:[{kind:"warden",x:520,y:600,hp:144,maxHp:144}],discovered:new Set(["harbor"])};
}
const move=(s,pos)=>Object.assign(s.player,{x:pos.x,y:pos.y});
function trigger(id,seed=46){
  const s=journey(seed),site=ENCOUNTER_SITES.find(e=>e.id===id);
  move(s,site);tickEncounters(s,2601);
  assert.equal(s.encounters.active.site,id);
  return s;
}
for(const site of ENCOUNTER_SITES){
  assert.equal(inWater(site.x,site.y),false,site.id);
  if(site.kind==="escort")for(let i=0;i<=20;i++)assert(!inWater(site.x+site.dx*i/20,site.y+site.dy*i/20),"cart route dry");
  const a={site:site.id,mask:0,progress:0};
  for(const p of eventTargets(a))assert(!inWater(p.x,p.y),"pickup on land "+site.id);
}
let s=trigger("harbor-flotsam");
const start=encodeEncounters(s);
for(const [obj,k,v] of [["travel","open",true],["travel","flight",{}],["combat","danger",true],["player","inBoat",true],["player","inVehicle",true]]){
  const previous=s[obj][k];s[obj][k]=v;tickEncounters(s,9000);assert.deepEqual(encodeEncounters(s),start);assert.equal(encounterKey(s,"g"),false);s[obj][k]=previous;
}
s.showMap=true;tickEncounters(s,9000);assert.deepEqual(encodeEncounters(s),start);s.showMap=false;
tickEncounters(s,9000,true);assert.deepEqual(encodeEncounters(s),start);
move(s,{x:40,y:40});assert(encounterKey(s,"g"));assert.equal(s.encounters.active.mask,0);
for(const c of eventTargets(s.encounters.active)){move(s,c);assert(encounterKey(s,"g"));}
assert.equal(s.encounters.active,null);assert.equal(s.player.coins,19);
assert.equal(s.encounters.completed,1);assert(!encounterKey(s,"g"));assert.equal(s.player.coins,19);
assert(s.encounters.cooldown>=52000);
const c1=s.encounters.cooldown,twin=trigger("harbor-flotsam");
for(const c of eventTargets(twin.encounters.active)){move(twin,c);encounterKey(twin,"g");}
assert.equal(c1,twin.encounters.cooldown);
assert.equal(s.questIndex,0);assert.equal(s.shards.filter(s=>s.taken).length,0);
tickEncounters(s,c1-1);assert(!s.encounters.active);
tickEncounters(s,2);assert(s.encounters.active);
tickEncounters(s,36001);assert.equal(s.encounters.active,null);assert.equal(s.player.coins,19);assert(s.encounters.cooldown>=32000);
s=trigger("pine-caravan");assert(!s.encounters.active.started);
encounterKey(s,"g");assert(s.encounters.active.started);move(s,{x:40,y:40});tickEncounters(s,1200);assert.equal(s.encounters.active.progress,0);
while(s.encounters.active){move(s,eventTargets(s.encounters.active)[0]);tickEncounters(s,40);}
assert.equal(s.player.coins,22);assert.equal(s.encounters.completed,1);
s=trigger("chalk-fall");encounterKey(s,"g");tickEncounters(s,1000);assert.equal(s.encounters.active.progress,1000);
s.player.x+=40;tickEncounters(s,10);assert(!s.encounters.active.started);assert.equal(s.encounters.active.progress,0);
move(s,encounterSite(s.encounters.active));encounterKey(s,"g");
tickEncounters(s,2799);assert(s.encounters.active);tickEncounters(s,1);assert.equal(s.player.coins,21);assert.equal(s.encounters.completed,1);
s=trigger("dune-flotsam");move(s,eventTargets(s.encounters.active)[0]);encounterKey(s,"g");
const before=encodeEncounters(s);let d=decodeEncounters(s,JSON.parse(JSON.stringify(before)));
assert.deepEqual(encodeEncounters({...s,encounters:d}),before);
for(const change of [d=>d.active.mask=7,d=>d.active.id=99,d=>d.active.left=-1,d=>d.active.progress=1000,d=>d.active.site="fake",d=>d.completed=99,d=>d.cooldown=NaN]){
  d=structuredClone(before);change(d);assert.equal(decodeEncounters(s,d),null);
}
registerCheckpointPart("encounters",encodeEncounters,decodeEncounters,applyEncounters,true);
let snap=snapshot(s),old=structuredClone(snap);delete old.parts.encounters;
const fresh=journey();restore(fresh,old);assert.equal(fresh.encounters.active,null);
restore(fresh,snap);assert.deepEqual(encodeEncounters(fresh),before);
d=structuredClone(snap);d.parts.encounters.active.mask=7;d.p.coins=999;
const unchanged=snapshot(fresh);assert.throws(()=>restore(fresh,d));assert.deepEqual(snapshot(fresh),unchanged);
console.log("encounters: six dry sites, all 3 mechanics, interruption, cooldown, seeded schedules, reward-once and checkpoint round-trip/migration passed.");
