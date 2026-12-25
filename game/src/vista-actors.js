// True world-space geometry for the perspective vista. This module draws the
// live simulation, not a second world, and never changes actor positions,
// timers, collision, reward, encounter, or checkpoint data.
import { CREATURES } from "./combat.js";
import { POSTS } from "./travel-motion.js";
import { TRADE_STOPS, tradeInstruction } from "./activities.js";
import { CHIME_STOPS, CHIME_ORDER } from "./marsh-chimes.js";
import { EAST_SITES, relayPrompt } from "./eastreach.js";
import { encounterSite, eventTargets } from "./encounters.js";
import { routeReading } from "./quest-guidance.js";

const TAU = Math.PI * 2;
const WOOD = "#885838", IRON = "#344a50", GOLD = "#ffe3a3", MINT = "#a3fff1";
const motion = new WeakMap();
const shadedColors = new Map();
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

function shade(hex, value) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  // Quantized Lambert factors are visually indistinguishable at game
  // scale; memoize rather than formatting thousands of colors every frame.
  const factor = Math.round(value * 100) / 100;
  const key = hex + ":" + factor;
  if (shadedColors.has(key)) return shadedColors.get(key);
  const rgb = [1, 3, 5].map(i => clamp(Math.round(parseInt(hex.slice(i, i + 2), 16) * factor), 0, 255));
  const result = "#" + rgb.map(c => c.toString(16).padStart(2, "0")).join("");
  if (shadedColors.size > 4096) shadedColors.clear();
  shadedColors.set(key, result);
  return result;
}

function orient(x, y, heading = 0, height = 0, scale = 1) {
  const fx = Math.cos(heading), fy = Math.sin(heading);
  return (r, f, z) => [x + scale * (r * -fy + f * fx), y + scale * (r * fx + f * fy), height + z * scale];
}

function polygon(scene, at, points, color, stroke = null) {
  scene.poly(points.map(p => at(...p)), color, stroke);
}

function line(scene, at, points, color, width = 1.8) {
  scene.line(points.map(p => at(...p)), color, width);
}

function loopAt(cx, cy, z, rx, ry, sides = 12, phase = 0) {
  return Array.from({ length: sides }, (_, i) => {
    const a = phase + TAU * i / sides;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z];
  });
}

function worldShade(at, angle) {
  const a = at(0, 0, 0);
  const b = at(Math.cos(angle), Math.sin(angle), 0);
  const dirX = b[0] - a[0], dirY = b[1] - a[1];
  return .79 + .25 * clamp((-dirX * .63 - dirY * .77) / (Math.hypot(dirX, dirY) || 1), -1, 1);
}

// Bevelled or tapered ring mesh. Each panel is genuine projected geometry
// with a fixed world-space sun angle. No bitmap/sprite layers are used.
function loft(scene, at, rings, color, sides = 8, phase = Math.PI / 8) {
  const rows = rings.map(r => loopAt(r[0],r[1],r[2],r[3],r[4],sides,phase));
  polygon(scene, at, rows[0].slice().reverse(), shade(color, .54));
  for (let j = 0; j < rows.length - 1; j++) {
    for (let i = 0; i < sides; i++) {
      const k = (i + 1) % sides;
      const lit = shade(color, worldShade(at, phase + TAU * (i + .5) / sides) + (j % 2) * .05);
      polygon(scene, at, [rows[j][i], rows[j][k], rows[j+1][k], rows[j+1][i]], lit);
    }
  }
  polygon(scene, at, rows.at(-1), shade(color, 1.18));
}

function block(scene, at, r, f, z, width, length, height, color) {
  const a = [[r-width/2,f-length/2,z],[r+width/2,f-length/2,z],[r+width/2,f+length/2,z],[r-width/2,f+length/2,z]];
  const b = a.map(([x,y,h]) => [x,y,h+height]);
  for(let i=0;i<4;i++) {
    const j=(i+1)%4;
    const lit=shade(color,worldShade(at, (i-1)*Math.PI/2));
    polygon(scene,at,[a[i],a[j],b[j],b[i]],lit);
  }
  polygon(scene,at,b,shade(color,1.15));
}

function crystal(scene, at, r, f, z, width, height, color, sides = 5) {
  const belt=loopAt(r,f,z+height*.43,width,width*.78,sides);
  const top=[r,f,z+height];
  const bottom=[r,f,z];
  for(let i=0;i<sides;i++) {
    const j=(i+1)%sides;
    const v=worldShade(at,TAU*(i+.5)/sides);
    polygon(scene,at,[belt[i],belt[j],top],shade(color,v+.38));
    polygon(scene,at,[belt[j],belt[i],bottom],shade(color,v-.05));
  }
}

function groundOval(scene, at, rx, ry, color = "rgba(22,40,42,.20)", z = .72) {
  polygon(scene, at, loopAt(0,0,z,rx,ry,14), color);
}
function ring(scene, at, radius, color, width=2, z=1.4, portion=1) {
  const n=Math.max(3,Math.ceil(32*portion));
  const points=Array.from({length:n+1},(_,i)=>{
    const a=TAU*i/n*portion;
    return [radius*Math.cos(a),radius*Math.sin(a),z];
  });
  line(scene,at,points,color,width);
}

