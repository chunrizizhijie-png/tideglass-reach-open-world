// Scenery for the perspective view: houses, trees, rocks and the named
// landmarks, all built as simple shaded meshes sitting on their real
// world positions. Nothing here feeds back into gameplay; this module
// only decides what gets drawn and in what colour.

import {
  LANDMARKS, HOUSES, TREES, ROCKS,
  ROAD, ROAD_NORTH, ROAD_WEST, SEA,
  biomeAt, inWater,
} from "./world.js";
import { EAST_ROADS, LOCK_SPAN } from "./eastreach.js";
import { clearScenicSpace } from "./scenic-art.js";
import { skyAt } from "./atmosphere.js";
import {
  queueCottageFacade, queueGalleryCraft, queueHarborRoofCraft,
  queueWharfCraft, queueCourtCraft,
} from "./vista-craft.js";

const FULL_TURN = Math.PI * 2;
const ALL_ROADS = [ROAD, ROAD_NORTH, ROAD_WEST, ...EAST_ROADS];

// How far ground shadows stretch right now. The exported entry point
// refreshes this from the sky each frame before anything is drawn.
let shadowStretch = 0.43;

// Wrap a scene so every colour handed to it is first shifted toward the
// current sky: warmer at golden hour, darker and bluer at night. Plain
// hex colours are converted (and memoised); palettes and per-face tone
// objects are converted entry by entry; anything else passes through.
function tintForSky(scene, sky) {
  const memo = new Map();
  const warmShift = [17, 5, -13];
  const nightShift = [7, 12, 24];

  function convert(value) {
    if (typeof value === "string") {
      if (!/^#[0-9a-f]{6}$/i.test(value)) return value;
      const cached = memo.get(value);
      if (cached !== undefined) return cached;
      const packed = parseInt(value.slice(1), 16);
      const channels = [(packed >> 16) & 255, (packed >> 8) & 255, packed & 255];
      const shifted = channels.map((channel, i) => {
        const dimmed = channel * (1 - sky.night * 0.42);
        const lit = dimmed + warmShift[i] * sky.gold + nightShift[i] * sky.night;
        return Math.round(Math.min(255, Math.max(0, lit)));
      });
      const hex = "#" + shifted.map((n) => n.toString(16).padStart(2, "0")).join("");
      memo.set(value, hex);
      return hex;
    }
    if (Array.isArray(value)) return value.map(convert);
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).map(([key, entry]) => [key, convert(entry)]),
      );
    }
    return value;
  }

  return {
    ...scene,
    poly: (points, fill, stroke = null) =>
      scene.poly(points, convert(fill), stroke ? convert(stroke) : stroke),
    box: (x, y, z, w, d, h, fill) => scene.box(x, y, z, w, d, h, convert(fill)),
    cone: (x, y, z, r, h, fill, sides) =>
      scene.cone(x, y, z, r, h, convert(fill), sides),
    line: (points, stroke, width) => scene.line(points, convert(stroke), width),
  };
}

