import assert from "node:assert/strict";
import { guidancePath, pathLength, routeReading, objectiveCopy, guidanceLayout } from "../game/src/quest-guidance.js";
import { LANDMARKS, SHARDS, inWater } from "../game/src/world.js";
import { eastRelayRoute } from "../game/src/eastreach.js";

const village = LANDMARKS.find(p => p.id === "village");
const harbor = { x:430, y:2020 };
const shard = SHARDS[21];
function assertDryPath(points) {
  for (let i=1;i<points.length;i++) {
    for (let j=0;j<=64;j++) {
      const t=j/64;
      assert.equal(inWater(points[i-1].x*(1-t)+points[i].x*t, points[i-1].y*(1-t)+points[i].y*t),false);
    }
  }
}
for (const start of [harbor, shard, {x:760,y:1980}]) {
  const points=guidancePath(start,village);
  assert.ok(points.length>2, "village path must follow the road rather than Fen Pool");
  assert.deepEqual(points[0],{x:start.x,y:start.y});
  assert.deepEqual(points.at(-1),{x:village.x,y:village.y});
  assertDryPath(points);
  assert.equal(routeReading(start,village).metres,Math.round(pathLength(points)/10));
}
const direct=guidancePath(harbor,shard);
assert.equal(direct.length,2);
assert.equal(routeReading(harbor,shard).direction,"SE");
assert.equal(guidancePath({...harbor,inBoat:true},village).length,2);
assert.equal(routeReading(harbor,null),null);
assert.deepEqual(guidancePath(harbor,null),[]);
const base={player:harbor,questIndex:0, collected:0, objective:village};
const guide={title:"First delivery",text:"Walk over the shard",controls:"WASD",target:shard};
const opening=objectiveCopy(base,{...base,objective:shard,openingGuide:guide},null);
assert.equal(opening.action,"First delivery");
assert.match(opening.chapter,/STORY 01\/08/);
assert.equal(opening.detail,guide.text);
assert.equal(base.objective,village);
const after=objectiveCopy(base,base,null);
assert.equal(after.action,"Reach Lanternwick Village");
assert.match(after.hint,/Lantern Road/);
assert.equal(objectiveCopy({...base,questIndex:1,collected:3},{...base,objective:shard},null).action,"Gather tideglass 3/5");
const relayState={...base,player:{x:4474,y:1133},eastRelay:{tide:false,lens:false,lit:false}};
const relay=eastRelayRoute(relayState);
assert.equal(objectiveCopy(relayState,{...relayState,objective:relay.target},relay).action,"Collect the amber lens");
assert.equal(objectiveCopy({...base,questIndex:4},base,null).action,"Board Pip's sail-cart");
assert.equal(objectiveCopy({...base,questIndex:4,player:{...harbor,inVehicle:true}},base,null).action,"Drive to Dune Market");
assert.equal(objectiveCopy({...base,questIndex:8},base,null),null);
for (const w of [480,640,800,1024,1280,1600]) {
  const l=guidanceLayout({w,h:800});
  assert.ok(l.margin+l.cardWidth<l.map.x,"HUD and chart must not overlap");
  assert.ok(l.map.x+l.map.w<=w);
}
console.log("Quest guidance: dry harbor/village road, first-shard route, chapter+relay actions, journey distance/cardinal direction and HUD layout verified.");
