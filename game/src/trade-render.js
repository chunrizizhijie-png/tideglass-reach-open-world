import {TRADE_STOPS, COMMISSIONS, nearestTradeStop, tradeDial, tradeInstruction, currentTradeGoal} from "./activities.js";

const INK="#142d36", CREAM="#ffefce", TEAL="#91d6c8", GOLD="#f8c675";
function box(c,x,y,w,h,r,fill,edge){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
  if(edge){c.strokeStyle=edge;c.lineWidth=1.5;c.stroke();}
}
function line(c,pts,color,w=2){
  c.strokeStyle=color;c.lineWidth=w;c.lineCap="round";c.lineJoin="round";
  c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
}
function poly(c,pts,color){
  c.fillStyle=color;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();
}
function txt(c,s,x,y,size,color=CREAM,weight=600,align="left",max=900){
  c.fillStyle=color;c.textAlign=align;c.textBaseline="alphabetic";c.font=weight+" "+size+"px system-ui, sans-serif";c.fillText(s,x,y,max);
}
function drawNet(c,t){
  line(c,[[-38,1],[-35,-31],[-11,-19],[21,-14],[32,-36],[34,4]],"#734e37",4);
  for(let i=0;i<=6;i++){
    const x=-34+i*11,y=-25+Math.sin(i*Math.PI/6)*10;
    line(c,[[x,y],[x+1,y+14],[x+5,y+18]],"#d8c8a0",1.6);
    if(i<6)line(c,[[x+1,y+8],[x+9,y+13]],"#d8c8a0",1.4);
  }
  const bob=Math.sin(t/440)*2;line(c,[[31,-34],[45,-28],[58,9+bob]],"#e6d9b7",1.4);
  box(c,54,7+bob,8,8,3,"#f17855","#203e41");
}
function drawHearth(c,t){
  box(c,-24,-41,46,43,7,"#826b66","#403e41");box(c,11,-59,10,22,2,"#9b7973","#403e41");
  box(c,-14,-21,25,23,9,"#392f37");poly(c,[[-11,-1],[-7,-12],[0,-7],[4,-17+Math.sin(t/310)*4],[8,-1]],"#ffc96c");
  for(let i=0;i<3;i++){const u=(t/2300+i/3)%1;c.globalAlpha=.32*(1-u);c.beginPath();c.arc(16+u*9,-59-27*u,3+5*u,0,7);c.fillStyle="#ece7d2";c.fill();}c.globalAlpha=1;
}
function drawLode(c){
  poly(c,[[-31,0],[-22,-19],[-10,-26],[5,-10],[15,-27],[27,-21],[34,0]],"#63556a");
  for(const [x,y,h] of [[-15,-3,28],[3,0,20],[18,-3,31]]){
    poly(c,[[x-6,y],[x-7,y-h+6],[x,y-h],[x+6,y-h+4],[x+4,y]],"#bf9cdd");
    poly(c,[[x,y-h],[x+6,y-h+4],[x+4,y],[x,y]],"#8870b0");
    line(c,[[x-5,y-h+8],[x-1,y-h+4]],"#f9d4a0",1.5);
  }
}
function drawStall(c,t){
  for(const x of [-27,26])line(c,[[x,1],[x,-42]],"#664a36",4);
  poly(c,[[-38,-34],[-25,-49],[24,-48],[37,-34]],"#2f6666");
  for(let i=0;i<5;i++)poly(c,[[-36+i*14,-34],[-22+i*14,-34],[-24+i*14,-26+Math.sin(t/800+i)],[-30+i*14,-24],[-36+i*14,-27]],i%2?"#eac187":"#4f8781");
  box(c,-27,-13,54,14,2,"#916144","#644b3c");for(const x of [-21,-5,11])box(c,x,-23,13,10,1,"#d4af7a","#6b5747");
}
// Main renderer draws these before characters, so a courier can stand in front.
export function drawTradeStations(c,cam,view,state,t){
  c.save();
  for(const stop of TRADE_STOPS){
    const x=stop.x-cam.x,y=stop.y-cam.y;if(x< -90||x>view.w+90||y< -30||y>view.h+100)continue;
    c.save();c.translate(x,y);c.beginPath();c.ellipse(0,2,36,7,0,0,7);c.fillStyle="rgba(25,34,34,.3)";c.fill();
    ({net:drawNet,hearth:drawHearth,lode:drawLode,stall:drawStall})[stop.id](c,t);
    const near=Math.hypot(state.player.x-stop.x,state.player.y-stop.y)<=108;
    const title=near?stop.name+"  ·  "+tradeInstruction(stop):stop.name;
    c.font="700 12px system-ui, sans-serif";const w=c.measureText(title).width+19;
    box(c,-w/2,-85,w,23,7,INK,stop.color);txt(c,title,0,-69,12,CREAM,700,"center");c.restore();
  }c.restore();
}
function drawLedger(c,view,state){
  const bag=state.provisions||{fish:0,ore:0,meals:0,delivered:0};
  const goal=currentTradeGoal(bag), order=COMMISSIONS[bag.delivered];
  const scale=Math.min(1,(view.w-16)/624,(view.h-16)/390);if(scale<=0)return;
  c.fillStyle="rgba(7,19,28,.58)";c.fillRect(0,0,view.w,view.h);
  c.translate((view.w-624*scale)/2,(view.h-390*scale)/2);c.scale(scale,scale);
  box(c,0,0,624,390,16,"#162e39","#77aca4");box(c,10,10,604,370,11,"#f5e6c7","#c4ad82");
  txt(c,"S A L T S H O R E    /    P O S T A L    G U I L D",28,38,11,"#40645f",800);
  txt(c,"The Shore Ledger",27,72,31,INK,850);txt(c,"B / Esc  ·  close",594,39,12,"#385856",700,"right");
  txt(c,"Western vale courier work    |    Story objectives are unchanged",29,93,13,"#40645f");
  box(c,28,110,568,38,6,"#dcd1b1");txt(c,"CARGO",40,134,12,"#48655c",850);
  txt(c,bag.fish+" silverfin    /    "+bag.ore+" ore    /    "+bag.meals+" rations",113,135,16,INK,760);
  const points=TRADE_STOPS.map(p=>[29+p.x/3600*201,164+p.y/2600*148]);
  box(c,28,163,203,151,6,"#d8e3ca","#adbda2");
  poly(c,[[29,280],[60,278],[90,281],[118,273],[166,277],[230,269],[230,312],[29,312]],"#96c4bf");
  line(c,[points[0],points[1],points[3],points[2]],"#a99060",3);txt(c,"N ↑",39,181,11,"#496e66",800);
  TRADE_STOPS.forEach((stop,i)=>{const [x,y]=points[i];c.fillStyle=stop.id===goal.id?"#bb5f37":"#335d60";c.beginPath();c.arc(x,y,10,0,7);c.fill();txt(c,stop.sigil,x,y+4,11,"#fff4d8",800,"center");});
  // Projection matches locations used in this little hand-drawn inset.
  const xp=29+(Math.max(0,Math.min(3600,state.player.x))/3600)*201,yp=164+(Math.max(0,Math.min(2600,state.player.y))/2600)*148;
  c.fillStyle="#fff8da";c.strokeStyle="#283e45";c.lineWidth=2;c.beginPath();c.arc(xp,yp,4,0,7);c.fill();c.stroke(); if(state.player.x>3600) txt(c,"Eastreach > outside map",32,307,10,"#355d60",700);
  txt(c,"○ You     ● Next work station",30,334,12,"#47655d");
  txt(c,"CONSIGNMENT  "+Math.min(3,bag.delivered+1)+" / 3",252,178,12,"#60766c",850);
  txt(c,order?order.name:"All orders delivered",251,207,23,INK,800,"left",334);
  txt(c,order?(order.who+"   /   "+order.coins+" coin reward"):"The Packet Exchange buys spare rations.",252,231,14,"#40655f",680);
  const details=order?(order.meals+" smoked ration"+(order.meals>1?"s":"")+(order.ore?" + "+order.ore+" ore":"")):"Complete · "+bag.delivered+" seals";
  txt(c,details,252,258,16,INK,700);
  txt(c,goal.line,252,283,14,"#754a2e",740,"left",336);
  txt(c,bag.delivered>=2?"Fitted tools: double harvest":"Two seals unlock double harvest.",252,306,13,"#4f6862");
  txt(c,"N  Net    H  Hearth    O  Ochre seam    P  Packet Exchange",30,356,13,INK,700);
  txt(c,"F works on foot   ·   R eats a ration for health and stamina",30,374,12,"#4f6862");
}
export function drawTradeHud(c,view,state,s){
  if(state.showMap||state.showQuests)return;c.save();
  if(s.ledger){drawLedger(c,view,state);c.restore();return;}
  const dial=tradeDial(s);
  if(dial){
    const w=Math.min(342,view.w-28),x=(view.w-w)/2,y=Math.max(28,view.h*.62-54);
    box(c,x,y,w,88,10,INK,TEAL);txt(c,s.round.id==="net"?"REEL THE BELL NET":"CHIP THE OCHRE SEAM",x+14,y+23,14,CREAM,850);
    const left=x+14,width=w-28;box(c,left,y+35,width,14,5,"#526567");
    box(c,left+width*dial.range[0],y+35,width*(dial.range[1]-dial.range[0]),14,3,GOLD);
    line(c,[[left+dial.pos*width,y+30],[left+dial.pos*width,y+54]],"#fff9df",3);
    txt(c,"Tap F when the needle crosses the amber band.",x+14,y+74,13,TEAL,650,"left",w-28);
  }else if(s.notice && s.clock<s.until){
    const w=Math.min(595,view.w-28),x=(view.w-w)/2,y=Math.max(20,view.h-179);
    box(c,x,y,w,32,8,INK,TEAL);txt(c,s.notice,x+w/2,y+21,14,CREAM,690,"center",w-20);
  }
  if(view.w>=1050){
    const x=view.w-191;box(c,x,view.h-55,173,31,8,INK,"#5c8d85");
    txt(c,"B  Shore ledger    R  Eat",x+12,view.h-34,13,TEAL,720);
  }else if(nearestTradeStop(state.player)){
    txt(c,"B · Shore ledger",view.w-16,view.h-65,13,GOLD,800,"right");
  }c.restore();
}