function visible(cam, x, y, z = 0, radius = 100) {
  if (Math.hypot(x-cam.x,y-cam.y)>2400+radius) return false;
  if (typeof cam.cameraPoint === "function") {
    const p=cam.cameraPoint(x,y,z);
    if (p.z < -radius || p.z > 2400+radius) return false;
  }
  const p=cam.project?.(x,y,z);
  if (p) {
    const margin=180+Math.min(600,radius*(cam.focal||550)/Math.max(30,p.depth));
    return p.x >= -margin && p.x<=cam.w+margin && p.y>=-margin && p.y<=cam.h+margin;
  }
  return Math.hypot(x-cam.x,y-cam.y)<250+radius;
}

// Camera collision is visual only. An actor entirely ahead of the player,
// beside the corridor or close to the hero remains opaque. Only figures
// between the camera and courier can fade, including during orbit.
export function actorCutawayOpacity(cam, hero, actor, radius=20) {
  const dx=hero.x-cam.x, dy=hero.y-cam.y;
  const span=Math.hypot(dx,dy);
  if(span<50) return 1;
  const ux=dx/span, uy=dy/span;
  const rx=actor.x-cam.x, ry=actor.y-cam.y;
  const along=rx*ux+ry*uy;
  if(along>=span-22 || along < -radius) return 1;
  const side=Math.abs(-rx*uy+ry*ux);
  const vehicle=hero.inVehicle||hero.inBoat;
  const corridor=radius+(vehicle?57:40)*clamp(along/span,.15,1)+18;
  const sideFade=clamp((corridor+27-side)/27,0,1);
  const nearFade=clamp((span-along-22)/(span*.49),0,1);
  return 1-.86*sideFade*nearFade;
}

function alphaColor(color, opacity) {
  if(color===null||color===undefined) return color;
  if(/^#[0-9a-f]{6}$/i.test(color)) {
    const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
    return "rgba("+rgb.join(",")+","+opacity.toFixed(2)+")";
  }
  const rgba=/^rgba\(([^,]+),([^,]+),([^,]+),([^\)]+)\)$/.exec(color);
  return rgba?"rgba("+rgba[1]+","+rgba[2]+","+rgba[3]+","+(Number(rgba[4])*opacity).toFixed(2)+")":color;
}
function translucentActor(scene,opacity,showLabels) {
  if(opacity>=.995) return scene;
  return {
    poly(points,fill,stroke) { scene.poly(points,alphaColor(fill,opacity),alphaColor(stroke,opacity)); },
    line(points,color,width) { scene.line(points,alphaColor(color,opacity),width); },
    label(text,x,y,z,color) { if(showLabels) scene.label(text,x,y,z,color); },
  };
}

function actorPose(actor, t, defaultHeading) {
  const last=motion.get(actor);
  let heading=last?.heading??defaultHeading;
  let stride=0;
  if(last) {
    const dx=actor.x-last.x, dy=actor.y-last.y, elapsed=clamp(t-last.t,1,100);
    const moved=Math.hypot(dx,dy);
    if(moved>.04 && moved<180) {
      heading=Math.atan2(dy,dx);
      stride=clamp(moved/elapsed/.22,0,1);
    }
  }
  motion.set(actor,{x:actor.x,y:actor.y,t,heading});
  return { heading, stride:Math.sin(t/86)*stride*7, walking:stride };
}

function lantern(scene, at, r,f,z, color=GOLD) {
  loft(scene,at,[[r,f,z,4,4],[r,f,z+3,5,5]],IRON,5);
  crystal(scene,at,r,f,z+3,3.6,9,color,5);
  loft(scene,at,[[r,f,z+12,5,5],[r,f,z+16,2.5,2.5]],"#bfa86c",5);
  for(let j=0;j<5;j++) {
    const a=TAU*j/5;
    line(scene,at,[[r+4*Math.cos(a),f+4*Math.sin(a),z+3],[r+4*Math.cos(a),f+4*Math.sin(a),z+12]],"#a88855",1);
  }
}