// Small deterministic hash in [0, 1): the same inputs always scatter the
// same way, so rocks and canopies do not shimmer between frames.
function scatter(ix, iy, salt = 0) {
  let n = Math.imul(ix | 0, 374761393)
    + Math.imul(iy | 0, 668265263)
    + Math.imul(salt | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

// Scale a hex colour's brightness, optionally lifting every channel.
function tone(hex, factor, lift = 0) {
  const packed = parseInt(hex.slice(1), 16);
  const channels = [(packed >> 16) & 255, (packed >> 8) & 255, packed & 255];
  const scaled = channels.map((channel) =>
    Math.round(Math.max(0, Math.min(255, channel * factor + lift))));
  return "#" + scaled.map((n) => n.toString(16).padStart(2, "0")).join("");
}

// The five face tones a box needs so its sides read as sunlit volume.
function faceTones(base) {
  return {
    top: tone(base, 1.15, 4),
    north: tone(base, 0.82),
    east: tone(base, 0.73),
    south: tone(base, 0.95),
    west: tone(base, 1.07, 3),
  };
}

// Rough frustum test: project the object's centre and keep it when its
// screen footprint (padded by its radius and height) overlaps the view.
function onScreen(cam, x, y, radius = 50, height = 100, far = 2200) {
  const point = cam.cameraPoint(x, y, height * 0.45);
  if (point.z < -radius || point.z > far + radius) return false;
  const denom = Math.max(50, point.z);
  const margin = cam.focal * (radius + 15) / denom;
  const screenX = cam.cx + cam.focal * point.x / denom;
  const screenY = cam.cy - cam.focal * point.y / denom;
  const vertical = height * cam.focal / denom;
  return screenX + margin > -20 && screenX - margin < cam.w + 20
    && screenY + margin + vertical > -20
    && screenY - margin - vertical < cam.h + 20;
}

function camDist(cam, x, y) {
  return Math.hypot(x - cam.x, y - cam.y);
}

// Cutaway test for the third-person camera: would this object hide the
// courier? Checks closeness to the hero, closeness to the camera, the
// camera-to-hero ray in plan view, and finally plain screen overlap.
// Objects are only skipped for drawing; the world itself never changes.
function hidesHero(cam, hero, x, y, radius, height) {
  const rayX = hero.x - cam.x;
  const rayY = hero.y - cam.y;
  const rayLenSq = rayX * rayX + rayY * rayY;
  if (rayLenSq < 1) return false;

  const along = ((x - cam.x) * rayX + (y - cam.y) * rayY) / rayLenSq;
  const offRay = Math.hypot(x - cam.x - along * rayX, y - cam.y - along * rayY);

  if (Math.hypot(x - hero.x, y - hero.y) < radius * 0.85 + 9) return true;
  if (Math.hypot(x - cam.x, y - cam.y) < radius + 53) return true;

  const rayHeight = cam.z + (28 - cam.z) * along;
  if (along > -0.15 && along < 1.04 && offRay < radius + 22
      && height > rayHeight - 38) return true;

  const avatar = cam.project(hero.x, hero.y, 25);
  const spot = cam.project(x, y, height * 0.52);
  if (!avatar || !spot || spot.depth >= avatar.depth - 12) return false;
  const spreadX = cam.focal * (radius + 14) / Math.max(cam.near, spot.depth);
  const spreadY = cam.focal * (height * 0.6 + 8) / Math.max(cam.near, spot.depth);
  return Math.abs(spot.x - avatar.x) < spreadX + 30
    && Math.abs(spot.y - avatar.y) < spreadY + 53;
}

// An open or capped polygonal drum: lighthouse bands, fountain basins,
// barrels, chimneys pots and the like. Faces are shaded around the rim
// so the drum reads as round; the top ring may be narrower than the base.
function drum(scene, x, y, z, radius, height, color,
              sides = 8, topRadius = radius, capped = true) {
  const upper = [];
  const lower = [];
  for (let i = 0; i < sides; i++) {
    const angle = (i + 0.5) * FULL_TURN / sides;
    upper.push([x + Math.cos(angle) * topRadius, y + Math.sin(angle) * topRadius, z + height]);
    lower.push([x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, z]);
  }
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    const faceAngle = (i + 1) * FULL_TURN / sides;
    const light = 0.86 + 0.18 * Math.cos(faceAngle + 2.35);
    scene.poly([lower[i], lower[next], upper[next], upper[i]], tone(color, light, 3));
  }
  if (capped) scene.poly(upper, tone(color, 1.11, 3));
}

// Soft ground shadow: a long translucent blob thrown along the sun's
// fixed azimuth (longer when shadowStretch is up at dawn/dusk), plus a
// smaller, darker contact patch right under the object.
function castShadow(scene, x, y, radius, depth = radius * 0.73, height = 24) {
  const reach = height * shadowStretch;
  const heading = 0.69;
  const dirX = Math.cos(heading);
  const dirY = Math.sin(heading);
  const perpX = -dirY;
  const perpY = dirX;

  const blob = [];
  for (let i = 0; i < 10; i++) {
    const angle = i * FULL_TURN / 10;
    const along = reach * 0.48 + Math.cos(angle) * (radius + reach * 0.45);
    const across = Math.sin(angle) * depth * 0.72;
    blob.push([x + dirX * along + perpX * across,
               y + dirY * along + perpY * across, 0.8]);
  }
  scene.poly(blob, "rgba(30,49,44,.26)");

  const contact = [];
  for (let i = 0; i < 7; i++) {
    const angle = i * FULL_TURN / 7;
    contact.push([x + Math.cos(angle) * radius * 0.56,
                  y + Math.sin(angle) * depth * 0.53, 1]);
  }
  scene.poly(contact, "rgba(17,43,36,.14)");
}

// Walls, sill and pitched roof shared by cottages and the gauge house.
// Returns the footprint corners and roof heights for detailing on top.
function houseShell(scene, x, y, z, width, depth, height, roofColor, wallColor="#e7cca4") {
  const left = x - width / 2;
  const right = x + width / 2;
  const near = y - depth / 2;
  const far = y + depth / 2;

  scene.box(x, y, z, width, depth, height, faceTones(wallColor));
  scene.box(x, y, z, width + 2, depth + 2, 4, faceTones("#8b8873"));

  const eave = z + height;
  const lip = 5;
  const ridge = eave + 23;
  const roof = faceTones(roofColor);
  scene.poly([[left - lip, near - lip, eave], [right + lip, near - lip, eave],
              [right + lip, y, ridge], [left - lip, y, ridge]], roof.north);
  scene.poly([[left - lip, y, ridge], [right + lip, y, ridge],
              [right + lip, far + lip, eave], [left - lip, far + lip, eave]], roof.south);
  scene.poly([[left, near, eave], [left, far, eave],
              [left, y, ridge]], tone(wallColor,1.04));
  scene.poly([[right, far, eave], [right, near, eave],
              [right, y, ridge]], tone(wallColor,.84));
  for(const side of [-1,1]){
    const gx=x+side*(width/2+lip);
    scene.line([[gx,near-lip,eave],[gx,y,ridge],[gx,far+lip,eave]],tone(roofColor,.66),2.1);
  }
  scene.line([[left - lip, y, ridge + 0.5], [right + lip, y, ridge + 0.5]],
             tone(roofColor, 0.67), 1.3);
  return { left, right, near, far, eave, ridge };
}

// Each settlement keeps its coastal craft language but has its own roof
// and wall colours. Existing building footprints, map coordinates and
// landmark interaction exactly match the authored world.
function drawCottage(scene, cam, x, y, roofColor, index) {
  const dist = camDist(cam, x, y);
  const width = 73 + (index % 3) * 6;
  const depth = 56 + (index % 2) * 5;
  const biome = biomeAt(x,y).id;
  const walls = biome==="shore" ? ["#dfd4b2","#b4cabc","#d6c2a2"]
    : biome==="dunes" || biome==="kilnland" ? ["#cc9e79","#dfbc8b","#b9926d"]
    : biome==="snow" ? ["#bbcec8","#d9dac1","#a5bcb8"]
    : ["#e4cca5","#e9dbb6","#c9c8a6"];
  castShadow(scene, x, y, width * 0.67, depth * 0.67, 44);
  const shell = houseShell(scene, x, y, 2, width, depth, 46, roofColor,walls[index%3]);
  if (dist > 1350) return;

  queueCottageFacade(scene,cam,x,y,width,depth,shell,roofColor,dist);
  const side=cam.y<y?-1:1, wallY=y+side*depth/2;
  scene.box(x, wallY + side * 7, 0, 19, 12, 4, faceTones("#a6aa93"));
  scene.box(x + width * 0.22, y - depth * 0.24, shell.eave + 6, 10, 10, 27,
            faceTones("#9c624e"));
  scene.box(x + width * 0.22, y - depth * 0.24, shell.eave + 33, 13, 13, 4,
            faceTones("#706053"));

  if (dist < 650) {
    const barrelX = x + width * 0.38;
    const barrelY = wallY + side*9;
    drum(scene, barrelX, barrelY, 0, 7, 13, "#a57b4c", 6, 6);
    drum(scene, barrelX, barrelY, 3, 7.3, 2, "#555c55", 6, 7.3, false);
    drum(scene, barrelX, barrelY, 10, 7, 2, "#555c55", 6, 7, false);
  }
}

// A rounded leafy crown built from three jittered rings: shaded skirt,
// lit shoulder and a bright cap.
function leafyCrown(scene, x, y, z, radius, height, color, sides = 7) {
  const skirt = [];
  const shoulder = [];
  const cap = [];
  for (let i = 0; i < sides; i++) {
    const angle = i * FULL_TURN / sides;
    const jitter = 0.85 + scatter(i, Math.floor(x), Math.floor(y)) * 0.23;
    const lean=(scatter(Math.floor(x),Math.floor(y),5)-.5)*radius*.48;
    skirt.push([x + Math.cos(angle) * radius * 0.48*jitter,
                y + Math.sin(angle) * radius * 0.52, z + (i%2?height*.08:0)]);
    shoulder.push([x + lean*.3 + Math.cos(angle) * radius * jitter,
                   y + Math.sin(angle) * radius * jitter, z + height * (.39+.1*scatter(i,6))]);
    cap.push([x + lean + Math.cos(angle + 0.12) * radius * 0.34,
              y + Math.sin(angle + 0.12) * radius * 0.34, z + height * (.82+.12*scatter(i,3))]);
  }
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    const light = 0.85 + 0.20 * Math.cos((i + 0.6) * FULL_TURN / sides + 2.2);
    scene.poly([skirt[i], skirt[next], shoulder[next], shoulder[i]],
               tone(color, light * 0.78));
    scene.poly([shoulder[i], shoulder[next], cap[next], cap[i]],
               tone(color, light, 3));
  }
  scene.poly(cap, tone(color, 1.18, 6));
}

