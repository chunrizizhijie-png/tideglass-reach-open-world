// True perspective ground + atmospheric horizon for Tideglass Reach.
// The terrain texture is painted from the authoritative map in memory and
// projected onto z=0 using the camera's inverse ground projection. Every
// row is a perspective-correct sample of that plane, not a backdrop image.
import { WORLD, ROAD, ROAD_NORTH, ROAD_WEST, LAKES, SEA, inWater, biomeAt } from "./world.js";
import { EAST_ROADS, TIDECUT, LOCK_SPAN } from "./eastreach.js";
import { paintLandscape, paintVillageGround, clearScenicSpace } from "./scenic-art.js";
import { skyAt } from "./atmosphere.js";
import { drawCoastalPanorama, sunPosition } from "./vista-horizon.js";
import { drawVistaWater } from "./vista-water.js";

const TAU = Math.PI * 2;
const TEX_SCALE = .37;
const BORDER = 1800;
const BOUNDS = { x:-BORDER, y:-BORDER, w:WORLD.w+2*BORDER, h:WORLD.h+2*BORDER };
let groundTexture = null;

function hash(a,b,c=0) {
  let n = Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(c|0,1274126177);
  n=Math.imul(n^n>>>13,1274126177);
  return ((n^n>>>16)>>>0)/4294967295;
}
function clamp(v,lo,hi) { return Math.max(lo,Math.min(hi,v)); }
function mixColor(a,b,t){
  const aa=parseInt(a.slice(1),16),bb=parseInt(b.slice(1),16),u=clamp(t,0,1);
  const rgb=[16,8,0].map(n=>Math.round((aa>>n&255)*(1-u)+(bb>>n&255)*u));
  return "#"+rgb.map(n=>n.toString(16).padStart(2,"0")).join("");
}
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

function vistaSky(state){
  const phase=((state.dayPhase%1)+1)%1;
  const sky=skyAt(phase);
  // Evening's rose light is intentionally distinct from cool salt dawn.
  sky.dusk=clamp((phase-.43)/.13,0,1)*clamp((.74-phase)/.13,0,1);
  const biome=biomeAt(state.player.x,state.player.y).id;
  sky.climate=biome==="snow"?"frost":biome==="dunes"||biome==="kilnland"?"dry":biome==="marsh"?"fen":"coast";
  return sky;
}
export function drawVistaSky(ctx,cam,state,t) {
  drawCoastalPanorama(ctx,cam,vistaSky(state),state.dayPhase,t);
}