// Distinct recognizable silhouette: tattered cinnabar cloak, sailor's hood,
// leather packet, long lantern staff and layered cloth. Back and front detail
// are physical surfaces, visible as the camera or player turns.
function person(scene, x, y, heading, t, opts = {}) {
  const hero=opts.hero===true, stride=opts.stride||0, base=opts.height||0;
  const s=opts.scale||1, at=orient(x,y,heading,base,s);
  const cloak=hero?"#c85b43":opts.color||"#527f89";
  const trim=hero?"#f3c789":"#c8bc98";
  const lift=Math.max(0,Math.sin(t/130))*Math.min(2,Math.abs(stride)*.22);
  if(!base) groundOval(scene,at,17,13);

  for(const side of [-1,1]) {
    const step=side*stride;
    loft(scene,at,[[side*5.4,step,1,4.8,6.8],[side*5.4,step,9+lift,4.3,5.1],[side*5.4,step*.52,20+lift,3.8,4.2]],"#443e3b",6);
    loft(scene,at,[[side*5.4,step*.52,11+lift,4,4.1],[side*5.4,0,29+lift,4.6,4.6]],"#364c56",6);
  }
  // Tail of the cloak splays out around the legs; the layers catch light
  // differently, rather than being a flat regular block.
  loft(scene,at,[[0,-1.5,15+lift,15.8,9.4],[0,0,34+lift,11.6,7.5],[0,0,46+lift,14,7.8],[0,0,51+lift,9.2,5.8]],cloak,8);
  loft(scene,at,[[0,0,30+lift,12,7.8],[0,0,34+lift,12,7.8]],"#725135",8);
  polygon(scene,at,[[-12,-7.2,19+lift],[-8,-9.1,44+lift],[8,-9.1,44+lift],[12,-7.2,19+lift],[0,-11,15+lift]],shade(cloak,.78));
  line(scene,at,[[-11,-8.2,19+lift],[0,-11.2,15+lift],[11,-8.2,19+lift]],trim,1.6);

  // Chest/shoulder cap and arms, tiny cuff break, the hood's sloping crown.
  for(const side of [-1,1]) {
    const armF=-side*stride*.4;
    loft(scene,at,[[side*14,armF,31+lift,3.8,4],[side*13,armF*.25,44+lift,5.8,5],[side*10,0,51+lift,4.8,4.5]],shade(cloak,.92),6);
    loft(scene,at,[[side*14,armF,27+lift,3.1,3.1],[side*14,armF,32+lift,3.4,3.4]],"#c4a076",6);
  }
  loft(scene,at,[[0,0,49+lift,6,5],[0,0,54+lift,6,5]],"#b89169",7);
  loft(scene,at,[[0,-.7,52+lift,9.4,7.5],[0,-1.5,63+lift,11.3,9],[0,-2.2,71+lift,8.1,6.8],[0,-3.2,75+lift,2.5,2.7]],shade(cloak,.83),8);
  // A real inset face toward the direction of travel, not a billboard.
  polygon(scene,at,[[-6.2,6.5,54+lift],[6.2,6.5,54+lift],[7.5,6.9,62+lift],[3.8,6.5,67+lift],[-3.8,6.5,67+lift],[-7.5,6.9,62+lift]],"#d8ae83");
  for(const side of [-1,1]) {
    polygon(scene,at,[[side*3-1.3,7.2,62+lift],[side*3+1.3,7.2,62+lift],[side*3+1.3,7.2,60.5+lift],[side*3-1.3,7.2,60.5+lift]],"#463a36");
  }
  // Hood seam and clasp are three-dimensional strips on the mesh.
  line(scene,at,[[-8,3.7,55+lift],[-9,2.3,63+lift],[-6,1,70+lift],[0,-2.8,75+lift],[6,1,70+lift],[9,2.3,63+lift],[8,3.7,55+lift]],trim,1.3);

  if(hero) {
    // Sailcloth scarf and tide-diamond clasp make the courier read against
    // roofs, reddish dunes and trees alike, in front or back view.
    loft(scene,at,[[0,0,49+lift,10,7.8],[0,0,52+lift,8.5,7]],"#e9c995",8);
    polygon(scene,at,[[-9,-7.3,50+lift],[9,-7.3,50+lift],[7,-9,43+lift],[0,-10.8,40+lift],[-7,-9,43+lift]],"#385e63");
    line(scene,at,[[-9,-7.5,50+lift],[-7,-9.2,43+lift],[0,-11,40+lift],[7,-9.2,43+lift],[9,-7.5,50+lift]],"#e8c288",1.8);
    crystal(scene,at,0,8.1,44+lift,2.7,5.4,GOLD,4);
  }
  if(hero) {
    block(scene,at,0,-9.2,29+lift,16,7,14,"#9d6d3e");
    block(scene,at,0,-9.8,42+lift,17,7.1,3,"#c39353");
    block(scene,at,0,-13,35+lift,4,1.2,3,"#eed59b");
    line(scene,at,[[-9,4,48+lift],[-8,-5,46+lift],[8,-13,31+lift]],"#efcc8a",2);
    line(scene,at,[[9,-1,46+lift],[6,-8,43+lift],[0,-10,41+lift]],"#594a3b",2);
    const staffR=18.5;
    loft(scene,at,[[staffR,3,5,2,2],[staffR,3,69+lift,1.6,1.6]],"#69472e",6);
    lantern(scene,at,staffR,3,65+lift,opts.gear?MINT:GOLD);
  }
}

function wheel(scene, at, lateral, forward, radius=14) {
  const z=radius+.65;
  const a=[],b=[];
  for(let i=0;i<12;i++) {
    const t=TAU*i/12;
    const f=forward+Math.cos(t)*radius, h=z+Math.sin(t)*radius;
    a.push([lateral-2.6,f,h]); b.push([lateral+2.6,f,h]);
  }
  polygon(scene,at,a,"#554335"); polygon(scene,at,b,"#5a4735");
  for(let i=0;i<a.length;i++){
    let j=(i+1)%a.length;
    polygon(scene,at,[a[i],a[j],b[j],b[i]],i%3?"#382f2c":"#55473b");
  }
  for(const side of [-1,1]) {
    let r=lateral+side*2.9;
    for(let i=0;i<6;i++){
      const a=TAU*i/6;
      line(scene,at,[[r,forward,z],[r,forward+Math.cos(a)*radius*.83,z+Math.sin(a)*radius*.83]],"#d5ad76",1.6);
    }
    polygon(scene,at,Array.from({length:8},(_,i)=>[r,forward+Math.cos(i*TAU/8)*3.5,z+Math.sin(i*TAU/8)*3.5]),"#c99455");
  }
}