// Near roads and landmarks, the same seeded tree locations are expressed
// as low coastal shrubs instead of tall screens across the quest route.
// This is a fixed spatial rule, never an angle-dependent deletion.
export function vistaTreeScale(x,y,seed){
  // The court is an open arena around the authored ruins and Warden's
  // home. A tree near their combat approach is represented as brush.
  const ruins=LANDMARKS.find(site=>site.kind==="ruins");
  if(Math.hypot(x-ruins.x,y-(ruins.y+82))<180)return .30 + seed*.10;
  if(!clearScenicSpace(x,y,43))return .53 + seed*.12;
  if(!clearScenicSpace(x,y,72))return .78 + seed*.06;
  return 1;
}

// Tiered evergreen, with an irregular needle skirt and a lifted shoulder.
// Asymmetric edges, three colours per skirt and lean avoid repeated cones.
function firTier(scene,x,y,z,r,h,color,seed,sides=6){
  const lower=[],upper=[];
  const lean=(seed-.5)*r*.4;
  for(let i=0;i<sides;i++){
    const a=seed*2+i*FULL_TURN/sides;
    const j=.83+scatter(i,Math.floor(x),Math.floor(y))*.23;
    lower.push([x+Math.cos(a)*r*j,y+Math.sin(a)*r*j,z-(i%2)*h*.065]);
    upper.push([x+lean*.3+Math.cos(a+.12)*r*.43,y+Math.sin(a+.12)*r*.43,z+h*.48]);
  }
  const tip=[x+lean,y-r*.13,z+h];
  for(let i=0;i<sides;i++){
    const j=(i+1)%sides,light=.85+.17*Math.cos((i+.5)*FULL_TURN/sides+2.35);
    scene.poly([lower[i],lower[j],upper[j],upper[i]],tone(color,light*.87));
    scene.poly([upper[i],upper[j],tip],tone(color,light,5));
  }
}

function drawTree(scene, cam, x, y, seed) {
  const dist = camDist(cam, x, y);
  const biome = biomeAt(x, y).id;
  const scale=vistaTreeScale(x,y,seed);
  const height = (74 + seed * 48)*scale;
  const radius = (18 + seed * 12)*Math.min(1,scale+.13);
  const broadleaf = biome === "shore" || biome === "estuary" || biome === "marsh"
    || (biome === "meadow" && seed < 0.7);

  castShadow(scene, x, y, radius * 1.10, radius * 0.82, height);
  if (dist < 850) {
    drum(scene,x,y,0,3.4+seed*1.4,height*(broadleaf?.58:.4),"#8d7556",5,2.2);
  } else {
    scene.box(x, y, 0, 5, 5, height * 0.42, "#806d50");
  }

  if (biome === "dunes") {
    const stemTop = height * 0.71;
    scene.box(x + 2, y, 0, 5, 5, stemTop, faceTones("#9c7650"));
    for (let i = 0; i < 7; i++) {
      const angle = FULL_TURN * i / 7 + seed;
      scene.poly([
        [x, y, stemTop],
        [x + Math.cos(angle - 0.35) * radius * 0.67,
         y + Math.sin(angle - 0.35) * radius * 0.67, stemTop + 5],
        [x + Math.cos(angle) * radius * 1.43,
         y + Math.sin(angle) * radius * 1.43, stemTop - 14],
        [x + Math.cos(angle + 0.34) * radius * 0.67,
         y + Math.sin(angle + 0.34) * radius * 0.67, stemTop - 1],
      ], i % 2 ? "#4d8868" : "#80a674");
    }
  } else if (broadleaf) {
    const leafColor = biome === "shore" ? (seed>.55?"#5a8172":"#648d6c")
      : biome === "marsh" ? (seed>.5?"#658a67":"#547e69")
      : seed<.34?"#6f9458":"#4e8868";
    const lean=(seed-.5)*radius;
    leafyCrown(scene, x+lean*.3, y, height * 0.44, radius*.87, height * 0.52,
               leafColor, dist < 780 ? 6 : 4);
    if (dist < 840) {
      leafyCrown(scene, x - radius * 0.43, y - radius * 0.18, height * 0.49,
                 radius * 0.61, height * 0.37, tone(leafColor, 1.16), 5);
      if(dist<460)leafyCrown(scene,x+radius*.38,y+radius*.13,height*.57,
                 radius*.49,height*.36,tone(leafColor,.91),5);
    }
  } else {
    const color = biome === "snow" ? "#aac3c0" :
      seed>.62?"#668868":seed>.29?"#3e765d":"#527e6c";
    const tiers = dist < 700 ? 3 : 2;
    for (let i = 0; i < tiers; i++) {
      const f = i / tiers;
      firTier(scene,x+(seed-.5)*radius*f*.8,y,height*(.24+f*.38),
        radius*(1-f*.52),height*(.56-f*.14),color,seed,dist<900?6:4);
    }
  }
}

