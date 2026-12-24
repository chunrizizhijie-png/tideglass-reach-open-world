import assert from "node:assert/strict";
import { LANDMARKS, NPCS, HOUSES, WORLD, SHARDS, inWater } from "../game/src/world.js";
import { EAST_SITES } from "../game/src/eastreach.js";
import { TRADE_STOPS } from "../game/src/activities.js";
import { POSTS, newTravel } from "../game/src/travel-motion.js";
import { CHIME_STOPS,CHIME_ORDER,CHIME_RADIUS,CHIME_COIN_REWARD,newChimes,nearChime,ringChime,encodeChimes,decodeChimes,applyChimes } from "../game/src/marsh-chimes.js";
import { registerCheckpointPart,snapshot,restore } from "../game/src/travel-checkpoint.js";
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const byId=id=>CHIME_STOPS.find(s=>s.id===id);
assert.equal(CHIME_STOPS.length,4);
for(const p of CHIME_STOPS){
  assert.ok(p.x>0&&p.y>0&&p.x<WORLD.w&&p.y<WORLD.h&&!inWater(p.x,p.y),p.id+" dry");
  for(const s of EAST_SITES)assert.ok(dist(p,s)>110+CHIME_RADIUS);
  for(const q of CHIME_STOPS)if(p!==q)assert.ok(dist(p,q)>2*CHIME_RADIUS);
  for(const q of NPCS)assert.ok(dist(p,q)>95+CHIME_RADIUS+46,"station does not steal a roaming NPC conversation");
  for(const h of HOUSES)assert.ok(dist(p,{x:h[0],y:h[1]})>100);
  assert.notEqual(nearChime(p),null);
  assert.equal(nearChime({...p,inVehicle:true}),null);
}
const c=newChimes();
assert.equal(ringChime(c,"gull").coins,0);assert.equal(c.stage,0);
ringChime(c,"post");assert.equal(c.stage,1);
ringChime(c,"reed");assert.equal(c.stage,1);
ringChime(c,"gull");assert.equal(c.stage,2);
ringChime(c,"star");assert.equal(c.stage,1);
let earned=0;for(const id of CHIME_ORDER)earned+=ringChime(c,id).coins;
assert.equal(earned,CHIME_COIN_REWARD);assert.equal(c.stage,4);
for(const id of [...CHIME_ORDER,"post"])assert.equal(ringChime(c,id).coins,0);
for(const bad of [null,[],{}, {stage:-1},{stage:5},{stage:2.2},{stage:"4"}])assert.equal(decodeChimes({},bad),null);
registerCheckpointPart("marsh-chimes",encodeChimes,decodeChimes,applyChimes,true);
registerCheckpointPart("required",()=>({ok:true}),(_,raw)=>raw?.ok===true?raw:null,()=>{});
const mk=()=>({player:{x:430,y:2020,hp:100,maxHp:100,stamina:94,coins:0,facing:1,inVehicle:false,inBoat:false}, travel:newTravel(),cart:{x:2820,y:1740,angle:0},boat:{x:620,y:2340,angle:0},questIndex:0,dayPhase:.22,shards:SHARDS.map(s=>({...s})),enemies:[{kind:"warden",x:520,y:600,hp:140,maxHp:140}],discovered:new Set(["harbor"]),marshChimes:newChimes()});
const a=mk();a.player.coins=30;a.marshChimes.stage=4;
const d=snapshot(a),b=mk();restore(b,d);assert.deepEqual(snapshot(b),d);
assert.equal(ringChime(b.marshChimes,"star").coins,0);
const old=structuredClone(d);delete old.parts["marsh-chimes"];
restore(b,old);assert.equal(b.marshChimes.stage,0);assert.equal(b.player.coins,30);
for(const corrupt of [o=>o.parts["marsh-chimes"]={stage:5},o=>delete o.parts.required,o=>o.parts.unsupported={}]){
 const bad=structuredClone(d);corrupt(bad);bad.p.coins=9999;
 assert.throws(()=>restore(b,bad));assert.equal(b.player.coins,30);assert.equal(b.marshChimes.stage,0);
}
console.log("marsh-chimes: dry separate stations; ordered riddle, retry, one payout, save migration and strict rejection verified.");