function sail(scene, at, height, width, t, color="#f0deb8") {
  // Lathed mast, split curved sail panels, contrasting band and a real
  // rope triangle. It reads as a sail when viewed from either side.
  loft(scene,at,[[0,0,8,2.3,2.3],[0,0,height+10,1.6,1.6]],WOOD,6);
  const ripple=Math.sin(t/530)*2.3;
  polygon(scene,at,[[0,0,height],[width*.38,-7+ripple,height*.6],[width,-14+ripple,22],[0,0,24]],color);
  polygon(scene,at,[[width*.38,-7+ripple,height*.6],[width*.62,-10+ripple,height*.38],[width,-14+ripple,22],[0,0,24],[0,0,height*.4]],shade(color,.79));
  polygon(scene,at,[[0,0,height*.4],[width*.62,-10+ripple,height*.38],[width*.74,-11+ripple,height*.29],[0,0,height*.29]],"#3c807e");
  line(scene,at,[[0,0,height],[width*.38,-7+ripple,height*.6],[width,-14+ripple,22],[0,0,24],[0,0,height]],"#b89a6f",1.4);
  line(scene,at,[[0,0,height+7],[-25,24,12]],"#b59f78",1.1);
  line(scene,at,[[0,0,height+7],[24,-24,12]],"#c3a980",1.1);
  polygon(scene,at,[[0,0,height+7],[18,-3+ripple,height+4],[0,0,height-1]],"#b64f38");
}

function cartModel(scene, cart, t, ridden=false) {
  const at=orient(cart.x,cart.y,cart.angle||0), heading=cart.angle||0;
  groundOval(scene,at,34,42);
  for(const side of [-1,1]) {
    block(scene,at,side*17,0,14,5,79,5,"#634d38");
    for(const f of [-26,25]) wheel(scene,at,side*24,f,14);
  }
  block(scene,at,0,0,17,43,78,7,"#b17b46");
  block(scene,at,0,-21,24,38,28,12,"#75553b");
  for(const side of [-1,1]) {
    block(scene,at,side*19,1,24,3,42,10,"#88613d");
    block(scene,at,side*19,25,24,3,4,11,"#d7a675");
  }
  block(scene,at,0,24,25,30,8,8,"#6f5037");
  sail(scene,at,93,42,t);
  lantern(scene,at,-21,-32,27);
  lantern(scene,at,21,-32,27);
  if(ridden) {
    const p=at(0,22,29);
    person(scene,p[0],p[1],heading,t,{hero:true,height:p[2],scale:.58});
  }
}

function skiffModel(scene, boat, t, ridden=false) {
  const at=orient(boat.x,boat.y,boat.angle||0), heading=boat.angle||0;
  const hull=[[-3,52,6],[14,30,6],[19,-29,6],[7,-48,6],[-7,-48,6],[-19,-29,6],[-14,30,6]];
  const rim=hull.map(([r,f])=>[r*1.24,f*1.07,22+Math.abs(f)/14]);
  for(let i=0;i<hull.length;i++) {
    const j=(i+1)%hull.length;
    polygon(scene,at,[hull[i],hull[j],rim[j],rim[i]],i%3?"#80583c":"#bb8b59");
  }
  polygon(scene,at,rim.map(([r,f])=>[r*.9,f*.92,19]),"#d0ab73");
  for(let f=-32;f<35;f+=16) line(scene,at,[[-16,f,19.4],[16,f,19.4]],"#a27a50",1.4);
  line(scene,at,rim.concat([rim[0]]),"#f2d7a4",2.2);
  block(scene,at,0,-28,21,35,6,4,"#91653c");
  block(scene,at,0,13,20,35,8,5,"#8f633f");
  sail(scene,at,106,48,t,"#e5ede2");
  lantern(scene,at,4,-42,26);
  if(ridden) {
    const p=at(0,-24,25);
    person(scene,p[0],p[1],heading,t,{hero:true,height:p[2],scale:.64});
  }
}

function flightModel(scene, player, flight, t) {
  const h=flight.height+12, heading=flight.heading||0;
  const ship=orient(player.x,player.y,heading,h);
  groundOval(scene,orient(player.x,player.y,heading),37,20,"rgba(18,37,42,.13)");
  for(const side of [-1,1]) {
    const ends=[[0,15,53],[side*43,-4,48],[side*67,-16,38],[side*24,-23,42],[0,-28,47]];
    polygon(scene,ship,ends,side===1?"#efdcb3":"#d6be8f");
    polygon(scene,ship,[[side*43,-4,48],[side*67,-16,38],[side*24,-23,42]],"#458986");
    line(scene,ship,[ends[0],ends[1],ends[2],ends[3],ends[4]],"#9c7f56",1.4);
    line(scene,ship,[[side*44,-9,42],[side*7,0,10]],"#d8b78b",1.5);
  }
  line(scene,ship,[[0,-24,47],[0,15,53]],"#734f31",2.8);
  person(scene,player.x,player.y,heading,t,{hero:true,scale:.55,height:h});
}