// A five-sided boulder with a flattened, offset top.
function drawRock(scene, cam, x, y, seed) {
  const radius = 11 + seed * 15;
  const height = 8 + seed * 14;
  const foot = [];
  const crown = [];
  for (let i = 0; i < 5; i++) {
    const angle = i * FULL_TURN / 5;
    const reach = radius * (0.75 + scatter(i, Math.floor(x)) * 0.3);
    foot.push([x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 0.5]);
    crown.push([x - 4 + Math.cos(angle) * reach * 0.62,
                y - 2 + Math.sin(angle) * reach * 0.62,
                height * (0.72 + scatter(i, Math.floor(y)) * 0.29)]);
  }
  castShadow(scene, x, y, radius * 1.1, radius * 0.75, 12);
  const faceColors = ["#91a19a", "#718783", "#6c827d", "#adb8a7", "#bdc7ae"];
  for (let i = 0; i < 5; i++) {
    const next = (i + 1) % 5;
    scene.poly([foot[i], foot[next], crown[next], crown[i]], faceColors[i]);
  }
  scene.poly(crown, "#c4c9b4");
}

// Village fountain: stepped stone basin under a small pavilion roof.
function drawFountain(scene, x, y) {
  castShadow(scene, x, y, 54, 47, 45);
  drum(scene, x, y, 0, 42, 7, "#c4bca1", 10);
  drum(scene, x, y, 7, 31, 8, "#a3ac98", 10);
  drum(scene, x, y, 15, 26, 1.5, "#75b9b6", 10);
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + i * FULL_TURN / 4;
    scene.box(x + Math.cos(angle) * 30, y + Math.sin(angle) * 30, 5, 5, 5, 48,
              faceTones("#8c6b4d"));
  }
  drum(scene, x, y, 53, 44, 5, "#345e59", 6);
  scene.cone(x, y, 58, 44, 23,
             ["#91b4a0", "#5d8b80", "#3d716a", "#689b8c", "#b8cbb1", "#9bbba5"], 6);
  drum(scene, x, y, 80, 4.3, 7, "#d3b66b", 6);
}

// The lighthouse: terraced base with a retaining wall left open toward
// the road, five tapering striped bands, lamp room and a sweeping beam
// once it has been lit.
function drawLighthouse(scene, cam, x, y, state, t) {
  castShadow(scene, x, y, 63, 48, 200);
  drum(scene, x, y, 0, 65, 5, "#a1ac9e", 10);
  drum(scene, x, y, 5, 58, 6, "#d0c5a9", 10);
  drum(scene, x, y, 11, 43, 6, "#b3b6a1", 10);
  drum(scene, x, y, 17, 34, 7, "#a0a58f", 10);

  for (let i = 0; i < 10; i++) {
    const start = (i + 0.5) * FULL_TURN / 10;
    if (Math.sin(start) > 0.45) continue;
    const end = (i + 1.5) * FULL_TURN / 10;
    scene.poly([
      [x + Math.cos(start) * 58, y + Math.sin(start) * 58, 6],
      [x + Math.cos(end) * 58, y + Math.sin(end) * 58, 6],
      [x + Math.cos(end) * 58, y + Math.sin(end) * 58, 16],
      [x + Math.cos(start) * 58, y + Math.sin(start) * 58, 16],
    ], "#a3a58f");
    scene.poly([
      [x + Math.cos(start) * 54, y + Math.sin(start) * 54, 16],
      [x + Math.cos(end) * 54, y + Math.sin(end) * 54, 16],
      [x + Math.cos(end) * 58, y + Math.sin(end) * 58, 16],
      [x + Math.cos(start) * 58, y + Math.sin(start) * 58, 16],
    ], "#e0d6b6");
  }
  for (let i = 0; i < 4; i++) {
    scene.box(x, y + 63 - i * 9, 0, 28, 11, 3 + i * 3, faceTones("#bdbda0"));
  }

  // The wide front stair terminates at the keeper's arched doorway.
  scene.poly([[x-6,y+24.5,24],[x+6,y+24.5,24],[x+6,y+24.5,42],
    [x,y+24.5,48],[x-6,y+24.5,42]],"#405b5a","#b5ae8e");
  let bandZ = 24;
  let bandRadius = 24;
  for (let band = 0; band < 5; band++) {
    const nextRadius = bandRadius - 2.0;
    drum(scene, x, y, bandZ, bandRadius, 29,
         band % 2 ? "#a64e40" : "#eee0c5", 8, nextRadius, false);
    bandZ += 29;
    bandRadius = nextRadius;
    if (camDist(cam, x, y) < 650 && band > 0) {
      for (let side = 0; side < 4; side++) {
        const angle = side * FULL_TURN / 4;
        const outX = Math.cos(angle);
        const outY = Math.sin(angle);
        const sideX = -outY;
        const sideY = outX;
        const reach = bandRadius + 1;
        scene.poly([
          [x + outX * reach - sideX * 2.6, y + outY * reach - sideY * 2.6, bandZ - 16],
          [x + outX * reach + sideX * 2.6, y + outY * reach + sideY * 2.6, bandZ - 16],
          [x + outX * reach + sideX * 2.6, y + outY * reach + sideY * 2.6, bandZ - 6],
          [x + outX * reach - sideX * 2.6, y + outY * reach - sideY * 2.6, bandZ - 6],
        ], "#466a6c");
      }
    }
  }

  drum(scene, x, y, bandZ, 29, 5, "#536d68", 10, 28);
  bandZ += 5;
  drum(scene, x, y, bandZ, 18, 20, state.lit ? "#f9dc88" : "#638c99", 8);
  for (let i = 0; i < 8; i++) {
    const angle = i * FULL_TURN / 8;
    scene.box(x + Math.cos(angle) * 18, y + Math.sin(angle) * 18, bandZ,
              2.5, 2.5, 20, faceTones("#51655f"));
  }
  queueGalleryCraft(scene,x,y,bandZ,camDist(cam,x,y),t,state.lit);
  drum(scene, x, y, bandZ + 20, 21, 3, "#5e6b64", 8);
  scene.cone(x, y, bandZ + 23, 24, 23,
             ["#c66a50", "#a25043", "#88483e", "#a95846",
              "#db9664", "#d38a59", "#ce8056", "#d6905b"], 8);
  drum(scene, x, y, bandZ + 45, 2.7, 5, "#b49a64", 6);

  if (state.lit) {
    const beamAngle = t * 0.00023;
    const beamReach = 220;
    scene.poly([
      [x, y, bandZ + 10],
      [x + Math.cos(beamAngle - 0.08) * beamReach,
       y + Math.sin(beamAngle - 0.08) * beamReach, bandZ + 30],
      [x + Math.cos(beamAngle + 0.08) * beamReach,
       y + Math.sin(beamAngle + 0.08) * beamReach, bandZ - 8],
    ], "#ffe8aa45");
  }
  scene.label("Tideglass Lighthouse", x, y, bandZ + 57, "#ffe4a3");
}

