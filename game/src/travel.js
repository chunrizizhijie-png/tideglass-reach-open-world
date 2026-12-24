import { WORLD } from "./world.js";
import { POSTS, startFlight, stepFlight, nearbyPost } from "./travel-motion.js";
import { checkpoint } from "./travel-checkpoint.js";
const ink="#122535", cream="#fff1cb", teal="#7fe8d3", ochre="#f9bc77";
function line(c,points,color,width) {
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function poly(c,points,color) {
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();
}
function text(c,s,x,y,sz,color=cream,bold=false) {
  c.fillStyle=color;c.font=(bold?"700 ":"500 ")+sz+"px system-ui, sans-serif";c.fillText(s,x,y);
}

// Consume only our keys; returning true prevents the old Space/E/mouse
// controls from firing under the open travel ledger or while aloft.
export function travelInput(s,e,refresh) {
  const t=s.travel,k=e.key.toLowerCase();
  if (t.flight) return true;
  if (k==="t") {
    if (!e.repeat) {t.open=!t.open;t.note="";if(t.open){s.showQuests=false;s.showMap=false;}}
    return true;
  }
  if (!t.open) return false;
  if (e.repeat) return true;
  if(k==="escape")t.open=false;
  else if(/^[1-5]$/.test(k)) t.note=startFlight(s,Number(k)-1);
  else if(k==="k"||k==="l") {
    const r=checkpoint(s,k==="l");t.note=r.text;
    if(r.ok&&k==="l")refresh();
  }
  return true;
}

export function drawTravelWorld(c,cam,view,s,now) {
  c.save();c.lineJoin="round"; c.textAlign="center";
  for(const post of POSTS) {
    const x=post.x-cam.x, y=post.y-cam.y;
    if(x< -80||x>view.w+80||y< -10||y>view.h+100)continue;
    c.save();c.translate(x,y);
    c.fillStyle="rgba(14,32,38,.23)";c.beginPath();c.ellipse(2,3,20,5,0,0,Math.PI*2);c.fill();
    line(c,[[-11,0],[0,-24],[12,0]],"#795331",4);
    line(c,[[0,2],[0,-62]],"#553a2c",5);
    const sway=Math.sin(now/390+post.x)*3;
    poly(c,[[1,-62],[24,-57+sway],[17,-49+sway],[1,-49]],"#e68a56");
    line(c,[[2,-57],[11,-55],[15,-53+sway]],cream,2);
    const lit=s.travel.seen.has(post.id);
    poly(c,[[0,-42],[7,-35],[0,-28],[-7,-35]],lit?teal:"#a9b3ab");
    if(Math.hypot(s.player.x-post.x,s.player.y-post.y)<130 && !s.travel.flight) {
      c.fillStyle=ink;c.beginPath();c.roundRect(-56,-89,112,20,9);c.fill();text(c,"T  •  Windpost",0,-75,12,teal,true);
    }
    c.restore();
  }
  const f=s.travel.flight;
  if(f) {
    const x=s.player.x-cam.x,y=s.player.y-cam.y,h=5+f.height;
    c.fillStyle="rgba(14,32,38,.24)";c.beginPath();c.ellipse(x+7,y+3,24,7,0,0,Math.PI*2);c.fill();
    c.translate(x,y-h);c.rotate(f.heading+Math.PI/2);
    const bob=Math.sin(now/220)*1.4;
    poly(c,[[0,-27],[-36,15+bob],[-10,8],[0,17],[10,8],[36,15+bob]],ink);
    poly(c,[[0,-24],[-32,12+bob],[-9,5]],teal);
    poly(c,[[0,-24],[32,12+bob],[8,5]],ochre);
    poly(c,[[0,-20],[-6,4],[0,12],[6,4]],cream);
    line(c,[[-10,8],[0,19],[10,8]],"#765438",2);
    c.fillStyle="#d76840";c.beginPath();c.arc(0,14,5,0,Math.PI*2);c.fill();
  }
  c.restore();
}

export function drawTravelLedger(c,w,h,s) {
  if(!s.travel.open) return;
  const t=s.travel,near=nearbyPost(s.player);
  c.save();c.fillStyle="rgba(5,16,27,.77)";c.fillRect(0,0,w,h);
  const scale=Math.min(1,(w-14)/590,(h-14)/424);
  c.translate((w-590*scale)/2,(h-424*scale)/2);c.scale(scale,scale);
  c.fillStyle=ink;c.strokeStyle="#6e9a8e";c.lineWidth=2;
  c.beginPath();c.roundRect(1,1,588,422,18);c.fill();c.stroke();c.textAlign="left";
  text(c,"REACH COURIER SERVICE    /    ROUTE BOOK 01",23,34,12,teal,true);
  text(c,"Windpost passage",22,72,30,cream,true);
  text(c,"Visit masts on foot. Return by sailwing from any known mast.",23,98,15);
  c.strokeStyle="#4f716e";c.beginPath();c.roundRect(22,118,194,202,9);c.stroke();
  const point=p=>[34+p.x/WORLD.w*168,126+p.y/WORLD.h*175];
  for(const [a,b] of [[0,1],[1,2],[1,3],[1,4],[2,3],[2,4]]) {
    c.setLineDash([3,4]);line(c,[point(POSTS[a]),point(POSTS[b])],
      t.seen.has(POSTS[a].id)&&t.seen.has(POSTS[b].id)?"#89b9a7":"#355357",1.5);
  } c.setLineDash([]);
  POSTS.forEach((p,i)=>{
    const [x,y]=point(p),lit=t.seen.has(p.id),here=near?.id===p.id;
    c.fillStyle=lit?teal:"#3a5058";c.beginPath();c.arc(x,y,here?9:6,0,Math.PI*2);c.fill();
    if(here){c.strokeStyle=cream;c.lineWidth=2;c.stroke();}
    const yy=142+i*39;
    text(c,"0"+(i+1),230,yy,15,lit?ochre:"#8b9b9e",true);
    text(c,p.name,262,yy,17,lit?cream:"#9bafae",true);
    text(c,here?"HERE":lit?"BOARD":"UNMAPPED",483,yy,12,here?ochre:lit?teal:"#a4aaa5",true);
    text(c,p.at,262,yy+15,11,"#b6c8c0");
  });
  text(c,t.seen.size+"/5 stamps    •    "+t.trips+" passages",28,309,12,teal,true);
  text(c,t.note||(near?"At "+near.name+" • press 1–5 to board.":"Away from a mast. Walk to a pennant first."),23,352,15,ochre,true);
  line(c,[[23,369],[567,369]],"#47666c",1);
  text(c,"K  Save journey       L  Load journey       T / Esc  Close",23,399,15,cream,true);
  c.restore();
}

// Optional art-direction poses use the same mast, sailwing and ledger renderers.
export function travelShot(s, name) {
  if (name !== "waybill" && name !== "passage") return;
  s.travel.seen = new Set(["quay", "green", "sails"]); s.travel.trips = 2;
  Object.assign(s.player, {x:POSTS[1].x,y:POSTS[1].y});
  s.discovered=new Set(["harbor","village","windmill"]); s.questIndex=1;
  if(name==="waybill") s.travel.open=true;
  else {
    startFlight(s,2);
    stepFlight(s,s.travel.flight.duration*190);
    s.message="A silk sail and a pouch of letters, bound for Miller's Rise.";
  }
}