// Actual combat warning geometry. Hollow rings are joined quads with no
// central fan: the same safe center as combat.contains().
function castZone(scene, zone, progress, echo=false) {
  const at=orient(zone.x,zone.y,zone.angle||0);
  const danger=echo?"rgba(255,231,174,.15)":"rgba(194,62,43,.34)";
  const border=echo?"#d4c4a0":"#ff9a69";
  if(zone.shape==="disk") {
    const n=32;
    for(let i=0;i<n;i++) {
      let a=TAU*i/n,b=TAU*(i+1)/n,r=zone.r,inner=zone.inner||0;
      polygon(scene,at,[[r*Math.cos(a),r*Math.sin(a),1.5],[r*Math.cos(b),r*Math.sin(b),1.5],[inner*Math.cos(b),inner*Math.sin(b),1.5],[inner*Math.cos(a),inner*Math.sin(a),1.5]],danger);
    }
    ring(scene,at,zone.r,border,2,2);
    if(zone.inner) ring(scene,at,zone.inner,border,2,2);
    ring(scene,at,zone.r-3,GOLD,3,2.5,Math.max(.01,progress));
  } else {
    const r=zone.width/2,L=zone.length;
    const points=[[-r,0,1.5],[r,0,1.5],[r,L,1.5],[-r,L,1.5]];
    polygon(scene,at,points,danger,border);
    for(let f=12;f<L*progress;f+=24) line(scene,at,[[-7,f,2.5],[0,f+7,2.5],[7,f,2.5]],GOLD,2);
  }
}

function glop(scene,at,t,seed) {
  const sway=Math.sin(t/240+seed)*1.8;
  loft(scene,at,[[0,0,2,17,14],[0,0,8,22,18],[sway,0,21,17,14],[sway,0,30,11,9],[sway,0,33,4,3]],"#6ab48b",9);
  for(const side of [-1,1]){
    loft(scene,at,[[side*5,-1,30,3.6,3.4],[side*8,1,38,2.1,2],[side*13,1,45,0.3,.3]],side>0?"#a8d994":"#8ce5ba",5);
    crystal(scene,at,side*6,12,15,2.8,5,"#172e32",5);
    crystal(scene,at,side*6,13,17,1.1,2.1,"#e9fff3",4);
  }
}

function moth(scene,at,t,seed) {
  const bob=46+Math.sin(t/360+seed)*5, flap=Math.sin(t/130+seed)*15;
  loft(scene,at,[[0,0,bob-13,3.5,11],[0,0,bob+4,5,15],[0,3,bob+11,4,8]],"#5c657d",6);
  crystal(scene,at,0,10,bob+2,5,14,"#f4d89c");
  for(const side of [-1,1]){
    const tear=[side*14,-10,bob-4+flap*.3];
    polygon(scene,at,[[0,2,bob],[side*14,14,bob+10],[side*36,20,bob+flap],[side*33,-6,bob+flap*.6],tear,[0,-9,bob-2]],"#7fcac8","#405f6c");
    polygon(scene,at,[[side*6,7,bob+3],[side*17,17,bob+9],[side*27,10,bob+flap*.7],[side*19,-1,bob+2]],"#ceeed8");
    polygon(scene,at,[[0,-7,bob-2],tear,[side*25,-20,bob-7+flap*.3],[side*13,-26,bob-10],[side*5,-14,bob-8]],"#b69bce","#596e81");
  }
}

function skipper(scene,at,t,seed) {
  const hop=Math.max(0,Math.sin(t/400+seed))*7;
  for(const side of [-1,1]){
    for(const f of [-8,6,16]){
      line(scene,at,[[side*10,f,13+hop],[side*26,f+3,9+hop],[side*33,f-4,2+hop]],"#aa8069",3.5);
    }
    line(scene,at,[[side*12,12,15+hop],[side*24,27,24+hop]],"#a65d4c",4);
    loft(scene,at,[[side*25,26,20+hop,6,9],[side*25,28,29+hop,8,10],[side*25,29,34+hop,5,6]],"#d68b66",6);
    polygon(scene,at,[[side*25,29,30+hop],[side*33,41,32+hop],[side*24,35,30+hop]],"#efbc92");
    polygon(scene,at,[[side*25,29,30+hop],[side*19,42,32+hop],[side*23,36,30+hop]],"#f3cf9f");
  }
  loft(scene,at,[[0,0,4+hop,13,11],[0,0,13+hop,19,17],[0,-4,28+hop,14,14],[0,-5,33+hop,7,6]],"#bc7257",8);
  for(const side of [-1,1]){
    crystal(scene,at,side*7,14,19+hop,3.4,6,"#1f343e",5);
  }
}

