// Original survey-chart artwork. All coordinates, settlements, water, roads
// and landmarks come from the same live world as play. Inscribed relief and
// wave marks are cartographic illustration, not new navigational obstacles.
import { WORLD, BIOMES, LANDMARKS, LAKES, SEA, ROAD, ROAD_NORTH, ROAD_WEST, HOUSES, TREES, ROCKS, biomeAt, inWater } from "./world.js";
import { TIDECUT, LOCK_SPAN, EAST_ROADS } from "./eastreach.js";

const PI2 = Math.PI * 2;
const CHART_COLORS = {
  snow: [199, 217, 208], pine: [80, 126, 110], meadow: [162, 177, 115],
  dunes: [221, 192, 132], marsh: [112, 153, 129], shore: [219, 199, 151],
  terraces: [176, 195, 172], kilnland: [210, 166, 115], estuary: [163, 181, 140],
};
const REFERENCE = CHART_COLORS.meadow;
let surveyAtlas = null;

export function isFullChart(w, h) {
  return w >= 700 && h >= 360;
}

export function chartProject(x, y, w, h, point) {
  return [x + point[0] / WORLD.w * w, y + point[1] / WORLD.h * h];
}

export function chartScalePixels(w, metres = 100) {
  // The story distance readout uses 10 world units per metre.
  return w / WORLD.w * metres * 10;
}

export function surveyRoads() {
  // Outermost array is new; the actual world road paths and endpoints stay
  // authoritative in world.js and eastreach.js rather than being redrawn.
  return [{points: ROAD, trunk: true}, {points: ROAD_NORTH, trunk: false},
    {points: ROAD_WEST, trunk: false}, ...EAST_ROADS.map(points => ({points, trunk: false}))];
}

function hash(x, y, salt = 1) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(salt, 1274126177);
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967295;
}
const smooth = x => {
  const v = Math.max(0, Math.min(1, x));
  return v * v * (3 - 2 * v);
};
function lowNoise(x, y, scale, salt) {
  const i = Math.floor(x / scale), j = Math.floor(y / scale);
  const u = smooth(x / scale - i), v = smooth(y / scale - j);
  return (hash(i,j,salt)*(1-u)+hash(i+1,j,salt)*u)*(1-v)
      + (hash(i,j+1,salt)*(1-u)+hash(i+1,j+1,salt)*u)*v;
}
function earthPigment(x, y) {
  // The colour fade is printed terrain texture; the real water/road shapes
  // are painted without displacement in the following pass.
  const xx = x + 54 * Math.sin(y/116) + (lowNoise(x,y,280,3)-.5)*120;
  const yy = y + 36 * Math.sin(x/134) + (lowNoise(x,y,210,5)-.5)*105;
  let rgb = REFERENCE.slice();
  for (const b of BIOMES) {
    const edge = Math.min(xx-b.x, b.x+b.w-xx, yy-b.y, b.y+b.h-yy);
    const mix = smooth(.5 + edge/145);
    if (!mix) continue;
    const dst = CHART_COLORS[b.id] || REFERENCE;
    rgb = rgb.map((v,i) => v + (dst[i]-v)*mix);
  }
  const wash = 20 * (lowNoise(x,y,140,17)-.5) + 10*(lowNoise(x,y,45,29)-.5);
  return rgb.map((v,i) => v+wash*(i===2?.72:1));
}
function trace(ctx, points, close = false) {
  ctx.beginPath();
  points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  if (close) ctx.closePath();
}
function fillShape(ctx, points, fill) {
  trace(ctx,points,true);ctx.fillStyle=fill;ctx.fill();
}
function strokeShape(ctx, points, stroke, width = 1) {
  trace(ctx,points);ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();
}
function oval(ctx,x,y,rx,ry,fill) {
  ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,PI2);ctx.fill();
}

