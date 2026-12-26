import assert from "node:assert/strict";
import test from "node:test";
import { SHARDS, LANDMARKS, inWater } from "../game/src/world.js";
import { newTravel } from "../game/src/travel-motion.js";
import { registerCheckpointPart, snapshot, restore } from "../game/src/travel-checkpoint.js";
import {
  SIGNAL_ROUTE, SIGNAL_LENSES, SIGNAL_BEACON, SIGNAL_RADIUS, SIGNAL_REWARD, SIGNAL_PERIOD,
  newSignalWeave, signalTarget, signalUnlocked, signalFocus, signalComplete, signalBeam,
  tickSignalWeave, interactSignalWeave, encodeSignalWeave, decodeSignalWeave, applySignalWeave,
} from "../game/src/signal-weave.js";
import { queueSignalVista } from "../game/src/signal-art.js";

const initial = () => ({
  player: { x: 600, y: 2140, hp: 100, maxHp: 100, stamina: 100, coins: 7, facing: 1, inBoat:false,inVehicle:false },
  cart:{x:2820,y:1740,angle:0}, boat:{x:620,y:2340,angle:0},
  questIndex:0, dayPhase:.17, shards: SHARDS.map(s=>({...s})),
  enemies:[], collected:0, discovered:new Set(["harbor"]), travel:newTravel(),
  signalWeave:newSignalWeave(),
});
const walk=(state,p)=>Object.assign(state.player,{x:p.x,y:p.y});
const getShard=state=>{state.shards[21].taken=true;state.collected=1;};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const stepClock=(state,ms)=>{for(let left=ms;left>0;left-=100)tickSignalWeave(state,Math.min(left,100));};

test("three reachable dry lenses climb away from the first shard, without overlapping activation areas",()=>{
  const first=SHARDS[21];
  assert.ok(dist(first,SIGNAL_LENSES[0])<130);
  const village=LANDMARKS.find(x=>x.id==="village");
  for(let i=1;i<SIGNAL_ROUTE.length;i++){
    const a=SIGNAL_ROUTE[i-1],b=SIGNAL_ROUTE[i];
    assert.ok(dist(a,b)>SIGNAL_RADIUS*2);
    assert.ok(dist(b,village)<dist(a,village));
    for(let j=0;j<=100;j++){
      const f=j/100;assert.equal(inWater(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f),false);
    }
  }
  assert.equal(SIGNAL_ROUTE.at(-1),SIGNAL_BEACON);
});

test("the player catches the actual beam in its aligned window; misses do not lock, consume or reward",()=>{
  const s=initial();walk(s,SIGNAL_LENSES[0]);
  assert.equal(signalUnlocked(s),false);
  assert.equal(signalBeam(s,0),null);
  assert.equal(interactSignalWeave(s),null);
  getShard(s);
  assert.equal(signalTarget(s),SIGNAL_LENSES[0]);
  assert.equal(signalFocus(s),SIGNAL_LENSES[0]);
  stepClock(s,SIGNAL_PERIOD/4);
  const miss=signalBeam(s,0);
  assert.equal(miss.aligned,false);
  assert.ok(dist(miss.to,miss.receiver)>40);
  assert.match(interactSignalWeave(s).text,/Try again/);
  assert.equal(s.signalWeave.stage,0);
  assert.equal(s.player.coins,7);
  assert.equal(s.questIndex,0);
  assert.equal(s.collected,1);
  stepClock(s,SIGNAL_PERIOD/4);
  assert.equal(signalBeam(s,0).aligned,true);
  assert.deepEqual(signalBeam(s,0).to,SIGNAL_LENSES[1]);
  assert.equal(interactSignalWeave(s).locked,true);
  assert.equal(s.signalWeave.stage,1);
  assert.equal(signalBeam(s,0).locked,true);
  assert.deepEqual(signalBeam(s,0).to,SIGNAL_LENSES[1]);
  assert.equal(signalBeam(s,2),null);
});