function warden(scene,at,foe,t) {
  const fractured=foe.hp<foe.maxHp*.5;
  const glow=fractured?"#ffb984":MINT;
  for(const side of [-1,1]){
    loft(scene,at,[[side*11,0,1,8,12],[side*11,0,11,10,14],[side*11,-2,29,9,10]],"#54646a",6);
    loft(scene,at,[[side*11,-1,25,8,8],[side*10,0,45,10,8]],"#7f918c",6);
    loft(scene,at,[[side*28,4,36,11,9],[side*28,1,54,12,11],[side*22,0,65,13,10],[side*19,0,74,9,8]],"#8c9b92",6);
    block(scene,at,side*28,9,29,16,14,16,"#4d6065");
    polygon(scene,at,[[side*24,11,60],[side*35,9,53],[side*28,13,66],[side*20,13,74]],"#a9b5a1");
    crystal(scene,at,side*31,3,60,4,13,glow,4);
  }
  loft(scene,at,[[0,0,37,16,11],[0,0,55,24,15],[0,0,71,24,13],[0,-1,78,12,10]],"#738989",8);
  loft(scene,at,[[0,-1,77,10.8,9],[0,-1,91,14.5,11],[0,-3,103,10,9],[0,-4,108,4,4]],"#9aa89b",7);
  block(scene,at,0,9,89,21,3,6,"#293d45");
  block(scene,at,0,11,91,17,1.8,2.5,glow);
  crystal(scene,at,0,15,47,7.5,18+(Math.sin(t/320)+1)*2,glow,5);
  if(fractured) line(scene,at,[[-7,13,71],[2,16,63],[-3,16,58],[6,14,48]],glow,2.6);
}

function foeModel(scene,foe,hero,t) {
  const heading=Math.atan2(hero.y-foe.y,hero.x-foe.x);
  const at=orient(foe.x,foe.y,heading);
  const boss=foe.kind==="warden";
  groundOval(scene,at,boss?35:22,boss?25:15);
  if(foe.kind==="wisp") moth(scene,at,t,foe.seed||0);
  else if(foe.kind==="skipper") skipper(scene,at,t,foe.seed||0);
  else if(boss) warden(scene,at,foe,t);
  else glop(scene,at,t,foe.seed||0);
  if(foe.tell || boss || foe.hp < foe.maxHp) {
    const name=foe.tell?.label||CREATURES[foe.kind]?.name||"Foe";
    scene.label(name+" · "+Math.ceil(foe.hp)+"/"+foe.maxHp,foe.x,foe.y,boss?119:foe.kind==="wisp"?92:62,foe.tell?GOLD:"#d8efe8");
  }
}

function combatEffect(scene,effect) {
  const age=clamp(1-effect.left/effect.total,0,1);
  const at=orient(effect.x,effect.y,effect.angle||0);
  if(effect.type==="echo") {
    for(const zone of effect.zones) castZone(scene,zone,1,true);
    return;
  }
  const radius=effect.r*(.45+.55*age);
  if(effect.type==="mote") {
    for(let i=0;i<6;i++) {
      const a=i*TAU/6;
      crystal(scene,at,Math.cos(a)*radius,Math.sin(a)*radius,5+age*30,3,8,GOLD,4);
    }
  } else if(effect.type==="dodge") {
    for(const lane of [-1,0,1]) line(scene,at,[[lane*7,-5,9],[lane*7,-20-age*17,5]],MINT,3);
  } else ring(scene,at,radius,effect.type==="swing"?GOLD:effect.type==="hurt"?"#ffb59c":MINT,effect.type==="swing"?4:2.5,2.1);
}

function shardModel(scene, shard, state, t) {
  const target=state.objective?.id===shard.id;
  const at=orient(shard.x,shard.y,t/3100+shard.id*.53);
  const bob=6+Math.sin(t/370+shard.id)*4;
  groundOval(scene,at,13,12,"rgba(65,233,219,.20)");
  ring(scene,at,target?25:15,target?"#ffdf9a":"#89d2c5",target?2.8:1.4,1.2);
  crystal(scene,at,0,0,12+bob,8,target?40:30,"#8ed9d6",5);
  crystal(scene,at,-11,2,16+bob,2.7,10,"#bdf6e4",4);
  crystal(scene,at,9,-5,27+bob,1.8,7,"#d8f7dc",4);
  if(target) {
    const r=routeReading(state.player, shard);
    scene.label((state.openingGuide?"FIRST SHARD":"TIDEGLASS")+" · "+(r?.metres??0)+" m",shard.x,shard.y,66,GOLD);
  }
}

function windpost(scene, post, state,t) {
  const at=orient(post.x,post.y,.44);
  const seen=state.travel.seen.has(post.id);
  groundOval(scene,at,14,13);
  loft(scene,at,[[0,0,0,3.4,3.4],[0,0,62,2.2,2.2]],WOOD,6);
  for(const s of [-1,1]) line(scene,at,[[0,0,45],[s*22,-3,2]],"#a8794c",2);
  polygon(scene,at,[[0,0,60],[24,4+Math.sin(t/280)*3,56],[20,3,49],[0,0,48]],seen?"#75bdb4":"#e3bc78");
  crystal(scene,at,0,0,62,4,11,seen?MINT:GOLD);
  const d=gap(post,state.player);
  if(d<350) scene.label(d<=110?"T · Windpost":"Windpost",post.x,post.y,81,seen?MINT:GOLD);
}

function crate(scene, at, h=17,color="#af8152") {
  block(scene,at,0,0,1,23,22,h,color);
  block(scene,at,0,0,h+1,25,24,3,"#c79c69");
  for(const r of [-8,8]) line(scene,at,[[r,-11,h+4],[r,12,h+4]],"#85643d",1.4);
  block(scene,at,0,-11.5,h-5,4,2,5,"#e6c080");
}

