// The Reach's compact field journal. Live mission/reward state is separate
// from the chart and optional memories. Every mark is drawn in screen pixels
// and all world positions/progress come from the actual simulation.
import { LANDMARKS, biomeAt } from "./world.js";
import { objectiveCopy, routeReading, guidanceLayout, echoCopy, controlCopy } from "./quest-guidance.js";

const P = {
  ink: "#f6f2df", muted: "#b4c9c5", gold: "#f8d48a", edge: "#bb9862",
  violet: "#d8c4ff", teal: "#9be1d4", dim: "#5b7779", dark: "#142b33"
};
const FONT = "system-ui, sans-serif";
const DISPLAY = "Georgia, 'Times New Roman', serif";
const clamp01 = (n) => Math.max(0, Math.min(1, n));

function box(ctx, x, y, w, h, r, fill, stroke, lw = 1) {
  if (w <= 0 || h <= 0) return;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function line(ctx, text, x, y, size, color, weight = 600, maxWidth = Infinity, align = "left", font = FONT) {
  ctx.font = weight + " " + size + "px " + font;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "alphabetic";
  if (Number.isFinite(maxWidth)) ctx.fillText(text, x, y, maxWidth);
  else ctx.fillText(text, x, y);
}

// Word wrapping and ellipsis keep narrow windows readable rather than
// shrinking long hints into illegible strings.
function wrap(ctx, text, width, size, weight = 600, limit = 2) {
  ctx.font = weight + " " + size + "px " + FONT;
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const rows = [];
  let row = "";
  for (const word of words) {
    const joined = row ? row + " " + word : word;
    if (row && ctx.measureText(joined).width > width) {
      rows.push(row); row = word;
    } else row = joined;
  }
  if (row) rows.push(row);
  if (rows.length <= limit) return rows;
  const shown = rows.slice(0, limit);
  let last = shown.at(-1);
  while (last.length && ctx.measureText(last + "…").width > width) last = last.slice(0, -1);
  shown[limit - 1] = last + "…";
  return shown;
}

function rule(ctx, x, y, w, color = "rgba(170,202,191,.18)") {
  ctx.fillStyle = color; ctx.fillRect(x, y, w, 1);
}

function diamond(ctx, x, y, r, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(x,y-r); ctx.lineTo(x+r*.72,y); ctx.lineTo(x,y+r); ctx.lineTo(x-r*.72,y); ctx.closePath();
  ctx.fillStyle=fill; ctx.fill();
  if (stroke) {ctx.strokeStyle=stroke; ctx.lineWidth=1; ctx.stroke();}
}

function coin(ctx,x,y,r) {
  ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2);
  ctx.fillStyle = "#9c7445"; ctx.fill();
  ctx.strokeStyle = P.gold; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = P.gold; ctx.fillRect(x-.75,y-r+2,1.5,Math.max(0,2*r-4));
}

// Glassy octant badge, north-up regardless of manual 3D camera orbit.
function compass(ctx, cx, cy, angle, radius = 12) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath(); ctx.arc(0,0,radius,0,Math.PI*2);
  ctx.fillStyle = "#263f46"; ctx.fill();
  ctx.strokeStyle = "#6e9290"; ctx.lineWidth=1; ctx.stroke();
  ctx.fillStyle = P.muted; ctx.fillRect(-.6,-radius,1.2,4);
  ctx.rotate(angle);
  ctx.beginPath(); ctx.moveTo(radius-2,0); ctx.lineTo(-radius*.55,-radius*.44);
  ctx.lineTo(-radius*.23,0); ctx.lineTo(-radius*.55,radius*.44); ctx.closePath();
  ctx.fillStyle=P.gold; ctx.fill();
  ctx.restore();
}

