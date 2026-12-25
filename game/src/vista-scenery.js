// Low-poly, depth-sorted architectural meshes and vegetation. Each scene
// object is anchored to the same world coordinate as its original map
// feature. Meshes are visual only; interactions and world data stay intact.
import { LANDMARKS, HOUSES, TREES, ROCKS, ROAD, ROAD_NORTH, ROAD_WEST,
  SEA, biomeAt, inWater } from "./world.js";
import { EAST_ROADS, LOCK_SPAN } from "./eastreach.js";
import { clearScenicSpace } from "./scenic-art.js";
import { skyAt } from "./atmosphere.js";

const TAU=Math.PI*2;
const ROAD_LIST=[ROAD,ROAD_NORTH,ROAD_WEST,...EAST_ROADS];
let castLength=.43;
function litScenery(scene,sky) {
  const cache=new Map();
  function color(c) {
    if(typeof c==="string"){
      if(!/^#[0-9a-f]{6}$/i.test(c))return c;
      if(cache.has(c))return cache.get(c);
      const rgb=parseInt(c.slice(1),16),warm=sky.gold,night=sky.night;
      const vals=[rgb>>16&255,rgb>>8&255,rgb&255]
        .map((n,i)=>Math.round(Math.min(255,Math.max(0,n*(1-night*.42)+[17,5,-13][i]*warm+[7,12,24][i]*night))));
      const result="#"+vals.map(n=>n.toString(16).padStart(2,"0")).join("");
      cache.set(c,result);return result;
    }
    if(Array.isArray(c))return c.map(color);
    if(c&&typeof c==="object")return Object.fromEntries(Object.entries(c).map(([k,v])=>[k,color(v)]));
    return c;
  }
  return { ...scene,
    poly:(pts,c,stroke=null)=>scene.poly(pts,color(c),stroke?color(stroke):stroke),
    box:(x,y,z,w,d,h,c)=>scene.box(x,y,z,w,d,h,color(c)),
    cone:(x,y,z,r,h,c,n)=>scene.cone(x,y,z,r,h,color(c),n),
    line:(pts,c,w)=>scene.line(pts,color(c),w),
  };
}
function hash(x,y,s=0){
  let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s|0,1274126177);
  n=Math.imul(n^n>>>13,1274126177);
  return ((n^n>>>16)>>>0)/4294967295;
}
function shade(hex,k,offset=0){
  const v=parseInt(hex.slice(1),16);
  const rgb=[v>>16&255,v>>8&255,v&255].map(n=>Math.round(Math.max(0,Math.min(255,n*k+offset))));
  return "#"+rgb.map(n=>n.toString(16).padStart(2,"0")).join("");
}
function daylight(color){
  return {top:shade(color,1.15,4),north:shade(color,.82),east:shade(color,.73),
    south:shade(color,.95),west:shade(color,1.07,3)};
}
function visible(cam,x,y,r=50,h=100,far=2200){
  const p=cam.cameraPoint(x,y,h*.45);
  if(p.z<-r||p.z>far+r)return false;
  const sway=cam.focal*(r+15)/Math.max(50,p.z);
  const sx=cam.cx+cam.focal*p.x/Math.max(50,p.z);
  const sy=cam.cy-cam.focal*p.y/Math.max(50,p.z);
  return sx+sway>-20&&sx-sway<cam.w+20
    &&sy+sway+h*cam.focal/Math.max(50,p.z)>-20
    &&sy-sway-h*cam.focal/Math.max(50,p.z)<cam.h+20;
}
// Third-person cutaway, derived from the live camera-to-courier ray.
// Objects are never moved or deleted from simulation. A near overlapping
// roof/tree becomes a cutaway only while it would occlude the avatar.
function blocksCourier(cam,hero,x,y,r,h){
  const vx=hero.x-cam.x,vy=hero.y-cam.y,len2=vx*vx+vy*vy;
  if(len2<1)return false;
  const along=((x-cam.x)*vx+(y-cam.y)*vy)/len2;
  const distToRay=Math.hypot(x-cam.x-along*vx,y-cam.y-along*vy);
  if(Math.hypot(x-hero.x,y-hero.y)<r*.85+9)return true;
  if(Math.hypot(x-cam.x,y-cam.y)<r+53)return true;
  const rayZ=cam.z+(28-cam.z)*along;
  if(along>-.15&&along<1.04&&distToRay<r+22&&h>rayZ-38)return true;
  const avatar=cam.project(hero.x,hero.y,25);
  const p=cam.project(x,y,h*.52);
  if(!avatar||!p||p.depth>=avatar.depth-12)return false;
  const sx=cam.focal*(r+14)/Math.max(cam.near,p.depth);
  const sy=cam.focal*(h*.6+8)/Math.max(cam.near,p.depth);
  return Math.abs(p.x-avatar.x)<sx+30&&Math.abs(p.y-avatar.y)<sy+53;
}
function distance(cam,x,y){return Math.hypot(x-cam.x,y-cam.y);}
function cylinder(scene,x,y,z,r,h,color,sides=8,topR=r,cap=true){
  const tops=[],bottom=[];
  for(let i=0;i<sides;i++){
    const a=(i+.5)*TAU/sides;
    tops.push([x+Math.cos(a)*topR,y+Math.sin(a)*topR,z+h]);
    bottom.push([x+Math.cos(a)*r,y+Math.sin(a)*r,z]);
  }
  for(let i=0;i<sides;i++){
    const j=(i+1)%sides, a=(i+1)*TAU/sides;
    const light=.86+.18*Math.cos(a+2.35);
    scene.poly([bottom[i],bottom[j],tops[j],tops[i]],shade(color,light,3));
  }
  if(cap)scene.poly(tops,shade(color,1.11,3));
}
function shadow(scene,x,y,r,d=r*.73,h=24){
  // The sun's azimuth is consistent in world space; shadows lengthen
  // at dawn/dusk and contract when the day-phase sun climbs.
  const length=h*castLength, angle=.69;
  const ux=Math.cos(angle),uy=Math.sin(angle),vx=-uy,vy=ux;
  const points=[];
  for(let i=0;i<10;i++){
    const a=i*TAU/10;
    const along=length*.48+Math.cos(a)*(r+length*.45);
    const cross=Math.sin(a)*d*.72;
    points.push([x+ux*along+vx*cross,y+uy*along+vy*cross,.8]);
  }
  scene.poly(points,"rgba(30,49,44,.26)");
  const contact=[];
  for(let i=0;i<7;i++){
    const a=i*TAU/7;contact.push([x+Math.cos(a)*r*.56,y+Math.sin(a)*d*.53,1]);
  }
  scene.poly(contact,"rgba(17,43,36,.14)");
}
function timberFrame(scene,x,y,z,w,d,h,roof){
  const a=x-w/2,b=x+w/2,c=y-d/2,e=y+d/2;
  scene.box(x,y,z,w,d,h,daylight("#e7cca4"));
  // Timber ground sill and corner posts.
  scene.box(x,y,z,w+2,d+2,4,daylight("#8b8873"));
  const top=z+h, over=5, ridge=top+23;
  const roofColors=daylight(roof);
  scene.poly([[a-over,c-over,top],[b+over,c-over,top],[b+over,y,ridge],[a-over,y,ridge]],roofColors.north);
  scene.poly([[a-over,y,ridge],[b+over,y,ridge],[b+over,e+over,top],[a-over,e+over,top]],roofColors.south);
  scene.poly([[a-over,c-over,top],[a-over,e+over,top],[a-over,y,ridge]],roofColors.west);
  scene.poly([[b+over,e+over,top],[b+over,c-over,top],[b+over,y,ridge]],roofColors.east);
  scene.line([[a-over,y,ridge+.5],[b+over,y,ridge+.5]],shade(roof,.67),1.3);
  return {a,b,c,e,top,ridge};
}
function windowPanel(scene,x,y,z,w,h,side) {
  const f=side===-1?-1:1;
  scene.poly([[x-w/2,y+f*.5,z],[x+w/2,y+f*.5,z],[x+w/2,y+f*.5,z+h],[x-w/2,y+f*.5,z+h]],"#5d5746");
  scene.poly([[x-w*.37,y+f*.7,z+2],[x+w*.37,y+f*.7,z+2],[x+w*.37,y+f*.7,z+h-2],[x-w*.37,y+f*.7,z+h-2]],"#f6dc96");
  scene.line([[x,y+f*.9,z+1],[x,y+f*.9,z+h-1]],"#7b7159",1.1);
  scene.line([[x-w*.4,y+f*.9,z+h*.53],[x+w*.4,y+f*.9,z+h*.53]],"#7b7159",1.1);
}
function cottage(scene,cam,x,y,roof,index){
  const dist=distance(cam,x,y),w=73+(index%3)*6,d=56+(index%2)*5;
  shadow(scene,x,y,w*.67,d*.67,44);
  const {a,b,c,e,top,ridge}=timberFrame(scene,x,y,2,w,d,46,roof);
  if(dist>1350)return;
  // Deep red/blue shutters and amber glass on both major facades.
  for(const side of [-1,1]){
    const yy=side<0?c:e;
    for(const xx of [x-w*.28,x+w*.28])windowPanel(scene,xx,yy,20,13,14,side);
    const doorY=yy+side;
    scene.poly([[x-7,doorY,5],[x+7,doorY,5],[x+7,doorY,30],[x-7,doorY,30]],"#76543c");
    scene.poly([[x-5,doorY+side*.4,6],[x+5,doorY+side*.4,6],[x+5,doorY+side*.4,28],[x-5,doorY+side*.4,28]],"#ac7950");
    scene.box(x,yy+side*7,0,19,12,4,daylight("#a6aa93"));
  }
  scene.box(x+w*.22,y-d*.24,top+6,10,10,27,daylight("#9c624e"));
  scene.box(x+w*.22,y-d*.24,top+33,13,13,4,daylight("#706053"));
  if(dist<650){
    // Tile courses catch warm sunlight on both slopes.
    for(const sign of [-1,1])for(let i=1;i<4;i++){
      const u=i/4, yy=y+sign*(d/2+5)*u,zz=ridge-(ridge-top)*u+.3;
      scene.line([[a-4,yy,zz],[b+4,yy,zz]],shade(roof,.77),1);
    }
    for(const xx of [a+3,b-3]){
      for(const yy of [c-.7,e+.7]){
        scene.line([[xx,yy,6],[xx,yy,top]],"#88684c",1.6);
      }
    }
    const bx=x+w*.38,by=e+9;
    cylinder(scene,bx,by,0,7,13,"#a57b4c",6,6);
    cylinder(scene,bx,by,3,7.3,2,"#555c55",6,7.3,false);
    cylinder(scene,bx,by,10,7,2,"#555c55",6,7,false);
  }
}
function broadCanopy(scene,x,y,z,r,h,color,sides=7){
  const bottom=[],ring=[],top=[];
  for(let i=0;i<sides;i++){
    const a=i*TAU/sides;
    const jitter=.85+hash(i,Math.floor(x),Math.floor(y))*.23;
    bottom.push([x+Math.cos(a)*r*.52,y+Math.sin(a)*r*.52,z]);
    ring.push([x+Math.cos(a)*r*jitter,y+Math.sin(a)*r*jitter,z+h*.44]);
    top.push([x+Math.cos(a+.12)*r*.48,y+Math.sin(a+.12)*r*.48,z+h*.86]);
  }
  for(let i=0;i<sides;i++){
    const j=(i+1)%sides,a=(i+.6)*TAU/sides;
    const light=.85+.20*Math.cos(a+2.2);
    scene.poly([bottom[i],bottom[j],ring[j],ring[i]],shade(color,light*.78));
    scene.poly([ring[i],ring[j],top[j],top[i]],shade(color,light,3));
  }
  scene.poly(top,shade(color,1.18,6));
}
function tree(scene,cam,x,y,seed){
  const dist=distance(cam,x,y),bio=biomeAt(x,y).id;
  const h=82+seed*55,r=20+seed*16;
  shadow(scene,x,y,r*1.25,r*.82,h);
  if(dist<850)scene.box(x,y,0,6+seed*3,7+seed*3,h*.44,daylight("#866947"));
  else scene.box(x,y,0,5,5,h*.34,"#766349");
  const broad=(bio==="shore"||bio==="estuary"||bio==="marsh"||(bio==="meadow"&&seed<.66));
  if(bio==="dunes"){
    const stem=h*.63;
    scene.box(x+2,y,0,5,5,stem,daylight("#9c7650"));
    for(let i=0;i<6;i++){
      const a=TAU*i/6;
      scene.poly([[x,y,stem],[x+Math.cos(a-.36)*r*.6,y+Math.sin(a-.36)*r*.6,stem-3],
        [x+Math.cos(a)*r*1.5,y+Math.sin(a)*r*1.5,stem-12],
        [x+Math.cos(a+.36)*r*.6,y+Math.sin(a+.36)*r*.6,stem+3]],i%2?"#4d8868":"#80a674");
    }
  } else if(broad){
    const color=bio==="shore"?"#487d65":bio==="marsh"?"#5b8864":"#618c4e";
    broadCanopy(scene,x,y,h*.23,r*1.05,h*.59,color,dist<750?6:4);
    if(dist<480)broadCanopy(scene,x-r*.39,y-r*.19,h*.39,r*.66,h*.44,shade(color,1.14),5);
  } else {
    const snow=bio==="snow";
    const palette=snow?["#bfd2c7","#91b2ad","#668e91","#93b7b6","#dce7d4","#b6cfc7"]:
      ["#608966","#426e59","#315d52","#3b7459","#76a16c","#92b37a"];
    const tiers=dist<540?3:dist<1100?2:1;
    for(let i=0;i<tiers;i++){
      const f=i/tiers;
      scene.cone(x,y,h*(.18+f*.36),r*(1-f*.55),h*(.70-f*.23),palette,dist<800?6:4);
    }
  }
}
function rock(scene,cam,x,y,seed){
  const r=11+seed*15,h=8+seed*14;
  const top=[],bottom=[];
  for(let i=0;i<5;i++){
    const a=i*TAU/5,rr=r*(.75+hash(i,Math.floor(x))*.3);
    bottom.push([x+Math.cos(a)*rr,y+Math.sin(a)*rr,.5]);
    top.push([x-4+Math.cos(a)*rr*.62,y-2+Math.sin(a)*rr*.62,h*(.72+hash(i,Math.floor(y))*.29)]);
  }
  shadow(scene,x,y,r*1.1,r*.75,12);
  for(let i=0;i<5;i++){
    const j=(i+1)%5;scene.poly([bottom[i],bottom[j],top[j],top[i]],["#91a19a","#718783","#6c827d","#adb8a7","#bdc7ae"][i]);
  }
  scene.poly(top,"#c4c9b4");
}
function stoneFountain(scene,x,y){
  shadow(scene,x,y,54,47,45);
  cylinder(scene,x,y,0,42,7,"#c4bca1",10);
  cylinder(scene,x,y,7,31,8,"#a3ac98",10);
  cylinder(scene,x,y,15,26,1.5,"#75b9b6",10);
  for(let i=0;i<4;i++){
    const a=Math.PI/4+i*TAU/4;
    scene.box(x+Math.cos(a)*30,y+Math.sin(a)*30,5,5,5,48,daylight("#8c6b4d"));
  }
  cylinder(scene,x,y,53,44,5,"#345e59",6);
  scene.cone(x,y,58,44,23,["#91b4a0","#5d8b80","#3d716a","#689b8c","#b8cbb1","#9bbba5"],6);
  cylinder(scene,x,y,80,4.3,7,"#d3b66b",6);
}
function lighthouse(scene,cam,x,y,state,t){
  shadow(scene,x,y,63,48,200);
  cylinder(scene,x,y,0,65,5,"#a1ac9e",10);
  cylinder(scene,x,y,5,58,6,"#d0c5a9",10);
  cylinder(scene,x,y,11,43,6,"#b3b6a1",10);
  cylinder(scene,x,y,17,34,7,"#a0a58f",10);
  // Low masonry retaining wall, open toward the Lantern Road.
  for(let i=0;i<10;i++){
    const a=(i+.5)*TAU/10;
    if(Math.sin(a)>.45)continue;
    const b=(i+1.5)*TAU/10;
    scene.poly([[x+Math.cos(a)*58,y+Math.sin(a)*58,6],[x+Math.cos(b)*58,y+Math.sin(b)*58,6],
      [x+Math.cos(b)*58,y+Math.sin(b)*58,16],[x+Math.cos(a)*58,y+Math.sin(a)*58,16]],"#a3a58f");
    scene.poly([[x+Math.cos(a)*54,y+Math.sin(a)*54,16],[x+Math.cos(b)*54,y+Math.sin(b)*54,16],
      [x+Math.cos(b)*58,y+Math.sin(b)*58,16],[x+Math.cos(a)*58,y+Math.sin(a)*58,16]],"#e0d6b6");
  }
  for(let i=0;i<4;i++)scene.box(x,y+63-i*9,0,28,11,3+i*3,daylight("#bdbda0"));
  let z=24,r=24;
  for(let i=0;i<5;i++){
    const r2=r-2.0;cylinder(scene,x,y,z,r,29,i%2?"#b85f49":"#e6dbc3",8,r2,false);
    z+=29;r=r2;
    if(distance(cam,x,y)<650&&i>0){
      for(let side=0;side<4;side++){
        const a=side*TAU/4;
        const ux=Math.cos(a),uy=Math.sin(a),vx=-uy,vy=ux;
        const p=r+1;
        scene.poly([[x+ux*p-vx*2.6,y+uy*p-vy*2.6,z-16],[x+ux*p+vx*2.6,y+uy*p+vy*2.6,z-16],
          [x+ux*p+vx*2.6,y+uy*p+vy*2.6,z-6],[x+ux*p-vx*2.6,y+uy*p-vy*2.6,z-6]],"#466a6c");
      }
    }
  }
  cylinder(scene,x,y,z,29,5,"#536d68",10,28);z+=5;
  cylinder(scene,x,y,z,18,20,state.lit?"#f9dc88":"#638c99",8);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    scene.box(x+Math.cos(a)*18,y+Math.sin(a)*18,z,2.5,2.5,20,daylight("#51655f"));
  }
  cylinder(scene,x,y,z+20,21,3,"#5e6b64",8);
  scene.cone(x,y,z+23,24,23,["#c66a50","#a25043","#88483e","#a95846","#db9664","#d38a59","#ce8056","#d6905b"],8);
  cylinder(scene,x,y,z+45,2.7,5,"#b49a64",6);
  if(state.lit){
    const a=t*.00023, length=220;
    scene.poly([[x,y,z+10],[x+Math.cos(a-.08)*length,y+Math.sin(a-.08)*length,z+30],
      [x+Math.cos(a+.08)*length,y+Math.sin(a+.08)*length,z-8]],"#ffe8aa45");
  }
  scene.label("Tideglass Lighthouse",x,y,z+57,"#ffe4a3");
}
function bellTower(scene,cam,x,y){
  shadow(scene,x,y,42,35,105);
  scene.box(x,y,0,55,46,7,daylight("#a9af9d"));
  scene.box(x,y,7,44,36,74,daylight("#c2c6af"));
  for(let i=0;i<4;i++)scene.box(x,y,21+i*14,45,37,1.7,daylight("#8d9d8a"));
  const z=81;
  for(const [dx,dy] of [[-19,-15],[19,-15],[-19,15],[19,15]])
    scene.box(x+dx,y+dy,z,6,6,26,daylight("#b6b49a"));
  cylinder(scene,x,y,z+8,8,14,"#c99d50",8,5.6);
  scene.box(x,y,z+26,50,43,4,daylight("#566e63"));
  scene.cone(x,y,z+30,34,29,["#97baad","#649989","#3f786a","#4d897b","#a3c5ac","#a9c8b2"],6);
  scene.label("Watchtower of Bells",x,y,z+65);
}
function ferryHarbor(scene,cam,x,y,t,hero){
  shadow(scene,x,y,75,35,58);
  const beamZ=76,rr=beamZ+8;
  if(!blocksCourier(cam,hero,x,y,68,108)){
  for(const dx of [-40,40]){
    scene.box(x+dx,y,0,9,12,beamZ,daylight("#83704e"));
    scene.box(x+dx,y,0,19,21,6,daylight("#a29c80"));
  }
  scene.box(x,y,beamZ,100,25,8,daylight("#786047"));
  scene.poly([[x-58,y-18,rr],[x+58,y-18,rr],[x+50,y,rr+20],[x-50,y,rr+20]],"#719b8b");
  scene.poly([[x-50,y,rr+20],[x+50,y,rr+20],[x+58,y+18,rr],[x-58,y+18,rr]],"#4e8277");
  cylinder(scene,x,y,49,10,17,"#dbad59",8,6);
  }
  // Planked wharf connects the shore to genuine shallow water.
  for(let yy=2185;yy<SEA.y+90;yy+=13){
    scene.box(x,yy,0,64,12.5,5,daylight((yy%3)?"#b2966f":"#9d805c"));
    if(yy%39<13){
      for(const dx of [-34,34])scene.box(x+dx,yy,-2,6,6,18,daylight("#78664b"));
    }
  }
  for(let j=0;j<6;j++){
    const dx=-80+(j%3)*17,dy=31+Math.floor(j/3)*17;
    scene.box(x+dx,y+dy,0,15,15,15,daylight("#b48a55"));
  }
  for (const [bx,by,color] of [[x-92,SEA.y+30,"#aa7251"],[x+94,SEA.y+58,"#558f89"]]) {
    const bob=Math.sin(t/1500+bx)*.9;
    scene.poly([[bx-31,by-8,0],[bx+30,by-8,0],[bx+17,by+11,0],[bx-17,by+11,0]],"#6d6e5660");
    scene.poly([[bx-31,by-8,7+bob],[bx+31,by-8,7+bob],[bx+19,by+12,7+bob],[bx-19,by+12,7+bob]],color);
    scene.poly([[bx-31,by-8,7+bob],[bx+31,by-8,7+bob],[bx+18,by-5,.5],[bx-18,by-5,.5]],shade(color,.72));
    scene.box(bx,by,7,2.3,2.3,49,daylight("#82684a"));
    scene.poly([[bx,by,56],[bx,by,13],[bx+23,by+2,13]],"#f1dfba");
    scene.poly([[bx,by,56],[bx+14,by+1,32],[bx,by,32]],shade(color,1.18));
  }
  scene.label("Saltshore Harbor",x,y,rr+33);
}
function windmill(scene,x,y,t){
  shadow(scene,x,y,42,32,100);
  cylinder(scene,x,y,0,29,74,"#dcd0ad",8,21);
  scene.cone(x,y,74,28,26,["#b96a4d","#9b543f","#8b483d","#a95e43","#e09d70","#ce885d"],6);
  const theta=t/2400;
  for(let i=0;i<4;i++){
    const a=theta+i*TAU/4;
    const ux=Math.cos(a),uz=Math.sin(a);
    const vx=-uz,vz=ux;
    const p=(u,v)=>[x+ux*u+vx*v,y+29,70+uz*u+vz*v];
    scene.poly([p(3,-6),p(55,-6),p(55,7),p(3,7)],i%2?"#e5d8b6":"#eee5cf", "#88785d");
  }
  cylinder(scene,x,y+29,67,5,5,"#81634a",6);
  scene.label("Miller's Windmill",x,y,132);
}
function archSegment(scene,x,y,z,w,d,h,color){
  scene.box(x,y,z,w,d,h,daylight(color));
}
function ruins(scene,x,y){
  shadow(scene,x,y,126,70,95);
  scene.box(x,y,0,180,110,6,daylight("#b3b7a2"));
  for(const dx of [-72,-48,48,72]){
    archSegment(scene,x+dx,y-28,6,15,20,dx===-72?62:87,"#babfae");
    scene.box(x+dx,y-28,6,22,24,5,daylight("#86978a"));
    scene.box(x+dx,y-28,dx===-72?66:91,22,24,5,daylight("#c7c8ae"));
  }
  // Segmented voussoir arch around a genuinely open center.
  for(let i=0;i<9;i++){
    const a=i*Math.PI/9,b=(i+1)*Math.PI/9;
    const outer=42,inner=30;
    const face=(depth)=>[[x+Math.cos(a)*outer,y+depth,55+Math.sin(a)*outer],
      [x+Math.cos(b)*outer,y+depth,55+Math.sin(b)*outer],
      [x+Math.cos(b)*inner,y+depth,55+Math.sin(b)*inner],
      [x+Math.cos(a)*inner,y+depth,55+Math.sin(a)*inner]];
    scene.poly(face(-38),"#9cae9f","#829485");
    scene.poly(face(-18),"#cbd1b8","#829485");
    const p=face(-38),q=face(-18);
    scene.poly([p[0],p[1],q[1],q[0]],"#aab6a4");
  }
  for(const dx of [-36,36])scene.box(x+dx,y-28,7,12,20,48,daylight("#b6bdab"));
  scene.box(x,y+9,6,33,32,13,daylight("#869e90"));
  scene.cone(x,y+9,19,8,16,["#d5f7df","#70d0c1","#a3e2d2","#61a7aa"],4);
  for(const [dx,dy,z] of [[-72,40,12],[64,31,10],[-106,-8,18],[98,-26,15]])
    scene.box(x+dx,y+dy,0,24,18,z,daylight("#93a493"));
  scene.label("Sunken Court Ruins",x,y,116);
}
function shrine(scene,x,y){
  shadow(scene,x,y,59,48,82);
  scene.box(x,y,0,118,72,7,daylight("#aebeb7"));
  scene.box(x,y,7,95,55,9,daylight("#d4d9c8"));
  for(const [dx,dy] of [[-40,-20],[40,-20],[-40,20],[40,20]])
    scene.box(x+dx,y+dy,16,8,8,47,daylight("#955e45"));
  scene.box(x,y,63,101,53,7,daylight("#59766c"));
  scene.poly([[x-61,y-34,70],[x+61,y-34,70],[x+40,y,99],[x-40,y,99]],"#719c90");
  scene.poly([[x-40,y,99],[x+40,y,99],[x+61,y+34,70],[x-61,y+34,70]],"#4d7e75");
  scene.poly([[x-61,y-34,70],[x-61,y+34,70],[x-40,y,99]],"#b1c9b2");
  scene.poly([[x+61,y-34,70],[x+61,y+34,70],[x+40,y,99]],"#3a6962");
  for(const dx of [-24,0,24])cylinder(scene,x+dx,y,35,8,17,"#c8a766",6,5.8);
  scene.label("Frostcap Shrine",x,y,112);
}
function cave(scene,x,y){
  shadow(scene,x,y,100,62,80);
  // Angular stone arch around the entrance, not a painted billboard.
  for(let i=0;i<7;i++){
    const a=i*Math.PI/7,b=(i+1)*Math.PI/7;
    const outer=76+hash(i,4)*10,inner=40;
    const face=(d)=>[[x+Math.cos(a)*outer,y+d,Math.sin(a)*outer],
      [x+Math.cos(b)*outer,y+d,Math.sin(b)*outer],
      [x+Math.cos(b)*inner,y+d,Math.sin(b)*inner],
      [x+Math.cos(a)*inner,y+d,Math.sin(a)*inner]];
    scene.poly(face(-34),shade("#8b8581",.81+hash(i,2)*.28));
    scene.poly(face(18),shade("#a6a79a",.81+hash(i,3)*.28));
    const p=face(-34),q=face(18);scene.poly([p[0],p[1],q[1],q[0]],"#a4b2a4");
  }
  for(let i=0;i<6;i++){
    const dx=(i-2.5)*21,dy=(i%2?18:-4);
    scene.cone(x+dx,y+dy,0,7.5,22+hash(i,6)*32,["#a4efe2","#67b6c4","#477c9c","#7bd0d1"],4);
  }
  scene.label("Crystal Hollow",x,y,107);
}
function bridge(scene,x,y,w=185,d=32){
  shadow(scene,x,y,w*.53,d*.7,13);
  for(let i=0;i<Math.ceil(w/12);i++){
    const dx=-w/2+6+i*12;
    scene.box(x+dx,y,2,11.6,d,4,daylight(i%3?"#b89a6d":"#947b58"));
  }
  for(const side of [-1,1]){
    scene.box(x,y+side*d/2,14,w,3.5,3,daylight("#795e42"));
    for(let i=0;i<Math.ceil(w/30);i++){
      scene.box(x-w/2+i*30+6,y+side*d/2,4,4,4,13,daylight("#836749"));
    }
  }
}
function market(scene,x,y){
  for(let i=0;i<4;i++){
    const xx=x+(i-1.5)*52, yy=y+(i%2)*13;
    shadow(scene,xx,yy,28,21,42);
    for(const [dx,dy] of [[-20,-17],[-20,17],[20,-17],[20,17]])
      scene.box(xx+dx,yy+dy,0,3,3,32,daylight("#89694a"));
    const color=["#b65d49","#ddab55","#63978f","#926d91"][i];
    scene.poly([[xx-24,yy-22,32],[xx+24,yy-22,32],[xx+18,yy,51],[xx-18,yy,51]],shade(color,.9));
    scene.poly([[xx-18,yy,51],[xx+18,yy,51],[xx+24,yy+22,32],[xx-24,yy+22,32]],shade(color,1.12));
    scene.box(xx,yy+8,0,30,12,18,daylight("#95734f"));
    for(let j=0;j<3;j++)scene.box(xx+j*7-7,yy+8,18,5,5,5,daylight(["#d19b4d","#b66a4d","#69977c"][j]));
  }
  scene.label("Dune Market",x,y,66);
}
function eastSite(scene,place,t,state){
  const {x,y,kind}=place;
  if(kind==="gaugewheel"){
    shadow(scene,x,y,55,45,56);
    timberFrame(scene,x-30,y,0,55,43,39,"#487d74");
    const theta=t/1500;
    for(let i=0;i<10;i++){
      const a=theta+i*TAU/10,b=theta+(i+1)*TAU/10;
      const p=[x+35+Math.cos(a)*25,y+4,29+Math.sin(a)*25];
      const q=[x+35+Math.cos(b)*25,y+4,29+Math.sin(b)*25];
      scene.line([p,q],"#836549",3);scene.line([[x+35,y+4,29],p],"#a58156",2);
    }
  }else if(kind==="glassward"){
    shadow(scene,x,y,55,40,60);
    cylinder(scene,x,y,0,32,31,"#b98763",8,27);
    cylinder(scene,x,y,31,30,8,"#846452",8,22);
    scene.cone(x,y,39,22,14,["#a55e48","#7f513e","#dd9b68","#b87556"],6);
    cylinder(scene,x,y,53,8,22,"#9f6e4f",8,7);
    scene.cone(x+43,y+19,0,7,16,["#ecd7a1","#7acbca","#4aa3b0","#b3eaeb"],4);
  }else{
    shadow(scene,x,y,49,36,91);
    scene.box(x,y,0,43,38,6,daylight("#aeb29a"));
    scene.box(x,y,6,7,7,87,daylight("#947554"));
    const z=77;
    scene.box(x,y,z,84,7,6,daylight("#ad8a58"));
    for(const side of [-1,1]){
      scene.poly([[x+side*6,y+2,z+17],[x+side*43,y+6,z+12],[x+side*29,y+9,z-3]],
        state.eastRelay?.lit?"#edc966":"#bf7656");
    }
  }
  scene.label(place.name,x,y,117);
}
const lanterns=[];
for(const road of ROAD_LIST){
  for(let i=1;i<road.length;i++){
    const [a,b]=road[i-1],[c,d]=road[i],len=Math.hypot(c-a,d-b);
    for(let j=95;j<len-36;j+=183){
      const u=j/len,side=i%2?-1:1;
      lanterns.push([a+(c-a)*u+(b-d)/len*21*side,b+(d-b)*u+(c-a)/len*21*side]);
    }
  }
}
function lantern(scene,x,y){
  scene.box(x,y,0,3.5,3.5,24,daylight("#726049"));
  scene.box(x,y,24,7,7,8,daylight("#e6bb73"));
  scene.cone(x,y,32,6,5,["#4e6a60","#6a8979","#3e625b","#86a890"],4);
}
function groundTufts(scene,cam,hero){
  const cell=29;
  for(let ix=Math.floor((hero.x-150)/cell);ix<(hero.x+150)/cell;ix++){
    for(let iy=Math.floor((hero.y-150)/cell);iy<(hero.y+150)/cell;iy++){
      const x=(ix+hash(ix,iy))*cell,y=(iy+hash(iy,ix))*cell;
      if(hash(ix,iy,9)<.60||inWater(x,y)||!clearScenicSpace(x,y,1))continue;
      if(!visible(cam,x,y,7,8,650))continue;
      const bio=biomeAt(x,y).id;
      const color=bio==="shore"||bio==="dunes"?"#aa9963":bio==="snow"?"#9db8ab":"#6a935b";
      for(let i=0;i<3;i++){
        const dx=i*2.3-2.3,dy=i%2;
        scene.poly([[x+dx-1,y+dy,0],[x+dx+1,y+dy,0],[x+dx+(i-1)*3,y+dy,5+hash(ix,i,iy)*5]],color);
      }
    }
  }
}

