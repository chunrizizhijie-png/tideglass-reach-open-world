// Canvas painting for Tideglass Reach. Every visual is a path, gradient or
// arc produced at runtime, so the game needs no image/font downloads.
import {
  WORLD, LAKES, SEA, ROAD, ROAD_NORTH, ROAD_WEST,
  LANDMARKS, HOUSES, TREES, ROCKS, FLOWERS, biomeAt,
} from "./world.js";
import {
  paintGround, paintWater, paintSettlement, paintAir,
  paintConifer, paintStones, paintRoadMarks,
} from "./atmosphere.js";
import { paintFoe, paintCombat } from "./combat-art.js";
import { paintLandscape, paintChartLandscape, paintVillageGround, paintLandscapeDetails, clearScenicSpace } from "./scenic-art.js";
import { drawTradeStations } from "./trade-render.js";
import { drawEncounterWorld, markEncounterMap } from "./encounter-art.js";
import { EAST_ROADS } from "./eastreach.js";
import { drawEastGround, drawEastBridge, drawEastChart, drawEastSite } from "./east-art.js";
import { drawChimeWorld } from "./marsh-chimes.js";
import { guidancePath } from "./quest-guidance.js";
import { POSTS } from "./travel-motion.js";
import { isFullChart, paintSurveyTerrain, drawSurveyRoads, paintSurveyFurniture, drawSurveyLandmark } from "./cartography.js";

// HOUSES is re-exported indirectly through settlement painting; referencing it
// here keeps the world module surface this renderer was built against.
void HOUSES;

const TAU = Math.PI * 2;
const INK = {
  meadow: "#79b657",
  timber: "#6b4a2f",
  post: "#5a4230",
  parchment: "#f7f3e8",
  ember: "#e4572e",
  gold: "#ffd166",
  lamp: "#ffd98a",
  slate: "#33415c",
  shadow: "rgba(0,0,0,.25)",
};
const WEST_ROADS = [[ROAD, 34], [ROAD_NORTH, 26], [ROAD_WEST, 26]];
const EAST_ROAD_WIDTH = 19;
const PETALS = ["#ffd166", "#ef6f9c", "#ffffff", "#b388ff"];

/* ---------- tiny path helpers (screen-space, caller sets the style) ---- */

function disc(ctx, cx, cy, radius) {
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TAU);
  ctx.fill();
}

function oval(ctx, cx, cy, rx, ry, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, rotation, 0, TAU);
  ctx.fill();
}

