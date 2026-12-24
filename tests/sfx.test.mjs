import assert from "node:assert/strict";
import {test} from "node:test";
import {createSfx} from "../game/src/sfx.js";
function fixture(){
  let contexts=0,resumes=0,starts=0,stops=0;
  const param=()=>({value:0,cancelScheduledValues(){},setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
  const node=()=>({connect(){},disconnect(){}});
  const context={sampleRate:48000,currentTime:1,state:"suspended",destination:node(),
    createGain(){return {...node(),gain:param()};},
    createBiquadFilter(){return {...node(),frequency:param(),Q:param()};},
    createBuffer(ch,n,sr){return {duration:n/sr,getChannelData(){return new Float32Array(n);}};},
    createBufferSource(){return {...node(),start(){starts++;},stop(){stops++;this.onended?.();}};},
    resume(){resumes++;this.state="running";return Promise.resolve();}};
  return {factory:()=>{contexts++;return context;},counters:()=>({contexts,resumes,starts,stops}),context};
}
test("shot mode creates no audio and the normal game never starts audio before unlocking",async()=>{
 const f=fixture(),shot=createSfx({disabled:true,contextFactory:f.factory});
 await shot.unlock();assert.equal(shot.cue("shard"),false);assert.equal(f.counters().contexts,0);
 const live=createSfx({contextFactory:f.factory});assert.equal(live.cue("quest"),false);assert.equal(f.counters().contexts,0);
 await live.unlock();await live.unlock();assert.equal(f.counters().contexts,1);assert.equal(f.counters().resumes,1);
 assert.equal(live.cue("shard"),true);assert.equal(f.counters().starts,2);
});
test("pause and mute immediately stop active noise and block new cues",async()=>{
 const f=fixture(),sound=createSfx({contextFactory:f.factory});await sound.unlock();
 sound.cue("hit");sound.setPaused(true);assert.equal(sound.status().active,0);assert.equal(f.counters().stops,2);
 assert.equal(sound.cue("quest"),false);sound.setPaused(false);
 sound.setMuted(true);assert.equal(sound.cue("attack"),false);sound.setMuted(false);
 sound.setVolume(0);assert.equal(sound.cue("shard"),false);
 sound.setVolume(2);assert.equal(sound.status().volume,1);assert.equal(sound.cue("hurt"),true);
});
test("step feedback depends on distance rather than time; invalid stride resets",async()=>{
 const f=fixture(),sound=createSfx({contextFactory:f.factory});await sound.unlock();
 sound.walk(500,"grass");sound.walk(10,"grass");sound.walk(0,"grass");assert.equal(f.counters().starts,0);
 for(let i=0;i<4;i++)sound.walk(18,"grass");assert.ok(f.counters().starts>0);
 const n=f.counters().starts;for(let i=0;i<200;i++)sound.walk(0,"grass");assert.equal(f.counters().starts,n);
});
test("sound prefs are bounded and restored, and missing storage does not interrupt game",()=>{
 let raw=JSON.stringify({volume:2,muted:true});const storage={getItem:()=>raw,setItem:(_key,v)=>raw=v};
 const a=createSfx({storage}),b=createSfx({storage:{getItem(){throw Error("denied")},setItem(){throw Error("denied")}}});
 assert.equal(a.status().volume,1);assert.equal(a.status().muted,true);a.setMuted(false);a.setVolume(.22);
 assert.deepEqual(JSON.parse(raw),{volume:.22,muted:false});b.setVolume(.2);assert.equal(b.status().volume,.2);
});
