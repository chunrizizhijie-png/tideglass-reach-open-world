import { WORLD } from "./world.js";
import { INCIDENTS, encounterSite, eventTargets, incidentProgress, bitCount } from "./encounters.js";

const pineInk="#18383c", moss="#a7efd0", shell="#fff3d5";
function plaque(c,x,y,w,h,r,bg,edge){
  c.fillStyle=bg;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  if(edge){c.strokeStyle=edge;c.lineWidth=1.4;c.stroke();}
}
function textEvent(c,s,x,y,size,fill=shell,weight=650,align="left",width=1000){
  c.fillStyle=fill;c.textAlign=align;c.textBaseline="alphabetic";c.font=weight+" "+size+"px system-ui, sans-serif";c.fillText(s,x,y,width);
}
function lineEvent(c,pts,col,w=1.5){
  c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.strokeStyle=col;c.lineWidth=w;c.lineCap="round";c.stroke();
}
function polygonEvent(c,pts,col){
  c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=col;c.fill();
}
function ring(c,r,t){
  c.save();c.setLineDash([6,5]);c.lineDashOffset=-t/130;c.strokeStyle="rgba(170,239,188,.9)";c.lineWidth=2;
  c.beginPath();c.ellipse(0,1,r,r,0,0,Math.PI*2);c.stroke();c.restore();
}
function pin(c,color,t){
  const y=-51+Math.sin(t/370)*3;
  polygonEvent(c,[[0,y+12],[-9,y], [0,y-13],[9,y]],pineInk);
  polygonEvent(c,[[0,y+7],[-5,y],[0,y-8],[5,y]],color);
}
function paintCrate(c,open,t){
  c.save();c.beginPath();c.ellipse(0,3,25,7,0,0,7);c.fillStyle="rgba(25,58,58,.32)";c.fill();
  if(open){
    ring(c,29,t);polygonEvent(c,[[-16,0],[-16,-20],[9,-25],[20,-15],[20,0]],"#a17049");
    polygonEvent(c,[[-16,-20],[-5,-29],[20,-24],[9,-15]],"#e0b67d");
    lineEvent(c,[[-14,-2],[17,-2],[17,-16]],"#674b38",2);
    lineEvent(c,[[-12,-17],[18,-4]],"#634b36",3);
    lineEvent(c,[[16,-17],[-12,-4]],"#634b36",3);
    c.strokeStyle="#d6e7bf";c.lineWidth=1.8;c.beginPath();c.ellipse(0,-10,12,5,0,.2,6.2);c.stroke();pin(c,moss,t);
  }else{
    plaque(c,-16,-10,33,11,3,"#758b75","#386359");
    lineEvent(c,[[-4,-4],[0,0],[8,-9]],moss,2);
  }c.restore();
}
function paintCart(c,a,t){
  c.save();ring(c,118,t);
  c.fillStyle="rgba(20,44,39,.29)";c.beginPath();c.ellipse(0,8,47,12,0,0,7);c.fill();
  for(const x of [-28,27]){
    c.beginPath();c.arc(x,2,12,0,7);c.fillStyle="#563f33";c.fill();c.strokeStyle="#b18e69";c.stroke();
    for(let j=0;j<4;j++){const r=j*Math.PI/2+a.progress/130;lineEvent(c,[[x,2],[x+10*Math.cos(r),2+10*Math.sin(r)]],"#b69b70",1.5);}
  }
  plaque(c,-41,-25,86,23,4,"#ad754b","#664c38");
  for(const x of [-34,-6,22])plaque(c,x,-38,23,17,3,"#c2ac78","#886446");
  polygonEvent(c,[[-26,-34],[-20,-62],[15,-62],[26,-35]],"#355b56");
  lineEvent(c,[[-26,-35],[25,-35]],"#f0ca87",3);
  c.fillStyle="#eed4aa";c.beginPath();c.arc(-49,-28,7,0,7);c.fill();
  plaque(c,-55,-20,14,20,5,"#5f9d86","#305048");
  lineEvent(c,[[-47,-1],[-51,8]],"#4a4541",4);lineEvent(c,[[-43,-1],[-40,8]],"#4a4541",4);
  pin(c,"#ffd5a6",t);c.restore();
}
function paintStar(c,a,t){
  c.save();const g=c.createRadialGradient(0,0,3,0,0,69);
  g.addColorStop(0,"rgba(229,255,184,.65)");g.addColorStop(.55,"rgba(166,238,189,.24)");g.addColorStop(1,"rgba(161,224,193,0)");
  c.fillStyle=g;c.beginPath();c.arc(0,0,69,0,7);c.fill();
  c.fillStyle="#807c60";c.beginPath();c.ellipse(0,2,24,11,.15,0,7);c.fill();
  polygonEvent(c,[[-16,2],[-13,-17],[-3,-28],[9,-19],[17,-4],[6,6]],"#a6d8a2");
  polygonEvent(c,[[-3,-28],[6,-14],[6,6],[17,-4],[9,-19]],"#547f75");
  lineEvent(c,[[-3,-28],[-9,-9],[-4,1]],"#edf3c0",2);
  for(let i=0;i<5;i++){
    const k=(i/5+t/1800)%1,ang=i*2.4+t/1000,x=Math.cos(ang)*(21+27*k),y=Math.sin(ang)*(15+18*k)-20*k;
    c.globalAlpha=1-k;c.fillStyle="#d8f8c6";c.beginPath();c.arc(x,y,2,0,7);c.fill();
  }c.globalAlpha=1;ring(c,32,t);pin(c,moss,t);c.restore();
}

