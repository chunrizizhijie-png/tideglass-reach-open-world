// True perspective ground + atmospheric horizon for Tideglass Reach.
// The terrain texture is painted from the authoritative map in memory and
// projected onto z=0 using the camera's inverse ground projection. Every
// row is a perspective-correct sample of that plane, not a backdrop image.
import { WORLD, ROAD, ROAD_NORTH, ROAD_WEST, LAKES, SEA, inWater, biomeAt } from "./world.js";
import { EAST_ROADS, TIDECUT, LOCK_SPAN } from "./eastreach.js";
import { paintLandscape, paintVillageGround, clearScenicSpace } from "./scenic-art.js";
import { skyAt } from "./atmosphere.js";

const TAU = Math.PI * 2;
const TEX_SCALE = .34;
const BORDER = 1800;
const BOUNDS = { x:-BORDER, y:-BORDER, w:WORLD.w+2*BORDER, h:WORLD.h+2*BORDER };
let groundTexture = null;

function hash(a,b,c=0) {
  let n = Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(c|0,1274126177);
  n=Math.imul(n^n>>>13,1274126177);
  return ((n^n>>>16)>>>0)/4294967295;
}
function clamp(v,lo,hi) { return Math.max(lo,Math.min(hi,v)); }
function path(ctx, pts, closed=true) {
  ctx.beginPath();
  pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  if(closed)ctx.closePath();
}
function stroke(ctx,pts,color,width) {
  path(ctx,pts,false);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap="round";ctx.lineJoin="round";ctx.stroke();
}
function fill(ctx,pts,color) {path(ctx,pts);ctx.fillStyle=color;ctx.fill();}
function ellipse(ctx,x,y,rx,ry,color) {
  ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fill();
}

function paintSkyMountains(ctx,cam,sky) {
  const { w,h,horizon,yaw }=cam;
  // Continuous angular profile, viewed from any orbit. Northern distant
  // Frostcap ridges are taller; the south is a low, open-ocean silhouette.
  const layers = [
    {height:h*.17, top:"#b3c6c0", shade:"#cfcec1",light:.70, salt:5, base:horizon+9},
    {height:h*.12, top:"#819f9c", shade:"#a9b9ac",light:.45, salt:12, base:horizon+8},
    {height:h*.067,top:"#698d84",shade:"#9bac97",light:.18,salt:26,base:horizon+7},
  ];
  const angleAt = x=>yaw+Math.atan((x-cam.cx)/cam.focal);
  for (const layer of layers) {
    const peaks=[];
    const dx=Math.max(28,w/22);
    for(let sx=-dx;sx<=w+dx;sx+=dx){
      const a=angleAt(sx);
      // In world y-down coordinates, north = negative Y.
      const north=.12+.88*(1-Math.sin(a))*.5;
      const ridge=.39+Math.abs(Math.sin(a*4.4+layer.salt))*.26
        + Math.abs(Math.sin(a*12.1+layer.salt*.4))*.23;
      const y=layer.base-layer.height*north*ridge;
      peaks.push([sx,y]);
    }
    ctx.save();ctx.globalAlpha=1-.45*sky.night;
    fill(ctx,[[peaks[0][0],layer.base],...peaks,[peaks.at(-1)[0],layer.base]],layer.top);
    for(let i=1;i<peaks.length-1;i++){
      if(i%2)continue;
      const [x,y]=peaks[i], [nx,ny]=peaks[i+1];
      fill(ctx,[[x,y],[nx,ny],[nx-5,layer.base],[x+dx*.28,layer.base]],layer.shade);
      if (layer.light>.5 && y < horizon-h*.055 && Math.sin(angleAt(x))<.1) {
        fill(ctx,[[x,y],[x+dx*.29,y+(ny-y)*.33],[x+dx*.42,y+layer.height*.12]],"#e3e0cfb3");
      }
    }
    ctx.restore();
  }
}

