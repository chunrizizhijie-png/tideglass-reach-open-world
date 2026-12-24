// Hand-drawn shore creatures, cast footprints, and combat feedback. No assets.
import { CREATURES } from "./combat.js";
const TAU=Math.PI*2;
const C={ink:"#182738",mint:"#8ef2ca",amber:"#ffd177",coral:"#ffad86",white:"#f4faef"};
function poly(g,points,fill,edge=C.ink,lw=2){
  g.beginPath();g.moveTo(points[0][0],points[0][1]);for(const [x,y] of points.slice(1))g.lineTo(x,y);g.closePath();
  g.fillStyle=fill;g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=lw;g.stroke();}
}
function oval(g,x,y,rx,ry,col){g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fillStyle=col;g.fill();}
function rune(g,x,y,r,color){poly(g,[[x,y-r],[x+r*.68,y],[x,y+r],[x-r*.68,y]],color,null);}
function title(g,str,x,y,color="#fff"){
  g.font="bold 11px system-ui, sans-serif";g.textAlign="center";g.textBaseline="middle";
  g.fillStyle=C.ink;g.fillRect(x-g.measureText(str).width/2-5,y-8,g.measureText(str).width+10,16);
  g.fillStyle=color;g.fillText(str,x,y);
}
function footprint(g,z,cam,f,echo){
  g.save();g.translate(z.x-cam.x,z.y-cam.y);
  g.strokeStyle=echo?C.white:C.coral;g.fillStyle=echo?"rgba(255,235,185,.20)":"rgba(171,57,55,.27)";g.lineWidth=2;
  if(z.shape==="disk"){
    g.beginPath();g.arc(0,0,z.r,0,TAU);if(z.inner){g.moveTo(z.inner,0);g.arc(0,0,z.inner,0,TAU,true);}g.fill("evenodd");g.stroke();
    g.strokeStyle=C.amber;g.lineWidth=4;
    g.beginPath();g.arc(0,0,z.r-4,-Math.PI/2,-Math.PI/2+Math.max(.01,f)*TAU);g.stroke();
  }else{
    g.rotate(z.angle);g.fillRect(0,-z.width/2,z.length,z.width);g.strokeRect(0,-z.width/2,z.length,z.width);
    g.strokeStyle=C.amber;g.lineWidth=2;g.beginPath();
    for(let x=12;x<z.length*f;x+=23){g.moveTo(x,-7);g.lineTo(x+7,0);g.lineTo(x,7);}g.stroke();
  }
  g.restore();
}
function moth(g,t,k){
  const beat=Math.cos(t/145+k)*4;g.translate(0,Math.sin(t/440+k)*4-14);
  for(const s of [-1,1]){
    g.save();g.scale(s,1);
    poly(g,[[0,0],[15,-18-beat],[31,-22-beat],[28,-1],[13,7]],"#78c9ca");
    poly(g,[[3,4],[20,3],[15,18],[7,14]],"#bf9adb");
    poly(g,[[8,1],[20,-13-beat],[25,-14-beat],[18,-3]],"#c7ffe6",null);
    g.restore();
  }
  oval(g,0,1,5,13,"#33465c");rune(g,0,-10,6,C.amber);
}
function skipper(g,t,k){
  const lift=Math.max(0,Math.sin(t/450+k))*4;g.translate(0,-lift);
  for(const s of [-1,1]){
    g.save();g.scale(s,1);
    poly(g,[[8,3],[21,-2],[29,-12],[26,1],[19,9],[9,13]],"#b6b3a5");
    poly(g,[[10,-7],[22,-13],[24,-22],[31,-15],[25,-6],[15,-2]],"#f5a779");
    g.restore();
  }
  poly(g,[[-18,2],[-12,-17],[-4,-25],[13,-20],[21,-5],[13,10],[-9,13]],"#ca715a");
  poly(g,[[-11,-15],[-5,-22],[7,-18],[1,-2]],"#efbd8c",null);
  oval(g,-4,-5,2.7,3,C.ink);oval(g,7,-6,2.7,3,C.ink);
}
function glop(g,t,k){
  g.scale(1+.04*Math.sin(t/220+k),1-.04*Math.sin(t/220+k));
  oval(g,0,0,22,18,"#315e59");oval(g,-1,-4,19,17,"#68ae82");
  poly(g,[[-4,-18],[-8,-31],[-1,-26],[2,-16]],C.mint);poly(g,[[1,-17],[9,-28],[10,-22],[4,-15]],"#d9df91");
  oval(g,-6,-5,3,4,C.ink);oval(g,7,-5,3,4,C.ink);
}
function warden(g,e,t){
  const hot=e.hp<=e.maxHp*.5, light=hot?"#ffb583":C.mint, pulse=(Math.sin(t/330)+1)*2;
  for(const s of [-1,1]){
    g.save();g.scale(s,1);poly(g,[[5,4],[24,4],[23,26],[4,28]],"#425461");
    poly(g,[[20,-37],[39,-30],[46,-3],[37,10],[25,4]],"#586c72");
    poly(g,[[26,-30],[44,-23],[40,-16],[24,-22]],"#aab5a4");
    g.restore();
  }
  poly(g,[[-28,-37],[-13,-51],[15,-52],[29,-37],[23,1],[6,15],[-18,8]],"#627478");
  poly(g,[[-23,-37],[-11,-46],[15,-47],[21,-38],[7,-32]],"#a4b29e",null);
  poly(g,[[-17,-54],[-13,-71],[0,-81],[16,-71],[18,-53],[5,-43]],"#829490");
  g.fillStyle=C.ink;g.fillRect(-12,-63,24,6);g.fillStyle=light;g.fillRect(-9,-62,16,2.5);
  rune(g,1,-15,11+pulse,"#273f4c");rune(g,1,-15,6+pulse,light);
  if(hot)poly(g,[[2,-32],[-4,-24],[2,-22],[-4,-15],[6,-23],[0,-25]],light,null);
}
export function paintFoe(g,e,cam,t){
  if(e.hp<=0)return;
  const x=e.x-cam.x,y=e.y-cam.y;
  if(x < -235 || y < -235 || x > g.canvas.width+235 || y>g.canvas.height+235)return;
  const v=CREATURES[e.kind], boss=e.kind==="warden";
  if(e.tell)for(const z of e.tell.zones)footprint(g,z,cam,1-e.tell.left/e.tell.total,false);
  g.save();g.translate(x,y);oval(g,0,14,boss?42:24,boss?11:7,"rgba(25,40,38,.24)");
  g.save(); if(e.hitTime>0)g.translate(Math.sin(e.hitTime*.18)*2,0);
  if(boss)warden(g,e,t);else if(e.kind==="wisp")moth(g,t,e.seed);else if(e.kind==="skipper")skipper(g,t,e.seed);else glop(g,t,e.seed);
  g.restore();
  const y0=boss?-88:-44;
  if(boss||e.hp<e.maxHp||e.tell){g.fillStyle=C.ink;g.fillRect(-22,y0,44,5);g.fillStyle=boss?C.amber:C.mint;g.fillRect(-21,y0+1,42*e.hp/e.maxHp,3);}
  if(boss||e.tell)title(g,e.tell?e.tell.label:(boss&&e.hp<=e.maxHp*.5?"WARDEN  /  FRACTURED":v.name),0,y0-12,e.tell?C.amber:C.white);
  g.restore();
}
export function paintCombat(g,cam,s,t){
  const c=s.combat,p=s.player;g.save();
  for(const f of c.effects){
    const r=1-f.left/f.total;g.save();g.globalAlpha=Math.max(0,1-r);
    if(f.type==="echo"){for(const z of f.zones)footprint(g,z,cam,1,true);}
    else {
      g.translate(f.x-cam.x,f.y-cam.y);g.strokeStyle=({swing:C.amber,pulse:C.mint,dodge:C.mint,hurt:"#ff9370",mote:C.amber})[f.type];g.lineWidth=f.type==="swing"?6:3;
      if(f.type==="dodge"){g.rotate(f.angle);for(let n=-1;n<=1;n++){g.beginPath();g.moveTo(6,n*7);g.lineTo(-20-17*r,n*7);g.stroke();}}
      else if(f.type==="mote"){for(let i=0;i<6;i++)rune(g,Math.cos(i*TAU/6)*f.r*r,Math.sin(i*TAU/6)*f.r*r,3,C.amber);}
      else {g.beginPath();g.arc(0,0,f.r*(.44+.56*r),0,TAU);g.stroke();
        if(f.type==="swing"){g.lineWidth=9;g.beginPath();g.arc(0,0,f.r*(.44+.56*r),f.angle-1.05,f.angle+1.05);g.stroke();}}
    }
    g.restore();
  }
  if(!p.inBoat&&!p.inVehicle&&(c.danger||c.noticeMs>0)){
    const x=p.x-cam.x,y=p.y-cam.y+41;title(g,"Z  "+(c.dash>0?"...":"DODGE")+"    X  "+(c.pips===3?"PULSE!":c.pips+"/3"),x,y,c.pips===3?C.mint:C.white);
    if(c.noticeMs>0)title(g,c.notice,x,y+20,C.amber);
  }g.restore();
}
