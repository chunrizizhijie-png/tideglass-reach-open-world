// Real optical relay geometry and a small non-modal field ribbon. All visuals
// derive from the same simulation-owned stage, positions, and sweep angle.
import {
  SIGNAL_LENSES, SIGNAL_BEACON, SIGNAL_ROUTE, SIGNAL_RADIUS,
  SIGNAL_AMPLITUDE, SIGNAL_TOLERANCE, SIGNAL_REWARD, signalBeam,
  signalComplete, signalFocus, signalTarget, signalUnlocked,
} from "./signal-weave.js";

const TAU = Math.PI * 2;
const GLOW = "#befcf5", SEA = "#40dbc8", DEEP = "#376a70", STONE = ["#b9b6a0", "#837e6a", "#a29e85"];
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const LENS_Z = 97;

function circular(scene, p, r, z, color, segments = 22) {
  const ring = [];
  for (let i = 0; i <= segments; i++) {
    const a = i * TAU / segments;
    ring.push([p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, z]);
  }
  scene.line(ring, color, 1.6);
}

function octagonalBase(scene, p) {
  const levels = [[0, 31], [8, 31], [12, 24], [19, 24], [25, 10], [61, 10], [65, 15]];
  for (let j = 1; j < levels.length; j++) {
    const [z1, r1] = levels[j - 1], [z2, r2] = levels[j];
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8, b = (i + 1) * TAU / 8;
      scene.poly([
        [p.x + Math.cos(a) * r1, p.y + Math.sin(a) * r1, z1],
        [p.x + Math.cos(b) * r1, p.y + Math.sin(b) * r1, z1],
        [p.x + Math.cos(b) * r2, p.y + Math.sin(b) * r2, z2],
        [p.x + Math.cos(a) * r2, p.y + Math.sin(a) * r2, z2],
      ], STONE[i % STONE.length], "#657168");
    }
  }
}

// Copper gimbal rotates with its light; its polished faceted glass faces
// the actual ray rather than camera, so a swing is visually meaningful.
function opticalLens(scene, p, angle, active, ready, locked, beacon) {
  octagonalBase(scene, p);
  const sideX = -Math.sin(angle), sideY = Math.cos(angle);
  const alongX = Math.cos(angle), alongY = Math.sin(angle);
  const radius = beacon ? 30 : 22;
  const world = (a, r, n = 0) => [
    p.x + sideX * Math.cos(a) * r + alongX * n,
    p.y + sideY * Math.cos(a) * r + alongY * n,
    LENS_Z + Math.sin(a) * r,
  ];
  // Suspended optical ring between two brass support arms.
  scene.line([[p.x, p.y, 59],[p.x + sideX * 27,p.y + sideY * 27,77],world(Math.PI, radius + 3)], "#a17b46", 4);
  scene.line([[p.x, p.y, 59],[p.x - sideX * 27,p.y - sideY * 27,77],world(0, radius + 3)], "#d4b27a", 4);
  const glass = locked || ready ? "#73e2d2" : active ? "#428d96" : "#4f7c81";
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16, b = (i + 1) * TAU / 16;
    scene.poly([world(a,radius+3,2),world(b,radius+3,2),world(b,radius-3,2),world(a,radius-3,2)],
      i % 2 ? "#b69b62" : "#e0c88d", "#736746");
    scene.poly([world(a,radius+3,-2),world(b,radius+3,-2),world(b,radius+3,2),world(a,radius+3,2)],"#95805b");
    scene.line([world(a,radius+1.8,3),world(b,radius+1.8,3)],"#e7d8aa",.8);
    scene.poly([world(a,radius-4),world(b,radius-4),world(0,0,7)],
      i % 4 < 2 ? glass : (locked || ready ? "#b7f7e9" : "#78aab0"));
    scene.poly([world(a,radius-4),world(b,radius-4),world(0,0,-7)],
      i % 4 < 2 ? glass : "#80abae");
  }
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4 + Math.PI / 4;
    scene.line([world(a,8,9),world(a,20,5)], "#f5efd2", 1.3);
  }
}