export function drawEncounterWorld(c,cam,view,state,t){
  const a=state.encounters?.active, site=encounterSite(a);if(!site)return;
  const targets=eventTargets(a);c.save();
  for(const target of targets){
    const x=target.x-cam.x,y=target.y-cam.y;if(x<-140||x>view.w+140||y<-90||y>view.h+120)continue;
    c.save();c.translate(x,y);
    if(site.kind==="salvage")paintCrate(c,target.open,t);
    if(site.kind==="escort")paintCart(c,a,t);
    if(site.kind==="survey")paintStar(c,a,t);
    const d=Math.hypot(state.player.x-target.x,state.player.y-target.y);
    if(target.open&&d<=64&&!state.player.inVehicle&&!state.player.inBoat){
      const prompt=site.kind==="salvage"?"G  Recover crate":site.kind==="escort"?(a.started?"Keep close":"G  Escort courier"):(a.started?"Read the afterglow":"G  Read starfall");
      c.font="700 12px system-ui";const w=c.measureText(prompt).width+16;
      plaque(c,-w/2,-92,w,23,6,pineInk,moss);textEvent(c,prompt,0,-76,12,shell,760,"center");
    }c.restore();
  }c.restore();
}
export function markEncounterMap(c,x,y,w,h,state){
  const a=state.encounters?.active, site=encounterSite(a);if(!site)return;
  const point=eventTargets(a).find(t=>t.open)??site;
  const xx=x+point.x/WORLD.w*w,yy=y+point.y/WORLD.h*h;
  c.save();c.strokeStyle=pineInk;c.lineWidth=2;c.fillStyle=moss;
  c.beginPath();c.moveTo(xx,yy-6);c.lineTo(xx+6,yy);c.lineTo(xx,yy+6);c.lineTo(xx-6,yy);c.closePath();c.fill();c.stroke();c.restore();
}

export function drawEncounterHud(c,view,state){
  const log=state.encounters,a=log.active,site=encounterSite(a);
  if(!site&&(!log.notice||log.noticeMs<=0))return;
  const wide=view.w>=940,w=wide?304:Math.min(320,view.w-24),x=view.w-w-18,y=wide?266:Math.max(20,view.h-267);
  c.save();
  if(a&&site){
    const kind=INCIDENTS[site.kind],pct=incidentProgress(a);
    plaque(c,x,y,w,137,12,"rgba(17,45,46,.91)",kind.color);
    const hold=state.combat?.danger?"  ·  SAFE HOLD":state.player.inVehicle||state.player.inBoat?"  ·  ON FOOT TO RESUME":"";
    textEvent(c,"CHANCE ENCOUNTER  /  "+Math.ceil(a.left/1000)+"s"+hold,x+12,y+20,11,moss,850,"left",w-24);
    textEvent(c,kind.title,x+12,y+41,18,shell,800,"left",w-24);
    const remain=eventTargets(a).filter(t=>t.open).sort((p,q)=>Math.hypot(p.x-state.player.x,p.y-state.player.y)-Math.hypot(q.x-state.player.x,q.y-state.player.y));
    const dist=Math.round(Math.hypot(remain[0].x-state.player.x,remain[0].y-state.player.y)/10);
    const instruction=site.kind==="salvage"?"G near crates: "+bitCount(a.mask)+" / 3":site.kind==="escort"?(a.started?"Stay inside cart's ring":"G beside courier to start"):(a.started?"Remain in the small ring":"G inside the small ring");
    textEvent(c,instruction,x+12,y+63,13,shell,690,"left",w-24);
    plaque(c,x+12,y+75,w-24,9,4,"#365858");
    if(pct>0)plaque(c,x+12,y+75,(w-24)*pct,9,4,kind.color);
    textEvent(c,site.place+"  "+dist+"m  /  +"+kind.reward+" coins",x+12,y+101,12,"#afcfc0",650,"left",w-24);
    if(log.noticeMs>0&&log.notice)textEvent(c,log.notice,x+12,y+123,11,moss,650,"left",w-24);
  }else{
    plaque(c,x,y,w,45,10,"rgba(17,45,46,.9)",moss);
    textEvent(c,log.notice,x+12,y+27,13,shell,730,"left",w-24);
  }c.restore();
}