test("out-of-order, remote, mounted and modal attempts cannot complete the relay",()=>{
  const s=initial();getShard(s);
  walk(s,SIGNAL_LENSES[2]);assert.equal(interactSignalWeave(s),null);
  walk(s,{x:2000,y:1000});assert.equal(signalFocus(s),null);
  walk(s,SIGNAL_LENSES[0]);
  for(const field of ["inVehicle","inBoat"]){
    s.player[field]=true;assert.equal(interactSignalWeave(s),null);s.player[field]=false;
  }
  for(const field of ["showMap","showQuests"]){
    s[field]=true;assert.equal(interactSignalWeave(s),null);s[field]=false;
  }
  s.travel.open=true;assert.equal(interactSignalWeave(s),null);s.travel.open=false;
  s.travel.flight={};assert.equal(interactSignalWeave(s),null);s.travel.flight=null;
  assert.equal(s.signalWeave.stage,0);
  for(const lens of SIGNAL_LENSES){
    walk(s,lens);assert.equal(interactSignalWeave(s).locked,true);
  }
  assert.equal(signalComplete(s),true);
  assert.equal(s.player.coins,7+SIGNAL_REWARD);
  for(const lens of SIGNAL_LENSES){walk(s,lens);assert.equal(interactSignalWeave(s),null);}
  assert.equal(s.player.coins,7+SIGNAL_REWARD);
  assert.equal(s.questIndex,0);assert.equal(s.collected,1);
});

test("optional checkpoint preserves the locks, accepts a genuine preceding version and rejects corruption atomically",()=>{
  registerCheckpointPart("signal-weave",encodeSignalWeave,decodeSignalWeave,applySignalWeave,true);
  const source=initial();getShard(source);
  walk(source,SIGNAL_LENSES[0]);interactSignalWeave(source);
  const saved=snapshot(source);
  const other=initial();restore(other,saved);
  assert.deepEqual(snapshot(other),saved);
  assert.equal(other.signalWeave.stage,1);
  assert.equal(signalBeam(other,0).locked,true);
  for(const bad of [null,{stage:-1},{stage:4},{stage:1.2},{stage:1,phase:1}]){
    const corrupt=structuredClone(saved);corrupt.parts["signal-weave"]=bad;corrupt.p.coins=9999;
    assert.throws(()=>restore(other,corrupt));
    assert.deepEqual(snapshot(other),saved);
  }
  const older=structuredClone(saved);delete older.parts["signal-weave"];
  restore(other,older);
  assert.equal(other.signalWeave.stage,0);assert.equal(other.player.coins,7);
  for(const p of SIGNAL_LENSES){walk(other,p);interactSignalWeave(other);}
  const done=snapshot(other);
  restore(source,done);
  assert.equal(signalComplete(source),true);
  walk(source,SIGNAL_LENSES[2]);assert.equal(interactSignalWeave(source),null);
  assert.equal(source.player.coins,done.p.coins);
});

test("perspective art is real depth-sorted world geometry whose light path derives from live progress",()=>{
  const s=initial();const cmds=[];
  const scene=Object.fromEntries(["poly","line","box","cone","label"].map(key=>[key,(...a)=>cmds.push([key,...a])]));
  queueSignalVista(scene,null,s,600);assert.equal(cmds.length,0);
  getShard(s);walk(s,SIGNAL_LENSES[0]);
  const before=structuredClone(s.signalWeave);
  queueSignalVista(scene,null,s,600);
  assert.ok(cmds.some(c=>c[0]==="label"&&c[1]==="E · CATCH LIGHT"));
  assert.ok(cmds.some(c=>c[0]==="line"&&c[1][0][0]===SIGNAL_LENSES[0].x&&c[1][1][0]===SIGNAL_LENSES[1].x));
  assert.deepEqual(s.signalWeave,before);
  for(const p of SIGNAL_LENSES){walk(s,p);interactSignalWeave(s);}
  cmds.length=0;queueSignalVista(scene,null,s,600);
  assert.ok(cmds.some(c=>c[0]==="label"&&c[1]==="COURIER BEACON · LIT"));
  assert.ok(cmds.some(c=>c[0]==="line"&&c[1][0][0]===SIGNAL_BEACON.x&&c[1].at(-1)[2]>200));
});