// Stone watchtower with an open belfry and a verdigris cap.
function drawBellTower(scene, cam, x, y) {
  castShadow(scene, x, y, 42, 35, 105);
  scene.box(x, y, 0, 55, 46, 7, faceTones("#a9af9d"));
  scene.box(x, y, 7, 44, 36, 74, faceTones("#c2c6af"));
  for (let i = 0; i < 4; i++) {
    scene.box(x, y, 21 + i * 14, 45, 37, 1.7, faceTones("#8d9d8a"));
  }
  const belfryZ = 81;
  for (const [dx, dy] of [[-19, -15], [19, -15], [-19, 15], [19, 15]]) {
    scene.box(x + dx, y + dy, belfryZ, 6, 6, 26, faceTones("#b6b49a"));
  }
  drum(scene, x, y, belfryZ + 8, 8, 14, "#c99d50", 8, 5.6);
  scene.box(x, y, belfryZ + 26, 50, 43, 4, faceTones("#566e63"));
  scene.cone(x, y, belfryZ + 30, 34, 29,
             ["#97baad", "#649989", "#3f786a", "#4d897b", "#a3c5ac", "#a9c8b2"], 6);
  scene.label("Watchtower of Bells", x, y, belfryZ + 65);
}

// Ferry harbour: a roofed gantry (skipped when it would hide the hero),
// a plank wharf running out into the shallows, crates and two boats
// bobbing at their moorings.
function drawHarbor(scene, cam, x, y, t, hero) {
  castShadow(scene, x, y, 75, 35, 58);
  const beamZ = 76;
  const roofZ = beamZ + 8;

  if (!hidesHero(cam, hero, x, y, 68, 108)) {
    for (const dx of [-40, 40]) {
      scene.box(x + dx, y, 0, 9, 12, beamZ, faceTones("#83704e"));
      scene.box(x + dx, y, 0, 19, 21, 6, faceTones("#a29c80"));
    }
    scene.box(x, y, beamZ, 100, 25, 8, faceTones("#786047"));
    scene.poly([[x - 58, y - 18, roofZ], [x + 58, y - 18, roofZ],
                [x + 50, y, roofZ + 20], [x - 50, y, roofZ + 20]], "#719b8b");
    scene.poly([[x - 50, y, roofZ + 20], [x + 50, y, roofZ + 20],
                [x + 58, y + 18, roofZ], [x - 58, y + 18, roofZ]], "#4e8277");
    drum(scene, x, y, 49, 10, 17, "#dbad59", 8, 6);
    queueHarborRoofCraft(scene,x,y,roofZ,camDist(cam,x,y),t);
  }

  for (let plankY = 2185; plankY < SEA.y + 90; plankY += 13) {
    scene.box(x, plankY, 0, 64, 12.5, 5,
              faceTones(plankY % 3 !== 0 ? "#b2966f" : "#9d805c"));
    if (plankY % 39 < 13) {
      for (const dx of [-34, 34]) {
        scene.box(x + dx, plankY, -2, 6, 6, 18, faceTones("#78664b"));
      }
    }
  }

  queueWharfCraft(scene,x,SEA.y,camDist(cam,x,y));
  for (let j = 0; j < 6; j++) {
    const crateX = x - 80 + (j % 3) * 17;
    const crateY = y + 31 + Math.floor(j / 3) * 17;
    scene.box(crateX, crateY, 0, 15, 15, 15, faceTones("#b48a55"));
    if(camDist(cam,crateX,crateY)<650){
      scene.box(crateX,crateY,12,15.6,15.6,1.6,faceTones("#78684a"));
      scene.box(crateX,crateY,0,15.6,15.6,1.8,faceTones("#78684a"));
    }
  }

  const boats = [[x - 92, SEA.y + 30, "#aa7251"], [x + 94, SEA.y + 58, "#558f89"]];
  for (const [boatX, boatY, hullColor] of boats) {
    const bob = Math.sin(t / 1500 + boatX) * 0.9;
    scene.poly([[boatX - 31, boatY - 8, 0], [boatX + 30, boatY - 8, 0],
                [boatX + 17, boatY + 11, 0], [boatX - 17, boatY + 11, 0]],
               "#6d6e5660");
    scene.poly([[boatX - 31, boatY - 8, 7 + bob], [boatX + 31, boatY - 8, 7 + bob],
                [boatX + 19, boatY + 12, 7 + bob],
                [boatX - 19, boatY + 12, 7 + bob]], hullColor);
    scene.poly([[boatX - 31, boatY - 8, 7 + bob], [boatX + 31, boatY - 8, 7 + bob],
                [boatX + 18, boatY - 5, 0.5], [boatX - 18, boatY - 5, 0.5]],
               tone(hullColor, 0.72));
    scene.box(boatX, boatY, 7, 2.3, 2.3, 49, faceTones("#82684a"));
    scene.poly([[boatX, boatY, 56], [boatX, boatY, 13],
                [boatX + 23, boatY + 2, 13]], "#f1dfba");
    scene.poly([[boatX, boatY, 56], [boatX + 14, boatY + 1, 32],
                [boatX, boatY, 32]], tone(hullColor, 1.18));
  }
  scene.label("Saltshore Harbor", x, y, roofZ + 33);
}

