// A small optional riddle in the original vale, separate from the eight quests.
// Map/scenery/logic share exact station positions. One integer is the save record.
export const CHIME_STOPS = [
  {id:"post", x:760,y:2080, name:"The Lost Waybill", color:"#f7d59a"},
  {id:"gull", x:1075,y:1780, name:"Gull chime", color:"#9debdc"},
  {id:"reed", x:1020,y:1470, name:"Reed chime", color:"#abd18f"},
  {id:"star", x:1300,y:1570, name:"Star chime", color:"#e8c2ef"},
];
export const CHIME_ORDER=["gull","reed","star"];
export const CHIME_RADIUS=65;
export const CHIME_COIN_REWARD=30;
const RIDDLE="Wings wake the tide; the reeds reply; the star seals the passage.";
export function newChimes(){return {stage:0};}
export function nearChime(p) {
  if(p.inBoat||p.inVehicle)return null;
  return CHIME_STOPS.find(s=>Math.hypot(p.x-s.x,p.y-s.y)<=CHIME_RADIUS)||null;
}
export function ringChime(s,id) {
  if(id==="post"){
    if(s.stage===4)return {coins:0,text:"The Lost Waybill is restored. Three chimes guide the evening mail."};
    if(s.stage===0)s.stage=1;
    return {coins:0,text:RIDDLE+" Near the Watchtower."};
  }
  const idx=CHIME_ORDER.indexOf(id);
  if(idx<0)return null;
  if(s.stage===0)return {coins:0,text:"An unmarked seal. Read the old waybill on the harbor road first."};
  if(s.stage===4)return {coins:0,text:"The three chimes glow together. The guild has paid your 30 coins."};
  if(idx!==s.stage-1){
    s.stage=idx===0?2:1;
    return {coins:0,text:s.stage===2?"Again from the beginning: gull answers first. 1 / 3.":"Out of order. All seals fall quiet. Remember: wings, reeds, star."};
  }
  s.stage++;
  if(s.stage===4)return {coins:CHIME_COIN_REWARD,text:"Three chimes answered. Evening mail can cross the marsh! +30 coins."};
  return {coins:0,text:s.stage===2?"The Gull answers. 1 / 3. The next chime awaits.":"The Reed answers. 2 / 3. One last chime awaits."};
}
export function handleChime(state){
  const stop=nearChime(state.player);
  if(!stop)return null;
  return ringChime(state.marshChimes,stop.id);
}
export function encodeChimes(state){return {stage:state.marshChimes.stage};}
export function decodeChimes(_state,raw){
  if(raw===undefined)return newChimes();
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||!Number.isInteger(raw.stage)||raw.stage<0||raw.stage>4)return null;
  return {stage:raw.stage};
}
export function applyChimes(state,patch){state.marshChimes={...patch};}