function tradeSpot(scene, stop, t, hero) {
  const at=orient(stop.x,stop.y,1.05);
  groundOval(scene,at,25,20);
  switch(stop.id) {
    case "net":
      block(scene,at,-17,0,0,4,4,39,WOOD);
      block(scene,at,17,0,0,4,4,39,WOOD);
      line(scene,at,[[-17,0,34],[17,0,34]],"#c2a77b",2.1);
      for(let r=-15;r<18;r+=7){
        line(scene,at,[[r,0,35],[r,6,8]],"#abbcb1",1);
      }
      for(let z=10;z<=33;z+=7) line(scene,at,[[-16,5,z],[16,5,z]],"#abbcb1",1);
      lantern(scene,at,0,1,35);
      break;
    case "hearth":
      for(let i=0;i<8;i++){
        const a=TAU*i/8;
        loft(scene,at,[[16*Math.cos(a),16*Math.sin(a),0,7.5,6],[16*Math.cos(a),16*Math.sin(a),8,5,5]],"#929487",5);
      }
      const flicker=Math.sin(t/115)*3;
      crystal(scene,at,0,0,2,7,23+flicker,"#e8a450",5);
      crystal(scene,at,-5,2,2,3.4,14,"#f8ca75",4);
      for(const side of [-1,1]) block(scene,at,side*18,-4,1,3,3,37,"#805639");
      line(scene,at,[[-18,-4,37],[18,-4,37]],"#d1b98f",2);
      break;
    case "lode":
      for(let i=0;i<5;i++){
        const a=i*TAU/5;
        crystal(scene,at,Math.cos(a)*13,Math.sin(a)*10,1,9,20+(i%3)*7,i%2?"#a8a1aa":"#b39bbf");
      }
      line(scene,at,[[16,-13,2],[-10,10,27]],WOOD,2.5);
      line(scene,at,[[-19,11,23],[-10,10,27],[-8,11,34]],IRON,3);
      break;
    default:
      crate(scene,at,19,"#a6764c");
      block(scene,at,0,-18,0,36,12,32,WOOD);
      block(scene,at,0,-18,31,40,16,4,"#d6ae70");
      block(scene,at,-14,-22,35,4,4,28,WOOD);
      block(scene,at,14,-22,35,4,4,28,WOOD);
      polygon(scene,at,[[-20,-28,64],[20,-28,64],[20,-3,58],[-20,-3,58]],"#cd9b62");
      break;
  }
  const d=gap(stop,hero);
  if(d<320) scene.label(d<=108?tradeInstruction(stop):stop.name,stop.x,stop.y,stop.id==="stall"?76:52,stop.color);
}

function chimeSpot(scene,stop,state) {
  const at=orient(stop.x,stop.y,-.3);
  const stage=state.marshChimes?.stage||0;
  const lit=stop.id==="post"?stage>0:stage>CHIME_ORDER.indexOf(stop.id)+1;
  groundOval(scene,at,18,15);
  if(stop.id==="post"){
    block(scene,at,0,0,0,5,5,24,WOOD);
    block(scene,at,0,0,23,28,17,23,"#aa754d");
    polygon(scene,at,[[-19,-12,44],[19,-12,44],[14,0,51],[-14,0,51]],"#d8b179");
    block(scene,at,0,-8.7,31,18,.6,7.5,"#dcc8a0");
    line(scene,at,[[-8.5,-9.4,38],[0,-9.4,33],[8.5,-9.4,38]],"#9a7949",1.5);
  }else{
    for(const s of [-1,1]){
      block(scene,at,s*15,0,1,10,12,55,"#807d70");
      block(scene,at,s*15,0,53,12,14,4,"#b4aa8a");
    }
    block(scene,at,0,0,53,42,16,8,"#a69e8a");
    loft(scene,at,[[0,0,26,9,9],[0,0,30,10,10],[0,0,42,6.5,6.5],[0,0,47,2.4,2.5]],lit?stop.color:"#b49359",8);
    crystal(scene,at,0,0,22,3,10,lit?stop.color:"#b08a58",5);
  }
  const d=gap(stop,state.player);
  if(d<320) {
    const text=d<=65?(stop.id==="post"?"E · Read old waybill":"E · Ring "+stop.name):(stop.id==="post"?"Lost waybill":stop.name);
    scene.label(text,stop.x,stop.y,stop.id==="post"?63:74,lit?stop.color:"#eddeb9");
  }
}

