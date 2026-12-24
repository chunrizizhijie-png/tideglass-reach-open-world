import assert from "node:assert/strict";
import { WORLD, SEA, SHARDS, QUESTS, inWater } from "../game/src/world.js";
import { POSTS, nearbyPost, discoverPost, newTravel, startFlight, stepFlight, onLanternRoad, stepVehicle } from "../game/src/travel-motion.js";
import { CHECKPOINT_KEY, checkpoint, snapshot, restore, registerCheckpointPart } from "../game/src/travel-checkpoint.js";
import { travelInput } from "../game/src/travel.js";

function state() {
  return {player:{x:430,y:2020,hp:78,maxHp:100,stamina:91,coins:17,facing:-1,inVehicle:false,inBoat:false}, travel:newTravel(),
    cart:{x:2820,y:1740,angle:0,speed:0},boat:{x:620,y:2340,angle:0,speed:0},
    questIndex:0,dayPhase:.22,shards:SHARDS.map(x=>({...x})), enemies:[{kind:"warden",x:520,y:600,hp:140,maxHp:140}],
    discovered:new Set(["harbor"]),lit:false,won:false};
}
const s=state();
for(const p of POSTS) { assert(!inWater(p.x,p.y)); assert(p.x>0&&p.x<WORLD.w&&p.y>0&&p.y<WORLD.h); }
assert.equal(nearbyPost(s.player).id,"quay");assert.equal(discoverPost(s).id,"quay");assert(!discoverPost(s));
assert.match(startFlight(s,1),/Visit that mast/);
Object.assign(s.player,{x:POSTS[1].x,y:POSTS[1].y,inVehicle:true});assert(!discoverPost(s));assert.match(startFlight(s,0),/on foot/);
s.player.inVehicle=false;assert.equal(discoverPost(s).id,"green");assert.match(startFlight(s,1),/already/);
assert.equal(startFlight(s,0),""); assert(s.travel.flight);
assert(stepFlight(s,16));assert(s.player.x<POSTS[1].x && s.player.x>POSTS[0].x);
while(s.travel.flight)stepFlight(s,16);
assert.equal(s.travel.trips,1);assert.equal(s.player.x,POSTS[0].x);assert.equal(s.questIndex,0);
assert.deepEqual([...s.travel.seen],["quay","green"]);assert(!stepFlight(s,16));
s.player.x=1600;s.player.y=600;assert.match(startFlight(s,0),/on foot/);

assert(onLanternRoad(1420,1280));assert(!onLanternRoad(2650,550));
const car={x:3000,y:600,speed:0,angle:0}; const up=new Set(["arrowup"]);
for(let n=0;n<240;n++) stepVehicle(car,false,up,16);
assert(car.speed<=270&&car.speed>=269);
const road={x:1750,y:1330,speed:460,angle:0};stepVehicle(road,false,up,16);assert(road.speed>460);
const boat={x:600,y:SEA.y+42,angle:-Math.PI/2,speed:300};
for(let n=0;n<60;n++) stepVehicle(boat,true,up,16);
assert(boat.y>=SEA.y+42);
const edge={x:1619.99,y:980,speed:240,angle:0};stepVehicle(edge,false,up,16);assert(!inWater(edge.x,edge.y));
const steer={x:1200,y:900,speed:120,angle:0};stepVehicle(steer,false,new Set(["arrowright"]),16);assert(steer.angle>0);
for(let n=0;n<240;n++)stepVehicle(steer,false,new Set(),16);assert(steer.speed<1);

s.shards[2].taken=true;s.enemies[0].hp=-4;s.questIndex=4;s.travel.trips=9;
let raw;const store=()=>({getItem:k=>k===CHECKPOINT_KEY?raw:null,setItem:(k,v)=>{assert.equal(k,CHECKPOINT_KEY);raw=v;}});
assert(!checkpoint(s,true,store).ok);assert(checkpoint(s,false,store).ok);
const restored=state();assert(checkpoint(restored,true,store).ok);assert.equal(restored.collected,1);
assert.deepEqual(snapshot(restored),snapshot(s));
const original=structuredClone(snapshot(restored));
for (const mutation of [d=>d.p.coins=-2,d=>d.p.x=NaN,d=>d.enemies[0].hp="dead",d=>d.quest=QUESTS.length+1,d=>d.taken=[37],d=>d.discovered=["ghost"],d=>d.masts=["ghost"],d=>d.version=99]) {
  const bad=structuredClone(original);mutation(bad);assert.throws(()=>restore(restored,bad));assert.deepEqual(snapshot(restored),original);
}
assert(!checkpoint(s,false,()=>{throw Error("disabled");}).ok);
assert(!checkpoint(s,true,()=>({getItem:()=>"{not json"})).ok);
assert.equal(travelInput(s,{key:"e"},()=>{}),false);assert.equal(travelInput(s,{key:"t"},()=>{}),true);assert(s.travel.open);
assert(travelInput(s,{key:"e"},()=>{}));assert(travelInput(s,{key:"Escape"},()=>{}));assert(!s.travel.open);

registerCheckpointPart("extra-test",s=>s.extra??3,(_,value)=>{if(!Number.isSafeInteger(value))throw Error();return value;},(s,n)=>{s.extra=n;});
s.extra=13;const ext=snapshot(s);const dst=state();dst.extra=9;
const corrupt=structuredClone(ext);corrupt.parts["extra-test"]="no";assert.throws(()=>restore(dst,corrupt));assert.equal(dst.extra,9);
restore(dst,ext);assert.equal(dst.extra,13);assert.throws(()=>restore(dst,original));assert.throws(()=>registerCheckpointPart("extra-test",()=>{},()=>{},()=>{}));
console.log("travel.test: route gating, flight, terrain, controls, storage round-trip and invalid saves passed.");
