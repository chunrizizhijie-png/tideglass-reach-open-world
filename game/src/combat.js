// Lantern Oath: deterministic combat simulation in world coordinates; dt is milliseconds.
const TAU = Math.PI * 2;
const cap = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const CREATURES = {
  slime:   { name: "Reed Glop", hp: 30, speed: 48, watch: 205, reach: 77, cool: 1650, reward: 6 },
  wisp:    { name: "Prism Moth", hp: 28, speed: 57, watch: 255, reach: 200, cool: 2450, reward: 8 },
  skipper: { name: "Salt Skipper", hp: 36, speed: 75, watch: 245, reach: 139, cool: 1950, reward: 8 },
  warden:  { name: "Stone Warden", hp: 144, speed: 43, watch: 275, reach: 185, cool: 1300, reward: 60 },
};
export function makeFoe(kind, x, y, seed = 0) {
  const v = CREATURES[kind];
  return {kind,x,y,home:[x,y],hp:v.hp,maxHp:v.hp,seed,cool:450,cycle:0,tell:null,hitTime:0};
}
export function roster(rnd, water) {
  const list = [];
  for (let i = 0; i < 26; ++i) {
    const x = 300 + rnd()*3000, y = 500 + rnd()*1650;
    if (water(x,y) || Math.hypot(x-430,y-2020)<250 || Math.hypot(x-520,y-690)<265) continue;
    const kind = ["slime","wisp","skipper"][i%3];
    list.push(makeFoe(kind,x,y,rnd()*9));
  }
  list.push(makeFoe("slime",680,2000,2),makeFoe("warden",520,690,3));
  return list;
}
export function newCombat() {
  return { swing:0, dash:0, roll:0, dx:1, dy:0, aimX:1, aimY:0, guard:0, pips:0,
    kills:0, level:0, types:{}, effects:[], notice:"", noticeMs:0, danger:false };
}
const tier = c => Math.min(2, (c.kills >= 2 ? 1 : 0) + (c.kills >= 5 && Object.keys(c.types).length >= 2 ? 1 : 0));
function note(c, text) { c.notice=text; c.noticeMs=4500; }
function effect(c, type, x,y, r, duration, angle=0) {
  c.effects.push({type,x,y,r,angle,left:duration,total:duration});
}
function wound(s,e,amount) {
  if(e.hp<=0) return;
  e.hp=Math.max(0,e.hp-amount); e.hitTime=140;
  if(e.hp>0) return;
  e.tell=null;
  const c=s.combat, spec=CREATURES[e.kind];
  s.player.coins+=spec.reward; c.kills++; c.types[e.kind]=true;
  effect(c,"mote",e.x,e.y,34,480);
  const next=tier(c);
  if(next>c.level) {
    c.level=next;
    note(c,next===1?"Gear forged: Split-glass Lens  |  stronger staff + pulse":"Gear forged: Foamstep Boots  |  cheaper, faster dodge");
  } else note(c,spec.name+" stilled   +"+spec.reward+" coins");
}
function canAct(s) {
  const p=s.player; return !p.inVehicle&&!p.inBoat&&!s.showMap&&!s.showQuests;
}
export function act(s,action) {
  const p=s.player, c=s.combat;
  if(!canAct(s)) return false;
  if(action==="dodge") {
    const cost=c.level>1?13:22;
    if(c.dash>0||p.stamina<cost) return false;
    p.stamina-=cost; c.dx=c.aimX; c.dy=c.aimY; c.roll=210; c.guard=270; c.dash=c.level>1?740:1100;
    effect(c,"dodge",p.x,p.y,42,350,Math.atan2(c.dy,c.dx));
    return true;
  }
  if(c.roll>0) return false;
  if(action==="pulse") {
    if(c.pips<3){note(c,"Pulse needs 3 sparks. Each staff hit lights one.");return false;}
    c.pips=0; const radius=c.level?170:150;
    effect(c,"pulse",p.x,p.y,radius,390);
    for(const e of s.enemies) if(e.hp>0 && gap(e,p)<=radius) wound(s,e,c.level?35:28);
    return true;
  }
  if(action!=="swing"||c.swing>0) return false;
  c.swing=330;
  effect(c,"swing",p.x,p.y,93,210,Math.atan2(c.aimY,c.aimX));
  let madeContact=false;
  for(const e of s.enemies) if(e.hp>0&&gap(e,p)<=96) {
    wound(s,e,c.level?21:16); madeContact=true;
  }
  if(madeContact)c.pips=Math.min(3,c.pips+1);
  return true;
}
// Warnings lock their origin/target at cast time. Only the filled/warned shape can hit.
function disk(x,y,r,inner=0){return {shape:"disk",x,y,r,inner};}
function stripe(x,y,angle,length,width){return {shape:"stripe",x,y,angle,length,width};}
export function contains(zone,p){
  if(zone.shape==="disk"){
    const d=gap(zone,p);
    return d<=zone.r && (zone.inner===0 || d>=zone.inner);
  }
  const dx=p.x-zone.x,dy=p.y-zone.y,co=Math.cos(zone.angle),si=Math.sin(zone.angle);
  const u=dx*co+dy*si, v=dy*co-dx*si;
  return u>=0&&u<=zone.length&&Math.abs(v)<=zone.width/2;
}
export function warning(e,p) {
  const a=Math.atan2(p.y-e.y,p.x-e.x), n=e.cycle++;
  let zones, label, time, damage;
  if(e.kind==="slime"){zones=[disk(e.x,e.y,78)];label="BUMP";time=650;damage=6;}
  else if(e.kind==="wisp"){zones=[disk(p.x,p.y,46)];label="FALLING GLASS";time=960;damage=9;}
  else if(e.kind==="skipper"){zones=[stripe(e.x,e.y,a,160,49)];label="SKIP";time=780;damage=9;}
  else if(e.hp<=e.maxHp/2 && n%3===2){
    zones=[-1,0,1].map(i=>disk(p.x+Math.cos(a+TAU/4)*i*95,p.y+Math.sin(a+TAU/4)*i*95,43));
    label="THREE CHIMES";time=1060;damage=17;
  }else if(n%2){
    zones=[disk(e.x,e.y,172,72)];label="HOLLOW RING";time=1080;damage=13;
  }else{
    zones=[stripe(e.x,e.y,a,210,72)];label="RIVEN SEAM";time=920;damage=13;
  }
  return {zones,label,left:time,total:time,damage,angle:a};
}
const norm=(x,y)=>Math.hypot(x,y)||1;
export function tickCombat(s,dt,dx,dy,bounds) {
  const p=s.player,c=s.combat; const {w,h}=bounds;
  for(const key of ["swing","dash","guard","noticeMs"])c[key]=Math.max(0,c[key]-dt);
  if(dx||dy){const l=norm(dx,dy);c.aimX=dx/l;c.aimY=dy/l;}
  if(c.roll>0){
    const move=Math.min(dt,c.roll)*0.49;
    if(!p.inVehicle&&!p.inBoat){
      p.x=cap(p.x+move*c.dx,40,w-40); p.y=cap(p.y+move*c.dy,40,h-40);
    }
    c.roll=Math.max(0,c.roll-dt);
  }
  c.effects=c.effects.filter(f=>(f.left-=dt)>0); c.danger=false;
  const active=!p.inVehicle&&!p.inBoat&&!s.showMap&&!s.showQuests;
  for(const e of s.enemies){
    if(e.hp<=0)continue;
    e.hitTime=Math.max(0,e.hitTime-dt);
    const v=CREATURES[e.kind], d=gap(e,p);
    const engaged=active && d<v.watch && Math.hypot(p.x-e.home[0],p.y-e.home[1])<330;
    c.danger ||= engaged;
    if(!engaged){
      e.tell=null; e.cool=Math.max(320,e.cool-dt);
      const hx=e.home[0]-e.x,hy=e.home[1]-e.y,l=norm(hx,hy),k=Math.min(l,dt*.08);
      e.x+=hx/l*k;e.y+=hy/l*k;
      continue;
    }
    if(e.tell){
      const t=e.tell; t.left-=dt;
      if(t.left>0)continue;
      if(c.guard<=0 && t.zones.some(z=>contains(z,p))){
        // A courier can recover by disengaging; simultaneous strikes cannot stack.
        p.hp=Math.max(1,p.hp-t.damage);c.guard=450;
        effect(c,"hurt",p.x,p.y,34,300);
      }
      c.effects.push({type:"echo",zones:t.zones,left:260,total:260});
      if(e.kind==="skipper"){e.x+=Math.cos(t.angle)*70;e.y+=Math.sin(t.angle)*70;}
      e.tell=null;e.cool=v.cool;continue;
    }
    e.cool=Math.max(0,e.cool-dt);
    if(d<=v.reach && e.cool===0){e.tell=warning(e,p);continue;}
    if(d>v.reach*.84){
      const k=Math.min(v.speed*dt/1000, d-v.reach*.84)/norm(p.x-e.x,p.y-e.y);
      e.x+=(p.x-e.x)*k;e.y+=(p.y-e.y)*k;
    }
  }
}

// Whole-game save owns the fixed roster's positions/HP. Derive progression
// from its already-applied defeated enemies; no reward is granted on load.
export function encodeCombat(s) { return {version:1,sparks:s.combat.pips}; }
export function decodeCombat(s,raw) {
  if(!raw||raw.version!==1||!Number.isInteger(raw.sparks)||raw.sparks<0||raw.sparks>3)
    throw Error("Invalid lantern charge");
  return raw.sparks;
}
export function applyCombat(s,sparks) {
  const c=newCombat();c.pips=sparks;
  for(const e of s.enemies){
    e.hitTime=0;e.tell=null;e.cycle=0;e.cool=650;
    if(e.hp<=0){c.kills++;c.types[e.kind]=true;}
  }
  c.level=tier(c);s.combat=c;
}