function plate(ctx,x,y,w,h,accent="rgba(196,172,122,.55)") {
  // Outer inset catches warm sky tones while keeping contrast predictable
  // in snow, night, bright sand and highly textured landscape scenes.
  box(ctx,x+1,y+3,w,h,10,"rgba(6,17,25,.23)");
  const fill = ctx.createLinearGradient(0,y,0,y+h);
  fill.addColorStop(0,"rgba(16,39,48,.95)");
  fill.addColorStop(1,"rgba(12,28,38,.9)");
  box(ctx,x,y,w,h,10,fill,accent);
  rule(ctx,x+12,y+3,w-24,"rgba(240,220,174,.15)");
}

function meter(ctx, x, y, w, fraction, color) {
  box(ctx,x,y,w,5,2,"#3a5156");
  box(ctx,x,y,w*clamp01(fraction),5,2,color);
}

function lighthouseSeal(ctx,x,y) {
  ctx.beginPath(); ctx.arc(x,y,16,0,Math.PI*2);
  ctx.fillStyle = "#253f48"; ctx.fill();
  ctx.strokeStyle = "#bba36d"; ctx.lineWidth=1.2; ctx.stroke();
  ctx.strokeStyle = P.gold; ctx.lineWidth=1.5; ctx.lineCap="round";
  ctx.beginPath(); ctx.moveTo(x-6,y+9); ctx.lineTo(x-3,y-4); ctx.lineTo(x+3,y-4); ctx.lineTo(x+6,y+9); ctx.moveTo(x-8,y+9); ctx.lineTo(x+8,y+9);
  ctx.moveTo(x-5,y-5); ctx.lineTo(x,y-10); ctx.lineTo(x+5,y-5); ctx.moveTo(x-7,y-3); ctx.lineTo(x-12,y-6); ctx.moveTo(x+7,y-3); ctx.lineTo(x+12,y-6); ctx.stroke();
}

function statusCard(ctx, state, layout) {
  const { margin:x, cardWidth:w }=layout;
  const y=x, hero=state.player, h=92;
  plate(ctx,x,y,w,h);
  lighthouseSeal(ctx,x+26,y+23);
  line(ctx,"Tideglass Reach",x+48,y+23,21,P.gold,700,w-59,"left",DISPLAY);
  line(ctx,biomeAt(hero.x,hero.y).name+"  ·  "+state.discovered.size+"/"+LANDMARKS.length+" places",x+48,y+38,11,P.muted,650,w-59);
  rule(ctx,x+13,y+45,w-26);
  const slot=(w-37)/2, right=x+23+slot;
  line(ctx,"HEALTH",x+13,y+58,10,P.muted,750,slot);
  line(ctx,String(Math.ceil(hero.hp)),x+13+slot,y+58,11,P.ink,800,slot,"right");
  line(ctx,"STAMINA",right,y+58,10,P.muted,750,slot);
  line(ctx,String(Math.ceil(hero.stamina)),right+slot,y+58,11,P.ink,800,slot,"right");
  meter(ctx,x+13,y+62,slot,hero.hp/hero.maxHp,"#a0d69c");
  meter(ctx,right,y+62,slot,hero.stamina/100,P.teal);
  diamond(ctx,x+19,y+80,5,"#87ddd7", "#dbfff0");
  line(ctx,state.collected+"/24 shards",x+29,y+84,12,P.ink,700,slot-16);
  coin(ctx,right+5,y+80,5);
  line(ctx,hero.coins+" coins",right+15,y+84,12,P.gold,750,slot-15);
  return y+h;
}