function lightRay(scene, ray, t) {
  const a = ray.from, b = ray.to;
  const dx = b.x - a.x, dy = b.y - a.y;
  const span = Math.hypot(dx,dy) || 1, sx = -dy / span, sy = dx / span;
  const width = ray.locked ? 9 : ray.aligned ? 8 : 5;
  const soft = ray.aligned ? "rgba(81,233,217,.34)" : "rgba(89,161,166,.18)";
  scene.poly([
    [a.x + sx*width,a.y + sy*width,LENS_Z],
    [a.x - sx*width,a.y - sy*width,LENS_Z],
    [b.x - sx*width,b.y - sy*width,LENS_Z],
    [b.x + sx*width,b.y + sy*width,LENS_Z],
  ], soft);
  scene.poly([[a.x,a.y,LENS_Z-6],[a.x,a.y,LENS_Z+6],[b.x,b.y,LENS_Z+6],[b.x,b.y,LENS_Z-6]],soft);
  scene.line([[a.x,a.y,LENS_Z],[b.x,b.y,LENS_Z]],ray.aligned ? "#bfffee" : "#6b9c9d",ray.locked ? 2.5 : 1.5);
  if (ray.aligned) for (let i=0;i<4;i++) {
    const f = ((t / 1000 + i*.25) % 1);
    const x=a.x+dx*f, y=a.y+dy*f, s=3+1.2*Math.sin(f*Math.PI);
    scene.poly([[x-sx*s,y-sy*s,LENS_Z],[x,y,LENS_Z+s],[x+sx*s,y+sy*s,LENS_Z],[x,y,LENS_Z-s]],GLOW);
  }
}

function beaconSky(scene, p, t) {
  const apex = 226 + Math.sin(t / 650) * 7;
  const c = "#9ffff0";
  for (let i=0;i<8;i++) {
    const a=i*TAU/8,b=(i+1)*TAU/8;
    scene.poly([[p.x+Math.cos(a)*9,p.y+Math.sin(a)*9,LENS_Z],
      [p.x+Math.cos(b)*9,p.y+Math.sin(b)*9,LENS_Z],
      [p.x+Math.cos(b)*25,p.y+Math.sin(b)*25,apex],
      [p.x+Math.cos(a)*25,p.y+Math.sin(a)*25,apex]],"rgba(75,234,201,.10)");
  }
  scene.line([[p.x,p.y,LENS_Z],[p.x,p.y,apex]],c,2.8);
  for (let i=0;i<3;i++) circular(scene,p,40+i*16,apex-i*30,"rgba(156,255,235,.56)",16);
}

export function queueSignalVista(scene, _cam, state, t) {
  if (!signalUnlocked(state)) return;
  const stage = state.signalWeave.stage, done = signalComplete(state);
  SIGNAL_ROUTE.forEach((p,i) => {
    if (distance(state.player,p)>1100) return;
    const ray = i < SIGNAL_LENSES.length ? signalBeam(state,i) : null;
    const active = i === stage && !done;
    const receiver = i === stage + 1 && !done;
    const locked = i < stage || done;
    const aim = ray ? ray.angle : Math.atan2(p.y - SIGNAL_ROUTE[Math.max(0,i-1)].y,p.x - SIGNAL_ROUTE[Math.max(0,i-1)].x);
    opticalLens(scene,p,aim,active,active && ray?.aligned,locked,i === SIGNAL_LENSES.length);
    if(ray)lightRay(scene,ray,t);
    if(active) {
      circular(scene,p,SIGNAL_RADIUS,3,ray.aligned ? "#c3fff3" : "rgba(95,208,197,.65)");
      circular(scene,p,SIGNAL_RADIUS-8,3.5,"rgba(111,196,198,.64)");
      const close = distance(state.player,p)<=SIGNAL_RADIUS;
      scene.label(close ? (ray.aligned ? "E · CATCH LIGHT" : "WAIT FOR CYAN") : "SIGNAL " + (stage+1) + "/3 · APPROACH",p.x,p.y,142,ray.aligned ? GLOW : "#8bbec0");
    } else if(receiver) {
      circular(scene,p,42,4,"rgba(111,211,202,.7)");
      scene.label("RECEIVER",p.x,p.y,132,"#bce9e2");
    } else if(done && i === SIGNAL_LENSES.length) {
      beaconSky(scene,p,t);
      scene.label("COURIER BEACON · LIT",p.x,p.y,150,GLOW);
    }
  });
}