function paintLake(ctx,lake) {
  const {x,y,rx,ry}=lake;
  ellipse(ctx,x,y,rx+17,ry+14,"#7f9b84");
  ellipse(ctx,x,y,rx+8,ry+7,"#d2c39a");
  const water=ctx.createRadialGradient(x-rx*.17,y-ry*.19,12,x,y,rx);
  water.addColorStop(0,"#246779");water.addColorStop(.56,"#2a8190");
  water.addColorStop(.84,"#409a9f");water.addColorStop(.94,"#80c2b1");water.addColorStop(1,"#b6d7ae");
  ellipse(ctx,x,y,rx,ry,water);
  ctx.save();ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.clip();
  // Shallow water contours, broken naturally at varying rocky/sandy edges.
  for(let j=0;j<8;j++){
    const start=j*TAU/8+hash(j,13)*.23;
    ctx.beginPath();ctx.ellipse(x,y,rx*(.932+j%2*.024),ry*(.91+j%2*.029),0,start,start+.46+hash(j,15)*.20);
    ctx.lineWidth=2.7+hash(j,17)*1.3;ctx.strokeStyle="#d0e7c28a";ctx.stroke();
  }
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
  sea.addColorStop(0,"#a1d7c1");sea.addColorStop(.055,"#85c8b8");sea.addColorStop(.17,"#4ba5a9");
  sea.addColorStop(.44,"#307f95");sea.addColorStop(1,"#1d526f");
  ctx.fillStyle=sea;ctx.fillRect(0,SEA.y,WORLD.w,WORLD.h-SEA.y);
  // Paint damp sand and shell strips just above the waterline: actual
  // ocean collision and the route geometry have not moved.
  for(const [off,alpha,width] of [[-22,.12,16],[-12,.25,8],[-4,.25,5]]){
    const coords=[];for(let x=0;x<=WORLD.w+12;x+=12)coords.push([x,SEA.y+off+Math.sin(x/87)*3.3]);
    stroke(ctx,coords,"rgba(140,115,76,"+alpha+")",width);
  }
  for(const [off,alpha,width] of [[-3,.28,6],[0,.9,3],[10,.45,3],[25,.3,1.5],[41,.25,1]]){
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
  // Two modest wheel-worn tracks make the Lantern Road read as the path
  // of real carts, not a blurred ribbon. The geometric centre stays fixed.
  if(width>=25){
    for(const sign of [-1,1]){
      const rut=points.map(([x,y],i)=>{
        const [ax,ay]=points[Math.max(0,i-1)],[bx,by]=points[Math.min(points.length-1,i+1)];
        const d=Math.max(1,Math.hypot(bx-ax,by-ay)),off=sign*width*.22;
        return [x+(ay-by)/d*off,y+(bx-ax)/d*off];
      });
      stroke(ctx,rut,"#ad90617c",2.2);
      stroke(ctx,rut.map(([x,y])=>[x-.75,y-.5]),"#f5d6a988",1.2);
    }
  }
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1], [c,d]=points[i], len=Math.hypot(c-a,d-b);
    for(let j=9;j<len-8;j+=12){
      const u=j/len, side=(hash(i,j,salt)-.5)*width*.65;
      const x=a+(c-a)*u + (b-d)/len*side, y=b+(d-b)*u+(c-a)/len*side;
      stroke(ctx,[[x-2,y],[x+2+hash(j,i)*3,y-1]],hash(j,i,salt)>.5?"#a88e6c80":"#f4ddb48f",1.4);
    }
  }
}
function paintTerrainFacets(ctx) {
  // The palette and mark shape track the real biome. These marks are
  // cached in the world texture and remain fixed while the player turns.
  const cell=48;
  for(let row=0;row<WORLD.h/cell;row++)for(let col=0;col<WORLD.w/cell;col++){
    const seed=hash(col,row,63);
    if(seed>.78)continue;
    const x=(col+.12+hash(col,row,61)*.76)*cell,y=(row+.14+hash(col,row,62)*.72)*cell;
    if(inWater(x,y)||y>SEA.y-12||!clearScenicSpace(x,y,4))continue;
    const id=biomeAt(x,y).id, r=6+hash(col,row,65)*17, d=2.5+hash(col,row,67)*6.5;
    if(id==="shore"||id==="dunes"||id==="kilnland"){
      // Salt or wind ripples, oriented consistently over sunlit sand.
      stroke(ctx,[[x-r,y],[x-r*.38,y-d*.38],[x+r*.43,y-d*.32],[x+r,y+d*.055]],
        id==="kilnland"?"#ac674733":"#ad895533",2.2);
      if(seed<.36)stroke(ctx,[[x-r*.70,y+d*.58],[x,y+d*.30],[x+r*.68,y+d*.47]],"#fff3c950",1.5);
      if(seed<.06){ellipse(ctx,x-r*.4,y+d,2.1,1.5,"#e6e0cfb6");ellipse(ctx,x-r*.4+3,y+d+1,1.1,.8,"#b8845b95");}
    }else if(id==="snow"){
      fill(ctx,[[x-r,y],[x-r*.28,y-d],[x+r*.60,y-d*.54],[x+r*.94,y+d*.25],[x+r*.1,y+d]],"#e8f1ef50");
      stroke(ctx,[[x-r*.85,y+d],[x-r*.2,y+d*.55],[x+r*.45,y+d*.68]],"#779aaf48",2.1);
    }else {
      const marsh=id==="marsh"||id==="estuary",pine=id==="pine";
      const colr=marsh?"#294f512d":pine?"#213e382a":"#365e3427";
      fill(ctx,[[x-r,y],[x-r*.72,y-d],[x-r*.1,y-d*.62],[x+r*.35,y-d*.88],[x+r,y+d*.28],[x+r*.30,y+d],[x-r*.43,y+d*.75]],colr);
      if(seed<.43){
        for(let q=0;q<3;q++){
          const px=x-r*.6+q*r*.5,py=y+d*.25+hash(col,row,q+81)*d*.7;
          stroke(ctx,[[px-1,py],[px+3,py-2],[px+5,py-1]],marsh?"#a7c29665":pine?"#81ac7760":"#e6db9660",1.6);
        }
      }
    }
  }
}