// Tapered mill tower with four slowly turning sails on its south face.
function drawWindmill(scene, x, y, t) {
  castShadow(scene, x, y, 42, 32, 100);
  drum(scene, x, y, 0, 29, 74, "#dcd0ad", 8, 21);
  scene.cone(x, y, 74, 28, 26,
             ["#b96a4d", "#9b543f", "#8b483d", "#a95e43", "#e09d70", "#ce885d"], 6);

  const turn = t / 2400;
  for (let i = 0; i < 4; i++) {
    const angle = turn + i * FULL_TURN / 4;
    const alongX = Math.cos(angle);
    const alongZ = Math.sin(angle);
    const acrossX = -alongZ;
    const acrossZ = alongX;
    const sailPoint = (u, v) => [x + alongX * u + acrossX * v,
                                 y + 29,
                                 70 + alongZ * u + acrossZ * v];
    scene.poly([sailPoint(3, -6), sailPoint(55, -6),
                sailPoint(55, 7), sailPoint(3, 7)],
               i % 2 ? "#e5d8b6" : "#eee5cf", "#88785d");
  }
  drum(scene, x, y + 29, 67, 5, 5, "#81634a", 6);
  scene.label("Miller's Windmill", x, y, 132);
}

function stoneBlock(scene, x, y, z, w, d, h, color) {
  scene.box(x, y, z, w, d, h, faceTones(color));
}

// Broken court: standing pillars, a segmented arch over a genuinely
// open centre, a crystal on a plinth and scattered fallen blocks.
function drawRuins(scene, cam, x, y) {
  castShadow(scene, x, y, 126, 70, 95);
  scene.box(x, y, 0, 180, 110, 6, faceTones("#b3b7a2"));

  // Stepped forecourt recedes toward the main colonnade. The front
  // apron is decorative and low, leaving the combat telegraph readable.
  for (const dx of [-72,72]) {
    scene.box(x+dx,y+15,0,33,52,5,faceTones("#859f91"));
    scene.box(x+dx,y+37,5,31,12,5,faceTones("#b6c2ad"));
  }

  for (const dx of [-72, -48, 48, 72]) {
    const broken = dx === -72;
    stoneBlock(scene, x + dx, y - 28, 6, 15, 20, broken ? 62 : 87, "#babfae");
    scene.box(x + dx, y - 28, 6, 22, 24, 5, faceTones("#86978a"));
    scene.box(x + dx, y - 28, broken ? 66 : 91, 22, 24, 5, faceTones("#c7c8ae"));
  }

  for (let i = 0; i < 9; i++) {
    const start = i * Math.PI / 9;
    const end = (i + 1) * Math.PI / 9;
    const outer = 42;
    const inner = 30;
    const archFace = (depth) => [
      [x + Math.cos(start) * outer, y + depth, 55 + Math.sin(start) * outer],
      [x + Math.cos(end) * outer, y + depth, 55 + Math.sin(end) * outer],
      [x + Math.cos(end) * inner, y + depth, 55 + Math.sin(end) * inner],
      [x + Math.cos(start) * inner, y + depth, 55 + Math.sin(start) * inner],
    ];
    scene.poly(archFace(-38), "#9cae9f", "#829485");
    scene.poly(archFace(-18), "#cbd1b8", "#829485");
    const back = archFace(-38);
    const front = archFace(-18);
    scene.poly([back[0], back[1], front[1], front[0]], "#aab6a4");
  }

  for (const dx of [-36, 36]) {
    scene.box(x + dx, y - 28, 7, 12, 20, 48, faceTones("#b6bdab"));
  }
  scene.box(x, y + 9, 6, 33, 32, 13, faceTones("#869e90"));
  scene.cone(x, y + 9, 19, 8, 16,
             ["#d5f7df", "#70d0c1", "#a3e2d2", "#61a7aa"], 4);
  for (const [dx, dy, blockHeight] of [[-72, 40, 12], [64, 31, 10],
                                       [-106, -8, 18], [98, -26, 15]]) {
    scene.box(x + dx, y + dy, 0, 24, 18, blockHeight, faceTones("#93a493"));
  }
  queueCourtCraft(scene,x,y,camDist(cam,x,y));
  scene.label("Sunken Court Ruins", x, y, 116);
}

// Open shrine pavilion: stepped platform, four posts, hipped roof and
// a row of three golden bells.
function drawShrine(scene, x, y) {
  castShadow(scene, x, y, 59, 48, 82);
  scene.box(x, y, 0, 118, 72, 7, faceTones("#aebeb7"));
  scene.box(x, y, 7, 95, 55, 9, faceTones("#d4d9c8"));
  for (const [dx, dy] of [[-40, -20], [40, -20], [-40, 20], [40, 20]]) {
    scene.box(x + dx, y + dy, 16, 8, 8, 47, faceTones("#955e45"));
  }
  scene.box(x, y, 63, 101, 53, 7, faceTones("#59766c"));
  scene.poly([[x - 61, y - 34, 70], [x + 61, y - 34, 70],
              [x + 40, y, 99], [x - 40, y, 99]], "#719c90");
  scene.poly([[x - 40, y, 99], [x + 40, y, 99],
              [x + 61, y + 34, 70], [x - 61, y + 34, 70]], "#4d7e75");
  scene.poly([[x - 61, y - 34, 70], [x - 61, y + 34, 70],
              [x - 40, y, 99]], "#b1c9b2");
  scene.poly([[x + 61, y - 34, 70], [x + 61, y + 34, 70],
              [x + 40, y, 99]], "#3a6962");
  for (const dx of [-24, 0, 24]) {
    drum(scene, x + dx, y, 35, 8, 17, "#c8a766", 6, 5.8);
  }
  scene.label("Frostcap Shrine", x, y, 112);
}

