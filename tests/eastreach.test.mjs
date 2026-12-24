import assert from "node:assert/strict";
import { WORLD, LANDMARKS, QUESTS, ROAD, HOUSES, NPCS, SHARDS, inWater, biomeAt } from "../game/src/world.js";
import { EAST_BIOMES, EAST_SITES, EAST_HOUSES, EAST_NPCS, EAST_ROADS, TIDECUT, LOCK_SPAN, encodeEastRelay, decodeEastRelay, applyEastRelay, cutGeometry, eastWater, workRelay } from "../game/src/eastreach.js";

assert.equal(WORLD.w,5000); assert.equal(WORLD.h,2600);
assert.equal(new Set(LANDMARKS.map(s=>s.id)).size, LANDMARKS.length);
for(const s of EAST_SITES){
  assert.ok(LANDMARKS.includes(s)); assert.ok(!inWater(s.x,s.y));
  assert.ok(EAST_BIOMES.includes(biomeAt(s.x,s.y)));
}
for (const n of EAST_NPCS) assert.ok(NPCS.includes(n) && !inWater(...n.home));
for (const h of EAST_HOUSES) assert.ok(HOUSES.includes(h) && !inWater(h[0],h[1]));
assert.equal(SHARDS.length,24); assert.equal(QUESTS.length,8);
for(const shard of SHARDS) assert.ok(shard.x<3600&&!inWater(shard.x,shard.y));
for(const q of QUESTS) if(q.target) assert.ok(!EAST_SITES.some(s=>s.id===q.target));

// Build a small physical road graph and walk it from the original Lantern Road.
const graph=new Map();
function connect(a,b){
 const k=a.join(","),z=b.join(",");
 if(!graph.has(k))graph.set(k,new Set());if(!graph.has(z))graph.set(z,new Set());
 graph.get(k).add(z);graph.get(z).add(k);
}
for(const r of [ROAD,...EAST_ROADS])for(let i=1;i<r.length;i++)connect(r[i-1],r[i]);
const visited=new Set(), queue=[ROAD[0].join(",")];
while(queue.length){const k=queue.pop();if(visited.has(k))continue;visited.add(k);queue.push(...(graph.get(k)||[]));}
for(const s of EAST_SITES) assert.ok(visited.has([s.x,s.y].join(",")),s.name+" connected to original road");
for(const r of EAST_ROADS) for(let i=1;i<r.length;i++){
 const [ax,ay]=r[i-1],[bx,by]=r[i],n=Math.ceil(Math.hypot(bx-ax,by-ay)/4);
 for(let j=0;j<=n;j++){const x=ax+(bx-ax)*j/n,y=ay+(by-ay)*j/n;
   assert.ok(!inWater(x,y),"dry path at "+[x,y]);
 }
}
assert.ok(cutGeometry(LOCK_SPAN.x,LOCK_SPAN.y)); assert.ok(!eastWater(LOCK_SPAN.x,LOCK_SPAN.y));
for(const [x,y] of TIDECUT.slice(1,-1))if(y!==LOCK_SPAN.y)assert.ok(inWater(x,y));
for(const order of [["gaugewheel","glassward"],["glassward","gaugewheel"]]){
 const log={}; let coins=0;
 assert.equal(workRelay("semaphore",log).coins,0);
 for(const id of order){coins+=workRelay(id,log).coins;coins+=workRelay(id,log).coins;}
 coins+=workRelay("semaphore",log).coins;coins+=workRelay("semaphore",log).coins;
 assert.equal(coins,35);assert.deepEqual(log,{tide:true,lens:true,lit:true});
}
assert.equal(decodeEastRelay({}, {tide:false,lens:false,lit:true}),null);
assert.equal(decodeEastRelay({}, {tide:1,lens:true,lit:true}),null);
const next={};applyEastRelay(next, decodeEastRelay(next, encodeEastRelay({eastRelay:{tide:true,lens:true,lit:true}})));
assert.equal(workRelay("semaphore",next.eastRelay).coins,0);
console.log("Eastreach: 3 reachable sites, 5 dry trail legs, lock crossing, both relay orders, and one-time payout verified.");