function groundTextureCore() {
  const core=document.createElement("canvas");
  core.width=Math.ceil(WORLD.w*TEX_SCALE);core.height=Math.ceil(WORLD.h*TEX_SCALE);
  const c=core.getContext("2d");c.scale(core.width/WORLD.w,core.height/WORLD.h);
  paintLandscape(c,{x:0,y:0},{w:WORLD.w,h:WORLD.h});
  paintTerrainFacets(c);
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
  const sky=vistaSky(state);
  const farPalette=Array.from({length:17},(_,i)=>({
    land:mixColor(mixColor("#91ad99","#abc3b5",i/16),"#666f79",sky.night*.65),
    water:mixColor(mixColor("#527e88","#91aeb3",i/16),"#405674",sky.night*.63),
  }));
  // Ground rows are parallel to the camera's right axis. The horizontal
  // inverse derivative is exact; a very thin vertical strip approximates its
  // local projective derivative. Clipping occurs in screen coordinates.
  const top=Math.max(0,Math.ceil(horizon+2));
  for(let row=top;row<h;){
    const band=row-horizon < 124?1:2;
    const mid=row+band*.5;
    const p=cam.unprojectGround(w*.5,mid);
    const q=cam.unprojectGround(w,mid);
    const prev=cam.unprojectGround(w*.5,mid-.5);
    const next=cam.unprojectGround(w*.5,mid+.5);
    if(p&&q&&next&&prev){
      // Colour the analytical ground plane to infinity before painting the
      // finite atlas. The distant shoreline now converges continuously on
      // the coast's real vanishing point instead of ending at a square.
      const leftX=2*p.x-q.x,leftY=2*p.y-q.y,rightY=q.y;
      const depth=Math.hypot(p.x-cam.x,p.y-cam.y);
      // Nearby strips are opaque and entirely covered by the atlas. Paint
      // the infinite fallback only where a strip fades or reaches an edge.
      const inside=(x,y)=>x>BOUNDS.x+8&&x<BOUNDS.x+BOUNDS.w-8&&y>BOUNDS.y+8&&y<BOUNDS.y+BOUNDS.h-8;
      if(depth>2000||!inside(leftX,leftY)||!inside(q.x,q.y)){
        const fog=clamp((depth-1700)/2000,0,1);
        const {land,water}=farPalette[Math.round(fog*16)];
        ctx.fillStyle=land;ctx.fillRect(0,row,w,band+.15);
        if(leftY>=SEA.y&&rightY>=SEA.y){
          ctx.fillStyle=water;ctx.fillRect(0,row,w,band+.15);
        }else if((leftY>=SEA.y)!==(rightY>=SEA.y)){
          const edge=clamp((SEA.y-leftY)/(rightY-leftY),0,1)*w;
          ctx.fillStyle=water;
          if(leftY>=SEA.y)ctx.fillRect(0,row,edge,band+.15);
          else ctx.fillRect(edge,row,w-edge,band+.15);
        }
      }
      const ux=(q.x-p.x)/(w*.5),uy=(q.y-p.y)/(w*.5);
      const vx=next.x-prev.x,vy=next.y-prev.y;
      const det=ux*vy-uy*vx;
      if(Number.isFinite(det)&&Math.abs(det)>.0000001){
        const a=vy/det,b=-uy/det,c=-vx/det,d=ux/det;
        const ex=w*.5-a*p.x-c*p.y,ey=mid-b*p.x-d*p.y;
        ctx.save();ctx.beginPath();ctx.rect(0,row,w,band+.35);ctx.clip();
        ctx.transform(a,b,c,d,ex,ey);
        // The texture dissolves into distance haze before its padded
        // margins can become an artificial horizon stripe.
        ctx.globalAlpha=1-clamp((depth-2000)/2500,0,1);
        ctx.drawImage(groundTexture,BOUNDS.x,BOUNDS.y,BOUNDS.w,BOUNDS.h);
        ctx.restore();
      }
    }
    row+=band;
  }
  // Aerial perspective recedes into the skyline, hiding distant sampling
  // artifacts and tying the world to the layered mountain panorama.
  const haze=ctx.createLinearGradient(0,horizon,0,horizon+Math.max(100,(h-horizon)*.42));
  haze.addColorStop(0,mixColor(mixColor("#a4c1b4","#d5c2a5",sky.gold*.57),"#c99586",sky.dusk*.55)+"80");
  haze.addColorStop(.25,mixColor(mixColor("#a7c7bd","#d9c2a5",sky.gold*.49),"#cfb49a",sky.dusk*.45)+"28");
  haze.addColorStop(1,"#a9c6b300");
  ctx.fillStyle=haze;ctx.fillRect(0,horizon+2,w,h-horizon);
  if(sky.night>.005){
    ctx.fillStyle="rgba(27,42,72,"+(sky.night*.39)+")";
    ctx.fillRect(0,horizon,w,h-horizon);
  } else {
    ctx.fillStyle="rgba("+ (sky.dusk>.25?"239,154,105":"255,202,135") +","+(.023+sky.gold*.093+sky.dusk*.085)+")";
    ctx.fillRect(0,horizon,w,h-horizon);
  }
  drawVistaWater(ctx,cam,sky,state.dayPhase,t,sunPosition(cam,sky,state.dayPhase));
}
