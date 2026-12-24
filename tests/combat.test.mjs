import assert from 'node:assert/strict';
import {test} from 'node:test';
import {makeFoe, roster, newCombat, act, tickCombat, contains, warning, encodeCombat, decodeCombat, applyCombat} from '../game/src/combat.js';
import {seededRandom, inWater, WORLD} from '../game/src/world.js';
const make=()=>({player:{x:500,y:500,facing:1,hp:100,coins:0,stamina:100},combat:newCombat(),enemies:[]});
const tick=(s,n,dx=0,dy=0)=>{for(;n>0;n-=10)tickCombat(s,Math.min(n,10),dx,dy,WORLD);};
test('stable native roster and dry spawns',()=>{
 const build=()=>roster(seededRandom('reach-enemies'),inWater);
 assert.deepEqual(build(),build());assert.deepEqual([...new Set(build().map(e=>e.kind))].sort(),['skipper','slime','warden','wisp']);
 for(const e of build())assert.equal(inWater(e.x,e.y),false);
});
test('cooldown, pulse charge, unique four-kind roster and gear',()=>{
 const s=make();for(const kind of ['slime','wisp','skipper','slime','wisp']){
  const e=makeFoe(kind,505,500);s.enemies=[e];
  while(e.hp>0){assert.ok(act(s,'swing'));assert.equal(act(s,'swing'),false);tick(s,340);}
 }
 assert.equal(s.combat.level,2);assert.equal(s.combat.kills,5);assert.ok(s.player.coins>25);
 const e=makeFoe('warden',510,500); s.enemies=[e];assert.ok(act(s,'pulse'));assert.equal(e.hp,109);
 assert.equal(s.combat.pips,0);assert.equal(act(s,'pulse'),false);assert.ok(act(s,'dodge'));assert.equal(s.player.stamina,87);
});
test('telegraphs predate damage and match marked ground',()=>{
 const s=make(),e=makeFoe('wisp',570,500);s.enemies=[e];e.cool=0;tick(s,10);
 assert.ok(e.tell);assert.equal(s.player.hp,100);
 const target={...e.tell.zones[0]};s.player.x+=90;tick(s,1000);
 assert.equal(target.x,500);assert.equal(s.player.hp,100);
 s.player.x=500;e.cool=0;tick(s,1000);assert.equal(s.player.hp,91);
});
test('safe hollow center, stripe width, three chimes, retreat reset',()=>{
 const s=make(),e=makeFoe('warden',550,520);s.enemies=[e];
 const stripe=warning(e,s.player).zones[0];assert.ok(contains(stripe,s.player));assert.ok(!contains(stripe,{x:550,y:600}));
 const [ring]=warning(e,s.player).zones;assert.ok(!contains(ring,e));assert.ok(contains(ring,{x:e.x+100,y:e.y}));
 e.hp=50;assert.equal(warning(e,s.player).zones.length,3);
 e.tell=warning(e,s.player);s.player.inBoat=true;tick(s,1000);assert.equal(e.tell,null);assert.equal(s.player.hp,100);
});
test('dodge obeys stamina & boundaries; menus and vehicles cannot attack',()=>{
 const s=make();s.player.x=42;tick(s,10,-1,0);assert.ok(act(s,'dodge'));tick(s,500);assert.equal(s.player.x,40);
 assert.equal(act(s,'dodge'),false);tick(s,1000);s.player.stamina=1;assert.equal(act(s,'dodge'),false);
 s.showMap=true;assert.equal(act(s,'swing'),false);s.showMap=false;s.player.inVehicle=true;assert.equal(act(s,'swing'),false);
});
test('short fight defeats Warden without equipment and rewards exactly once',()=>{
 const s=make();const e=makeFoe('warden',535,500);s.enemies=[e];
 for(let i=0;i<100&&e.hp>0;i++){act(s,'swing');if(s.combat.pips===3)act(s,'pulse');tick(s,340);}
 assert.equal(e.hp,0);assert.equal(s.player.coins,60);act(s,'swing');assert.equal(s.player.coins,60);
});

test('waybill validates before mutating, and cannot pay kill rewards twice',()=>{
 const s=make();s.enemies=roster(seededRandom('reach-enemies'),inWater);
 s.enemies.slice(0,5).forEach(e=>{e.hp=0;});s.combat.pips=2;s.combat.roll=200;
 const raw=encodeCombat(s);assert.throws(()=>decodeCombat(s,{version:1,sparks:8}));
 const coins=s.player.coins;applyCombat(s,decodeCombat(s,raw));assert.equal(s.player.coins,coins);
 assert.equal(s.combat.pips,2);assert.equal(s.combat.roll,0);assert.equal(s.combat.kills,5);assert.equal(s.combat.level,2);
});