function line(c,coords,color,w=2){
  c.beginPath();coords.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.strokeStyle=color;c.lineWidth=w;c.lineCap="round";c.lineJoin="round";c.stroke();
}
function poly(c,pts,color){
  c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();
}
function oval(c,x,y,rx,ry,col){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);c.fillStyle=col;c.fill();
}
function glyph(c,id,col,size){
  c.save();c.scale(size,size);
  if(id==="gull"){
    line(c,[[-10,0],[-6,-4],[0,3],[6,-4],[10,0]],col,2.5);
  }else if(id==="reed"){
    line(c,[[0,9],[0,-10]],col,2.5);
    line(c,[[-5,5],[-6,-4],[-8,-8]],col,2.5);
    line(c,[[5,5],[6,-1],[8,-6]],col,2.5);
  }else if(id==="star"){
    poly(c,[[0,-11],[3,-3],[11,0],[3,3],[0,11],[-3,3],[-11,0],[-3,-3]],col);
  }else{
    line(c,[[-8,-5],[8,-5],[8,6],[-8,6],[-8,-5],[0,1],[8,-5]],col,2);
  }
  c.restore();
}
function lit(s,stop){return stop.id==="post"?s.stage>0:CHIME_ORDER.indexOf(stop.id)<s.stage-1;}
function postDraw(c,t,active){
  oval(c,4,1,30,11,"#293e3950");
  c.fillStyle="#625449";c.fillRect(-4,-51,8,51);
  c.fillStyle="#60483d";c.fillRect(-26,-51,52,35);
  c.fillStyle="#a78058";c.fillRect(-23,-48,46,28);
  poly(c,[[-31,-48],[-15,-65],[14,-65],[31,-48]],"#813f39");
  line(c,[[-25,-51],[19,-51]],"#e7b981",2);
  c.save();c.translate(0,-34);glyph(c,"post","#ffe7b6",1.45);c.restore();
  if(!active){
    const u=0.65+Math.sin(t/450)*.2;
    oval(c,20,-64,6+u*3,6+u*3,"#edc27d88");
    oval(c,20,-64,4,4,"#ffe6a8");
  }
}
function bellDraw(c,stop,active,t){
  oval(c,3,1,33,10,"#33433b55");
  poly(c,[[-30,3],[-30,-52],[-20,-68],[20,-68],[30,-52],[30,3]],"#5d6c5b");
  poly(c,[[-26,-2],[-26,-50],[-17,-63],[17,-63],[26,-50],[26,-2]],"#89967c");
  poly(c,[[-21,-2],[-21,-48],[-13,-55],[13,-55],[21,-48],[21,-2]],"#34494a");
  c.fillStyle="#aeb397";c.fillRect(-30,-18,60,4);
  line(c,[[0,-55],[0,-48]],"#c6a66f",4);
  if(active){const g=c.createRadialGradient(0,-36,5,0,-36,48);g.addColorStop(0,stop.color+"90");g.addColorStop(1,stop.color+"00");oval(c,0,-36,48,48,g);}
  c.save();c.translate(0,-46);if(active)c.rotate(Math.sin(t/420)*.13);
  poly(c,[[-5,0],[-12,9],[-12,20],[-18,24],[18,24],[12,20],[12,9],[5,0]],active?stop.color:"#b39a6c");
  oval(c,0,25,3,4,"#5a534a");
  line(c,[[-16,23],[16,23]],"#edd7a8",2);c.restore();
  poly(c,[[-14,-86],[0,-99],[14,-86],[0,-73]],active?stop.color:"#c6ceb0");
  c.save();c.translate(0,-86);glyph(c,stop.id,"#233e41",.76);c.restore();
}
function tag(c,text,y,col){
  c.font="700 12px system-ui, sans-serif";c.textAlign="center";
  const w=c.measureText(text).width+16;
  c.fillStyle="#173a40eb";c.beginPath();c.roundRect(-w/2,y-15,w,23,7);c.fill();
  c.fillStyle=col;c.fillText(text,0,y);
}
export function drawChimeWorld(c,cam,view,state,t){
  const s=state.marshChimes;
  if(!s)return;
  const near=nearChime(state.player);c.save();
  for(const stop of CHIME_STOPS){
    const x=stop.x-cam.x,y=stop.y-cam.y;
    if(x<-90||y<-30||x>view.w+90||y>view.h+110)continue;
    c.save();c.translate(x,y);
    const active=lit(s,stop);
    if(stop.id==="post")postDraw(c,t,active); else bellDraw(c,stop,active,t);
    if(near?.id===stop.id)tag(c,stop.id==="post"?"E  Read old waybill":"E  Ring "+stop.name,stop.id==="post"?-78:-112,stop.color);
    else tag(c,stop.id==="post"?"Lost waybill":stop.name,stop.id==="post"?-78:-112,active?stop.color:"#f2e2c0");
    c.restore();
  }
  c.restore();
}
export function drawChimeMap(c,x,y,w,h,world,state,labelBoxes=[]){
  const s=state.marshChimes;if(!s)return;
  const sx=w/world.w,sy=h/world.h,px=x+state.player.x*sx,py=y+state.player.y*sy;
  const occupied=[...labelBoxes,{l:px-11,r:px+11,t:py-11,b:py+11},{l:x+w/2-110,r:x+w/2+110,t:y,b:y+30}];
  function meets(a,b){return a.l<=b.r&&a.r>=b.l&&a.t<=b.b&&a.b>=b.t;}
  c.save();
  for(const p of CHIME_STOPS){
    if(p.id!=="post"&&s.stage===0)continue;
    const ox=x+p.x*sx,oy=y+p.y*sy;
    let best=null;
    for(const radius of [0,18,24,32,42,54,68]){
      for(let a=0;a<(radius?12:1);a++){
        const theta=a*Math.PI/6;
        const xx=Math.max(x+12,Math.min(x+w-12,ox+radius*Math.cos(theta)));
        const yy=Math.max(y+12,Math.min(y+h-12,oy+radius*Math.sin(theta)));
        const box={l:xx-11,r:xx+11,t:yy-11,b:yy+11};
        if(!occupied.some(o=>meets(o,box))){best={xx,yy,box};break;}
      }
      if(best)break;
    }
    // On very small windows reserve existing labels rather than obscure them.
    if(!best)continue;
    const {xx,yy,box}=best;occupied.push(box);
    if(Math.hypot(xx-ox,yy-oy)>5&&!labelBoxes.some(b=>ox>=b.l&&ox<=b.r&&oy>=b.t&&oy<=b.b))
      line(c,[[ox,oy],[xx,yy]],"#22464c",1.2);
    c.save();c.translate(xx,yy);
    c.fillStyle="#21434b";c.strokeStyle=lit(s,p)?"#f4d58a":"#a6eae0";c.lineWidth=2;
    c.beginPath();c.arc(0,0,9,0,Math.PI*2);c.fill();c.stroke();glyph(c,p.id,lit(s,p)?"#f4d58a":"#bbf0e5",.58);
    c.restore();
  }
  c.restore();
}
export function drawChimeLog(c,view,state){
  const s=state.marshChimes;if(!s)return;
  const x=view.w/2-320,y=585;c.save();c.textAlign="left";
  c.fillStyle="#a6eadb";c.font="600 15px system-ui, sans-serif";
  c.fillText("SIDE QUEST  /  The Lost Waybill"+(s.stage===4?"  -  COMPLETE":s.stage?"  -  "+(s.stage-1)+"/3 chimes":""),x,y,650);
  c.fillStyle="#e8e9cf";c.font="500 14px system-ui, sans-serif";
  c.fillText(s.stage===4?"The guild paid 30 coins. The marsh chimes shine together.":s.stage?RIDDLE:"Read the old post box at the first bend north of the harbor (E).",x,y+20,650);
  c.restore();
}