import { EAST_ROADS } from "./eastreach.js";
// Painter's layers for Tideglass Reach. All geometry is original; state is read-only.
import { HOUSES, LAKES, SEA, ROAD, ROAD_NORTH, ROAD_WEST, biomeAt, inWater } from "./world.js";

const TAU = Math.PI*2;
const fract = v => v-Math.floor(v);
function seed(x,y,k=0){return fract(Math.sin(x*127.1+y*311.7+k*74.7)*43758.5453);}
const visible=(x,y,c,v,p=100)=>x>=c.x-p&&x<=c.x+v.w+p&&y>=c.y-p&&y<=c.y+v.h+p;
function line(c,color,w,p){
  c.beginPath(); c.moveTo(p[0],p[1]); for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]); c.lineWidth=w;c.strokeStyle=color;c.stroke();
}
function poly(c,fill,p){c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.closePath();c.fillStyle=fill;c.fill();}
function oval(c,fill,x,y,rx,ry){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=fill;c.fill();}
function box(c,col,x,y,w,h){c.fillStyle=col;c.fillRect(x,y,w,h);}
function glow(c,x,y,r,rgb,a){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,"rgba("+rgb+","+a+")");g.addColorStop(.34,"rgba("+rgb+","+(a*.45)+")");g.addColorStop(1,"rgba("+rgb+",0)");c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
export function skyAt(phase){
  const p=fract(phase), sun=Math.sin((p-.12)*TAU);
  return {night:Math.max(0,Math.min(1,.15-sun)),gold:Math.pow(1-Math.min(1,Math.abs(sun)),2),sun};
}

// Short marks follow terrain rather than sticking to the screen as the camera pans.
export function paintGround(c,cam,v,t){
  c.save();c.lineCap="round"; const grid=62;
  for(let j=Math.floor(cam.y/grid)-1;j<=(cam.y+v.h)/grid+1;j++)for(let i=Math.floor(cam.x/grid)-1;i<=(cam.x+v.w)/grid+1;i++){
    let a=seed(i,j), b=seed(i,j,2), wx=(i+.18+b*.62)*grid, wy=(j+.13+a*.71)*grid;
    if(inWater(wx,wy)||wy>SEA.y-12)continue;
    const x=wx-cam.x,y=wy-cam.y,id=biomeAt(wx,wy).id;
    if(id==="snow"||id==="dunes"||id==="shore"){
      const ice=id==="snow",w=13+27*b; c.beginPath();c.moveTo(x-w,y+1);c.quadraticCurveTo(x,y-4-b*4,x+w,y-b);c.lineWidth=1.5;c.strokeStyle=ice?"#abc5d388":"#a67d4d55";c.stroke();
      if(a>.4){c.beginPath();c.moveTo(x-5,y+3);c.quadraticCurveTo(x+5,y,x+15,y+1);c.strokeStyle=ice?"#fff9":"#fff2c888";c.stroke();}
    }else{
      let n=id==="marsh"?6:3+Math.floor(3*b);let dark=id==="pine"?"#1c543b88":"#49714199";
      for(let q=0;q<n;q++){let dx=(q-n*.5)*4, h=4+10*seed(i,j,q+5),sway=Math.sin(t/960+a*9)*1.7;
        line(c,dark,1.3,[x+dx,y+q%2,x+dx+dx*.24+sway,y-h]);
        if(q%3===0)line(c,"#e3e8a17d",1,[x+dx+sway+1,y-h,x+dx+sway+3,y-h-2]);}
    }
  } c.restore();
}

// Inked wave bands and moving sun glints, clipped exactly to real water.
export function paintWater(c,cam,v,t,phase){
  c.save();c.beginPath();if(cam.y+v.h>=SEA.y)c.rect(0,SEA.y-cam.y,v.w,v.h);
  for(const l of LAKES){const x=l.x-cam.x,y=l.y-cam.y;c.moveTo(x+l.rx,y);c.ellipse(x,y,l.rx,l.ry,0,0,TAU);}
  c.clip();let sky=skyAt(phase);
  c.lineCap="round";let waveT=t*.00065;
  for(let j=Math.floor(cam.y/34)-1;j<=(cam.y+v.h)/34+1;j++)for(let i=Math.floor(cam.x/83)-1;i<=(cam.x+v.w)/83+1;i++){
    const a=seed(i,j),axis=i*83+a*57,wy=j*34+seed(j,i)*22;
    const x=axis-cam.x+Math.sin(waveT+a*13)*5,y=wy-cam.y,w=10+29*seed(i,j,3);
    let shimmer=(Math.sin(waveT+axis*.012+wy*.026)*.5+.5);
    c.beginPath();c.moveTo(x-w,y);c.bezierCurveTo(x-w*.3,y-2.5,x+w*.3,y+2.5,x+w,y);c.strokeStyle="rgba(199,245,239,"+(.13+.30*shimmer)+")";c.lineWidth=1+a;c.stroke();
    if(shimmer>.69){line(c,sky.night>.6?"#c1e6ffcc":"#fff0a9c7",1.6,[x-5,y-1,x+6,y-1]);}
  }

  c.restore();
}

