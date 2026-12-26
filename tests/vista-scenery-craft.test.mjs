import assert from "node:assert/strict";
import { LANDMARKS, HOUSES, TREES, ROCKS, ROAD, SHARDS, SEA } from "../game/src/world.js";
import { clearScenicSpace } from "../game/src/scenic-art.js";
import { makePerspective } from "../game/src/perspective-camera.js";
import { queueVistaScenery, vistaTreeScale } from "../game/src/vista-scenery.js";
import { queueCottageFacade, queueGalleryCraft, queueHarborRoofCraft, queueWharfCraft, queueCourtCraft } from "../game/src/vista-craft.js";

function queueAudit() {
  const records=[];
  const finite=values=>assert.ok(values.every(Number.isFinite),"finite geometry");
  const points=ps=>{assert.ok(ps.length>=2); for(const p of ps){assert.equal(p.length,3);finite(p);}};
  const scene={
    poly(p,color,stroke){points(p);assert.equal(typeof color,"string");records.push({k:"p",p,color,stroke});},
    line(p,color,width){points(p);assert.equal(typeof color,"string");assert.ok(width>0);records.push({k:"l",p,color,width});},
    box(x,y,z,w,d,h,color){finite([x,y,z,w,d,h]);assert.ok(w>0&&d>0&&h>0);records.push({k:"b",x,y,z,w,d,h,color});},
    cone(x,y,z,r,h,color,sides){finite([x,y,z,r,h,sides]);assert.ok(r>0&&h>0);records.push({k:"c",x,y,z,r,h,color,sides});},
    label(text,x,y,z,color){finite([x,y,z]);records.push({k:"name",text,x,y,z,color});}
  };
  return {scene,records};
}

const x=380,y=2040, shell={left:x-39,right:x+39,eave:48,ridge:71};
for(const dx of [-300,300])for(const dy of [-300,300]){
  const {scene,records}=queueAudit();
  queueCottageFacade(scene,{x:x+dx,y:y+dy},x,y,78,60,shell,"#4a7a9e",430);
  assert.ok(records.length>=40);
  const points=records.flatMap(v=>v.p||[]);
  assert.ok(points.some(p=>Math.abs(p[0]-x)>39&&Math.sign(p[0]-x)===Math.sign(dx)), "facade visible on x face");
  assert.ok(points.some(p=>Math.abs(p[1]-y)>30&&Math.sign(p[1]-y)===Math.sign(dy)), "facade visible on y face");
}
const near=queueAudit(), far=queueAudit();
queueGalleryCraft(near.scene,3300,2050,174,300,1000,false);
queueGalleryCraft(far.scene,3300,2050,174,1700,1000,false);
assert.ok(near.records.length>far.records.length&&far.records.length>10);
assert.ok(near.records.some(r=>r.p?.some(p=>p[2]>220)),"weather vane exists");
const dock=queueAudit();queueHarborRoofCraft(dock.scene,420,2120,84,400,0);queueWharfCraft(dock.scene,420,SEA.y,400);
assert.ok(dock.records.length>50,"harbor craft is real world-space geometry");
const court=queueAudit();queueCourtCraft(court.scene,520,600,400);assert.ok(court.records.some(r=>r.p?.every(p=>p[2]<7.0)));
assert.ok(vistaTreeScale(650,700,.5)<.5,"combat approach kept low");
const nearRoad=TREES.filter(([x,y])=>clearScenicSpace(x,y,17)&&!clearScenicSpace(x,y,43));
assert.ok(nearRoad.length>8);
for(const [x,y,seed] of nearRoad)assert.ok(vistaTreeScale(x,y,seed)<.69);
assert.ok(vistaTreeScale(1300,670,.5)<=1);
const worldBefore=JSON.stringify({LANDMARKS,HOUSES,TREES,ROCKS,ROAD,SHARDS});
const poses=[
  [{x:600,y:2140},{...SHARDS[21]}],
  [{x:2250,y:1780,inVehicle:true},{x:2920,y:1620}],
  [{x:660,y:735},{x:520,y:600}],
  [{x:3050,y:2080},{x:3300,y:2050}],
  [{x:1420,y:1420},{x:1420,y:1240}]
];
for(const [player,objective] of poses){
  const state={player,objective,dayPhase:.16,lit:false,eastRelay:{lit:false}};
  const before=JSON.stringify(state);
  const cam=makePerspective(player,objective,{w:1280,h:800});
  const a=queueAudit(), b=queueAudit();
  queueVistaScenery(a.scene,cam,state,2000);
  queueVistaScenery(b.scene,cam,state,2000);
  assert.deepEqual(a.records,b.records,"scenery is deterministic for the same view and clock");
  assert.equal(JSON.stringify(state),before,"renderer does not modify simulation or save");
  assert.ok(a.records.length>30&&a.records.length<5000,"scenery draw budget remains bounded");
}
assert.equal(JSON.stringify({LANDMARKS,HOUSES,TREES,ROCKS,ROAD,SHARDS}),worldBefore,"authored world and saves invariant");
console.log("Vista scenery: stable world vertices, camera-facing architecture, clear road/court visual space, finite bounded deterministic meshes and unchanged state verified.");