export function queueVistaScenery(scene,cam,state,t){
  const hero=state.player;
  const sky=skyAt(state.dayPhase);
  castLength=.30+.82*sky.gold;
  scene=litScenery(scene,sky);
  // Cull both by camera frustum and depth. Preserve near detail while
  // limiting the visible distant forest to representative low-LOD trees.
  HOUSES.forEach(([x,y,roof],i)=>{
    if(visible(cam,x,y,95,105)&&!blocksCourier(cam,hero,x,y,49,86))cottage(scene,cam,x,y,roof,i);
  });
  const grove=TREES.filter(([x,y,seed])=>visible(cam,x,y,52,150,1800)&&clearScenicSpace(x,y,17)
      &&!blocksCourier(cam,hero,x,y,23+seed*18,82+seed*55)
      &&!(state.openingGuide&&state.objective&&Math.hypot(x-state.objective.x,y-state.objective.y)<52))
    .sort((a,b)=>distance(cam,a[0],a[1])-distance(cam,b[0],b[1])).slice(0,52);
  grove.forEach(([x,y,seed])=>tree(scene,cam,x,y,seed));
  const stones=ROCKS.filter(([x,y])=>visible(cam,x,y,30,25,1450)&&clearScenicSpace(x,y,9))
    .sort((a,b)=>distance(cam,a[0],a[1])-distance(cam,b[0],b[1])).slice(0,32);
  stones.forEach(([x,y,seed])=>rock(scene,cam,x,y,seed));
  for(const [x,y] of lanterns)if(visible(cam,x,y,20,40,1050))lantern(scene,x,y);
  if(visible(cam,LOCK_SPAN.x,LOCK_SPAN.y,90,25))bridge(scene,LOCK_SPAN.x,LOCK_SPAN.y,LOCK_SPAN.w,LOCK_SPAN.h);
  for(const place of LANDMARKS){
    const {x,y,kind}=place;
    if(!visible(cam,x,y,kind==="harbor"?220:135,225))continue;
    if(kind==="harbor")ferryHarbor(scene,cam,x,y,t,hero);
    else if(kind==="village"){if(!blocksCourier(cam,hero,x,y,45,89))stoneFountain(scene,x,y);scene.label(place.name,x,y,105);}
    else if(kind==="lighthouse")lighthouse(scene,cam,x,y,state,t);
    else if(kind==="tower")bellTower(scene,cam,x,y);
    else if(kind==="windmill")windmill(scene,x,y,t);
    else if(kind==="ruins")ruins(scene,x,y);
    else if(kind==="shrine")shrine(scene,x,y);
    else if(kind==="cave")cave(scene,x,y);
    else if(kind==="bridge"){bridge(scene,x,y);scene.label(place.name,x,y,54);}
    else if(kind==="market")market(scene,x,y);
    else eastSite(scene,place,t,state);
  }
  groundTufts(scene,cam,hero);
}