function barrel(c,x,y){
  oval(c,"#3b383255",x+3,y+6,10,3);box(c,"#985e39",x-7,y-7,14,13);oval(c,"#ce9660",x,y-7,7,3);
  for(const dy of [-3,3])box(c,"#464c49",x-7,y+dy,14,1.7);
}
function chimney(c,x,y,t,r){
  box(c,"#674b47",x-2,y+2,10,22);box(c,"#a56750",x-1,y,8,19);box(c,"#523e3a",x-4,y-2,14,4);
  for(let i=0;i<5;i++){let p=fract(t*.00013+i*.2+r);
    oval(c,"rgba(255,236,205,"+(.24*(1-p))+")",x+3+p*16+Math.sin(p*7+r)*4,y-4-p*36,3+p*7,2.3+p*6);}
}
function cottage(c,x,y,roof,t,variant){
  c.save();c.translate(x,y); c.lineCap="round";c.lineJoin="round";
  poly(c,"#333a3938",[-44,27,28,10,83,42,60,55,-18,48]); 
  // An oblique side wall and two roof planes give the buildings a shared sun direction.
  poly(c,"#b49778",[28,-7,52,-22,52,19,28,36]);poly(c,"#f1d7ac",[-43,-9,29,-9,29,35,-43,35]);
  box(c,"#ceb68f",-43,27,72,8);box(c,"#725b45",-43,32,73,3);
  chimney(c,variant%2===0?-1:13,-52,t,variant*.11);
  poly(c,"#514446",[-53,-7,-15,-57,7,-64,61,-23,31,-1]); 
  poly(c,roof,[-51,-10,-15,-55,7,-62,59,-24,30,-7]); 
  poly(c,"#ffde9d35",[-14,-54,6,-60,54,-24,32,-16]);
  // Offset courses suggest hand-split slate instead of a flat triangle.
  for(let j=1;j<=4;j++){const f=j/5;let ax=-14-36*f,ay=-54+42*f,bx=8+44*f,by=-60+38*f;
    line(c,"#59404568",1.1,[ax,ay,bx,by]); for(let k=1;k<=4;k++){let h=(k-.3*(j%2))/4.8;
    if(h<1)line(c,"#ffe6b53d",.9,[ax+(bx-ax)*h,ay+(by-ay)*h,ax+(bx-ax)*h-3,ay+(by-ay)*h+4]);}}
  line(c,"#fee4b4ae",1.8,[-51,-11,-15,-55,7,-62]);line(c,"#493e3b",3,[-51,-7,30,-5,60,-23]);
  for(const dx of [-42,28])box(c,"#745740",dx,-6,3,38);
  box(c,"#6d493b",-9,10,15,23);box(c,"#a06c49",-7,12,11,20);box(c,"#f0c277",2,22,2,2);
  for(const dx of [-32,11]){
    box(c,"#77533d",dx-3,4,15,16);box(c,"#ffd297",dx-1,6,11,12);box(c,"#795a42",dx+4,6,1.2,12);box(c,"#795a42",dx-1,11,11,1.3);
    box(c,"#52756a",dx-6,5,3,14);box(c,"#52756a",dx+12,5,3,14);box(c,"#5e4940",dx-4,19,18,2);}
  line(c,"#795c48",1.4,[37,-3,48,-9]);line(c,"#795c48",1.4,[37,4,48,-2]);
  if(variant%3===0)barrel(c,42,32);else{box(c,"#76533e",-38,27,17,4);
    for(let i=0;i<4;i++)oval(c,i%2?"#d56f58":"#80945c",-36+i*4,25-(i%2)*2,2.7,2.5);}
  c.restore();
}
function bunting(c,x1,y1,x2,y2,t){
  const sag=10, point=u=>[x1+(x2-x1)*u,y1+(y2-y1)*u+4*sag*u*(1-u)];
  c.beginPath();c.moveTo(x1,y1);c.quadraticCurveTo((x1+x2)/2,(y1+y2)/2+2*sag,x2,y2);c.strokeStyle="#5d554a";c.lineWidth=1.4;c.stroke();
  const colors=["#c75e48","#f1be68","#498d88","#eee1b9"];
  let n=Math.floor(Math.hypot(x2-x1,y2-y1)/15);for(let i=1;i<n;i++){let [x,y]=point(i/n);poly(c,colors[i%4],[x-4,y,x+4,y,x+Math.sin(t*.0019+i)*1.8+1,y+8+i%3]);}
}
export function paintSettlement(c,cam,v,t){
  c.save();
  for(const [ax,ay,bx,by] of [[1325,1150,1501,1112],[1528,1132,1621,1223],[1241,1252,1308,1332],[523,2043,397,2022],[2860,1540,3010,1658]]){
    if(!visible((ax+bx)/2,(ay+by)/2,cam,v,160))continue;
    bunting(c,ax-cam.x,ay-cam.y-16,bx-cam.x,by-cam.y-16,t);}
  HOUSES.forEach(([wx,wy,roof],i)=>{if(visible(wx,wy,cam,v,112))cottage(c,wx-cam.x,wy-cam.y,roof,t,i);});c.restore();
}