function encounterActors(scene,state,t,cam) {
  const active=state.encounters?.active, site=encounterSite(active);
  if(!site) return;
  for(const target of eventTargets(active)){
    if(!visible(cam,target.x,target.y,24,130)) continue;
    const at=orient(target.x,target.y,.48);
    const d=gap(target,state.player);
    if(site.kind==="salvage"){
      if(!target.open) continue;
      crate(scene,at,19,"#779381");
      ring(scene,at,23,"#9ce0d8",2.2,1.3);
      if(d<240) scene.label(d<=64?"G · Recover crate":"Tide crate",target.x,target.y,36,"#bdf5df");
    }else if(site.kind==="escort"){
      const heading=Math.atan2(site.dy,site.dx);
      const cart=orient(target.x,target.y,heading);
      block(scene,cart,0,0,11,32,53,9,"#927247");
      for(const r of [-20,20]) for(const f of [-14,14]) wheel(scene,cart,r,f,11);
      crate(scene,orient(target.x,target.y,heading,20),19,"#c2a674");
      lantern(scene,cart,0,-22,26);
      ring(scene,cart,118,"rgba(212,238,177,.86)",1.8,1.5);
      if(d<280) scene.label(active.started?"Stay beside the cart":"G · Start caravan",target.x,target.y,58,"#e8eaa9");
    }else{
      crystal(scene,at,0,0,4,15,35,"#a7c984",5);
      ring(scene,at,32,"#d4e6ad",2.4,1.5);
      scene.label(active.started?"Stay in the ring":"G · Read the star",target.x,target.y,54,"#d8edaa");
    }
  }
}

export function queueVistaActors(scene,cam,state,t) {
  const hero=state.player;
  // Footprints are queued before bodies to remain intelligible at their
  // exact simulation coordinates, then the geometry renderer depth sorts.
  for(const foe of state.enemies) {
    if(foe.hp<=0 || !foe.tell) continue;
    for(const zone of foe.tell.zones) {
      if(visible(cam,zone.x,zone.y,0,250)) castZone(scene,zone,1-foe.tell.left/foe.tell.total);
    }
  }
  for(const effect of state.combat?.effects||[]) {
    if(visible(cam,effect.x,effect.y,0,190)) combatEffect(scene,effect);
  }
  for(const shard of state.shards) {
    if(!shard.taken && visible(cam,shard.x,shard.y,25,35)) shardModel(scene,shard,state,t);
  }
  for(const stop of TRADE_STOPS) {
    if(visible(cam,stop.x,stop.y,18,55)) tradeSpot(scene,stop,t,hero);
  }
  for(const stop of CHIME_STOPS) {
    if(visible(cam,stop.x,stop.y,30,60)) chimeSpot(scene,stop,state);
  }
  for(const post of POSTS) {
    if(visible(cam,post.x,post.y,40,55)) windpost(scene,post,state,t);
  }
  for(const site of EAST_SITES) {
    if(gap(hero,site)<300 && visible(cam,site.x,site.y,80,130)) {
      scene.label(relayPrompt(site.id,state.eastRelay),site.x,site.y,118,"#e8d9a7");
    }
  }
  encounterActors(scene,state,t,cam);
  for(const npc of state.npcs) {
    if(!visible(cam,npc.x,npc.y,40,60)) continue;
    const heading=Math.atan2(hero.y-npc.y,hero.x-npc.x);
    const pose=actorPose(npc,t,heading), d=gap(hero,npc);
    const opacity=actorCutawayOpacity(cam,hero,npc,20);
    // A near-camera NPC outside talk range is incidental scenery. If he
    // covers the courier almost completely, leave him out of that frame.
    if(opacity>.22 || d<95) {
      person(translucentActor(scene,opacity,true),npc.x,npc.y,d<110?heading:pose.heading,t,{color:npc.color,stride:pose.stride,scale:.87});
    }
    if(d<300 && (opacity>.65 || d<95)) scene.label((d<95?"E · ":"")+npc.name,npc.x,npc.y,73,"#f7dfb6");
  }
  for(const foe of state.enemies) {
    if(foe.hp>0 && visible(cam,foe.x,foe.y,45,110)) {
      const fade=actorCutawayOpacity(cam,hero,foe,foe.kind==="warden"?42:28);
      // Keep a visible silhouette and the complete attack footprint even
      // when a foe is in the camera's blind zone. Front threats stay solid.
      const opacity=Math.max(foe.tell ? .38 : .25,fade);
      foeModel(translucentActor(scene,opacity,opacity>.65||Boolean(foe.tell)),foe,hero,t);
    }
  }
  if(hero.inVehicle || visible(cam,state.cart.x,state.cart.y,40,112)) {
    cartModel(scene,state.cart,t,hero.inVehicle);
    if(!hero.inVehicle && gap(hero,state.cart)<360) scene.label(gap(hero,state.cart)<110?"E · Drive the sail-cart":"Sail-cart",state.cart.x,state.cart.y,112,GOLD);
  }
  if(hero.inBoat || visible(cam,state.boat.x,state.boat.y,45,120)) {
    skiffModel(scene,state.boat,t,hero.inBoat);
    if(!hero.inBoat && gap(hero,state.boat)<360) scene.label(gap(hero,state.boat)<150?"E · Sail the ferry":"Ferry skiff",state.boat.x,state.boat.y,124,GOLD);
  }
  if(state.travel?.flight) flightModel(scene,hero,state.travel.flight,t);
  else if(!hero.inVehicle && !hero.inBoat) {
    const aim=state.combat;
    const fallback=aim?.aimX||aim?.aimY?Math.atan2(aim.aimY,aim.aimX):cam.yaw||0;
    const pose=actorPose(hero,t,fallback);
    person(scene,hero.x,hero.y,pose.heading,t,{hero:true,stride:pose.stride,gear:aim?.level});
    if(aim?.danger) scene.label("Z Dodge · X Pulse "+aim.pips+"/3",hero.x,hero.y,92,"#eaf7d5");
  }
}