function mountainEngraving(ctx,x,y,s) {
  // Small hand-inked mountain stamps are only in the real snow biome.
  fillShape(ctx,[[x-s,y+7],[x-s*.52,y-s*.51],[x-s*.05,y-s*1.1],[x+s*.8,y+7]],"#607e79b0");
  fillShape(ctx,[[x-s*.05,y-s*1.1],[x+s*.8,y+7],[x+s*.25,y+3]],"#a3bab0");
  fillShape(ctx,[[x-s*.05,y-s*1.1],[x-s*.51,y-s*.51],[x-s*.19,y-s*.63],[x+s*.06,y-s*.42],[x+s*.27,y-s*.63]],"#f7ecce");
  strokeShape(ctx,[[x-s,y+9],[x+s*.95,y+9]],"#3f685e55",3);
}
function treeEngraving(ctx,x,y,size,climate) {
  const ink = climate === "pine" ? "#28584eae" : climate === "snow" ? "#648b83a4" : "#4e7356a3";
  fillShape(ctx,[[x-size*.55,y+3],[x,y-size],[x+size*.55,y+3]],ink);
  strokeShape(ctx,[[x,y+1],[x,y+size*.2+5]],"#4057479e",2.4);
  if (climate==="pine") strokeShape(ctx,[[x-size*.4,y-2],[x,y-size*.5],[x+size*.4,y-2]],"#c2d4aa67",2);
}
function addInscribedLand(ctx) {
  // Relief glyphs are sparse, anchored to biomeAt rather than merely covering
  // a screen quadrant. Tree and house positions are the actual world data.
  for (let gx=100;gx<3600;gx+=190) {
    const y=145+hash(gx,4,13)*220;
    if (biomeAt(gx,y).id==="snow" && !inWater(gx,y)) {
      mountainEngraving(ctx,gx,y,35+hash(gx,9,19)*52);
      if (hash(gx,1,23)>.6) mountainEngraving(ctx,gx+62,y+38,28);
    }
  }
  for (let i=0;i<TREES.length;i+=2) {
    const [x,y,r]=TREES[i];
    if (y>SEA.y-14 || inWater(x,y)) continue;
    if (LANDMARKS.some(p=>Math.hypot(p.x-x,p.y-y)<95)) continue;
    const climate=biomeAt(x,y).id;
    if (climate==="shore" || climate==="dunes" || climate==="kilnland") continue;
    treeEngraving(ctx,x,y,16+r*17,climate);
  }
  for (let i=0;i<ROCKS.length;i+=3) {
    const [x,y,r]=ROCKS[i];
    if (y>SEA.y-12 || inWater(x,y)) continue;
    fillShape(ctx,[[x-12,y+1],[x-3,y-8-r*8],[x+14,y-1],[x+8,y+5]],"#68786c64");
    strokeShape(ctx,[[x-10,y],[x-3,y-6-r*8],[x+8,y-2]],"#eee1b769",2.1);
  }
  for (const [x,y] of HOUSES) {
    if (y>SEA.y || inWater(x,y)) continue;
    ctx.fillStyle="#f0dbb7";ctx.fillRect(x-11,y-10,22,19);
    fillShape(ctx,[[x-15,y-8],[x,y-25],[x+15,y-8]],"#985f42b8");
    ctx.strokeStyle="#6c67557a";ctx.lineWidth=2.3;ctx.strokeRect(x-11,y-10,22,19);
  }
  // Tactile dunes/reed/terrace engravings: quiet relief behind map data.
  for (let x=80;x<WORLD.w;x+=160) for (let y=100;y<SEA.y-40;y+=110) {
    const cx=x+hash(x,y,43)*74-38, cy=y+hash(y,x,47)*60-30;
    if (inWater(cx,cy)) continue;
    const id=biomeAt(cx,cy).id;
    if (id==="dunes" || id==="kilnland") {
      const r=24+hash(cx,cy,53)*25;
      ctx.strokeStyle="#896b4356";ctx.lineWidth=2.6;ctx.beginPath();
      ctx.moveTo(cx-r,cy);ctx.quadraticCurveTo(cx,cy-13,cx+r,cy+1);ctx.stroke();
      ctx.strokeStyle="#fff0c66b";ctx.beginPath();ctx.moveTo(cx-r*.8,cy+7);
      ctx.quadraticCurveTo(cx,cy-6,cx+r*.8,cy+7);ctx.stroke();
    } else if (id==="marsh" || id==="estuary") {
      strokeShape(ctx,[[cx-11,cy+5],[cx-15,cy-9],[cx-4,cy+2],[cx+1,cy-14],[cx+9,cy+4],[cx+15,cy-7]],"#3c746469",2.4);
    } else if (id==="terraces") {
      strokeShape(ctx,[[cx-38,cy+7],[cx-14,cy-1],[cx+10,cy+5],[cx+40,cy-3]],"#687f6d69",3.4);
      strokeShape(ctx,[[cx-38,cy+12],[cx-14,cy+4],[cx+10,cy+10],[cx+40,cy+2]],"#f2ecd180",2);
    }
  }
}
function addChartWater(ctx) {
  // Exact sea line and lake ellipses; the concentric engraving sits entirely
  // within the real water and never implies a different traversable shore.
  const sea = ctx.createLinearGradient(0,SEA.y,0,WORLD.h);
  sea.addColorStop(0,"#70a8a1");sea.addColorStop(.25,"#427f84");sea.addColorStop(1,"#245464");
  ctx.fillStyle=sea;ctx.fillRect(0,SEA.y,WORLD.w,WORLD.h-SEA.y);
  strokeShape(ctx,[[0,SEA.y],[WORLD.w,SEA.y]],"#4d746e",8.2);
  strokeShape(ctx,[[0,SEA.y+14],[WORLD.w,SEA.y+14]],"#d9e4c3bf",3.4);
  strokeShape(ctx,[[0,SEA.y+32],[WORLD.w,SEA.y+32]],"#aed9cf8e",2.1);
  for(let x=60;x<WORLD.w-45;x+=150) for(let y=SEA.y+57;y<WORLD.h-20;y+=67) {
    const xx=x+hash(x,y,61)*40;
    strokeShape(ctx,[[xx,y],[xx+18,y-3],[xx+33,y],[xx+52,y-3]],"#c8e0cf60",2.7);
  }
  for(const l of LAKES) {
    ctx.strokeStyle="#6c8879";ctx.lineWidth=7;ctx.beginPath();ctx.ellipse(l.x,l.y,l.rx+1,l.ry+1,0,0,PI2);ctx.stroke();
    const g=ctx.createRadialGradient(l.x-l.rx*.18,l.y-l.ry*.12,0,l.x,l.y,l.rx);
    g.addColorStop(0,"#397180");g.addColorStop(.65,"#4e9299");g.addColorStop(1,"#a2c9b5");
    oval(ctx,l.x,l.y,l.rx,l.ry,g);
    for(const f of [.32,.57,.80,.93]) {
      ctx.strokeStyle="#e2ebc999";ctx.lineWidth=f===.93?3:2.3;ctx.beginPath();
      ctx.ellipse(l.x,l.y,l.rx*f,l.ry*f,0,Math.PI*.14,Math.PI*1.74);ctx.stroke();
    }
  }
  const west=TIDECUT.map(([x,y,r])=>[x-r,y]);
  const east=TIDECUT.map(([x,y,r])=>[x+r,y]);
  fillShape(ctx,[...west,...east.slice().reverse()],"#518f97");
  strokeShape(ctx,west,"#e2d9af",8);strokeShape(ctx,east,"#e2d9af",8);
  for (let i=2;i<TIDECUT.length-1;i++) {
    const [x,y,r]=TIDECUT[i];
    strokeShape(ctx,[[x-r*.42,y],[x,y+4],[x+r*.42,y]],"#c1ded1bc",3.3);
  }
}

