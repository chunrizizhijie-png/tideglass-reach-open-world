import {test} from "node:test";
import assert from "node:assert/strict";
import { coastalRidgeHeight, sunPosition } from "../game/src/vista-horizon.js";
import { vistaWaterAt } from "../game/src/vista-water.js";
import { skyAt } from "../game/src/atmosphere.js";
import { SEA, LAKES, WORLD } from "../game/src/world.js";
import { LOCK_SPAN, TIDECUT } from "../game/src/eastreach.js";

test("coastal panorama is deterministic, bounded and seam-free over full orbit",()=>{
  let north=0,south=0;
  for(let i=0;i<720;i++){
    const a=(i/720)*Math.PI*2-Math.PI;
    for(let j=0;j<3;j++){
      const v=coastalRidgeHeight(a,j),same=coastalRidgeHeight(a+2*Math.PI,j);
      assert(Number.isFinite(v)&&v>=0&&v<=1);
      assert(Math.abs(v-same)<1e-10);
    }
    const v=coastalRidgeHeight(a,0);
    if(Math.sin(a)<0)north+=v;else south+=v;
  }
  assert(north>south*2.6,"Frostcap peaks must dominate the open southern sea");
  assert(Math.abs(coastalRidgeHeight(-Math.PI+1e-8)-coastalRidgeHeight(Math.PI-1e-8))<1e-6);
});
test("solar direction responds to camera yaw; night never draws a daytime sun",()=>{
  const phase=.16,sky=skyAt(phase),cam={yaw:0,cx:640,focal:744,horizon:256};
  const a=sunPosition(cam,sky,phase),b=sunPosition({...cam,yaw:.30},sky,phase);
  assert(a.visible && b.visible);
  assert(b.x<a.x);assert.equal(a.y,b.y);
  const night=sunPosition(cam,skyAt(.9),.9);
  assert.equal(night.visible,false);
});
test("animated water respects true lakes, coast and lock towpath",()=>{
  for(const {x,y,rx} of LAKES){
    assert(vistaWaterAt(x,y,2));
    assert(!vistaWaterAt(x+rx-1,y,3));
  }
  assert(vistaWaterAt(2050,SEA.y+8,2));
  assert(!vistaWaterAt(2050,SEA.y-100,0));
  assert(!vistaWaterAt(WORLD.w+200,SEA.y+50,0));
  assert(!vistaWaterAt(LOCK_SPAN.x,LOCK_SPAN.y,0));
  const [x,y]=TIDECUT[1]; assert(vistaWaterAt(x,y,1));
});
