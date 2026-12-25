import assert from "node:assert/strict";
import { queueVistaActors, actorCutawayOpacity } from "../game/src/vista-actors.js";
import { LANDMARKS, SHARDS, NPCS, inWater, seededRandom } from "../game/src/world.js";
import { roster, newCombat, warning, contains } from "../game/src/combat.js";
import { newTravel } from "../game/src/travel-motion.js";
import { newChimes } from "../game/src/marsh-chimes.js";
import { newEncounters } from "../game/src/encounters.js";

const player={x:600,y:2140,coins:0,hp:100,stamina:100,inVehicle:false,inBoat:false};
const state={
  player, combat:newCombat(), travel:newTravel(), marshChimes:newChimes(), encounters:newEncounters(2),
  eastRelay:{tide:false,lens:false,lit:false}, cart:{x:2820,y:1740,angle:0,speed:0},
  boat:{x:620,y:2340,angle:0,speed:0}, npcs:NPCS.map(p=>({...p})),
  enemies:roster(seededRandom("vista-qa"),inWater), shards:SHARDS.map(p=>({...p})),
  objective:{...SHARDS[21]}, openingGuide:{title:"Find your first shard"},
};
function audit(state, center=player) {
  const polys=[], lines=[], labels=[];
  const cam={x:center.x-270,y:center.y,z:140,w:1280,h:800,focal:700,
    project:(x,y,z)=>({x:640+y-center.y,y:550-z,depth:x-center.x+270}),
    cameraPoint:(x,y,z)=>({x:y-center.y,y:z,z:x-center.x+270})};
  const verify=(points)=>{assert.ok(points.length>=2);for(const p of points){assert.equal(p.length,3);assert.ok(p.every(Number.isFinite));}};
  const scene={poly(p,color,stroke){verify(p);assert.equal(typeof color,"string");polys.push({p,color,stroke});},
    line(p,color,width){verify(p);assert.equal(typeof color,"string");assert.ok(width>0);lines.push({p,color,width});},
    label(text,x,y,z,color){assert.ok([x,y,z].every(Number.isFinite));labels.push({text,x,y,z,color});}};
  const before=JSON.stringify(state);
  queueVistaActors(scene,cam,state,1300);
  assert.equal(JSON.stringify(state),before,"renderer must not alter saved/simulation data");
  return {polys,lines,labels};
}
let output=audit(state);
assert.ok(output.polys.length>240,"mesh is faceted geometry, not a sprite");
const label=output.labels.find(v=>v.text.includes("FIRST SHARD"));
assert.deepEqual([label.x,label.y],[SHARDS[21].x,SHARDS[21].y]);
assert.ok(output.polys.some(v=>v.color==="#a54439"||v.p.some(([x,y,z])=>Math.hypot(x-player.x,y-player.y)<25&&z>60)));
state.shards[21].taken=true;
assert.ok(!audit(state).labels.some(v=>v.text.includes("FIRST SHARD")));

const boss=state.enemies.find(f=>f.kind==="warden");
player.x=boss.x+140;player.y=boss.y;
boss.cycle=1;boss.tell=warning(boss,player);
assert.equal(boss.tell.label,"HOLLOW RING");
assert.equal(contains(boss.tell.zones[0],boss),false);
output=audit(state,player);
const warningFaces=output.polys.filter(p=>p.color==="rgba(194,62,43,.34)");
assert.equal(warningFaces.length,32);
for(const face of warningFaces) {
  for(const [x,y,z] of face.p) {
    assert.ok(Math.hypot(x-boss.x,y-boss.y)>=71.99,"no polygon fills safe center");
    assert.equal(z,1.5);
  }
}
state.cart.x=player.x;state.cart.y=player.y;player.inVehicle=true;
assert.ok(audit(state,player).polys.length>100);
player.inVehicle=false;player.inBoat=true;state.boat.x=player.x;state.boat.y=player.y;
assert.ok(audit(state,player).polys.length>100);
player.inBoat=false;state.travel.flight={heading:.3,height:60};
assert.ok(audit(state,player).polys.some(v=>v.p.some(p=>p[2]>110)));
console.log("Vista actors: true world vertices, live collectible, hollow-ring safe center, mounted/flight geometry and non-mutating renderer verified.");

const view={x:0,y:0};
const courier={x:270,y:0};
assert.equal(actorCutawayOpacity(view,courier,{x:380,y:0}),1,"front threat never fades");
assert.equal(actorCutawayOpacity(view,courier,{x:110,y:200}),1,"side NPC never fades");
assert.equal(actorCutawayOpacity(view,courier,{x:260,y:0}),1,"close threat remains readable");
assert.ok(actorCutawayOpacity(view,courier,{x:34,y:0})<.25,"central behind-camera obstruction fades");
assert.ok(actorCutawayOpacity({x:270,y:270},courier,{x:270,y:230})<.25,"cutaway follows camera orbit");