function stroke(ctx, pts, color, width) {
  if(pts.length<2)return;
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);
  for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i].x,pts[i].y);
  ctx.stroke();
}
function disc(ctx,p,r,fill){
  ctx.fillStyle=fill;ctx.beginPath();ctx.arc(p.x,p.y,r,0,TAU);ctx.fill();
}
function round(ctx,p,r,color,width){
  ctx.beginPath();ctx.arc(p.x,p.y,r,0,TAU);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}

export function drawSignalWorld(ctx, cam, viewport, state,t) {
  if (!signalUnlocked(state)) return;
  const screen = p=>({x:p.x-cam.x,y:p.y-cam.y});
  const stage = state.signalWeave.stage, done = signalComplete(state);
  ctx.save();
  SIGNAL_LENSES.forEach((p,i)=>{
    const ray = signalBeam(state,i);
    if(!ray)return;
    stroke(ctx,[screen(ray.from),screen(ray.to)],ray.aligned?"rgba(111,244,217,.48)":"rgba(91,145,153,.35)",8);
    stroke(ctx,[screen(ray.from),screen(ray.to)],ray.aligned?GLOW:"#7ba8ab",2);
    if(ray.aligned)for(let j=0;j<3;j++){
      const f=(t/900+j/3)%1;
      disc(ctx,screen({x:ray.from.x+(ray.to.x-ray.from.x)*f,y:ray.from.y+(ray.to.y-ray.from.y)*f}),3,GLOW);
    }
  });
  SIGNAL_ROUTE.forEach((p,i)=>{
    const s=screen(p);
    if(s.x<-90||s.x>viewport.w+90||s.y<-90||s.y>viewport.h+90)return;
    const active=i===stage&&!done;
    const ray=signalBeam(state,i);
    const lit=i<stage||done;
    disc(ctx,s,17,"#746d52");round(ctx,s,17,"#cfbc8b",3);
    disc(ctx,s,10,lit||ray?.aligned?SEA:DEEP);
    round(ctx,s,7,lit||ray?.aligned?GLOW:"#a3b7ac",2.4);
    if(active) {
      round(ctx,s,SIGNAL_RADIUS,ray.aligned?"rgba(183,253,234,.76)":"rgba(117,199,189,.45)",2);
      const inside=distance(state.player,p)<=SIGNAL_RADIUS;
      ctx.font="700 13px system-ui,sans-serif";ctx.textAlign="center";ctx.fillStyle=GLOW;
      ctx.fillText(inside?(ray.aligned?"E · Catch Light":"Wait for cyan"):"Signal "+(stage+1)+"/3",s.x,s.y-27);
    }else if(i===stage+1||done&&i===3){
      round(ctx,s,42,done?GLOW:"rgba(134,209,202,.64)",1.7);
    }
  });
  ctx.restore();
}

export function drawSignalMap(ctx, x, y, w, h, world, state) {
  if(!signalUnlocked(state)||signalComplete(state))return;
  const p=signalTarget(state);
  if(!p)return;
  const sx=x+p.x/world.w*w, sy=y+p.y/world.h*h;
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  const point={x:sx,y:sy};
  disc(ctx,point,6,"#204e50");
  round(ctx,point,5.2,GLOW,2);
  disc(ctx,point,2.2,SEA);
  if(w>600){
    ctx.font="700 12px system-ui,sans-serif";ctx.textAlign="left";ctx.fillStyle=GLOW;
    ctx.fillText("Signal "+(state.signalWeave.stage+1)+"/3",sx+10,sy-8);
  }
  ctx.restore();
}

