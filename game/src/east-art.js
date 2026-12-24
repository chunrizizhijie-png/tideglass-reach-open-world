// Original vector artwork for Eastreach. Drawn directly at each camera scale.
import { EAST_ROADS, TIDECUT, LOCK_SPAN, EAST_SITES, relayPrompt } from "./eastreach.js";

function polygon(c,pts,col) {
  c.fillStyle=col; c.beginPath(); pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();
}
function path(c,pts,col,w) {
  c.lineCap="round";c.lineJoin="round";c.strokeStyle=col;c.lineWidth=w;c.beginPath();
  pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
}
function ellipse(c,x,y,rx,ry,col) {
  c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
}
function chartWater(c){
  polygon(c,[...TIDECUT.map(([x,y,r])=>[x-r,y]),...TIDECUT.slice().reverse().map(([x,y,r])=>[x+r,y])],"#3b91a4");
}
const TERRACES=[
 [[3580,220],[3800,250],[3990,210],[4190,260],[4450,200],[4700,110],[5040,90]],
 [[3590,380],[3800,420],[3960,380],[4170,430],[4430,385],[4640,280],[5040,300]],
 [[3600,550],[3770,590],[3950,530],[4130,590],[4380,540],[4670,470],[5040,480]]
];
export function drawEastGround(c,cam,view,t){
  if(cam.x+view.w<3480)return;
  c.save();c.translate(-cam.x,-cam.y);
  // Raised edges of three generations of cut chalk terraces, not random noise.
  for(const pts of TERRACES){
    path(c,pts,"#779788",24);path(c,pts,"#cdd3bd",15);
    path(c,pts.map(([x,y])=>[x,y-5]),"#e1e1cb",3);
  }
  chartWater(c);
  for(const side of [-1,1]){
    path(c,TIDECUT.map(([x,y,r])=>[x+r*side,y]),"#e4d6ad",6);
    path(c,TIDECUT.map(([x,y,r])=>[x+(r-6)*side,y]),"#99d4c9",2);
  }
  for(let i=1;i<TIDECUT.length-1;i++){
    const [x,y,r]=TIDECUT[i];const d=Math.sin(t/1200+i)*.18*r;
    path(c,[[x-r*.45+d,y+5],[x+d,y+7],[x+r*.3+d,y+4]],"#a7d8d2",2);
  }
  // Old vineyard rows make the cultivated land readable even in transit.
  for (const [ox,oy,flip] of [[4300,861,1],[4780,1240,-1],[3870,1160,-1]]) {
    for(let row=0;row<7;row++){
      const yy=oy+row*13;
      path(c,[[ox,yy],[ox+108,yy-14*flip]],"#a1845e",6);
      for(let k=0;k<6;k++)ellipse(c,ox+6+k*18,yy-1-k*2*flip,5,3,row%2?"#819367":"#648879");
    }
  }
  c.restore();
}
export function drawEastBridge(c,cam){
  const {x,y,w,h}=LOCK_SPAN;c.save();c.translate(x-cam.x,y-cam.y);
  c.fillStyle="#775a48";c.fillRect(-w/2,-h/2,w,h);
  for(let i=-w/2+3;i<w/2;i+=9){c.fillStyle=i%2?"#b49870":"#c9af85";c.fillRect(i,-h/2+4,8,h-8);}
  for(const yy of [-h/2,h/2]){path(c,[[-w/2,yy],[w/2,yy]],"#604d42",4);
    for(let j=-72;j<78;j+=24)c.fillRect(j,yy-5,4,9);}
  c.restore();
}
export function drawEastChart(c,x,y,sx,sy) {
  c.save();c.translate(x,y);c.scale(sx,sy);chartWater(c);
  for(const road of EAST_ROADS)path(c,road,"#f4d89b",Math.max(5,1.4/sx));
  c.restore();
}
function waterworks(c,t,log){
  ellipse(c,7,22,105,19,"#54685c");
  // Masonry aqueduct bays and wash from the turn-wheel.
  polygon(c,[[-112,-36],[-95,-46],[-50,-36],[-47,15],[-112,18]],"#97aea0");
  c.fillStyle="#c9d0b3";c.fillRect(-109,-37,70,7);
  for(let i=0;i<4;i++){c.fillStyle="#607c72";c.fillRect(-102+i*14,-15,9,27);}
  polygon(c,[[-42,-52],[3,-75],[41,-52],[41,4],[-42,8]],"#bcad87");
  polygon(c,[[-54,-50],[1,-92],[51,-53],[42,-45],[1,-74],[-44,-43]],"#406563");
  c.fillStyle="#705744";c.fillRect(-23,-42,19,48);
  path(c,[[37,-16],[87,-20],[96,8]],"#594d43",5);
  const angle=t/1500;c.save();c.translate(50,-10);c.rotate(angle);
  for(let i=0;i<10;i++){c.rotate(Math.PI/5);
    path(c,[[0,0],[0,-34]],"#654d40",4);c.fillStyle="#dbab72";c.fillRect(-9,-38,19,7);}
  c.strokeStyle="#845e40";c.lineWidth=5;c.beginPath();c.arc(0,0,31,0,7);c.stroke();
  ellipse(c,0,0,6,6,"#d4a94b");c.restore();
  c.fillStyle="#ece3c0";c.fillRect(-74,-64,9,60);
  for(let i=0;i<7;i++){c.fillStyle=i%2?"#494e41":"#b75f4c";c.fillRect(-74,-60+i*8,7,3);}
  if(log.tide)polygon(c,[[-73,-64],[-58,-68],[-72,-73]],"#ffca5b");
}
function villageKiln(c,t,log){
  ellipse(c,4,22,102,22,"#866e55");
  for(const [xx,yy,hh] of [[-32,-55,42],[18,-60,57]]){
    polygon(c,[[xx-10,yy],[xx-6,yy-hh],[xx+9,yy-hh],[xx+13,yy]],"#8a503c");
    c.fillStyle="#c98657";c.fillRect(xx-8,yy-hh,21,7);
  }
  polygon(c,[[-76,11],[-76,-16],[-61,-51],[-29,-71],[6,-73],[42,-63],[66,-37],[76,-5],[69,15]],"#b96347");
  for(let row=0;row<4;row++)for(let k=0;k<5;k++){
    const xx=-49+k*21+(row%2)*8,yy=-45+row*13;
    if(Math.abs(xx)>46&&row<1)continue;path(c,[[xx,yy],[xx+10,yy-1]],"#df9467",2);
  }
  ellipse(c,3,-4,28,27,"#613c3a");c.fillStyle="#60413e";c.fillRect(-25,-5,56,19);
  ellipse(c,3,1,20,15,"#f09351");ellipse(c,3,3,13+Math.sin(t/300)*2,9,"#ffcf68");
  path(c,[[57,16],[90,16]],"#624c43",5);
  if(!log.lens){polygon(c,[[75,-2],[84,7],[75,15],[66,7]],"#90e8de");path(c,[[75,0],[79,6]],"#e9fff0",2);}
}
function capeSignal(c,t,log){
  ellipse(c,3,23,109,22,"#7e8166");
  polygon(c,[[-49,12],[-34,-10],[37,-9],[56,13],[40,24],[-38,24]],"#aaa386");
  path(c,[[-28,10],[-4,-136],[26,10]],"#625748",8);path(c,[[-4,-143],[-4,10]],"#514e42",7);
  for(let i=0;i<9;i++){const y=-108+i*13;path(c,[[-12,y],[2,y]],"#d4bb8b",2);}
  path(c,[[-66,-99],[61,-99]],"#6b5944",6);
  for(const [x,n] of [[-46,0],[-22,1],[24,2],[45,3]]){
    const top=log.lit?-99:-38-(n%2)*9;
    path(c,[[x,-98],[x,9]],"#a79c78",1.6);
    const wind=2*Math.sin(t/500+n);
    polygon(c,[[x,top],[x+12,top+wind],[x+11,top+15+wind],[x,top+19]],log.lit?["#ffd064","#c95744","#ffe1a0","#ef9c4d"][n]:"#8c9c83");
  }
  c.fillStyle="#665243";c.fillRect(-11,-151,15,14);c.fillStyle=log.lit?"#ffe08b":"#98b7ac";c.fillRect(-8,-149,9,9);
  if(log.lit){c.strokeStyle="#ffe4a1";c.lineWidth=2;c.beginPath();c.arc(-3,-145,10+(1+Math.sin(t/560))*4,0,7);c.stroke();}
}
export function drawEastSite(c,lm,t,state) {
  const log=state.eastRelay||{};
  if(lm.kind==="gaugewheel")waterworks(c,t,log);
  if(lm.kind==="glassward")villageKiln(c,t,log);
  if(lm.kind==="semaphore")capeSignal(c,t,log);
  if(!EAST_SITES.some(s=>s.id===lm.id)||Math.hypot(lm.x-state.player.x,lm.y-state.player.y)>110)return;
  if(state.player.inVehicle||state.player.inBoat)return;
  const hint=relayPrompt(lm.id,log);c.font="bold 14px system-ui";c.textAlign="center";
  const w=c.measureText(hint).width+22;c.fillStyle="#254a46";c.fillRect(-w/2,36,w,25);
  c.fillStyle="#fff1bd";c.fillText(hint,0,53);
}
// Plan full-map label boxes against the actual font and chart size. A new
// eastern coast should not crowd out Crystal Hollow's name or hide an icon.
export function chartLabels(c, sites, x, y, w, h, world, writeLabel) {
  const fs=w<700?11:w<1000?13:15,sx=w/world.w,sy=h/world.h,boxes=[],placed=[];
  const overlap=(a,b)=>Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t));
  for(const site of sites){
    const text=site.icon+" "+site.name,px=x+site.x*sx,py=y+site.y*sy;
    c.font="700 "+fs+"px system-ui, sans-serif";
    const radius=Math.min(w/2-4,c.measureText(text).width/2+9);
    let best=null,min=Infinity;
    for(const off of [-17,fs+19,-48,fs+48,-78,fs+78]){
      for(const shift of [0,-36,36,-72,72]){
        const cx=Math.max(x+radius+3,Math.min(x+w-radius-3,px+shift));
        const by=Math.max(y+fs+16,Math.min(y+h-9,py+off));
        const b={l:cx-radius-1,r:cx+radius+1,t:by-fs-6,b:by+7};
        const collisions=boxes.reduce((n,stored)=>n+overlap(b,stored),0);
        const score=collisions*100+Math.abs(cx-px)+Math.abs(by-py+17)*0.8;
        if(score<min){min=score;best={cx,by,b};}
      }
    }
    boxes.push(best.b);placed.push({text,px,py,...best});
  }
  c.save();for(const a of placed){
    if(Math.abs(a.cx-a.px)>14 || Math.abs(a.by-a.py+17)>9)
      path(c,[[a.px,a.py],[a.cx,a.by-fs/2]],"rgba(39,66,63,.68)",1);
  }
  for(const a of placed)writeLabel(c,a.text,a.cx,a.by,"#ffffff",fs,true);
  c.restore();
  return boxes;
}