export function drawVistaSky(ctx,cam,state,t) {
  const sky=skyAt(state.dayPhase);
  const {w,h,horizon}=cam;
  const day=ctx.createLinearGradient(0,0,0,horizon+45);
  day.addColorStop(0,"#5195af");day.addColorStop(.48,"#91c2c8");day.addColorStop(1,"#f6d8a6");
  ctx.fillStyle=day;ctx.fillRect(0,0,w,horizon+50);
  // A warm directional sun: azimuth remains stable as the camera orbits.
  const sunPhase=state.dayPhase;
  const sunX=w*.74+Math.sin(cam.yaw-.6)*w*.29;
  const sunY=horizon*.40+Math.abs(Math.cos(sunPhase*TAU))*h*.06;
  const halo=ctx.createRadialGradient(sunX,sunY,4,sunX,sunY,h*.18);
  halo.addColorStop(0,"rgba(255,237,180,.65)");halo.addColorStop(1,"rgba(255,237,180,0)");
  ctx.fillStyle=halo;ctx.fillRect(sunX-h*.18,sunY-h*.18,h*.36,h*.36);
  ellipse(ctx,sunX,sunY,h*.028,h*.028,"#fff3cf");
  // Softly lit procedural coastal clouds in angular bands, not screen noise.
  for(let i=0;i<8;i++){
    const fraction=((i*.183+cam.yaw/TAU*.6+t*.000003)%1+1)%1;
    const x=fraction*w, y=(.16+hash(i,4)*.43)*horizon;
    const r=w*(.045+hash(i,5)*.045);
    ellipse(ctx,x+5,y+4,r*.95,r*.17,"#cfdbd4a0");
    ellipse(ctx,x-r*.31,y-3,r*.55,r*.18,"#f3ebd7bb");
    ellipse(ctx,x+r*.18,y-6,r*.51,r*.22,"#f9ebd3b8");
  }
  if(sky.night>.015){
    ctx.fillStyle="rgba(27,45,84," + (sky.night*.73) + ")";
    ctx.fillRect(0,0,w,horizon+40);
    for(let i=0;i<40;i++){
      if(hash(i,7)>.2+sky.night*.75)continue;
      const x=((hash(i,8)+cam.yaw/TAU)%1+1)%1*w;
      const y=hash(i,9)*horizon*.9;
      ellipse(ctx,x,y,1+hash(i,10),1+hash(i,10),"rgba(244,243,209,"+sky.night*.6+")");
    }
  }
  paintSkyMountains(ctx,cam,sky);
  // Base color is the horizon haze seen beyond the texture's finite extent.
  const fog=ctx.createLinearGradient(0,horizon,0,h);
  fog.addColorStop(0,sky.night>.5?"#42565e":"#81a7a2");
  fog.addColorStop(1,sky.night>.5?"#293e49":"#769780");
  ctx.fillStyle=fog;ctx.fillRect(0,horizon+3,w,h-horizon);
}