// Crystal hollow: a ring of rough stone segments arching over the
// entrance, with crystal spikes growing in front of it.
function drawCave(scene, x, y) {
  castShadow(scene, x, y, 100, 62, 80);
  for (let i = 0; i < 7; i++) {
    const start = i * Math.PI / 7;
    const end = (i + 1) * Math.PI / 7;
    const outer = 76 + scatter(i, 4) * 10;
    const inner = 40;
    const archFace = (depth) => [
      [x + Math.cos(start) * outer, y + depth, Math.sin(start) * outer],
      [x + Math.cos(end) * outer, y + depth, Math.sin(end) * outer],
      [x + Math.cos(end) * inner, y + depth, Math.sin(end) * inner],
      [x + Math.cos(start) * inner, y + depth, Math.sin(start) * inner],
    ];
    scene.poly(archFace(-34), tone("#8b8581", 0.81 + scatter(i, 2) * 0.28));
    scene.poly(archFace(18), tone("#a6a79a", 0.81 + scatter(i, 3) * 0.28));
    const back = archFace(-34);
    const front = archFace(18);
    scene.poly([back[0], back[1], front[1], front[0]], "#a4b2a4");
  }
  for (let i = 0; i < 6; i++) {
    const spikeX = x + (i - 2.5) * 21;
    const spikeY = y + (i % 2 ? 18 : -4);
    scene.cone(spikeX, spikeY, 0, 7.5, 22 + scatter(i, 6) * 32,
               ["#a4efe2", "#67b6c4", "#477c9c", "#7bd0d1"], 4);
  }
  scene.label("Crystal Hollow", x, y, 107);
}

// Plank bridge with rails; also used for the lock span at its own size.
function drawBridge(scene, x, y, width = 185, depth = 32) {
  castShadow(scene, x, y, width * 0.53, depth * 0.7, 13);
  const plankCount = Math.ceil(width / 12);
  for (let i = 0; i < plankCount; i++) {
    const plankX = x - width / 2 + 6 + i * 12;
    scene.box(plankX, y, 2, 11.6, depth, 4,
              faceTones(i % 3 ? "#b89a6d" : "#947b58"));
  }
  for (const side of [-1, 1]) {
    scene.box(x, y + side * depth / 2, 14, width, 3.5, 3, faceTones("#795e42"));
    const postCount = Math.ceil(width / 30);
    for (let i = 0; i < postCount; i++) {
      scene.box(x - width / 2 + i * 30 + 6, y + side * depth / 2, 4, 4, 4, 13,
                faceTones("#836749"));
    }
  }
}

// Four market stalls with striped canopies and goods on the counters.
function drawMarket(scene, x, y) {
  const canopyColors = ["#b65d49", "#ddab55", "#63978f", "#926d91"];
  const goodsColors = ["#d19b4d", "#b66a4d", "#69977c"];
  for (let i = 0; i < 4; i++) {
    const stallX = x + (i - 1.5) * 52;
    const stallY = y + (i % 2) * 13;
    castShadow(scene, stallX, stallY, 28, 21, 42);
    for (const [dx, dy] of [[-20, -17], [-20, 17], [20, -17], [20, 17]]) {
      scene.box(stallX + dx, stallY + dy, 0, 3, 3, 32, faceTones("#89694a"));
    }
    const canopy = canopyColors[i];
    scene.poly([[stallX - 24, stallY - 22, 32], [stallX + 24, stallY - 22, 32],
                [stallX + 18, stallY, 51], [stallX - 18, stallY, 51]],
               tone(canopy, 0.9));
    scene.poly([[stallX - 18, stallY, 51], [stallX + 18, stallY, 51],
                [stallX + 24, stallY + 22, 32], [stallX - 24, stallY + 22, 32]],
               tone(canopy, 1.12));
    scene.box(stallX, stallY + 8, 0, 30, 12, 18, faceTones("#95734f"));
    for (let j = 0; j < 3; j++) {
      scene.box(stallX + j * 7 - 7, stallY + 8, 18, 5, 5, 5,
                faceTones(goodsColors[j]));
    }
  }
  scene.label("Dune Market", x, y, 66);
}

// The three east-reach sites: gauge wheel house, glassward kiln and the
// relay mast whose pennants light up once the relay is live.
function drawEastSite(scene, place, t, state) {
  const { x, y, kind } = place;
  if (kind === "gaugewheel") {
    castShadow(scene, x, y, 55, 45, 56);
    houseShell(scene, x - 30, y, 0, 55, 43, 39, "#487d74");
    const turn = t / 1500;
    for (let i = 0; i < 10; i++) {
      const start = turn + i * FULL_TURN / 10;
      const end = turn + (i + 1) * FULL_TURN / 10;
      const rimStart = [x + 35 + Math.cos(start) * 25, y + 4,
                        29 + Math.sin(start) * 25];
      const rimEnd = [x + 35 + Math.cos(end) * 25, y + 4,
                      29 + Math.sin(end) * 25];
      scene.line([rimStart, rimEnd], "#836549", 3);
      scene.line([[x + 35, y + 4, 29], rimStart], "#a58156", 2);
    }
  } else if (kind === "glassward") {
    castShadow(scene, x, y, 55, 40, 60);
    drum(scene, x, y, 0, 32, 31, "#b98763", 8, 27);
    drum(scene, x, y, 31, 30, 8, "#846452", 8, 22);
    scene.cone(x, y, 39, 22, 14,
               ["#a55e48", "#7f513e", "#dd9b68", "#b87556"], 6);
    drum(scene, x, y, 53, 8, 22, "#9f6e4f", 8, 7);
    scene.cone(x + 43, y + 19, 0, 7, 16,
               ["#ecd7a1", "#7acbca", "#4aa3b0", "#b3eaeb"], 4);
  } else {
    castShadow(scene, x, y, 49, 36, 91);
    scene.box(x, y, 0, 43, 38, 6, faceTones("#aeb29a"));
    scene.box(x, y, 6, 7, 7, 87, faceTones("#947554"));
    const crossZ = 77;
    scene.box(x, y, crossZ, 84, 7, 6, faceTones("#ad8a58"));
    for (const side of [-1, 1]) {
      scene.poly([[x + side * 6, y + 2, crossZ + 17],
                  [x + side * 43, y + 6, crossZ + 12],
                  [x + side * 29, y + 9, crossZ - 3]],
                 state.eastRelay?.lit ? "#edc966" : "#bf7656");
    }
  }
  scene.label(place.name, x, y, 117);
}

// Lamp posts are placed once, along every road: spaced along each
// segment and offset to alternating sides of the carriageway.
const lampPosts = [];
for (const road of ALL_ROADS) {
  for (let i = 1; i < road.length; i++) {
    const [x1, y1] = road[i - 1];
    const [x2, y2] = road[i];
    const segmentLength = Math.hypot(x2 - x1, y2 - y1);
    for (let along = 95; along < segmentLength - 36; along += 183) {
      const u = along / segmentLength;
      const side = i % 2 ? -1 : 1;
      lampPosts.push([
        x1 + (x2 - x1) * u + (y1 - y2) / segmentLength * 21 * side,
        y1 + (y2 - y1) * u + (x2 - x1) / segmentLength * 21 * side,
      ]);
    }
  }
}