function objectiveCard(ctx,state,viewState,relay,layout,top) {
  const {margin:x,cardWidth:w}=layout;
  const y=top+8;
  const copy=objectiveCopy(state,viewState,relay);
  if (!copy) {
    plate(ctx,x,y,w,71,P.edge);
    line(ctx,"THE REACH RESTORED",x+14,y+18,10,P.gold,800,w-28);
    line(ctx,"The lighthouse burns again",x+14,y+40,17,P.ink,750,w-28);
    line(ctx,"Explore freely  ·  M opens the chart",x+14,y+57,11,P.muted,650,w-28);
    return y+71;
  }
  const distance = routeReading(state.player,viewState.objective);
  const titleRows=wrap(ctx,copy.action,w-28,19,780,2);
  const bodyRows=wrap(ctx,copy.detail,w-28,12,600,2);
  const hintRows=wrap(ctx,copy.hint,w-28,11,650,2);
  const contentH=titleRows.length*22+bodyRows.length*15+hintRows.length*14;
  const height=27+contentH+38;
  plate(ctx,x,y,w,height,"rgba(240,201,114,.72)");
  diamond(ctx,x+17,y+16,4,P.gold);
  line(ctx,copy.chapter,x+28,y+19,10,P.gold,820,w-39);
  let rowY=y+25;
  for (const value of titleRows) {
    rowY+=21; line(ctx,value,x+14,rowY,19,P.ink,780,w-28); rowY+=1;
  }
  for (const value of bodyRows) {
    rowY+=14; line(ctx,value,x+14,rowY,12,P.ink,600,w-28); rowY+=1;
  }
  for (const value of hintRows) {
    rowY+=13; line(ctx,value,x+14,rowY,11,P.muted,650,w-28); rowY+=1;
  }
  rule(ctx,x+13,y+height-32,w-26);
  if (distance) {
    compass(ctx,x+25,y+height-16,distance.angle,11);
    const bearing=distance.arrived?"Goal here":distance.direction+" · "+distance.metres+" m / GOLD PATH";
    line(ctx,bearing,x+42,y+height-13,11,P.gold,800,w-150);
  }
  if (copy.rewardLabel) {
    ctx.font="750 10px "+FONT;
    const rewardWidth=Math.min(92,Math.max(58,ctx.measureText(copy.rewardLabel).width+18));
    box(ctx,x+w-12-rewardWidth,y+height-25,rewardWidth,18,5,"rgba(191,153,79,.19)","rgba(237,195,117,.54)");
    line(ctx,copy.rewardLabel,x+w-12-rewardWidth/2,y+height-12,10,P.gold,750,rewardWidth-9,"center");
  }
  const fraction=clamp01(copy.progress||0);
  if(fraction>0){
    ctx.fillStyle="#c7a95f";ctx.fillRect(x+12,y+height-2,(w-24)*fraction,2);
  }
  return y+height;
}

function echoCard(ctx,state,layout,top) {
  const copy=echoCopy(state);
  if(!copy) return;
  const {margin:x,cardWidth:w}=layout;
  const detail=wrap(ctx,copy.detail,w-26,12,600,2);
  const y=top+8,h=61+Math.max(0,detail.length-1)*15;
  plate(ctx,x,y,w,h,"rgba(183,156,239,.75)");
  diamond(ctx,x+18,y+16,5,P.violet);
  line(ctx,copy.title.toUpperCase(),x+29,y+19,10,P.violet,800,w-125);
  line(ctx,copy.rewardLabel,x+w-14,y+19,10,P.violet,800,83,"right");
  detail.forEach((value,i)=>line(ctx,value,x+13,y+35+i*15,12,P.ink,650,w-26));
  line(ctx,copy.hint,x+13,y+h-9,11,P.violet,650,w-(copy.stage?75:26));
  if(copy.stage>0){
    for(let i=1;i<=3;i++){
      const completed=i<copy.stage, active=i===copy.stage;
      diamond(ctx,x+w-47+(i-1)*15,y+h-12,4,completed?P.violet:"#48606b",active?P.violet:undefined);
    }
  }
}