const LANTERNS=[];
for(const road of [ROAD,ROAD_NORTH,ROAD_WEST,...EAST_ROADS])for(let i=1;i<road.length;i++){
  const [x,y]=road[i-1],[x2,y2]=road[i],steps=Math.floor(Math.hypot(x2-x,y2-y)/190);
  for(let k=1;k<=steps;k++){let s=k/(steps+1);LANTERNS.push([x+(x2-x)*s,y+(y2-y)*s-30]);}
}

export function paintAir(c,cam,v,state,t){
  c.save(); const sky=skyAt(state.dayPhase),id=biomeAt(state.player.x,state.player.y).id;
  const wash=c.createLinearGradient(0,0,v.w*.85,v.h);
  wash.addColorStop(0,"rgba(255,200,118,"+(.065+.22*sky.gold)+")");
  wash.addColorStop(1,"rgba(66,87,131,.085)");c.fillStyle=wash;c.fillRect(0,0,v.w,v.h);
  if(sky.night>.002){c.fillStyle="rgba(28,37,78,"+(.45*sky.night)+")";c.fillRect(0,0,v.w,v.h);}
  for(const [wx,wy] of LANTERNS){if(!visible(wx,wy,cam,v,80))continue;const x=wx-cam.x,y=wy-cam.y;
    if(sky.night>.02)glow(c,x,y,28+37*sky.night,"255,188,93",sky.night*.55);
    box(c,"#6a4c3a",x-4,y-4,8,9);box(c,"#ffe49d",x-2.5,y-2.5,5,5.5);poly(c,"#54483e",[x-6,y-4,x,y-9,x+6,y-4]);}
  if(sky.night>.02){for(const [wx,wy] of HOUSES)if(visible(wx,wy,cam,v))for(const dx of [-28,15])glow(c,wx-cam.x+dx,wy-cam.y+11,21,"255,182,81",sky.night*.45);}
  const coast=id==="shore"||state.player.inBoat;
  if(coast){
    const tm=t*.00018;
    for(let i=0;i<5;i++){const x=fract(.15+tm*.04+i*.151)*v.w,
      y=v.h*(.2+.16*Math.sin(tm+i*.8))+(i%2)*23,flap=3+3*Math.sin(t*.005+i);
      c.beginPath();c.moveTo(x-10,y-flap);c.quadraticCurveTo(x-5,y-2,x,y+1);c.quadraticCurveTo(x+4,y-3,x+11,y-flap);
      c.strokeStyle="#3a5668bb";c.lineWidth=2;c.stroke();}
  }
  const snow=id==="snow",leaves=id==="pine",motes=id==="marsh"||id==="meadow";
  if(snow||leaves||(motes&&sky.night>.08)){
    const count=snow?52:leaves?17:22;
    for(let i=0;i<count;i++){
      const a=seed(i,1),b=seed(i,7),speed=.55+a;
      const x=fract(a+t*(snow?.000038:.000015)*speed-cam.x*.00017)*v.w;
      const y=fract(b+t*(snow?.000075:leaves?.000033:.000009)*speed-cam.y*.00023)*v.h;
      if(snow)oval(c,"#fffaf0ad",x,y,1+a,1.5+a);
      else if(leaves)poly(c,"#efc885ac",[x-3,y,x+1,y-2.6,x+4,y-1,x,y+2]);
      else oval(c,"rgba(255,228,147,"+(sky.night*(.55+.38*Math.sin(t*.0018+i)))+")",x,y,1.8,1.8);}
  }
  if(state.lit&&visible(3300,2280,cam,v,220)){
    for(let j=0;j<20;j++){const y=SEA.y-cam.y+6+j*5,x=3300-cam.x+Math.sin(j*.42+t*.001)*9;
      line(c,"rgba(253,221,143,"+(.34*(1-j/21))+")",1.6,[x-4-j*.6,y,x+4+j*.6,y]);}
  }
  c.restore();
}
export function paintConifer(c,x,y,r,biome,t){
  const s=.72+r*.83; c.save();c.translate(x,y);c.scale(s,s);
  oval(c,"#294b413a",9,4,27,7);poly(c,"#70553c",[-3,-27,4,-27,5,3,-4,3]);box(c,"#a07d4f",-2,-14,1.7,12);
  const ice=biome==="snow",reed=biome==="marsh";
  if(biome==="dunes"){
    const wind=Math.sin(t*.0008+r*6)*1.8;
    poly(c,"#8b6948",[-5,2,2,-28,7,-49,11,-47,6,-24,3,3]);
    for(let i=0;i<7;i++){let ang=-Math.PI*.95+i*.44,dx=Math.cos(ang)*31,dy=Math.sin(ang)*18;
      c.beginPath();c.moveTo(8,-48);c.quadraticCurveTo(8+dx*.55,-60+dy,8+dx+wind,-42+dy);c.quadraticCurveTo(8+dx*.35,-53+dy*.64,8,-48);
      c.fillStyle=i%2?"#5b8a59":"#376c50";c.fill();}c.restore();return;
  }
  if(reed){
    const sway=Math.sin(t*.0007+r*6)*2;
    poly(c,"#846950",[-5,4,-3,-32,2,-39,4,-32,3,4]);
    for(let k=0;k<4;k++){let dx=(-1.5+k)*10,yy=-35-(k%2)*8;oval(c,["#4c7562","#789565","#638359","#89a670"][k],dx+sway*.4,yy,15,14);
      for(let z=0;z<3;z++){c.beginPath();c.moveTo(dx-13+z*8,yy+2);c.quadraticCurveTo(dx-16+z*8+sway,yy+17,dx-11+z*8+sway,yy+21+(z%2)*5);c.strokeStyle="#58795d";c.lineWidth=2.1;c.stroke();}}
    c.restore();return;
  }
  for(let j=0;j<3;j++){let w=32-j*7,base=-7-j*16,peak=-39-j*17;
    const silhouette=[0,peak,w*.26,peak+12,w*.2,peak+12,w*.62,base-10,w*.45,base-11,w,base-1,w*.65,base-2,w*.73,base+1,w*.27,base,w*.14,base+3,-w*.12,base+1,-w*.55,base+2,-w*.46,base-1,-w,base+1,-w*.53,base-11,-w*.69,base-9,-w*.25,peak+11,-w*.36,peak+13];
    poly(c,ice?["#7099a8","#9bb8c1","#c0d5db"][j]:["#254e43","#2e624c","#40795a"][j],silhouette);
    poly(c,ice?"#eff6eb": ["#54835e","#619467","#77a573"][j],[-1,peak,-w*.17,peak+15,-w*.09,peak+13,-w*.5,base-6,-w*.3,base-8,-w*.58,base-2,-w*.88,base,-w*.48,base-11,-w*.62,base-10,-w*.2,peak+10]);
    if(!ice)line(c,"#a6b78088",1,[0,peak+3,-w*.29,peak+15]);
    for(let k=0;k<3;k++){let xx=-w*.5+k*w*.38;line(c,ice?"#dce9eccc":"#85a77a77",1,[xx,base-5,xx+3,base-6]);}
  }
  c.restore();
}
export function paintStones(c,x,y,s,variant){
  c.save();c.translate(x,y);c.scale(s,s);
  oval(c,"#35443b32",.18,.49,1.13,.29);
  const slate=variant>.5;
  poly(c,slate?"#81949e":"#8d978f",[-1,.46,-.73,-.08,-.3,-.66,.49,-.48,1,.42,.61,.59,-.54,.63]);
  poly(c,slate?"#a8bac0":"#b7baab",[-1,.46,-.73,-.08,-.3,-.66,.49,-.48,.13,-.14,-.34,.05]);
  poly(c,slate?"#617983":"#697c75",[.49,-.48,1,.42,.61,.59,.13,-.14]);
  line(c,"#dce0c4",.04,[-.7,-.03,-.27,-.59,.12,-.49]);c.restore();
}

export function paintRoadMarks(c,cam,v,points,width){
  c.save();c.lineCap="round";
  for(let i=1;i<points.length;i++){
    const [ax,ay]=points[i-1],[bx,by]=points[i],len=Math.hypot(bx-ax,by-ay), nx=(ay-by)/len,ny=(bx-ax)/len;
    let n=Math.floor(len/14);for(let k=1;k<=n;k++){
      const u=k/(n+1),r=seed(i,k), offset=(k%2?1:-1)*(width*(.16+r*.24)), wx=ax+(bx-ax)*u+nx*offset,wy=ay+(by-ay)*u+ny*offset;
      if(!visible(wx,wy,cam,v,12))continue;
      const x=wx-cam.x,y=wy-cam.y;
      line(c,r>.48?"#a9885b88":"#f4d9abcc",1.2,[x-2,y+1,x+2+r*3,y-1]);}
  } c.restore();
}