function polygon(ctx, points) {
  ctx.beginPath();
  points.forEach(([px, py], index) => {
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fill();
}

function block(ctx, x, y, w, h, colour) {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
}

function softBox(ctx, x, y, w, h, radius, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
}

function gradientStops(gradient, stops) {
  for (const [offset, colour] of stops) gradient.addColorStop(offset, colour);
  return gradient;
}

function visible(x, y, cam, view, pad = 120) {
  const right = cam.x + view.w + pad;
  const bottom = cam.y + view.h + pad;
  return x > cam.x - pad && x < right && y > cam.y - pad && y < bottom;
}

/* ---------- world composition ------------------------------------------- */

export function drawWorld(ctx, cam, view, state, t) {
  const viewport = { w: view.w, h: view.h };
  paintLandscape(ctx, cam, viewport);
  paintGround(ctx, cam, viewport, t);
  paintSeaAndLakes(ctx, cam, viewport, t);
  paintWater(ctx, cam, viewport, t, state.dayPhase);

  drawEastGround(ctx, cam, viewport, t);
  paintVillageGround(ctx, cam, viewport);
  const eastInFrame = cam.x + viewport.w > 2880;
  if (eastInFrame) {
    for (const route of EAST_ROADS) strokeRoad(ctx, cam, route, EAST_ROAD_WIDTH);
  }
  for (const [route, width] of WEST_ROADS) strokeRoad(ctx, cam, route, width);
  const markedRoutes = [...WEST_ROADS, ...EAST_ROADS.map((route) => [route, EAST_ROAD_WIDTH])];
  for (const [route, width] of markedRoutes) paintRoadMarks(ctx, cam, viewport, route, width);

  paintLandscapeDetails(ctx, cam, viewport);
  scatterFloraAndStone(ctx, cam, viewport, t);
  paintSettlement(ctx, cam, viewport, t);
  if (cam.x + viewport.w > 4000) drawEastBridge(ctx, cam);
  const landmarks = LANDMARKS.map((place) => paintLandmark(ctx, place, cam, t, state)).filter(Boolean);
  drawChimeWorld(ctx, cam, viewport, state, t);
  paintAir(ctx, cam, viewport, state, t);
  drawTradeStations(ctx, cam, viewport, state, t);
  drawEncounterWorld(ctx, cam, viewport, state, t);
  paintObjectiveRoute(ctx, cam, state, t);

  for (const shard of state.shards) {
    if (!shard.taken) drawShard(ctx, shard.x - cam.x, shard.y - cam.y, t);
  }
  // Draw the optional first objective beacon above the shard's own glow.
  // The path and the marker point to the same real, collectable world item.
  if (state.openingGuide && state.objective) {
    const gx = state.objective.x - cam.x, gy = state.objective.y - cam.y;
    ctx.save();
    ctx.fillStyle = "#2d2820";
    polygon(ctx, [[gx-12,gy-48],[gx+12,gy-48],[gx,gy-31]]);
    ctx.fillStyle = "#ffe39a";
    polygon(ctx, [[gx-9,gy-46],[gx+9,gy-46],[gx,gy-34]]);
    ctx.restore();
  }
  for (const foe of state.enemies) paintFoe(ctx, foe, cam, t);
  for (const person of state.npcs) {
    drawPerson(ctx, person.x - cam.x, person.y - cam.y, person.color, null, t, false);
  }
  paintSailCart(ctx, state.cart, cam);
  paintSkiff(ctx, state.boat, cam, t);

  const hero = state.player;
  const flying = Boolean(state.travel?.flight);
  const onFoot = !hero.inVehicle && !hero.inBoat && !flying;
  if (onFoot) {
    drawPerson(ctx, hero.x - cam.x, hero.y - cam.y, INK.ember, null, t, true, hero.facing);
  }
  if (!flying) paintCombat(ctx, cam, state, t);
  paintSceneLabels(ctx, cam, viewport, state, landmarks, onFoot);
  shadeEdges(ctx, viewport);
}

/* ---------- terrain ------------------------------------------------------ */

function paintSeaAndLakes(ctx, cam, view, t) {
  const shoreline = SEA.y - cam.y;
  if (shoreline < view.h + 50) {
    // Intertidal sand and shallow turquoise shelf. The solid water extent
    // stays anchored to SEA.y; foam never changes the traversable terrain.
    const shore = gradientStops(ctx.createLinearGradient(0, shoreline - 38, 0, shoreline + 170), [
      [0, "#c4b58d00"], [.12, "#aeac86c0"], [.19, "#87a693"], [.25, "#70b9b4"],
      [.54, "#398b91"], [1, "#275e76"],
    ]);
    ctx.fillStyle = shore;
    ctx.fillRect(0, shoreline - 38, view.w, view.h - shoreline + 50);
    ctx.save();
    ctx.lineCap = "round";
    for (const [offset, alpha, width] of [[-2,.72,2.4],[8,.44,4],[20,.39,1.6],[35,.20,1.2]]) {
      ctx.strokeStyle = "rgba(238,252,225," + alpha + ")";
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let sx = 0; sx <= view.w + 12; sx += 12) {
        const worldX = sx + cam.x;
        const sy = shoreline + offset + Math.sin(worldX / 44 + t / 1450 + offset * .055) * 2.1
          + Math.sin(worldX / 108) * 4.2;
        if (sx === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const lake of LAKES) {
    if (!visible(lake.x, lake.y, cam, view, 520)) continue;
    const cx = lake.x - cam.x, cy = lake.y - cam.y;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, lake.ry / lake.rx);
    ctx.fillStyle = "#2f5d5347";
    disc(ctx, 2, 3, lake.rx + 13);
    ctx.fillStyle = "#c7be90";
    disc(ctx, 0, 0, lake.rx + 8);
    const depth = gradientStops(ctx.createRadialGradient(-lake.rx * .18, -lake.rx * .12, 10, 0, 0, lake.rx), [
      [0, "#326b80"], [.58, "#368c98"], [.84, "#58a5a1"], [1, "#95c6ae"],
    ]);
    ctx.fillStyle = depth;
    disc(ctx, 0, 0, lake.rx);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#d5ead3b5";
    ctx.beginPath(); ctx.arc(0, 0, lake.rx - 4, Math.PI + .2, TAU - .2); ctx.stroke();
    ctx.restore();
    // Organic arcs in the lake indicate slow wind-driven water motion.
    ctx.strokeStyle = "rgba(233,255,236,.30)";
    ctx.lineWidth = 1.8;
    for (let ring = 0; ring < 5; ring++) {
      const start = t / 1800 + ring * 1.27;
      const scale = 0.35 + ring * 0.13;
      ctx.beginPath();
      ctx.ellipse(cx, cy, lake.rx * scale, lake.ry * scale, 0, start, start + .62);
      ctx.stroke();
    }
    label(ctx, lake.name, cx, cy - lake.ry - 14, "#eaf7ff", 15);
  }
}

/* ---------- roads -------------------------------------------------------- */

function strokeRoad(ctx, cam, points, width) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const passes = [
    [width + 13, "#2b4d3c42"],
    [width + 6, "#85785d"],
    [width, "#c5ad80"],
    [width - 10, "#ddc7a080"],
    [1.2, "#f5dfba32"],
  ];
  for (const [lineWidth, style] of passes) {
    ctx.strokeStyle = style;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    points.forEach(([px, py], index) => {
      const sx = px - cam.x;
      const sy = py - cam.y;
      if (index === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.stroke();
  }
  plantRoadLanterns(ctx, cam, points);
}

// Lanterns spaced along each segment make routes legible at a glance.
function plantRoadLanterns(ctx, cam, points) {
  for (let seg = 0; seg < points.length - 1; seg++) {
    const [x1, y1] = points[seg];
    const [x2, y2] = points[seg + 1];
    const count = Math.floor(Math.hypot(x2 - x1, y2 - y1) / 190);
    for (let step = 1; step <= count; step++) {
      const fraction = step / (count + 1);
      const lx = x1 + (x2 - x1) * fraction - cam.x;
      const ly = y1 + (y2 - y1) * fraction - cam.y - 26;
      block(ctx, lx - 2, ly, 4, 26, INK.post);
      const halo = gradientStops(ctx.createRadialGradient(lx, ly - 4, 1, lx, ly - 4, 20), [
        [0, "rgba(255,214,120,.95)"],
        [1, "rgba(255,214,120,0)"],
      ]);
      ctx.fillStyle = halo;
      disc(ctx, lx, ly - 4, 20);
    }
  }
  ctx.fillStyle = INK.post;
}

/* ---------- scatter ------------------------------------------------------ */

// Cache static placement constraints once instead of scanning roads, houses,
// landmarks and sorting the trees again for every animation frame.
const SCENIC_FLOWERS = FLOWERS.filter(([x,y]) => clearScenicSpace(x,y,2));
const SCENIC_ROCKS = ROCKS.filter(([x,y]) => clearScenicSpace(x,y,15));
const SCENIC_TREES = TREES.filter(([x,y]) => clearScenicSpace(x,y,26)).sort((a,b) => a[1]-b[1]);
function scatterFloraAndStone(ctx, cam, view, t) {
  for (const [fx, fy, seed] of SCENIC_FLOWERS) {
    if (!visible(fx, fy, cam, view, 30)) continue;
    const x = fx - cam.x, y = fy - cam.y;
    ctx.fillStyle = "#254f393c";
    oval(ctx, x + 1, y + 3, 4.4, 1.8);
    ctx.fillStyle = "#3f704d";
    oval(ctx, x - 2, y + 1, 3.0, 1.4, -.7);
    ctx.fillStyle = PETALS[Math.floor(seed * 4)];
    for(let petal=0;petal<3;petal++) {
      const a=petal*TAU/3;
      disc(ctx, x+Math.cos(a)*1.7, y+Math.sin(a)*1.7, 1.7);
    }
    ctx.fillStyle = "#e7c88e";
    disc(ctx, x, y, 1.2);
  }
  for (const [rx, ry, seed] of SCENIC_ROCKS) {
    if (!visible(rx, ry, cam, view, 60)) continue;
    paintStones(ctx, rx - cam.x, ry - cam.y, 10 + seed * 22, seed);
  }
  // Painter's order: northern trees first so southern ones overlap them.
  for (const [tx, ty, seed] of SCENIC_TREES) {
    if (!visible(tx, ty, cam, view, 140)) continue;
    drawTree(ctx, tx - cam.x, ty - cam.y, seed, biomeAt(tx, ty).id, t);
  }
}

export function drawTree(ctx, x, y, r, biome, t) {
  paintConifer(ctx, x, y, r, biome, t);
}

export function drawHouse(ctx, x, y, roof) {
  ctx.fillStyle = "rgba(0,0,0,.20)";
  oval(ctx, x + 6, y + 30, 52, 14);
  block(ctx, x - 42, y - 8, 84, 44, "#f3e5cf");
  block(ctx, x - 42, y + 24, 84, 12, "#e2cfae");

  ctx.fillStyle = roof;
  polygon(ctx, [[x - 54, y - 6], [x, y - 52], [x + 54, y - 6]]);
  ctx.fillStyle = "rgba(255,255,255,.25)";
  polygon(ctx, [[x, y - 52], [x + 54, y - 6], [x + 8, y - 6]]);

  block(ctx, x - 9, y + 8, 18, 28, INK.timber);
  for (const windowX of [x - 32, x + 18]) {
    block(ctx, windowX, y + 6, 14, 14, INK.lamp);
    ctx.strokeStyle = INK.timber;
    ctx.lineWidth = 2;
    ctx.strokeRect(windowX, y + 6, 14, 14);
  }
}

/* ---------- landmarks ---------------------------------------------------- */

function paintLandmark(ctx, place, cam, t, state) {
  const sx = place.x - cam.x;
  const sy = place.y - cam.y;
  if (sx < -260 || sy < -320 || sx > 1600 || sy > 1200) return;

  const painters = {
    lighthouse: () => paintLighthouse(ctx, t, state.lit),
    windmill: () => paintWindmill(ctx, t),
    ruins: () => paintRuins(ctx, t),
    shrine: () => paintShrine(ctx, t),
    cave: () => paintCave(ctx, t),
    bridge: () => paintBridge(ctx),
    tower: () => paintTower(ctx, t),
    harbor: () => paintHarbor(ctx, t),
    market: () => paintMarket(ctx),
    village: () => paintWell(ctx),
  };

  ctx.save();
  ctx.translate(sx, sy);
  const paint = painters[place.kind];
  if (paint) paint();
  else drawEastSite(ctx, place, t, state);
  ctx.restore();

  return { text: `${place.icon} ${place.name}`, x: sx, y: sy - landmarkLabelLift(place),
    color: "#ffffff", size: 17, bold: true, priority: state.objective?.id === place.id ? 2 : 3 };
}

// World label layout, separate from actor painting. The courier and nearby
// actionable characters win against generic distant scenery annotations.
// Candidate positions are screen-space only; no state or coordinates move.
function paintSceneLabels(ctx, cam, view, state, landmarks, onFoot) {
  const occupied = [];
  const entries = [];
  const hero = state.player;
  // The travel painter draws these prompts on top of the world later.
  // Reserve their existing rectangles so the courier name remains visible.
  if (!state.travel?.flight) {
    for (const post of POSTS) {
      if(Math.hypot(post.x-hero.x,post.y-hero.y)>=130)continue;
      const x=post.x-cam.x,y=post.y-cam.y;
      occupied.push({l:x-56,r:x+56,t:y-89,b:y-69});
    }
  }
  function actor(person, self) {
    const x=person.x-cam.x, y=person.y-cam.y;
    if (x < -60 || y < -20 || x > view.w+60 || y > view.h+80) return;
    occupied.push({ l:x-24,r:x+24,t:y-49,b:y+23 });
    entries.push({ text:self?"You · Courier":person.name, x, y:y-62,
      color:self?"#ffe9b0":"#ffffff", size:14, bold:self,
      priority:self?0:1, distance:Math.hypot(person.x-hero.x,person.y-hero.y) });
  }
  if (onFoot) actor(hero,true);
  state.npcs.forEach((p)=>actor(p,false));
  entries.push(...landmarks);
  entries.sort((a,b)=>a.priority-b.priority||(a.distance||0)-(b.distance||0));
  const candidates=[[0,0],[0,-27],[-57,-4],[57,-4],[-67,-29],[67,-29],[0,-53],[-125,10],[125,10],[-140,-20],[140,-20]];
  const overlaps=(a,b)=>!(a.r+3<b.l||a.l>b.r+3||a.b+3<b.t||a.t>b.b+3);
  for(const entry of entries){
    ctx.font=`${entry.bold ? "700 " : ""}${entry.size}px system-ui, sans-serif`;
    const width=ctx.measureText(entry.text).width+16;
    let placed=null;
    for(const [dx,dy] of candidates){
      const x=entry.x+dx,y=entry.y+dy;
      const bounds={l:x-width/2,r:x+width/2,t:y-entry.size-5,b:y+6};
      if(bounds.l<4||bounds.r>view.w-4||bounds.t<4||bounds.b>view.h-4) continue;
      if(occupied.some((other)=>overlaps(other,bounds))) continue;
      placed={x,y,bounds};break;
    }
    if(!placed)continue;
    occupied.push(placed.bounds);
    if(Math.abs(placed.x-entry.x)>20){
      ctx.strokeStyle="#f0e8cc80";ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(placed.x,placed.y+4);
      ctx.lineTo(entry.x,entry.y+7);ctx.stroke();
    }
    label(ctx,entry.text,placed.x,placed.y,entry.color,entry.size,entry.bold);
  }
}

function landmarkLabelLift(place) {
  if (place.id === "semaphore") return 166;
  if (place.id === "glassward") return 129;
  if (place.kind === "village") return 148;
  if (place.kind === "harbor") return 145;
  if (place.kind === "tower") return 186;
  if (place.kind === "lighthouse") return 225;
  if (place.kind === "ruins") return 162;
  return 96;
}

function paintLighthouse(ctx, t, lit) {
  if (lit) {
    const sweep = Math.sin(t / 1600) * 0.7;
    const beam = gradientStops(ctx.createRadialGradient(0, -190, 6, 0, -190, 380), [
      [0, "rgba(255,240,170,.85)"], [1, "rgba(255,240,170,0)"],
    ]);
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, -190);
    ctx.arc(0, -190, 380, Math.PI + sweep - 0.16, Math.PI + sweep + 0.16);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle="#3d57464d";oval(ctx,24,23,72,19);
  ctx.fillStyle="#a79f86";oval(ctx,0,18,50,22);
  ctx.fillStyle="#d4c6a7";oval(ctx,0,13,45,18);
  // Tapered, octagonal stone tower, original red bands and new masonry.
  for(let band=0;band<5;band++){
    const y=-band*31, w=29-band*2.8, top=w-2.8;
    const red=band%2===1;
    ctx.fillStyle=red?"#984c3f":"#b9b4a2";
    polygon(ctx,[[-w,y],[-top,y-31],[top,y-31],[w,y]]);
    ctx.fillStyle=red?"#d47d62":"#e6dfc9";
    polygon(ctx,[[-w,y],[-top,y-31],[top*.20,y-31],[w*.20,y]]);
    ctx.fillStyle=red?"#753d39":"#929a92";
    polygon(ctx,[[w*.2,y],[top*.2,y-31],[top,y-31],[w,y]]);
    ctx.strokeStyle=red?"#773d3666":"#88887966";ctx.lineWidth=.9;
    ctx.beginPath();ctx.moveTo(-w+2,y-12);ctx.lineTo(w-2,y-12);ctx.stroke();
    ctx.beginPath();ctx.moveTo(-top,y-24);ctx.lineTo(top,y-24);ctx.stroke();
  }
  softBox(ctx,-9,-26,18,26,6,"#525b55");softBox(ctx,-7,-23,13,21,5,"#7c6650");
  block(ctx,2,-10,2,3,"#ead39a");
  for(let i=0;i<3;i++) softBox(ctx,-13,-55-i*34,7,13,2.8,"#455d61");
  for(let i=0;i<3;i++) block(ctx,-15,-40-i*34,11,2,"#e6d8b8");
  // Projecting gallery, railings, dark glass chamber and sea-glass lamp.
  ctx.fillStyle="#405c5a";oval(ctx,0,-157,35,9);
  ctx.fillStyle="#bfc4ab";oval(ctx,0,-161,33,7);
  block(ctx,-24,-188,48,28,"#314f59");
  block(ctx,-21,-185,42,22,lit?"#dab975":"#547a86");
  for(const xx of [-21,-7,7,21]) block(ctx,xx-1,-187,2.8,28,"#354b50");
  ctx.fillStyle=lit?"#fff0ac":"#8396a0";disc(ctx,0,-175,8.5);
  ctx.fillStyle=lit?"#fff9df":"#bec9c0";disc(ctx,-2,-177,3.7);
  for (let i=0;i<7;i++) {
    const px=-31+i*10.3;
    block(ctx,px,-163,2,10,"#405352");
  }
  block(ctx,-32,-165,64,2.5,"#405352");
  ctx.fillStyle="#813f38";polygon(ctx,[[-30,-188],[0,-219],[30,-188]]);
  ctx.fillStyle="#d78d66";polygon(ctx,[[-30,-188],[0,-219],[7,-188]]);
  block(ctx,-3,-224,6,6,"#6a523d");
}

function paintWindmill(ctx, t) {
  ctx.fillStyle = "#efe3cc";
  polygon(ctx, [[-30, 30], [-16, -90], [16, -90], [30, 30]]);
  ctx.fillStyle = "#b8543f";
  polygon(ctx, [[-22, -88], [0, -122], [22, -88]]);

  ctx.save();
  ctx.translate(0, -78);
  ctx.rotate(t / 2400);
  ctx.fillStyle = INK.parchment;
  ctx.strokeStyle = "#8a6a45";
  ctx.lineWidth = 2;
  for (let blade = 0; blade < 4; blade++) {
    ctx.save();
    ctx.rotate(blade * Math.PI / 2);
    ctx.beginPath();
    ctx.rect(6, -11, 74, 22);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  block(ctx, -9, 2, 18, 28, INK.timber);
}

function paintRuins(ctx, t) {
  // Hand-laid paving and fractured sandstone temple. Nothing here changes
  // the Warden's center, collision or warning-ring radii.
  ctx.fillStyle="#202f2a6b";oval(ctx,19,33,127,44);
  ctx.fillStyle="#959a8d";polygon(ctx,[[-121,9],[-99,-36],[104,-36],[125,8],[99,50],[-99,50]]);
  ctx.fillStyle="#bab7a3";polygon(ctx,[[-115,8],[-97,-31],[99,-31],[119,8],[95,42],[-95,42]]);
  for(let row=0;row<4;row++){
    for(let col=0;col<9;col++){
      const x=-100+col*23+(row%2)*5,y=-18+row*15;
      if(Math.abs(x)>112)continue;
      const color=["#a5ab99","#c4c3a9","#b0b4a1"][(row+col)%3];
      ctx.fillStyle=color;polygon(ctx,[[x,y],[x+19,y],[x+20,y+12],[x-1,y+12]]);
    }
  }
  for(const off of [-106,-70,67,103]){
    const h=off===-106?89:off===103?103:129, w=17;
    ctx.fillStyle="#606e69";polygon(ctx,[[off-w,-h],[off+w,-h+4],[off+w,12],[off-w,18]]);
    ctx.fillStyle="#b8bdac";polygon(ctx,[[off-w,-h],[off+7,-h+1],[off+7,17],[off-w,19]]);
    for(let blk=0;blk<Math.floor(h/23);blk++){
      ctx.strokeStyle="#67766f88";ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(off-w,-h+blk*23+13);ctx.lineTo(off+w,-h+blk*23+13);ctx.stroke();
    }
    block(ctx,off-w-4,11,w*2+8,9,"#7b8c80");
    block(ctx,off-w-4,-h,w*2+8,8,"#d2cead");
  }
  // Fractured lintel, central arch and glowing rune in the deep opening.
  ctx.fillStyle="#748278";polygon(ctx,[[-90,-129],[-55,-154],[7,-168],[74,-144],[90,-129],[68,-116],[-68,-116]]);
  ctx.fillStyle="#c6c7ac";polygon(ctx,[[-90,-129],[-55,-154],[7,-168],[74,-144],[67,-130],[8,-147],[-43,-133]]);
  ctx.fillStyle="#253e3f";
  ctx.beginPath();ctx.moveTo(-50,2);ctx.lineTo(-50,-74);ctx.quadraticCurveTo(0,-143,50,-74);ctx.lineTo(50,2);ctx.closePath();ctx.fill();
  ctx.strokeStyle="#a8b6a7";ctx.lineWidth=11;
  ctx.beginPath();ctx.moveTo(-56,4);ctx.lineTo(-56,-73);ctx.quadraticCurveTo(0,-151,56,-73);ctx.lineTo(56,4);ctx.stroke();
  ctx.strokeStyle="#d2d6b9";ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(-62,-4);ctx.lineTo(-62,-75);ctx.quadraticCurveTo(-35,-118,0,-116);ctx.stroke();
  for(let i=0;i<5;i++){
    const rx=-40+20*i, ry=-131-(i%2)*6;
    block(ctx,rx-2,ry,4,7,"#78908a");
  }
  ctx.fillStyle="#9db1a2";polygon(ctx,[[-26,-11],[26,-11],[38,9],[-38,9]]);
  block(ctx,-27,-6,54,13,"#74887b");
  ctx.fillStyle="#66cbbd";disc(ctx,0,-65,9+Math.sin(t/500)*1.7);
  ctx.fillStyle="#e3f7d2";polygon(ctx,[[0,-78],[7,-65],[0,-52],[-7,-65]]);
  // Moss and broken rubble settle into the edges, not the arena center.
  for(const [x,y,r] of [[-115,15,7],[-89,30,10],[100,27,8],[91,-116,9],[-85,-123,7]]){
    ctx.fillStyle="#627e57";oval(ctx,x,y,r,r*.45);
    ctx.fillStyle="#91a36c";oval(ctx,x-2,y-1,r*.65,r*.32);
  }
  label(ctx,"Warden plinth",0,44,"#ffe9b0",15);
}

function paintShrine(ctx, t) {
  block(ctx, -70, 8, 140, 22, "#cfe0ee");
  block(ctx, -52, -14, 104, 24, "#9fc2d8");
  for (const [px, py, pw, ph] of [[-58, -92, 12, 84], [46, -92, 12, 84], [-72, -106, 144, 15]]) {
    block(ctx, px, py, pw, ph, "#7a4a35");
  }
  ctx.fillStyle = INK.gold;
  for (const offset of [-34, 0, 34]) {
    disc(ctx, offset, -66 + Math.sin(t / 700 + offset) * 3, 10);
  }
}

function paintCave(ctx, t) {
  const dome = (rx, ry, cy, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(0, cy, rx, ry, 0, Math.PI, 0);
    ctx.fill();
  };
  dome(108, 74, -6, "#6e5a4e");
  dome(58, 58, 0, "#241a2e");

  for (let spike = 0; spike < 7; spike++) {
    const baseX = -72 + spike * 24;
    const height = 34 + (spike % 3) * 22;
    ctx.fillStyle = spike % 2 ? "#7fd4e8" : "#b388ff";
    ctx.globalAlpha = 0.75 + Math.sin(t / 600 + spike) * 0.25;
    polygon(ctx, [[baseX - 10, 16], [baseX, 16 - height], [baseX + 10, 16]]);
  }
  ctx.globalAlpha = 1;
}

function paintBridge(ctx) {
  ctx.fillStyle = "#8a6a45";
  for (let plank = -8; plank <= 8; plank++) {
    const arch = Math.cos(plank / 8 * Math.PI / 2) * 16;
    ctx.fillRect(plank * 26 - 11, -14 - arch, 22, 30);
  }
  ctx.strokeStyle = INK.timber;
  ctx.lineWidth = 5;
  for (const [edgeY, controlY] of [[-34, -74], [22, -14]]) {
    ctx.beginPath();
    ctx.moveTo(-220, edgeY);
    ctx.quadraticCurveTo(0, controlY, 220, edgeY);
    ctx.stroke();
  }
}

function paintTower(ctx, t) {
  // Bell tower of the marsh, with inset stone courses and a visible bell.
  ctx.fillStyle="#264a4167";oval(ctx,23,24,57,19);
  ctx.fillStyle="#8d9688";polygon(ctx,[[-39,20],[-30,-111],[25,-111],[38,20]]);
  ctx.fillStyle="#c2c4a9";polygon(ctx,[[-39,20],[-30,-111],[2,-111],[5,20]]);
  ctx.fillStyle="#76877c";polygon(ctx,[[5,20],[2,-111],[25,-111],[38,20]]);
  for(let i=0;i<7;i++){
    const y=-103+i*18;
    block(ctx,-29+(i%2)*3,y,60,2,"#64776a81");
    block(ctx,-28,y-1,27,1,"#e0d9b27b");
  }
  block(ctx,-29,-116,59,47,"#62736a");
  softBox(ctx,-18,-112,36,38,12,"#314f4e");
  ctx.strokeStyle="#a19e7d";ctx.lineWidth=5;
  ctx.beginPath();ctx.moveTo(-14,-77);ctx.lineTo(-14,-99);ctx.quadraticCurveTo(0,-118,14,-99);ctx.lineTo(14,-77);ctx.stroke();
  ctx.save();ctx.translate(Math.sin(t/850)*2,-94);ctx.rotate(Math.sin(t/850)*.08);
  ctx.fillStyle="#c79a4e";polygon(ctx,[[-8,-9],[8,-9],[9,8],[-9,8]]);
  ctx.fillStyle="#e6bf72";oval(ctx,0,8,12,3.5);
  ctx.fillStyle="#81623b";disc(ctx,0,11,2.8);ctx.restore();
  softBox(ctx,-10,-20,20,41,8,"#485c55");
  block(ctx,-3,-1,3,12,"#bead7a");
  ctx.fillStyle="#466d66";polygon(ctx,[[-40,-115],[0,-169],[40,-115]]);
  ctx.fillStyle="#8bb09b";polygon(ctx,[[-40,-115],[0,-169],[6,-115]]);
  ctx.strokeStyle="#365951";ctx.lineWidth=1.7;
  for(let j=1;j<5;j++){
    const y=-169+j*10, w=j*7;
    ctx.beginPath();ctx.moveTo(-w,y);ctx.lineTo(w,y);ctx.stroke();
  }
  block(ctx,-42,-117,84,5,"#3b5651");
}

function paintHarbor(ctx, t) {
  // Working quay above the tidal pier, with fishing gear and canopy.
  ctx.fillStyle="#584d3c80";oval(ctx,14,49,147,23);
  for(let i=-10;i<=10;i++){
    const x=i*13;
    block(ctx,x-6,27,11,22,["#aa8b61","#c2a77d","#987b58"][((i+12)%3)]);
    block(ctx,x-6,28,10,1.7,"#e6c99a93");
  }
  block(ctx,-148,47,296,8,"#71583e");
  for (const post of [-132,-70,70,132]) {
    block(ctx, post-4, 21, 8, 32, "#67523e");
    block(ctx, post-6, 20, 12, 5, "#d6bb8a");
  }
  // Nets laid out to dry on a low frame, stacked salt crates.
  for (const side of [-1,1]) {
    const px = side * 104;
    for(let stack=0;stack<3;stack++){
      const bx=px-18+stack*13, by=15-stack%2*8;
      block(ctx,bx,by,19,15,"#795b41");
      block(ctx,bx+1,by+1,16,12,"#b18d59");
      ctx.strokeStyle="#896841";ctx.lineWidth=1.5;
      ctx.beginPath();ctx.moveTo(bx+2,by+2);ctx.lineTo(bx+17,by+13);ctx.stroke();
    }
  }
  // Tall ferry bell and awning signal a real harbor meeting point.
  block(ctx,-27,-92,7,118,"#674d37");
  block(ctx,20,-92,7,118,"#674d37");
  block(ctx,-31,-92,60,8,"#785d3e");
  ctx.fillStyle="#4b746e";polygon(ctx,[[-42,-82],[0,-116],[42,-82]]);
  ctx.fillStyle="#84aaa0";polygon(ctx,[[-42,-82],[0,-116],[9,-82]]);
  block(ctx,-37,-83,75,4,"#3e5551");
  ctx.fillStyle="#ac894d";polygon(ctx,[[-10,-70],[10,-70],[13,-51],[-13,-51]]);
  ctx.fillStyle="#e1c187";oval(ctx,0,-50,14,4);
  ctx.fillStyle="#735636";disc(ctx,0,-47,3);
  // Boats visibly ride water alongside the boardwalk (SEA.y - harbor.y =160).
  for (const [mooring,base,reverse] of [[-94,192,-1],[91,203,1]]) {
    const bob = Math.sin(t / 1000 + mooring) * 2.8;
    const y=base+bob;
    ctx.fillStyle="#366d6d67";oval(ctx,mooring+4,y+13,43,8);
    ctx.fillStyle="#514c3b";polygon(ctx,[[mooring-44,y-5],[mooring+43,y-5],[mooring+23,y+18],[mooring-22,y+18]]);
    ctx.fillStyle=reverse>0?"#588786":"#a66643";
    polygon(ctx,[[mooring-41,y-7],[mooring+40,y-7],[mooring+21,y+12],[mooring-21,y+12]]);
    block(ctx,mooring-36,y-9,74,4,"#ebd7aa");
    ctx.strokeStyle="#4b4739";ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(mooring,y-8);ctx.lineTo(mooring,y-63);ctx.stroke();
    ctx.fillStyle="#e7d7b5";
    polygon(ctx,[[mooring,y-63],[mooring,y-13],[mooring+reverse*31,y-13]]);
    ctx.fillStyle=reverse>0?"#5b9b96":"#c16d49";
    polygon(ctx,[[mooring,y-63],[mooring+reverse*12,y-43],[mooring,y-43]]);
    ctx.strokeStyle="#e8ebcb83";ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(mooring-37,y+22);ctx.quadraticCurveTo(mooring,y+26,mooring+39,y+21);ctx.stroke();
  }
}

function paintMarket(ctx) {
  const awnings = ["#e4572e", "#f2a541", "#2e8b8b", "#a03e5c"];
  awnings.forEach((colour, stall) => {
    const centre = -110 + stall * 72;
    ctx.fillStyle = colour;
    polygon(ctx, [[centre - 38, 26], [centre, -44], [centre + 38, 26]]);
    ctx.fillStyle = "rgba(255,255,255,.35)";
    polygon(ctx, [[centre, -44], [centre + 38, 26], [centre + 8, 26]]);
    block(ctx, centre - 16, 12, 32, 14, INK.lamp);
  });
}

function paintWell(ctx) {
  // The copper-roofed tideglass spring is the central village landmark.
  // Same geometry anchor and clear approach as the original well.
  ctx.fillStyle = "#384d4160";
  oval(ctx, 20, 24, 56, 23);
  ctx.fillStyle = "#867f6e";
  oval(ctx, 0, 18, 49, 24);
  ctx.fillStyle = "#d7caaa";
  oval(ctx, 0, 12, 47, 24);
  ctx.fillStyle = "#9d9c85";
  oval(ctx, 0, 10, 39, 19);
  ctx.fillStyle = "#224f56";
  oval(ctx, 0, 10, 33, 15);
  ctx.fillStyle = "#66c7bd";
  oval(ctx, 0, 7, 29, 12);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#d5ede0b8";
  ctx.beginPath(); ctx.ellipse(0, 7, 18, 6, 0, .4, 3.4); ctx.stroke();
  for (let i=0;i<8;i++) {
    const phi = .18 + i*.36;
    ctx.strokeStyle = "#716f655f"; ctx.lineWidth = 1.7;
    ctx.beginPath();ctx.moveTo(Math.cos(phi)*45, 12+Math.sin(phi)*22);
    ctx.lineTo(Math.cos(phi)*35, 11+Math.sin(phi)*17);ctx.stroke();
  }
  for (const px of [-36, 29]) {
    block(ctx, px, -61, 8, 67, "#644c39");
    block(ctx, px+1, -59, 2, 65, "#bc996f");
    block(ctx, px-2, 0, 12, 6, "#655b49");
  }
  ctx.fillStyle="#6d5942";
  polygon(ctx,[[-36,-48],[-22,-62],[-14,-62],[-31,-42]]);
  polygon(ctx,[[29,-48],[15,-62],[7,-62],[24,-42]]);
  // Pulley and little bucket, hung below a beam.
  block(ctx,-32,-45,68,6,"#6b4b34");
  ctx.fillStyle="#604e3f";disc(ctx,0,-39,6.5);
  ctx.fillStyle="#caa76f";disc(ctx,0,-39,3.2);
  ctx.strokeStyle="#5e4b3b";ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(0,-34);ctx.lineTo(0,-4);ctx.stroke();
  ctx.fillStyle="#815938";polygon(ctx,[[-8,-6],[8,-6],[5,7],[-5,7]]);
  block(ctx,-8,-6,16,3,"#d2ac72");
  // Two sloping copper roofs, detailed seam lines and ridge lantern.
  ctx.fillStyle="#334f4b";
  polygon(ctx,[[-47,-51],[-12,-91],[17,-102],[59,-68],[33,-49]]);
  ctx.fillStyle="#487c72";
  polygon(ctx,[[-45,-54],[-10,-90],[17,-100],[33,-52]]);
  ctx.fillStyle="#84aea0";
  polygon(ctx,[[-10,-90],[17,-100],[57,-69],[33,-52]]);
  ctx.strokeStyle="#c6dcc2";ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(-46,-54);ctx.lineTo(-10,-90);ctx.lineTo(17,-100);ctx.stroke();
  for(let i=0;i<5;i++){
    const q=i*.16+.1;
    ctx.strokeStyle="#315a55a8";ctx.lineWidth=1.2;
    ctx.beginPath();ctx.moveTo(-10+27*q,-90-10*q);ctx.lineTo(-45+78*q,-54+2*q);ctx.stroke();
  }
  block(ctx,-6,-110,12,11,"#5b5845");
  ctx.fillStyle="#eccf76";disc(ctx,0,-112,5.0);
  ctx.fillStyle="#fef3b6";disc(ctx,-1,-113,2.2);
}

/* ---------- actors & pickups --------------------------------------------- */

export function drawShard(ctx, x, y, t) {
  const hover = Math.sin(t / 450 + x) * 5;
  const cy = y + hover;
  const glow = gradientStops(ctx.createRadialGradient(x, cy, 2, x, cy, 34), [
    [0, "rgba(127,212,232,.9)"],
    [1, "rgba(127,212,232,0)"],
  ]);
  ctx.fillStyle = glow;
  disc(ctx, x, cy, 34);

  ctx.fillStyle = "#aee9f7";
  polygon(ctx, [[x, y - 20 + hover], [x + 11, cy], [x, y + 20 + hover], [x - 11, cy]]);
  ctx.fillStyle = "#ffffff";
  polygon(ctx, [[x, y - 20 + hover], [x + 11, cy], [x, cy]]);
}

export function drawPerson(ctx, x, y, color, name, t, isPlayer, facing = 1) {
  const stepBob = Math.abs(Math.sin(t / 180 + x / 40)) * 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle="#243d3450"; oval(ctx, 6, 20, 23, 7);
  ctx.fillStyle="#24363b";
  polygon(ctx, [[-11,1],[-2,1],[-3,18],[-12,19]]);
  polygon(ctx, [[3,1],[12,1],[14,18],[5,19]]);
  softBox(ctx, -14,15,13,6,2,"#3f3f35");
  softBox(ctx, 4,15,13,6,2,"#3f3f35");
  ctx.translate(0,-stepBob);
  // An asymmetrical wool coat, sleeve cuffs, cloak folds and a field satchel.
  ctx.fillStyle="#344039";
  polygon(ctx,[[-14,-25],[12,-25],[18,-8],[14,6],[-16,6],[-19,-6]]);
  ctx.fillStyle=color;
  polygon(ctx,[[-12,-25],[11,-25],[15,-7],[10,5],[-13,5],[-16,-7]]);
  ctx.fillStyle="#ffffff28";
  polygon(ctx,[[-9,-23],[-3,-25],[-1,2],[-11,4],[-14,-6]]);
  block(ctx,-11,-1,22,3,"#503f32");
  block(ctx,-1,-2,4,5,"#ebc77c");
  ctx.fillStyle="#e3b890";
  oval(ctx,-15,-5,4,4); oval(ctx,14,-5,4,4);
  if(isPlayer) {
    ctx.fillStyle="#8e4539";
    polygon(ctx,[[-12,-26],[10,-25],[11,-15],[-8,-10],[-20,-15]]);
    ctx.fillStyle="#e9a067";
    polygon(ctx,[[-12,-27],[11,-25],[9,-20],[-9,-19]]);
    ctx.fillStyle="#c5533e";
    polygon(ctx,[[-13,-20],[-27,-15],[-25,-9],[-8,-16]]);
    ctx.strokeStyle="#644937";ctx.lineWidth=2.6;
    ctx.beginPath();ctx.moveTo(-9,-23);ctx.lineTo(9,-2);ctx.stroke();
    softBox(ctx,6,-5,11,10,2,"#6c4d37");
    block(ctx,7,-3,8,2,"#c19358");
  }
  ctx.fillStyle="#634a3e";
  oval(ctx,0,-35,12,12);
  ctx.fillStyle="#efc49a";
  oval(ctx,0,-33,9.8,10.5);
  ctx.fillStyle="#59463b";
  disc(ctx,-3+facing*1.7,-34,1.1);disc(ctx,3+facing*1.7,-34,1.1);
  ctx.fillStyle="#d29575";
  oval(ctx,5*facing,-29,2.6,1.3);
  ctx.fillStyle=isPlayer?"#b95742":"#514d47";
  ctx.beginPath(); ctx.ellipse(0,-40,12.5,8,0,Math.PI,0);ctx.fill();
  ctx.fillStyle=isPlayer?"#e79c6b":"#887a62";
  polygon(ctx,[[-11,-42],[-5,-48],[6,-47],[3,-43]]);
  softBox(ctx,-15,-41,30,4,2,isPlayer?"#8b4635":"#4e473d");
  if(isPlayer) {
    // Lit courier lantern at the hand and grounding selection halo.
    const lx=facing*19, ly=-5;
    ctx.strokeStyle="#4f3f30";ctx.lineWidth=2.2;
    ctx.beginPath();ctx.moveTo(lx,ly-9);ctx.lineTo(lx,ly+11);ctx.stroke();
    softBox(ctx,lx-4,ly-5,8,11,2,"#594529");
    softBox(ctx,lx-2.7,ly-3,5.4,6,1.5,"#ffe4a0");
    ctx.fillStyle="#f4ca6d";disc(ctx,lx,ly-1,2.1);
    ctx.strokeStyle="#f9e4acb5";ctx.lineWidth=1.8;
    ctx.beginPath();ctx.ellipse(0,20+stepBob,22,8,0,0,TAU);ctx.stroke();
  }
  ctx.restore();
  if (name) {
    label(ctx, name, x, y - 58 - stepBob, isPlayer ? "#ffe9b0" : "#ffffff", 14, isPlayer);
  }
}

function paintSailCart(ctx, cart, cam) {
  const sx = cart.x - cam.x;
  const sy = cart.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(cart.angle);

  ctx.fillStyle = INK.shadow;
  oval(ctx, 4, 20, 52, 14);
  softBox(ctx, -46, -20, 92, 40, 12, "#a03e5c");
  softBox(ctx, -46, -20, 92, 16, 8, "#c9557c");

  for (const [wheelX, wheelY] of [[-30, -22], [30, -22], [-30, 22], [30, 22]]) {
    ctx.fillStyle = INK.slate;
    disc(ctx, wheelX, wheelY, 13);
    ctx.fillStyle = INK.gold;
    disc(ctx, wheelX, wheelY, 5);
  }
  ctx.fillStyle = INK.slate;
  // Mast at x=-6: cloth reaches to x=44, accent foot sits at y=-52.
  ctx.strokeStyle = INK.post;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(-6, -86);
  ctx.stroke();
  ctx.fillStyle = INK.parchment;
  polygon(ctx, [[-6, -86], [-6, -16], [44, -16]]);
  ctx.fillStyle = INK.ember;
  polygon(ctx, [[-6, -86], [22, -52], [-6, -52]]);
  ctx.restore();

  label(ctx, "Sail-cart · E to drive", sx, sy - 104, "#ffe9b0", 15, true);
}

function paintSkiff(ctx, boat, cam, t) {
  const sx = boat.x - cam.x;
  const sy = boat.y - cam.y + Math.sin(t / 650) * 3;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(boat.angle);

  ctx.fillStyle = "#7a4a35";
  polygon(ctx, [[-58, -18], [58, -18], [36, 20], [-36, 20]]);
  block(ctx, -58, -24, 116, 10, "#a06a45");
  ctx.strokeStyle = INK.post;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(0, -96);
  ctx.stroke();
  ctx.fillStyle = INK.parchment;
  polygon(ctx, [[0, -96], [0, -26], [48, -26]]);
  ctx.fillStyle = "#3fa7c4";
  polygon(ctx, [[0, -96], [26, -62], [0, -62]]);
  ctx.restore();

  label(ctx, "Ferry skiff · E to sail", sx, sy - 116, "#dff4ff", 15, true);
}

/* ---------- guidance & framing ------------------------------------------- */

function paintObjectiveRoute(ctx, cam, state, t) {
  const goal = state.objective;
  if (!goal) return;
  const points = guidancePath(state.player, goal);
  const toX = goal.x - cam.x;
  const toY = goal.y - cam.y;

  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  points.forEach((p, i) => i === 0
    ? ctx.moveTo(p.x - cam.x, p.y - cam.y)
    : ctx.lineTo(p.x - cam.x, p.y - cam.y));
  // A dark keyline remains visible against pale sand/snow and moonlit water.
  ctx.strokeStyle = "rgba(43,37,20,.72)";
  ctx.lineWidth = 7.5;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,223,126,.98)";
  ctx.lineWidth = 4.2;
  ctx.setLineDash([12, 13]);
  ctx.lineDashOffset = -t / 35;
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "rgba(255,216,106,.13)";
  ctx.strokeStyle = "#ffe39a";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(toX, toY, 15 + Math.sin(t / 320) * 3, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#342c1f";
  polygon(ctx, [[toX, toY - 28], [toX + 8, toY - 18], [toX, toY - 8], [toX - 8, toY - 18]]);
  ctx.fillStyle = "#ffe39a";
  polygon(ctx, [[toX, toY - 25], [toX + 5, toY - 18], [toX, toY - 11], [toX - 5, toY - 18]]);
  ctx.restore();
}

function shadeEdges(ctx, view) {
  const centreX = view.w / 2;
  const centreY = view.h / 2;
  const shade = gradientStops(
    ctx.createRadialGradient(centreX, centreY, view.h * 0.45, centreX, centreY, view.h * 0.95),
    [[0, "rgba(0,0,0,0)"], [1, "rgba(10,18,38,.28)"]],
  );
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, view.w, view.h);
}

export function label(ctx, text, x, y, color = "#fff", size = 15, bold = false) {
  ctx.font = `${bold ? "700 " : ""}${size}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  const pillWidth = ctx.measureText(text).width + 16;
  softBox(ctx, x - pillWidth / 2, y - size - 5, pillWidth, size + 11, 8, "rgba(16,26,44,.62)");
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/* ---------- minimap ------------------------------------------------------- */

export function drawMinimap(ctx, x, y, w, h, state, t) {
  const scaleX = w / WORLD.w;
  const scaleY = h / WORLD.h;
  const full = isFullChart(w, h);
  const mapX = (worldX) => x + worldX * scaleX;
  const mapY = (worldY) => y + worldY * scaleY;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.clip();

  if (full) {
    paintSurveyTerrain(ctx, x, y, w, h);
    drawSurveyRoads(ctx, x, y, w, h);
    paintSurveyFurniture(ctx, x, y, w, h, state);
  } else {
    // The continuously visible minimap stays low-cost and uncluttered.
    paintChartLandscape(ctx, x, y, w, h);
    ctx.strokeStyle = "#f3d9a0";
    ctx.lineWidth = 2.3;
    ctx.lineJoin = "round";
    for (const route of [ROAD, ROAD_NORTH, ROAD_WEST]) {
      ctx.beginPath();
      route.forEach(([px, py], index) => {
        if (index === 0) ctx.moveTo(mapX(px), mapY(py));
        else ctx.lineTo(mapX(px), mapY(py));
      });
      ctx.stroke();
    }
    drawEastChart(ctx, x, y, scaleX, scaleY);
  }

  if (state.objective) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const points = guidancePath(state.player, state.objective);
    ctx.beginPath();
    points.forEach((p, i) => i === 0
      ? ctx.moveTo(mapX(p.x), mapY(p.y))
      : ctx.lineTo(mapX(p.x), mapY(p.y)));
    ctx.strokeStyle = "rgba(42,36,22,.8)";
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = "#fff09c";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -t / 60;
    ctx.stroke();
    ctx.restore();
  }

  for (const place of LANDMARKS) {
    drawSurveyLandmark(ctx, mapX(place.x), mapY(place.y), place,
      state.discovered?.has(place.id) ?? false, full);
  }
  markEncounterMap(ctx, x, y, w, h, state);

  if (state.objective) {
    const gx = mapX(state.objective.x), gy = mapY(state.objective.y);
    ctx.strokeStyle = "#3a3022";
    ctx.fillStyle = "#fff09c";
    ctx.lineWidth = 1.7;
    polygon(ctx, [[gx, gy - 7], [gx + 7, gy], [gx, gy + 7], [gx - 7, gy]]);
    ctx.stroke();
  }
  ctx.fillStyle = INK.ember;
  disc(ctx, mapX(state.player.x), mapY(state.player.y), full ? 7 : 5.5);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = "rgba(255,224,157,.85)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.stroke();
  if (!full) label(ctx, w > 170 ? "N ↑  ·  M  CHART" : "M  CHART", x + w / 2, y + 16, "#fff5d7", 11, true);
}