function buildSurveyAtlas() {
  const a=document.createElement("canvas");
  a.width=1250;a.height=650;
  const b=a.getContext("2d");
  const image=b.createImageData(a.width,a.height);
  for(let row=0;row<a.height;row++) for(let col=0;col<a.width;col++) {
    const rgb=earthPigment(col/a.width*WORLD.w,row/a.height*WORLD.h);
    const at=(row*a.width+col)*4;
    image.data[at]=rgb[0];image.data[at+1]=rgb[1];image.data[at+2]=rgb[2];image.data[at+3]=255;
  }
  b.putImageData(image,0,0);
  b.save();b.scale(a.width/WORLD.w,a.height/WORLD.h);
  b.lineJoin="round";b.lineCap="round";
  addInscribedLand(b);addChartWater(b);
  b.restore();
  return a;
}
export function paintSurveyTerrain(ctx,x,y,w,h) {
  if(!surveyAtlas) surveyAtlas=buildSurveyAtlas();
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(surveyAtlas,x,y,w,h);ctx.restore();
}
export function drawSurveyRoads(ctx,x,y,w,h) {
  const project=point=>chartProject(x,y,w,h,point);
  ctx.save();ctx.lineCap="round";ctx.lineJoin="round";
  for(const {points,trunk} of surveyRoads()) {
    const path=points.map(project);
    // Dark engraved edge, ochre bed and pale spine distinguish the real main
    // Lantern Road from smaller eastern connecting roads.
    strokeShape(ctx,path,"#665c467d",trunk?8.4:5.7);
    strokeShape(ctx,path,trunk?"#dfba79":"#d2b581",trunk?5.6:3.5);
    strokeShape(ctx,path,"#fff2bfed",trunk?1.9:1.15);
  }
  const [bridgeX,bridgeY]=project([LOCK_SPAN.x,LOCK_SPAN.y]);
  const ww=LOCK_SPAN.w/WORLD.w*w,hh=LOCK_SPAN.h/WORLD.h*h;
  ctx.fillStyle="#e8c38c";ctx.fillRect(bridgeX-ww/2,bridgeY-hh/2,ww,hh);
  ctx.strokeStyle="#795f48";ctx.lineWidth=1.25;ctx.strokeRect(bridgeX-ww/2,bridgeY-hh/2,ww,hh);
  ctx.restore();
}
function lineMark(ctx,p) {trace(ctx,p);ctx.stroke();}
function markedCircle(ctx,x,y,r) {ctx.beginPath();ctx.arc(x,y,r,0,PI2);ctx.stroke();}
function markGlyph(ctx,kind) {
  ctx.lineWidth=1.6;ctx.lineCap="round";ctx.lineJoin="round";
  if(kind==="village" || kind==="glassward") {
    lineMark(ctx,[[-6,-1],[0,-6],[6,-1],[5,-1],[5,6],[-5,6],[-5,-1]]);
    lineMark(ctx,[[-1.8,6],[-1.8,1.5],[1.8,1.5],[1.8,6]]);
  } else if(kind==="harbor") {
    markedCircle(ctx,0,-5,1.7);lineMark(ctx,[[0,-3.3],[0,6]]);
    lineMark(ctx,[[-6,-.5],[-4.5,3.5],[0,6],[4.5,3.5],[6,-.5]]);
    lineMark(ctx,[[-6,1.5],[-6,-.5],[-3.8,-.5]]);
    lineMark(ctx,[[6,1.5],[6,-.5],[3.8,-.5]]);
  } else if(kind==="lighthouse" || kind==="tower") {
    lineMark(ctx,[[-4.5,6],[-2.5,-2],[2.5,-2],[4.5,6],[-4.5,6]]);
    lineMark(ctx,[[-4.5,-2],[-4.5,-5],[4.5,-5],[4.5,-2],[-4.5,-2]]);
    lineMark(ctx,[[-5.5,-5],[0,-8],[5.5,-5]]);
  } else if(kind==="windmill") {
    lineMark(ctx,[[0,-6],[0,7],[-4,7],[-1,1]]);
    lineMark(ctx,[[-5,-5],[5,3]]);lineMark(ctx,[[5,-5],[-5,3]]);
  } else if(kind==="ruins") {
    lineMark(ctx,[[-7,-3],[0,-7],[7,-3],[-7,-3]]);
    lineMark(ctx,[[-5,-1],[-5,5]]);lineMark(ctx,[[0,-1],[0,5]]);
    lineMark(ctx,[[5,-1],[5,5]]);lineMark(ctx,[[-7,6],[7,6]]);
  } else if(kind==="shrine") {
    for(let angle=0;angle<Math.PI;angle+=Math.PI/3) {
      const a=Math.cos(angle)*6,b=Math.sin(angle)*6;
      lineMark(ctx,[[-a,-b],[a,b]]);
    }
    markedCircle(ctx,0,0,2.5);
  } else if(kind==="market") {
    lineMark(ctx,[[-6,6],[0,-7],[6,6],[-6,6]]);
    lineMark(ctx,[[0,-7],[-2,6],[2,6],[0,-7]]);
  } else if(kind==="bridge") {
    lineMark(ctx,[[-7,3],[-7,-2],[7,-2],[7,3]]);
    ctx.beginPath();ctx.moveTo(-5,3);ctx.quadraticCurveTo(0,-5,5,3);ctx.stroke();
    lineMark(ctx,[[-7,5],[7,5]]);
  } else if(kind==="gaugewheel") {
    markedCircle(ctx,0,0,5);
    for(let a=0;a<PI2-.01;a+=Math.PI/3) {
      lineMark(ctx,[[0,0],[7*Math.cos(a),7*Math.sin(a)]]);
    }
  } else if(kind==="semaphore") {
    lineMark(ctx,[[-2.5,7],[-2.5,-7],[6,-4],[-2.5,0]]);
    lineMark(ctx,[[-5,7],[2,7]]);
  } else {
    lineMark(ctx,[[0,-7],[5.8,-1],[0,7],[-5.8,-1],[0,-7]]);
    lineMark(ctx,[[0,-7],[0,7]]);
  }
}
export function drawSurveyLandmark(ctx,x,y,place,discovered,full) {
  ctx.save();ctx.translate(x,y);
  const gold=discovered?"#ffd88a":"#d6e0c5";
  if(!full) {
    // Tiny, coherent glyphs instead of 13 overlapping platform-dependent
    // emoji. The active objective/player retain their separate larger shapes.
    const settlement=place.kind==="village" || place.kind==="glassward" || place.kind==="market";
    ctx.fillStyle="#274b4a";ctx.strokeStyle=gold;ctx.lineWidth=1.2;
    ctx.beginPath();
    if(settlement)ctx.rect(-3.4,-3.4,6.8,6.8);
    else ctx.arc(0,0,3.45,0,PI2);
    ctx.fill();ctx.stroke();ctx.restore();return;
  }
  oval(ctx,0,1,13.2,13.2,"#263d34a0");
  oval(ctx,0,0,11.5,11.5,"#22484b");
  ctx.strokeStyle=gold;ctx.lineWidth=discovered?1.65:1.25;
  markedCircle(ctx,0,0,11.5);
  ctx.strokeStyle="#fff0c5";markGlyph(ctx,place.kind);
  ctx.restore();
}

