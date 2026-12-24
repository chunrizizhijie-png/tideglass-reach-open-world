import { WORLD, QUESTS, LANDMARKS } from "./world.js";
import { POSTS } from "./travel-motion.js";

export const CHECKPOINT_KEY="tideglass-reach:waybill:v1";
const n=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
const integer=(x,min,max)=>Number.isInteger(x)&&n(x,min,max);
const position=v=>v&&n(v.x,0,WORLD.w)&&n(v.y,0,WORLD.h);
const vehicle=v=>position(v)&&Number.isFinite(v.angle);
const ids=(xs,allowed)=>Array.isArray(xs)&&xs.length<=allowed.length&&new Set(xs).size===xs.length&&xs.every(x=>allowed.includes(x));
const parts=new Map();
// Independent extensions may opt in. Each decoder validates and builds a
// patch *before* any live mutation; apply must be a simple assignment.
export function registerCheckpointPart(key, encode, decode, apply, optional = false) {
  if (!/^[a-z][a-z0-9-]{0,40}$/.test(key)||parts.has(key)) throw Error("Duplicate/invalid checkpoint key");
  parts.set(key,{encode,decode,apply,optional:optional===true});
}
export function snapshot(s) {
  const p=s.player;
  return {version:1, p:{x:p.x,y:p.y,hp:p.hp,stamina:p.stamina,coins:p.coins,facing:p.facing,
    riding:p.inVehicle?"cart":p.inBoat?"boat":"foot"}, cart:{x:s.cart.x,y:s.cart.y,angle:s.cart.angle},
    boat:{x:s.boat.x,y:s.boat.y,angle:s.boat.angle},quest:s.questIndex, taken:s.shards.filter(x=>x.taken).map(x=>x.id),
    enemies:s.enemies.map(e=>({kind:e.kind,x:e.x,y:e.y,hp:e.hp})),discovered:[...s.discovered],
    masts:[...s.travel.seen],trips:s.travel.trips,day:s.dayPhase,
    parts:Object.fromEntries([...parts].map(([k,part])=>[k,part.encode(s)]))};
}
export function restore(s, d) {
  const p=d?.p;
  if (!d || d.version!==1 || !position(p)||!n(p.hp,0,s.player.maxHp)||!n(p.stamina,0,100)||
    !integer(p.coins,0,1e9)||![1,-1].includes(p.facing)||!["cart","boat","foot"].includes(p.riding)||
    !vehicle(d.cart)||!vehicle(d.boat)||!integer(d.quest,0,QUESTS.length)||!n(d.day,0,1)||
    !ids(d.taken,s.shards.map(x=>x.id))||!ids(d.discovered,LANDMARKS.map(x=>x.id))||
    !ids(d.masts,POSTS.map(x=>x.id))||!integer(d.trips,0,1e9)||!Array.isArray(d.enemies)||
    d.enemies.length!==s.enemies.length||!d.enemies.every((e,i)=>position(e)&&e.kind===s.enemies[i].kind&&n(e.hp,-999,s.enemies[i].maxHp))||
    !d.parts||typeof d.parts!=="object"||Array.isArray(d.parts)) throw Error("Invalid checkpoint");
  const patches=[];
  for(const [key,part] of parts) {
    if (!(key in d.parts) && !part.optional) throw Error("Checkpoint from a different set of expansions");
    const patch=part.decode(s,d.parts[key]); if(patch==null)throw Error("Invalid expansion: "+key); patches.push([part,patch]);
  }
  if(Object.keys(d.parts).some(key=>!parts.has(key))) throw Error("Missing expansion");
  const {riding,...person}=p;
  // Only whitelisted fields reach live game objects (no assignments from raw
  // JSON, even if the browser storage was manually edited).
  Object.assign(s.player,{x:person.x,y:person.y,hp:person.hp,stamina:person.stamina,coins:person.coins,
    facing:person.facing,inVehicle:riding==="cart",inBoat:riding==="boat",vx:0,vy:0});
  for(const key of ["cart","boat"]) Object.assign(s[key],{x:d[key].x,y:d[key].y,angle:d[key].angle,speed:0});
  for(let i=0;i<s.enemies.length;i++) Object.assign(s.enemies[i],{x:d.enemies[i].x,y:d.enemies[i].y,hp:d.enemies[i].hp});
  const taken=new Set(d.taken); for(const shard of s.shards)shard.taken=taken.has(shard.id);
  s.collected=taken.size;s.discovered=new Set(d.discovered);s.questIndex=d.quest;s.dayPhase=d.day;
  s.won=s.lit=d.quest===QUESTS.length;s.travel.seen=new Set(d.masts);s.travel.trips=d.trips;
  s.travel.flight=null;s.showMap=false;s.showQuests=false;s.dialogue=null;
  for(const [part,patch] of patches) part.apply(s,patch);
}
export function checkpoint(s, load, storageProvider = () => window.localStorage) {
  try {
    const store=storageProvider();
    if (load) {
      const raw=store.getItem(CHECKPOINT_KEY);
      if (!raw) return {ok:false,text:"No saved waybill in this browser."};
      if (raw.length>1000000) throw Error("Invalid checkpoint");
      restore(s,JSON.parse(raw));
    } else store.setItem(CHECKPOINT_KEY,JSON.stringify(snapshot(s)));
    return {ok:true,text:load?"Journey restored.":"Journey saved on this device."};
  } catch {
    return {ok:false,text:load?"Cannot load: storage unavailable or save incompatible.":"Storage unavailable; you can still play."};
  }
}
