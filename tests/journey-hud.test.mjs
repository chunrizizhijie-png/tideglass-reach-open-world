import assert from "node:assert/strict";
import test from "node:test";
import { guidanceLayout, guidancePath, pathLength, objectiveCopy, echoCopy, controlCopy } from "../game/src/quest-guidance.js";
import { LANDMARKS, QUESTS, SHARDS, inWater } from "../game/src/world.js";
import { HARBOR_START, newOpening, openingGuidance } from "../game/src/onboarding.js";
import { ECHO_LANTERN, ECHO_WAYPOINTS, ECHO_REWARD, invokeEcho, advanceEcho, newEcho } from "../game/src/tideglass-echo.js";
import { eastRelayRoute } from "../game/src/eastreach.js";

const village=LANDMARKS.find(x=>x.id==="village");
const state=()=>({
  player:{...HARBOR_START,coins:0,hp:100,maxHp:100,stamina:80,inBoat:false,inVehicle:false},
  questIndex:0, collected:0, tideglassEcho:newEcho(), opening:newOpening(),
  shards:SHARDS.map(x=>({...x})), travel:{}, objective:village,
  eastRelay:{tide:false,lens:false,lit:false},
});

test("fresh objective promises one collectible, not unearned coin payout; campaign displays real quest reward",()=>{
  const s=state(), guide=openingGuidance(s);
  const opening=objectiveCopy(s,{...s,openingGuide:guide,objective:guide.target},null);
  assert.equal(opening.action,"Find your first shard");
  assert.equal(opening.rewardLabel,"1 SHARD");
  assert.match(opening.hint,/no pickup key/);
  for(let i=0;i<QUESTS.length;i++){
    const q=objectiveCopy({...s,questIndex:i},s,null);
    assert.equal(q.rewardLabel,"+"+QUESTS[i].reward+" COINS");
  }
  const east={...s,player:{...s.player,x:4474,y:1133}};
  const relay=eastRelayRoute(east);
  assert.match(objectiveCopy(east,{...east,objective:relay.target},relay).chapter,/FOG-SIGNAL RELAY/);
  assert.equal(objectiveCopy(east,{...east,objective:relay.target},relay).rewardLabel,"+35 COINS");
});

test("nearby Echo callout is availability-gated; live stage and reward track actual progression",()=>{
  const s=state();
  assert.equal(echoCopy(s),null);
  s.collected=1;
  s.player.x=ECHO_LANTERN.x;s.player.y=ECHO_LANTERN.y;
  const available=echoCopy(s);
  assert.equal(available.stage,0);assert.match(available.hint,/^H /);
  assert.equal(available.rewardLabel,"+"+ECHO_REWARD+" COINS");
  assert.match(invokeEcho(s),/revealed/);
  assert.equal(echoCopy(s).stage,1);
  assert.match(echoCopy(s).detail,/1\/3.*The Crossing/);
  for(let i=0;i<ECHO_WAYPOINTS.length;i++){
    s.player.x=ECHO_WAYPOINTS[i].x;s.player.y=ECHO_WAYPOINTS[i].y;
    advanceEcho(s);
    if(i+1<ECHO_WAYPOINTS.length)assert.equal(echoCopy(s).stage,i+2);
  }
  assert.equal(echoCopy(s),null);
  assert.equal(s.player.coins,ECHO_REWARD);
  s.tideglassEcho=newEcho();s.player.x=0;s.player.y=0;
  assert.equal(echoCopy(s),null);
  s.player.x=ECHO_LANTERN.x;s.player.y=ECHO_LANTERN.y;s.player.inBoat=true;
  assert.equal(echoCopy(s),null);
});

test("north-up navigation avoids a long water shortcut when a genuinely dry longer road exists",()=>{
  const player={x:200,y:600};
  const harbor=LANDMARKS.find(x=>x.id==="harbor");
  const path=guidancePath(player,harbor);
  const direct=Math.hypot(player.x-harbor.x,player.y-harbor.y);
  assert.ok(path.length>2 && pathLength(path)>direct*1.5);
  for(let i=1;i<path.length;i++)for(let t=0;t<=1;t+=.01){
    const a=path[i-1],b=path[i];
    assert.equal(inWater(a.x*(1-t)+b.x*t,a.y*(1-t)+b.y*t),false);
  }
  assert.equal(guidancePath({...player,inBoat:true},harbor).length,2);
});

test("layout leaves clear space for the world and chart, changing controls for actual modes",()=>{
  for(const w of [480,640,720,800,1280,1600]){
    const l=guidanceLayout({w,h:800});
    assert.ok(l.margin+l.cardWidth<l.map.x);
    assert.equal(l.map.y,l.margin+24);
    assert.ok(l.map.x+l.map.w<=w-l.margin);
    assert.ok(l.controlWidth<=w-l.margin*2);
  }
  const s=state();
  assert.match(controlCopy(s,true,true).detail,/hold mouse/);
  assert.equal(controlCopy(s,true,true).keys.at(-1)[1],"Chart");
  assert.equal(controlCopy(s,false,true).keys.at(-1)[1],"Vista");
  s.questIndex=3;
  assert.deepEqual(controlCopy(s,true,false).keys.map(x=>x[0]),["WASD","Space","Z","X"]);
  s.player.inVehicle=true;
  assert.equal(controlCopy(s,true,false).keys[0][1],"Steer");
});