function paintLake(ctx,lake) {
  const {x,y,rx,ry}=lake;
  ellipse(ctx,x,y,rx+17,ry+14,"#7f9b84");
  ellipse(ctx,x,y,rx+8,ry+7,"#d2c39a");
  const water=ctx.createRadialGradient(x-rx*.17,y-ry*.19,12,x,y,rx);
  water.addColorStop(0,"#316d80");water.addColorStop(.58,"#3c8e97");
  water.addColorStop(.88,"#73b3af");water.addColorStop(1,"#acd1a7");
  ellipse(ctx,x,y,rx,ry,water);
  ctx.save();ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.clip();
  for(let row=Math.floor((y-ry)/20);row<(y+ry)/20;row++){
    for(let col=Math.floor((x-rx)/64);col<(x+rx)/64;col++){
      const xx=col*64+hash(col,row)*35, yy=row*20+hash(row,col)*18;
      stroke(ctx,[[xx-13,yy],[xx,yy-1.5],[xx+8+hash(col,row,9)*14,yy]],"#d3e6cb68",1.6);
    }
  }
  ctx.restore();
}
function paintCoast(ctx) {
  const sea=ctx.createLinearGradient(0,SEA.y,0,WORLD.h);
  sea.addColorStop(0,"#8ac5b9");sea.addColorStop(.12,"#60a5a5");
  sea.addColorStop(.52,"#387f92");sea.addColorStop(1,"#285d7b");
  ctx.fillStyle=sea;ctx.fillRect(0,SEA.y,WORLD.w,WORLD.h-SEA.y);
  for(const [off,alpha,width] of [[-8,.30,6],[0,.9,3],[10,.45,3],[25,.3,1.5],[41,.25,1]]){
    const coords=[];
    for(let x=0;x<=WORLD.w+12;x+=12)
      coords.push([x,SEA.y+off+Math.sin(x/47+off*.09)*2.8+Math.sin(x/113)*2.8]);
    stroke(ctx,coords,"rgba(231,247,222,"+alpha+")",width);
  }
  for(let row=Math.floor((SEA.y+22)/21);row<WORLD.h/21;row++){
    for(let col=0;col<WORLD.w/54;col++){
      const x=col*54+hash(col,row)*32,y=row*21+hash(row,col)*14;
      const len=7+hash(col,row,13)*22;
      stroke(ctx,[[x-len,y],[x,y+1],[x+len,y]],"#e9e9ce4d",1.5);
    }
  }
}
function paintChannel(ctx) {
  const a=TIDECUT.map(([x,y,r])=>[x-r,y]);
  const b=TIDECUT.slice().reverse().map(([x,y,r])=>[x+r,y]);
  fill(ctx,[...a,...b],"#458e98");
  stroke(ctx,a,"#d5cba0",5);stroke(ctx,b,"#d5cba0",5);
  const {x,y,w,h}=LOCK_SPAN;
  ctx.fillStyle="#8f7855";ctx.fillRect(x-w/2,y-h/2,w,h);
}
function paintRoad(ctx,points,width,salt) {
  stroke(ctx,points,"#4157464d",width+13);
  stroke(ctx,points,"#987e57",width+6);
  stroke(ctx,points,"#d1b48b",width);
  stroke(ctx,points,"#e1c69b",Math.max(5,width-9));
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1], [c,d]=points[i], len=Math.hypot(c-a,d-b);
    for(let j=9;j<len-8;j+=12){
      const u=j/len, side=(hash(i,j,salt)-.5)*width*.65;
      const x=a+(c-a)*u + (b-d)/len*side, y=b+(d-b)*u+(c-a)/len*side;
      stroke(ctx,[[x-2,y],[x+2+hash(j,i)*3,y-1]],hash(j,i,salt)>.5?"#a88e6c80":"#f4ddb48f",1.4);
    }
  }
}
function groundTextureCore() {
  const core=document.createElement("canvas");
  core.width=Math.ceil(WORLD.w*TEX_SCALE);core.height=Math.ceil(WORLD.h*TEX_SCALE);
  const c=core.getContext("2d");c.scale(core.width/WORLD.w,core.height/WORLD.h);
  paintLandscape(c,{x:0,y:0},{w:WORLD.w,h:WORLD.h});
  paintVillageGround(c,{x:0,y:0},{w:WORLD.w,h:WORLD.h});
  for(const lake of LAKES)paintLake(c,lake);
  paintCoast(c);paintChannel(c);
  paintRoad(c,ROAD,34,8);paintRoad(c,ROAD_NORTH,26,12);paintRoad(c,ROAD_WEST,26,14);
  for(let i=0;i<EAST_ROADS.length;i++)paintRoad(c,EAST_ROADS[i],19,24+i);
  // World-anchored soil granules and meadow/sand microtexture.
  for(let row=0;row<WORLD.h/13;row++){
    for(let col=0;col<WORLD.w/13;col++){
      const x=col*13+hash(col,row)*12,y=row*13+hash(row,col)*12;
      if(inWater(x,y)||hash(col,row,11)<.58||!clearScenicSpace(x,y,0))continue;
      const biome=biomeAt(x,y).id;
      const sand=biome==="shore"||biome==="dunes"||biome==="kilnland";
      c.fillStyle=sand?"#9d824d38":biome==="snow"?"#73969e30":"#203f382e";
      c.fillRect(x,y,2+hash(row,col,19)*4,1.5);
      if(hash(col,row,17)>.74){
        c.fillStyle=sand?"#f6deaf7d":"#d7db9d5c";c.fillRect(x-2,y-1,2,1.2);
      }
    }
  }
  return core;
}
function paddedGroundTexture() {
  const core=groundTextureCore();
  const atlas=document.createElement("canvas");
  atlas.width=Math.ceil(BOUNDS.w*TEX_SCALE);atlas.height=Math.ceil(BOUNDS.h*TEX_SCALE);
  const c=atlas.getContext("2d");
  const px=Math.round(BORDER*TEX_SCALE),py=px;
  const cw=Math.round(WORLD.w*TEX_SCALE),ch=Math.round(WORLD.h*TEX_SCALE);
  const rw=atlas.width-px-cw,rh=atlas.height-py-ch;
  // Stretch the outermost real terrain strips only outside the walkable map,
  // keeping continuous distant scenery near the world's physical limits.
  c.drawImage(core,0,0,1,core.height,0,py,px,ch);
  c.drawImage(core,core.width-1,0,1,core.height,px+cw,py,rw,ch);
  c.drawImage(core,0,0,core.width,1,px,0,cw,py);
  c.drawImage(core,0,core.height-1,core.width,1,px,py+ch,cw,rh);
  for(const [sx,sy,dx,dy,dw,dh] of [[0,0,0,0,px,py],[core.width-1,0,px+cw,0,rw,py],
    [0,core.height-1,0,py+ch,px,rh],[core.width-1,core.height-1,px+cw,py+ch,rw,rh]]){
    c.drawImage(core,sx,sy,1,1,dx,dy,dw,dh);
  }
  c.drawImage(core,px,py,cw,ch);
  return atlas;
}

