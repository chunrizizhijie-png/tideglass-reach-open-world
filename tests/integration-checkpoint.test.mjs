import assert from "node:assert/strict";
import { SHARDS } from "../game/src/world.js";
import { newTravel } from "../game/src/travel-motion.js";
import { registerCheckpointPart, snapshot, restore } from "../game/src/travel-checkpoint.js";
import { newCombat, encodeCombat, decodeCombat, applyCombat } from "../game/src/combat.js";
import { newManifest, serializeTradeCargo, decodeTradeCargo } from "../game/src/activities.js";
import { encodeEastRelay, decodeEastRelay, applyEastRelay } from "../game/src/eastreach.js";

registerCheckpointPart("combat",encodeCombat,decodeCombat,applyCombat);
registerCheckpointPart("provisions",serializeTradeCargo,decodeTradeCargo,(s,p)=>{s.provisions=p;});
registerCheckpointPart("east-relay",encodeEastRelay,decodeEastRelay,applyEastRelay);
const state=()=>({player:{x:430,y:2020,hp:78,maxHp:100,stamina:91,coins:17,facing:1,inVehicle:false,inBoat:false},travel:newTravel(),
  cart:{x:2820,y:1740,angle:0,speed:0},boat:{x:620,y:2340,angle:0,speed:0},questIndex:0,dayPhase:.22,
  shards:SHARDS.map(x=>({...x})),enemies:[{kind:"warden",x:520,y:600,hp:140,maxHp:140}], combat:newCombat(),
  provisions:newManifest(),eastRelay:{tide:false,lens:false,lit:false},discovered:new Set(["harbor"]),lit:false,won:false});
const source=state();
source.player.coins=125;source.combat.pips=2;
source.provisions={fish:4,ore:3,meals:2,delivered:1};
source.eastRelay={tide:true,lens:true,lit:true};
const good=snapshot(source), target=state();
restore(target,good);
assert.deepEqual(snapshot(target),good);
for(const corrupt of [
  d=>d.parts.provisions.ore=13,d=>d.parts.provisions=null,
  d=>d.parts["east-relay"]={tide:false,lens:true,lit:true},
  d=>d.parts.combat.sparks=4,d=>delete d.parts.provisions
]){
  const bad=structuredClone(good);corrupt(bad);bad.p.coins=9999;
  assert.throws(()=>restore(target,bad));
  assert.deepEqual(snapshot(target),good,"invalid save must not mutate the live state");
}
console.log("integration-checkpoint: combat, provisions and east-relay round trips and atomic rejection passed.");