function drawLamp(scene, x, y, dist) {
  scene.box(x, y, 0, 5.5, 5.5, 3, faceTones("#919887"));
  scene.box(x, y, 3, 3.3, 3.3, 21, faceTones("#726049"));
  scene.box(x, y, 23, 8, 8, 2, faceTones("#425f59"));
  scene.box(x, y, 25, 6.5, 6.5, 9, faceTones("#e8c17b"));
  scene.cone(x, y, 34, 6, 5, ["#4e6a60", "#6a8979", "#3e625b", "#86a890"], 4);
  if(dist<520){
    for(const dx of [-3.3,3.3])for(const dy of [-3.3,3.3])
      scene.line([[x+dx,y+dy,24],[x+dx,y+dy,34]],"#4a6159",.9);
    scene.box(x,y,39,1.6,1.6,2.8,"#c9aa69");
  }
}

// Grass tufts scattered on a jittered grid around the hero, kept out of
// water and off cleared scenic ground, coloured by biome.
function grassTufts(scene, cam, hero) {
  const cell = 29;
  const firstCol = Math.floor((hero.x - 150) / cell);
  const firstRow = Math.floor((hero.y - 150) / cell);
  for (let col = firstCol; col < (hero.x + 150) / cell; col++) {
    for (let row = firstRow; row < (hero.y + 150) / cell; row++) {
      const x = (col + scatter(col, row)) * cell;
      const y = (row + scatter(row, col)) * cell;
      if (scatter(col, row, 9) < 0.60) continue;
      if (inWater(x, y) || !clearScenicSpace(x, y, 1)) continue;
      if (!onScreen(cam, x, y, 7, 8, 650)) continue;

      const biome = biomeAt(x, y).id;
      const bladeColor = biome === "shore" || biome === "dunes" ? "#aa9963"
        : biome === "snow" ? "#9db8ab" : "#6a935b";
      for (let blade = 0; blade < 3; blade++) {
        const dx = blade * 2.3 - 2.3;
        const dy = blade % 2;
        scene.poly([[x + dx - 1, y + dy, 0], [x + dx + 1, y + dy, 0],
                    [x + dx + (blade - 1) * 3, y + dy,
                     5 + scatter(col, blade, row) * 5]], bladeColor);
      }
    }
  }
}

// Queue every piece of scenery for this frame. Houses first, then the
// nearest trees and rocks (capped so distant forest stays cheap), lamps,
// the lock bridge, the named landmarks, and finally the grass at the
// hero's feet. Anything off-screen or hiding the courier is skipped.
export function queueVistaScenery(scene, cam, state, t) {
  const hero = state.player;
  const sky = skyAt(state.dayPhase);
  shadowStretch = 0.30 + 0.82 * sky.gold;
  const lit = tintForSky(scene, sky);

  HOUSES.forEach(([x, y, roofColor], index) => {
    if (onScreen(cam, x, y, 95, 105) && !hidesHero(cam, hero, x, y, 49, 86)) {
      drawCottage(lit, cam, x, y, roofColor, index);
    }
  });

  const grove = TREES
    .filter(([x, y, seed]) => y<SEA.y-12 && !inWater(x,y)
      && onScreen(cam, x, y, 52, 150, 1800)
      && clearScenicSpace(x, y, 17)
      && !hidesHero(cam, hero, x, y, 23 + seed * 18, 82 + seed * 55)
      && !(state.openingGuide && state.objective
           && Math.hypot(x - state.objective.x, y - state.objective.y) < 90)
      && !(hero.inVehicle && !clearScenicSpace(x,y,32)))
    .sort((a, b) => camDist(cam, a[0], a[1]) - camDist(cam, b[0], b[1]))
    .slice(0, 44);
  for (const [x, y, seed] of grove) drawTree(lit, cam, x, y, seed);

  const stones = ROCKS
    .filter(([x, y]) => onScreen(cam, x, y, 30, 25, 1450)
      && clearScenicSpace(x, y, 9))
    .sort((a, b) => camDist(cam, a[0], a[1]) - camDist(cam, b[0], b[1]))
    .slice(0, 32);
  for (const [x, y, seed] of stones) drawRock(lit, cam, x, y, seed);

  for (const [x, y] of lampPosts) {
    if (onScreen(cam, x, y, 20, 40, 1050)) drawLamp(lit, x, y, camDist(cam,x,y));
  }

  if (onScreen(cam, LOCK_SPAN.x, LOCK_SPAN.y, 90, 25)) {
    drawBridge(lit, LOCK_SPAN.x, LOCK_SPAN.y, LOCK_SPAN.w, LOCK_SPAN.h);
  }

  for (const place of LANDMARKS) {
    const { x, y, kind } = place;
    if (!onScreen(cam, x, y, kind === "harbor" ? 220 : 135, 225)) continue;
    if (kind === "harbor") {
      drawHarbor(lit, cam, x, y, t, hero);
    } else if (kind === "village") {
      if (!hidesHero(cam, hero, x, y, 45, 89)) drawFountain(lit, x, y);
      lit.label(place.name, x, y, 105);
    } else if (kind === "lighthouse") {
      drawLighthouse(lit, cam, x, y, state, t);
    } else if (kind === "tower") {
      drawBellTower(lit, cam, x, y);
    } else if (kind === "windmill") {
      drawWindmill(lit, x, y, t);
    } else if (kind === "ruins") {
      drawRuins(lit, cam, x, y);
    } else if (kind === "shrine") {
      drawShrine(lit, x, y);
    } else if (kind === "cave") {
      drawCave(lit, x, y);
    } else if (kind === "bridge") {
      drawBridge(lit, x, y);
      lit.label(place.name, x, y, 54);
    } else if (kind === "market") {
      drawMarket(lit, x, y);
    } else {
      drawEastSite(lit, place, t, state);
    }
  }

  grassTufts(lit, cam, hero);
}