export function drawVistaLandscape(ctx,cam,state,t) {
  drawVistaSky(ctx,cam,state,t);
  if (!groundTexture) groundTexture=paddedGroundTexture();
  const {w,h,horizon}=cam;
  // Ground rows are parallel to the camera's right axis. The horizontal
  // inverse derivative is exact; a very thin vertical strip approximates its
  // local projective derivative. Clipping occurs in screen coordinates.
  const top=Math.max(0,Math.ceil(horizon+2));
  for(let row=top;row<h;){
    const band=row-horizon < 110?2:4;
    const mid=row+band*.5;
    const p=cam.unprojectGround(w*.5,mid);
    const q=cam.unprojectGround(w,mid);
    const next=cam.unprojectGround(w*.5,mid+band);
    if(p&&q&&next){
      const ux=(q.x-p.x)/(w*.5),uy=(q.y-p.y)/(w*.5);
      const vx=(next.x-p.x)/band,vy=(next.y-p.y)/band;
      const det=ux*vy-uy*vx;
      if(Number.isFinite(det)&&Math.abs(det)>.0000001){
        const a=vy/det,b=-uy/det,c=-vx/det,d=ux/det;
        const ex=w*.5-a*p.x-c*p.y,ey=mid-b*p.x-d*p.y;
        ctx.save();ctx.beginPath();ctx.rect(0,row,w,band+.35);ctx.clip();
        ctx.transform(a,b,c,d,ex,ey);
        ctx.drawImage(groundTexture,BOUNDS.x,BOUNDS.y,BOUNDS.w,BOUNDS.h);
        ctx.restore();
      }
    }
    row+=band;
  }
  // Aerial perspective recedes into the skyline, hiding distant sampling
  // artifacts and tying the world to the layered mountain panorama.
  const haze=ctx.createLinearGradient(0,horizon,0,horizon+Math.max(100,(h-horizon)*.48));
  haze.addColorStop(0,"#a9c6b3dc");haze.addColorStop(.26,"#a9c6b35c");haze.addColorStop(1,"#a9c6b300");
  ctx.fillStyle=haze;ctx.fillRect(0,horizon+2,w,h-horizon);
  const sky=skyAt(state.dayPhase);
  if(sky.night>.005){
    ctx.fillStyle="rgba(27,42,72,"+(sky.night*.39)+")";
    ctx.fillRect(0,horizon,w,h-horizon);
  } else {
    ctx.fillStyle="rgba(255,213,148,"+(.045+sky.gold*.07)+")";
    ctx.fillRect(0,horizon,w,h-horizon);
  }
}