function textAt(ctx,label,x,y,font,colour,limit) {
  ctx.font=font;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle=colour;
  if(limit)ctx.fillText(label,x,y,limit);
  else ctx.fillText(label,x,y);
}
const REGION_INSCRIPTIONS = [
  ["FROSTCAP HEIGHTS",1190,355],["WHISPERPINE WOOD",410,1130],
  ["SUNMEADOW",2240,1985],["AMBER DUNES",3080,430],
  ["BRAMBLEFEN",1160,1950],["SALTSHORE",1780,2070],
  ["CHALK TERRACES",4100,290],["OCHRE GLASSLANDS",4420,1450],
  ["LOWGLASS ESTUARY",4550,2190],
];
function rose(ctx,x,y) {
  ctx.save();ctx.translate(x,y);ctx.strokeStyle="#335c59a0";ctx.lineWidth=1;
  markedCircle(ctx,0,0,22);markedCircle(ctx,0,0,16);
  for(let a=0;a<PI2-.01;a+=Math.PI/2) {
    ctx.save();ctx.rotate(a);
    fillShape(ctx,[[0,-23],[-4,-5],[0,0]],"#315d59");
    fillShape(ctx,[[0,-23],[4,-5],[0,0]],"#fbebbb");
    ctx.restore();
  }
  textAt(ctx,"N",0,-31,"700 12px Georgia, serif","#294c4d");
  ctx.restore();
}
export function paintSurveyFurniture(ctx,x,y,w,h,state) {
  const project=p=>chartProject(x,y,w,h,p);
  ctx.save();
  // Reference grid remains secondary to the solid network and animated route.
  ctx.setLineDash([3,7]);
  for(let col=1;col<5;col++)strokeShape(ctx,[[x+col*w/5,y+1],[x+col*w/5,y+h-1]],"#d6dcc04e",.8);
  for(let row=1;row<5;row++)strokeShape(ctx,[[x+1,y+row*h/5],[x+w-1,y+row*h/5]],"#e2e6cc42",.8);
  ctx.setLineDash([]);
  for(const [name,wx,wy] of REGION_INSCRIPTIONS) {
    const [px,py]=project([wx,wy]);
    textAt(ctx,name,px,py,"italic 600 12px Georgia, serif",name==="WHISPERPINE WOOD"?"#e5e9c0e0":"#304d43d9",w*.19);
  }
  for(const lake of LAKES) {
    const [px,py]=project([lake.x,lake.y]);
    textAt(ctx,lake.name,px,py,"italic 600 13px Georgia, serif","#eff5d7e6",w*.15);
  }
  const [seaX,seaY]=project([WORLD.w*.5,SEA.y+(WORLD.h-SEA.y)*.63]);
  textAt(ctx,"T I D E G L A S S   S E A",seaX,seaY,"italic 600 19px Georgia, serif","#e1eacbed",w*.48);
  // Nautical title and compass, both confined to otherwise unmarked corners.
  const boxW=Math.min(286,w*.28);
  ctx.fillStyle="#224347e6";ctx.beginPath();ctx.roundRect(x+12,y+12,boxW,43,6);ctx.fill();
  ctx.strokeStyle="#e3c385";ctx.lineWidth=1;ctx.stroke();
  textAt(ctx,"TIDEGLASS REACH",x+12+boxW/2,y+25,"700 16px Georgia, serif","#ffe6af",boxW-12);
  textAt(ctx,"COURIER'S CHART  ·  "+(state.discovered?.size || 0)+"/"+LANDMARKS.length+" SITES",x+12+boxW/2,y+43,"600 10px system-ui, sans-serif","#e7eee0",boxW-12);
  rose(ctx,x+w-35,y+47);
  // Horizontal scale is derived from the actual world-distance conversion.
  const barX=x+24,barY=y+h-19,len=chartScalePixels(w,100);
  for(let i=0;i<4;i++){ctx.fillStyle=i%2?"#233e43":"#f4e6bc";ctx.fillRect(barX+i*len/4,barY,len/4,5);}
  ctx.strokeStyle="#f1e6c3";ctx.lineWidth=.9;ctx.strokeRect(barX,barY,len,5);
  textAt(ctx,"0",barX,barY-7,"600 10px system-ui, sans-serif","#ffffff");
  textAt(ctx,"50",barX+len/2,barY-7,"600 10px system-ui, sans-serif","#ffffff");
  textAt(ctx,"100 m",barX+len,barY-7,"600 10px system-ui, sans-serif","#ffffff");
  ctx.restore();
}
