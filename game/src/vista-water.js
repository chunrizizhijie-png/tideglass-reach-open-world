// Water sparkle and tide wash are animated in world coordinates and drawn
// before actors. They neither change collision nor need external textures.
import { WORLD, LAKES, SEA } from "./world.js";
import { eastWater } from "./eastreach.js";
const TAU=Math.PI*2;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function hash(a,b,c=0){
  let n=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(c|0,1274126177);
  n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;
}
export function vistaWaterAt(x,y,margin=0){
  if(x<-margin||x>WORLD.w+margin||y<0||y>WORLD.h+margin)return false;
  if(y>=SEA.y+margin)return true;
  for(const {x:cx,y:cy,rx,ry} of LAKES){
    if(rx>margin&&ry>margin&&((x-cx)/(rx-margin))**2+((y-cy)/(ry-margin))**2<1)return true;
  }
  if(x>3600&&eastWater(x,y)){
    if(!margin)return true;
    return eastWater(x-margin,y)&&eastWater(x+margin,y)&&eastWater(x,y+margin)&&eastWater(x,y-margin);
  }
  return false;
}
function drawRipple(ctx,a,b,c,alpha,width,night){
  if(!a||!b||!c)return;
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.quadraticCurveTo(b.x,b.y,c.x,c.y);
  ctx.strokeStyle=night?"rgba(161,199,218,"+alpha+")":"rgba(225,250,226,"+alpha+")";
  ctx.lineWidth=width;ctx.lineCap="round";ctx.stroke();
}
export function drawVistaWater(ctx,cam,sky,phase,t,sun){
  const range=1250,nearX=cam.heroX,nearY=cam.heroY;
  // Work only over nearby water cells. Broad ripples in distant scenery
  // are already part of the cached perspective terrain atlas.
  let drawn=0;
  const dx=72,dy=39, clock=t*.001;
  const north=Math.floor((nearY-range)/dy),south=Math.ceil((nearY+range)/dy);
  const west=Math.floor((nearX-range)/dx),east=Math.ceil((nearX+range)/dx);
  ctx.save();
  for(let iy=north;iy<=south;iy++){
    const rowY=iy*dy;
    if(rowY<0||rowY>WORLD.h+140)continue;
    for(let ix=west;ix<=east;ix++){
      const r=hash(ix,iy,24);
      if(r>.64)continue;
      const x=ix*dx+hash(ix,iy,26)*dx+Math.sin(clock*.47+r*TAU)*3;
      const y=rowY+hash(ix,iy,29)*dy+Math.sin(clock*.61+r*TAU)*2.3;
      // Reject behind-camera cells and empty offscreen points cheaply.
      const forward=(x-cam.x)*cam.forwardX+(y-cam.y)*cam.forwardY;
      if(forward<80||forward>1320)continue;
      const half=8+hash(ix,iy,16)*17;
      if(!vistaWaterAt(x,y,half*.55))continue;
      const p=cam.project(x,y,.1);
      if(!p||p.y<cam.horizon+8||p.y>cam.h+5||p.x<-60||p.x>cam.w+60)continue;
      if(!vistaWaterAt(x-half,y,1)||!vistaWaterAt(x+half,y,1))continue;
      const fade=clamp((1300-p.depth)/850);
      if(fade<.03)continue;
      const twinkle=.52+.48*Math.sin(clock*.94+r*17);
      const width=clamp(cam.focal/p.depth*.65,.55,2.6);
      drawRipple(ctx,cam.project(x-half,y,.1),cam.project(x,y+2,.1),cam.project(x+half,y-.7,.1),
        (.10+.40*twinkle)*fade*(1-sky.night*.4),width,sky.night>.45);
      // Golden glints are stronger near the real projected sun direction.
      // Offshore widths spread with distance and stay on the water cells.
      if(sun.visible&&Math.abs(p.x-sun.x)<cam.w*.18&&r>.24){
        const glow=clamp(1-Math.abs(p.x-sun.x)/(cam.w*.18))*fade*(.38+.27*sky.gold)*twinkle;
        if(glow>.055){
          ctx.strokeStyle="rgba(255,229,153,"+glow+")";ctx.lineWidth=width*.75;
          const a=cam.project(x-half*.48,y+.7,.1),b=cam.project(x+half*.48,y+.7,.1);
          if(a&&b){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
        }
      }
      drawn++;
    }
  }
  // Thin foamy wavelets follow the exact shoreline from the terrain map;
  // the wash advances a few units and recedes, without moving the boundary.
  if(Math.abs(nearY-SEA.y)<1100){
    const start=Math.max(0,Math.floor((nearX-1100)/14)*14);
    const end=Math.min(WORLD.w,nearX+1100);
    for(let j=0;j<2;j++){
      const off=9+j*17+Math.sin(clock*1.12+j*1.7)*4.5;
      ctx.beginPath();let last=false;
      for(let x=start;x<end;x+=14){
        const y=SEA.y+off+Math.sin(x/53+clock*.6+j)*2;
        const q=cam.project(x,y,.15);
        if(!q||q.y>cam.h+12||q.y<cam.horizon+5||q.x<-15||q.x>cam.w+15||hash(Math.floor(x/56),j,35)>.83){last=false;continue;}
        if(last)ctx.lineTo(q.x,q.y);else ctx.moveTo(q.x,q.y);
        last=true;
      }
      ctx.lineWidth=j?1.2:2.0;ctx.strokeStyle="rgba(238,253,227,"+((j?.19:.36)*(1-sky.night*.60))+")";
      ctx.stroke();
    }
  }
  ctx.restore();
  return drawn;
}