// Short field ribbon only near the optional trail. The persistent main HUD
// still shows the normal gold story route, and overlays hide the ribbon.
export function drawSignalHud(ctx, view, state, cam) {
  if(view.w<840 || state.showMap || state.showQuests || state.travel?.open || state.travel?.flight) return;
  if(signalComplete(state) && state.signalWeave.flash>0 && distance(state.player,SIGNAL_BEACON)<320) {
    const width=300,x=(view.w-width)/2,y=13;
    ctx.save();ctx.beginPath();ctx.roundRect(x,y,width,60,10);ctx.fillStyle="rgba(10,40,43,.94)";ctx.fill();
    ctx.strokeStyle=GLOW;ctx.lineWidth=1.3;ctx.stroke();ctx.textAlign="center";
    ctx.font="800 18px system-ui,sans-serif";ctx.fillStyle=GLOW;ctx.fillText("COURIER BEACON LIT",view.w/2,y+25);
    ctx.font="700 12px system-ui,sans-serif";ctx.fillText("3/3 lights restored  ·  +"+SIGNAL_REWARD+" coins",view.w/2,y+44);
    ctx.restore();return;
  }
  const focus=signalFocus(state);
  if(!focus||state.player.inBoat||state.player.inVehicle)return;
  const stage=state.signalWeave.stage, ray=signalBeam(state,stage);
  const range=distance(state.player,focus);
  const close=range<=SIGNAL_RADIUS;
  const width=Math.min(310,view.w*.30), x=(view.w-width)/2,y=13;
  ctx.save();ctx.beginPath();ctx.roundRect(x,y,width,86,11);ctx.fillStyle="rgba(10,40,43,.91)";ctx.fill();
  ctx.lineWidth=1;ctx.strokeStyle=ray.aligned?"rgba(190,252,234,.86)":"rgba(96,176,172,.65)";ctx.stroke();
  const text=(s,size,color,px,py,weight=600,max=width-26)=>{
    ctx.font=weight+" "+size+"px system-ui,sans-serif";ctx.textAlign="left";ctx.fillStyle=color;ctx.fillText(s,px,py,max);
  };
  text("SIGNAL WEAVE  •  "+stage+"/3  •  +"+SIGNAL_REWARD+" COINS",11,"#91c7c2",x+13,y+18,800);
  text(close?(ray.aligned?"CATCH LIGHT  [E]":"Wait for the light"):"Approach "+focus.name,18,GLOW,x+13,y+40,800);
  if(close) {
    const sx=x+14, sw=width-28, sy=y+49;
    ctx.fillStyle="#254e52";ctx.fillRect(sx,sy,sw,9);
    const center=sx+sw/2, band=sw*SIGNAL_TOLERANCE/SIGNAL_AMPLITUDE/2;
    ctx.fillStyle="rgba(109,224,198,.44)";ctx.fillRect(center-band,sy,band*2,9);
    const needle=center+ray.offset/SIGNAL_AMPLITUDE*sw/2;
    ctx.fillStyle=ray.aligned?"#edfff6":"#84abae";ctx.fillRect(needle-2,sy-3,4,15);
    text("Tap E when the beam touches the receiver",11,"#a7d4cc",x+13,y+75,600);
  }else{
    const dy=focus.y-state.player.y, dx=focus.x-state.player.x;
    const bearing=cam?.yaw === undefined ? Math.atan2(dy,dx) : Math.atan2(dy,dx)-cam.yaw;
    ctx.save();ctx.translate(x+22,y+65);ctx.rotate(cam?.yaw===undefined?bearing:bearing-Math.PI/2);
    ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(-7,-5);ctx.lineTo(-4,0);ctx.lineTo(-7,5);ctx.closePath();ctx.fillStyle=SEA;ctx.fill();ctx.restore();
    text(Math.max(1,Math.round(range/10))+" m · Follow the cyan markers",12,"#a7d4cc",x+38,y+69,700,width-52);
  }
  ctx.restore();
}
