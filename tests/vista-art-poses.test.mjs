import assert from 'node:assert/strict';
import test from 'node:test';
import { courierArtPose, drawCourierArt } from '../game/src/vista-courier-art.js';
import { wardenArtPose, drawStoneWarden } from '../game/src/vista-warden-art.js';
import { warning } from '../game/src/combat.js';

const auditMesh = () => {
  const faces=[],strokes=[],gems=[],tubes=[],lanterns=[];
  const verify=p=>assert.ok(p.every(v=>v.length===3&&v.every(Number.isFinite)));
  const mesh = {
    face(points,color) {verify(points);assert.equal(typeof color,'string');faces.push(points);},
    stroke(points,color,width) {verify(points);assert.ok(width>0);strokes.push(points);},
    rings(rings,color) {assert.ok(rings.every(r=>r.length===5&&r.every(Number.isFinite)));assert.equal(typeof color,'string');},
    gem(...args) {gems.push(args);assert.ok(args.slice(0,5).every(Number.isFinite));},
    box(...args) {assert.ok(args.slice(0,6).every(Number.isFinite));},
    tube(a,b,r1,r2,color) {verify([a,b]);assert.ok(r1>0&&r2>0);tubes.push([a,b,color]);},
    lantern(...args) {assert.ok(args.slice(0,3).every(Number.isFinite));lanterns.push(args);},
    tint(c) {return c;}
  };
  return {mesh,faces,strokes,gems,tubes,lanterns};
};

test('courier articulated stride and an actual swing move opposite feet, staff follows hand',()=>{
  const a = courierArtPose(1200,{stride:7,pace:1});
  const b = courierArtPose(1200,{stride:-7,pace:1});
  assert.ok(a.feet[0].foot[1]<0 && a.feet[1].foot[1]>0);
  assert.ok(b.feet[0].foot[1]>0 && b.feet[1].foot[1]<0);
  const s = courierArtPose(1200,{swing:165,danger:true});
  assert.ok(s.staffTip[0]>a.staffTip[0] && s.staffTip[1]>a.staffTip[1]);
  for(const i of [0,1,2])assert.ok(Math.min(s.staffFoot[i],s.staffTip[i])-1 <= s.arms[1].hand[i]&&Math.max(s.staffFoot[i],s.staffTip[i])+1>=s.arms[1].hand[i]);
});

test('courier emits distinct cloth geometry and mounted lantern with no input mutation',()=>{
  const opts=Object.freeze({stride:4,pace:.5,swing:150,gear:2});
  const a=auditMesh();drawCourierArt(a.mesh,1000,opts);
  assert.ok(a.faces.length>100);assert.ok(a.gems.some(g=>g[5]==='#83d8c8'));
  const b=auditMesh();drawCourierArt(b.mesh,1000,{mounted:true});
  assert.equal(a.lanterns.length,1);assert.equal(b.lanterns.length,1);
  assert.ok(a.lanterns[0][0]>15);assert.equal(b.lanterns[0][0],11);
  assert.notDeepEqual(a.faces,b.faces);
});

test('warden arms track authoritative warning pattern and phase without changing collision zones',()=>{
  const foe={kind:'warden',hp:62,maxHp:144,x:520,y:690,cycle:1};
  const player={x:660,y:735};
  foe.tell=warning(foe,player);
  assert.equal(foe.tell.label,'HOLLOW RING');
  const before=JSON.stringify(foe);
  const early=wardenArtPose(foe,1000);const mesh=auditMesh();drawStoneWarden(mesh.mesh,foe,1000);
  assert.equal(JSON.stringify(foe),before);
  assert.ok(mesh.gems.length>10&&mesh.tubes.length===4&&mesh.strokes.length>=11);
  const late={...foe,tell:{...foe.tell,left:1}};
  const a=wardenArtPose(late,1000);
  assert.ok(a.arms[0].fist[2]>early.arms[0].fist[2]);
  assert.ok(a.arms[1].fist[0]>early.arms[1].fist[0]);
  const seam={...foe,tell:{...foe.tell,label:'RIVEN SEAM',left:1}};
  const b=wardenArtPose(seam,1000);assert.ok(b.arms[1].fist[1]>b.arms[0].fist[1]);
  assert.equal(a.glow,'#ffd087');
});