function mapFrame(ctx, layout) {
  const map=layout.map,x=map.x,y=map.y,w=map.w,h=map.h;
  plate(ctx,x,y-24,w,h+47,"rgba(195,176,126,.56)");
  // Map itself is drawn subsequently by the authoritative world chart, so
  // its terrain and objective coordinates remain exact. Frame lies outside it.
  line(ctx,"THE REACH · NAVIGATION",x+9,y-8,10,P.gold,800,w-20);
  ctx.beginPath();ctx.arc(x+11,y+h+11,3.4,0,Math.PI*2);ctx.fillStyle="#ef9555";ctx.fill();
  line(ctx,"You",x+19,y+h+15,10,P.muted,650,w-30);
  diamond(ctx,x+57,y+h+11,4,P.gold);
  line(ctx,"Goal",x+65,y+h+15,10,P.muted,650,w-75);
  if(w>=185){
    diamond(ctx,x+104,y+h+11,4,P.violet);
    line(ctx,"Echo",x+112,y+h+15,10,P.muted,650,w-123);
    line(ctx,"NORTH UP",x+w-8,y+h+15,9,P.muted,700,w-165,"right");
  }
}

function keycap(ctx,key,action,x,y,max) {
  ctx.font="770 10px "+FONT;
  const capW=Math.ceil(ctx.measureText(key).width)+13;
  box(ctx,x,y,capW,18,4,"#2d4650","rgba(198,208,181,.48)");
  line(ctx,key,x+capW/2,y+12,10,P.ink,770,capW-6,"center");
  line(ctx,action,x+capW+5,y+12,11,P.ink,650,max-capW-8);
  ctx.font="650 11px "+FONT;
  return capW+5+ctx.measureText(action).width;
}
function controlStrip(ctx,view,layout,viewState,state) {
  const {margin:x,controlWidth:w}=layout;
  const opening=Boolean(viewState.openingGuide||viewState.onboardingHint);
  const copy=controlCopy(state,viewState.vistaMode==="3d",opening);
  const y=view.h-52;
  plate(ctx,x,y,w,40,"rgba(179,202,190,.38)");
  let px=x+10;
  for(const pair of copy.keys){
    const remaining=x+w-9-px;
    if(remaining<55)break;
    const width=keycap(ctx,pair[0],pair[1],px,y+6,remaining);
    px+=width+15;
  }
  line(ctx,copy.detail,x+11,y+34,10,P.muted,600,w-22);
}

function messageBanner(ctx,view,state,layout,now) {
  if(!state.message||now>=state.messageUntil)return;
  const available=view.w-layout.margin*2;
  const width=Math.min(585,available);
  const lines=wrap(ctx,state.message,width-36,13,650,2);
  const height=25+17*lines.length;
  const x=(view.w-width)/2,y=view.h-74-height;
  let title="FIELD NOTE",accent=P.gold;
  if(/first shard secured/i.test(state.message)){title="FIRST SHARD FOUND";accent=P.teal;}
  else if(/^Quest complete:/i.test(state.message)){title="CHAPTER COMPLETE";accent=P.teal;}
  else if(/^Discovered:/i.test(state.message)){title="NEW PLACE";accent=P.teal;}
  else if(/^(Tideglass Echo|Echo )/i.test(state.message)){title="TIDEGLASS ECHO";accent=P.violet;}
  ctx.save();
  ctx.globalAlpha=Math.min(1,(state.messageUntil-now)/400);
  plate(ctx,x,y,width,height,"rgba(204,183,133,.64)");
  diamond(ctx,x+18,y+12,4,accent);
  line(ctx,title,x+28,y+16,9,accent,820,width-40);
  lines.forEach((value,i)=>line(ctx,value,x+width/2,y+34+i*17,13,P.ink,650,width-28,"center"));
  ctx.restore();
}

export function drawJourneyHud(ctx,view,state,viewState,relay,now) {
  const layout=guidanceLayout(view);
  ctx.save();
  const top=statusCard(ctx,state,layout);
  const missionEnd=objectiveCard(ctx,state,viewState,relay,layout,top);
  // Keep the left-side Echo reminder distinct from the gold main-route card.
  // Avoid conflicting with map/journal/flight overlays.
  if(view.h>420&&!state.showMap&&!state.showQuests&&!state.travel?.open) echoCard(ctx,state,layout,missionEnd);
  mapFrame(ctx,layout);
  controlStrip(ctx,view,layout,viewState,state);
  messageBanner(ctx,view,state,layout,now);
  ctx.restore();
  return layout;
}
