// Tideglass Reach — hand-drawn atmosphere layers.
// Everything here only reads game state; all shapes are procedural.
import { EAST_ROADS } from "./eastreach.js";
import { HOUSES, LAKES, SEA, ROAD, ROAD_NORTH, ROAD_WEST, biomeAt, inWater } from "./world.js";

const FULL_TURN = Math.PI * 2;

// Deterministic pseudo-random value for a world cell, stable across frames.
function hashCell(col, row, salt = 0) {
  const raw = Math.sin(col * 127.1 + row * 311.7 + salt * 74.7) * 43758.5453;
  return raw - Math.floor(raw);
}
function fracPart(value) {
  return value - Math.floor(value);
}
function onScreen(worldX, worldY, cam, view, pad = 100) {
  return worldX >= cam.x - pad && worldX <= cam.x + view.w + pad
    && worldY >= cam.y - pad && worldY <= cam.y + view.h + pad;
}

// Small canvas primitives. Point lists are flat [x, y, x, y, ...] arrays.
function traceFlat(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
}
function strokeFlat(ctx, colour, width, points) {
  traceFlat(ctx, points);
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.stroke();
}
function fillFlat(ctx, colour, points) {
  traceFlat(ctx, points);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}
function fillEllipse(ctx, colour, cx, cy, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, FULL_TURN);
  ctx.fillStyle = colour;
  ctx.fill();
}
function fillBox(ctx, colour, x, y, w, h) {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
}
function softGlow(ctx, cx, cy, radius, rgb, alpha) {
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  grad.addColorStop(0, "rgba(" + rgb + "," + alpha + ")");
  grad.addColorStop(.34, "rgba(" + rgb + "," + (alpha * .45) + ")");
  grad.addColorStop(1, "rgba(" + rgb + ",0)");
  ctx.fillStyle = grad;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
}

export function skyAt(phase) {
  const sun = Math.sin((fracPart(phase) - .12) * FULL_TURN);
  const night = Math.max(0, Math.min(1, .15 - sun));
  const gold = Math.pow(1 - Math.min(1, Math.abs(sun)), 2);
  return { night, gold, sun };
}

// --- Ground texture -------------------------------------------------------
// Marks are anchored to world cells so they drift with the camera pan.

function paleGroundMark(ctx, x, y, seedA, seedB, icy) {
  const half = 13 + 27 * seedB;
  ctx.beginPath();
  ctx.moveTo(x - half, y + 1);
  ctx.quadraticCurveTo(x, y - 4 - seedB * 4, x + half, y - seedB);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = icy ? "#abc5d388" : "#a67d4d55";
  ctx.stroke();
  if (seedA > .4) {
    ctx.beginPath();
    ctx.moveTo(x - 5, y + 3);
    ctx.quadraticCurveTo(x + 5, y, x + 15, y + 1);
    ctx.strokeStyle = icy ? "#fff9" : "#fff2c888";
    ctx.stroke();
  }
}

function grassTuft(ctx, x, y, col, row, seedA, seedB, biomeId, t) {
  const blades = biomeId === "marsh" ? 6 : 3 + Math.floor(3 * seedB);
  const dark = biomeId === "pine" ? "#1b473f9c" : biomeId === "marsh" ? "#315d489a" : "#456e4399";
  for (let q = 0; q < blades; q++) {
    const lean = (q - blades * .5) * 4;
    const height = 4 + 10 * hashCell(col, row, q + 5);
    const sway = Math.sin(t / 960 + seedA * 9) * 1.7;
    strokeFlat(ctx, dark, 1.3, [x + lean, y + q % 2, x + lean + lean * .24 + sway, y - height]);
    if (q % 3 === 0) {
      strokeFlat(ctx, "#e3e8a17d", 1, [x + lean + sway + 1, y - height, x + lean + sway + 3, y - height - 2]);
    }
  }
}

export function paintGround(ctx, cam, view, t) {
  const CELL = 62;
  ctx.save();
  ctx.lineCap = "round";
  const firstRow = Math.floor(cam.y / CELL) - 1;
  const lastRow = (cam.y + view.h) / CELL + 1;
  const firstCol = Math.floor(cam.x / CELL) - 1;
  const lastCol = (cam.x + view.w) / CELL + 1;
  for (let row = firstRow; row <= lastRow; row++) {
    for (let col = firstCol; col <= lastCol; col++) {
      const seedA = hashCell(col, row);
      const seedB = hashCell(col, row, 2);
      const worldX = (col + .18 + seedB * .62) * CELL;
      const worldY = (row + .13 + seedA * .71) * CELL;
      if (inWater(worldX, worldY) || worldY > SEA.y - 12) continue;
      const sx = worldX - cam.x;
      const sy = worldY - cam.y;
      const biomeId = biomeAt(worldX, worldY).id;
      if (biomeId === "snow" || biomeId === "dunes" || biomeId === "shore") {
        paleGroundMark(ctx, sx, sy, seedA, seedB, biomeId === "snow");
      } else {
        grassTuft(ctx, sx, sy, col, row, seedA, seedB, biomeId, t);
      }
    }
  }
  ctx.restore();
}

// --- Water ----------------------------------------------------------------
// Wave strokes are clipped to the sea rectangle plus each lake ellipse.

export function paintWater(ctx, cam, view, t, phase) {
  ctx.save();
  ctx.beginPath();
  if (cam.y + view.h >= SEA.y) ctx.rect(0, SEA.y - cam.y, view.w, view.h);
  for (const lake of LAKES) {
    const lx = lake.x - cam.x;
    const ly = lake.y - cam.y;
    ctx.moveTo(lx + lake.rx, ly);
    ctx.ellipse(lx, ly, lake.rx, lake.ry, 0, 0, FULL_TURN);
  }
  ctx.clip();

  const sky = skyAt(phase);
  const waveClock = t * .00065;
  ctx.lineCap = "round";
  for (let row = Math.floor(cam.y / 34) - 1; row <= (cam.y + view.h) / 34 + 1; row++) {
    for (let col = Math.floor(cam.x / 83) - 1; col <= (cam.x + view.w) / 83 + 1; col++) {
      const seedA = hashCell(col, row);
      const axisX = col * 83 + seedA * 57;
      const worldY = row * 34 + hashCell(row, col) * 22;
      const sx = axisX - cam.x + Math.sin(waveClock + seedA * 13) * 5;
      const sy = worldY - cam.y;
      const halfWave = 10 + 29 * hashCell(col, row, 3);
      const shimmer = Math.sin(waveClock + axisX * .012 + worldY * .026) * .5 + .5;
      ctx.beginPath();
      ctx.moveTo(sx - halfWave, sy);
      ctx.bezierCurveTo(sx - halfWave * .3, sy - 2.5, sx + halfWave * .3, sy + 2.5, sx + halfWave, sy);
      ctx.strokeStyle = "rgba(199,245,239," + (.13 + .30 * shimmer) + ")";
      ctx.lineWidth = 1 + seedA;
      ctx.stroke();
      if (shimmer > .69) {
        strokeFlat(ctx, sky.night > .6 ? "#c1e6ffcc" : "#fff0a9c7", 1.6, [sx - 5, sy - 1, sx + 6, sy - 1]);
      }
    }
  }
  ctx.restore();
}

// --- Settlement -----------------------------------------------------------

function drawBarrel(ctx, x, y) {
  fillEllipse(ctx, "#3b383255", x + 3, y + 6, 10, 3);
  fillBox(ctx, "#985e39", x - 7, y - 7, 14, 13);
  fillEllipse(ctx, "#ce9660", x, y - 7, 7, 3);
  for (const bandY of [-3, 3]) fillBox(ctx, "#464c49", x - 7, y + bandY, 14, 1.7);
}

function drawChimney(ctx, x, y, t, phaseOffset) {
  fillBox(ctx, "#674b47", x - 2, y + 2, 10, 22);
  fillBox(ctx, "#a56750", x - 1, y, 8, 19);
  fillBox(ctx, "#523e3a", x - 4, y - 2, 14, 4);
  for (let puff = 0; puff < 5; puff++) {
    const life = fracPart(t * .00013 + puff * .2 + phaseOffset);
    fillEllipse(
      ctx,
      "rgba(255,236,205," + (.24 * (1 - life)) + ")",
      x + 3 + life * 16 + Math.sin(life * 7 + phaseOffset) * 4,
      y - 4 - life * 36,
      3 + life * 7,
      2.3 + life * 6,
    );
  }
}

function cottageRoof(ctx, roofColour) {
  // Two overlapping planes plus a warm highlight share one sun direction.
  fillFlat(ctx, "#514446", [-53, -7, -15, -57, 7, -64, 61, -23, 31, -1]);
  fillFlat(ctx, roofColour, [-51, -10, -15, -55, 7, -62, 59, -24, 30, -7]);
  fillFlat(ctx, "#ffde9d35", [-14, -54, 6, -60, 54, -24, 32, -16]);
  // Offset slate courses, staggered row by row.
  for (let course = 1; course <= 4; course++) {
    const f = course / 5;
    const ax = -14 - 36 * f, ay = -54 + 42 * f;
    const bx = 8 + 44 * f, by = -60 + 38 * f;
    strokeFlat(ctx, "#59404568", 1.1, [ax, ay, bx, by]);
    for (let joint = 1; joint <= 4; joint++) {
      const h = (joint - .3 * (course % 2)) / 4.8;
      if (h < 1) {
        strokeFlat(ctx, "#ffe6b53d", .9, [
          ax + (bx - ax) * h, ay + (by - ay) * h,
          ax + (bx - ax) * h - 3, ay + (by - ay) * h + 4,
        ]);
      }
    }
  }
  strokeFlat(ctx, "#fee4b4ae", 1.8, [-51, -11, -15, -55, 7, -62]);
  strokeFlat(ctx, "#493e3b", 3, [-51, -7, 30, -5, 60, -23]);
}

function cottageWindow(ctx, left) {
  fillBox(ctx, "#77533d", left - 3, 4, 15, 16);
  fillBox(ctx, "#ffd297", left - 1, 6, 11, 12);
  fillBox(ctx, "#795a42", left + 4, 6, 1.2, 12);
  fillBox(ctx, "#795a42", left - 1, 11, 11, 1.3);
  fillBox(ctx, "#52756a", left - 6, 5, 3, 14);
  fillBox(ctx, "#52756a", left + 12, 5, 3, 14);
  fillBox(ctx, "#5e4940", left - 4, 19, 18, 2);
}

function drawCottage(ctx, x, y, roofColour, t, variant) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  fillFlat(ctx, "#333a3938", [-44, 27, 28, 10, 83, 42, 60, 55, -18, 48]); // cast shadow
  fillFlat(ctx, "#a99270", [28, -7, 52, -22, 52, 19, 28, 36]);           // side wall
  fillFlat(ctx, "#f1d7ac", [-43, -9, 29, -9, 29, 35, -43, 35]);         // front wall
  // Base stonework, shadows below eaves and a few surface grooves.
  fillBox(ctx, "#d0c0a1", -43, 26, 72, 10);
  fillBox(ctx, "#7c654b3d", -43, -6, 72, 6);
  for(let floor=0;floor<2;floor++){
    for(let stone=0;stone<6;stone++){
      const sx=-42+stone*12+(floor%2)*4;
      if(sx+10>29)continue;
      fillBox(ctx, floor%2?"#b4ad94":"#c9ba9c",sx,28+floor*4,10.5,3);
    }
  }
  for(let plank=0;plank<3;plank++){
    strokeFlat(ctx,"#7b65494d",1.2,[30,8+plank*7,50,-2+plank*7]);
  }
  fillBox(ctx, "#725b45", -43, 32, 73, 3);
  drawChimney(ctx, variant % 2 === 0 ? -1 : 13, -52, t, variant * .11);
  cottageRoof(ctx, roofColour);
  for (const postX of [-42, 28]) fillBox(ctx, "#745740", postX, -6, 3, 38);
  // Door with a lit knob.
  fillBox(ctx, "#6d493b", -9, 10, 15, 23);
  fillBox(ctx, "#a06c49", -7, 12, 11, 20);
  strokeFlat(ctx,"#e6b784",1.0,[-3,14,-3,31]);
  fillBox(ctx, "#f0c277", 2, 22, 2, 2);
  fillFlat(ctx,"#8a7d63",[-12,33,9,33,14,39,-17,39]);
  fillFlat(ctx,"#c8b999",[-13,32,10,32,13,36,-16,36]);
  for (const windowX of [-32, 11]) cottageWindow(ctx, windowX);
  strokeFlat(ctx, "#795c48", 1.4, [37, -3, 48, -9]);
  strokeFlat(ctx, "#795c48", 1.4, [37, 4, 48, -2]);
  if (variant % 3 === 0) {
    drawBarrel(ctx, 42, 32);
  } else {
    fillBox(ctx, "#76533e", -38, 27, 17, 4);
    for (let bloom = 0; bloom < 4; bloom++) {
      fillEllipse(ctx, bloom % 2 ? "#d56f58" : "#80945c",
        -36 + bloom * 4, 25 - (bloom % 2) * 2, 2.7, 2.5);
    }
  }
  ctx.restore();
}

const BUNTING_COLOURS = ["#c75e48", "#f1be68", "#498d88", "#eee1b9"];
function drawBunting(ctx, x1, y1, x2, y2, t) {
  const SAG = 10;
  const pointAt = (u) => [
    x1 + (x2 - x1) * u,
    y1 + (y2 - y1) * u + 4 * SAG * u * (1 - u),
  ];
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + 2 * SAG, x2, y2);
  ctx.strokeStyle = "#5d554a";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  const flagCount = Math.floor(Math.hypot(x2 - x1, y2 - y1) / 15);
  for (let i = 1; i < flagCount; i++) {
    const [fx, fy] = pointAt(i / flagCount);
    fillFlat(ctx, BUNTING_COLOURS[i % 4], [
      fx - 4, fy, fx + 4, fy,
      fx + Math.sin(t * .0019 + i) * 1.8 + 1, fy + 8 + i % 3,
    ]);
  }
}

const BUNTING_SPANS = [
  [1325, 1150, 1501, 1112],
  [1528, 1132, 1621, 1223],
  [1241, 1252, 1308, 1332],
  [523, 2043, 397, 2022],
  [2860, 1540, 3010, 1658],
];

export function paintSettlement(ctx, cam, view, t) {
  ctx.save();
  for (const [ax, ay, bx, by] of BUNTING_SPANS) {
    if (!onScreen((ax + bx) / 2, (ay + by) / 2, cam, view, 160)) continue;
    drawBunting(ctx, ax - cam.x, ay - cam.y - 16, bx - cam.x, by - cam.y - 16, t);
  }
  HOUSES.forEach(([worldX, worldY, roof], index) => {
    if (onScreen(worldX, worldY, cam, view, 112)) {
      drawCottage(ctx, worldX - cam.x, worldY - cam.y, roof, t, index);
    }
  });
  ctx.restore();
}

// --- Air: light wash, lanterns, wildlife, weather -------------------------

// Lantern posts are spaced along every road once, at module load.
const LANTERN_SPOTS = [];
for (const road of [ROAD, ROAD_NORTH, ROAD_WEST, ...EAST_ROADS]) {
  for (let seg = 1; seg < road.length; seg++) {
    const [ax, ay] = road[seg - 1];
    const [bx, by] = road[seg];
    const steps = Math.floor(Math.hypot(bx - ax, by - ay) / 190);
    for (let k = 1; k <= steps; k++) {
      const u = k / (steps + 1);
      LANTERN_SPOTS.push([ax + (bx - ax) * u, ay + (by - ay) * u - 30]);
    }
  }
}

function paintLanterns(ctx, cam, view, sky) {
  for (const [worldX, worldY] of LANTERN_SPOTS) {
    if (!onScreen(worldX, worldY, cam, view, 80)) continue;
    const x = worldX - cam.x;
    const y = worldY - cam.y;
    if (sky.night > .02) softGlow(ctx, x, y, 28 + 37 * sky.night, "255,188,93", sky.night * .55);
    fillBox(ctx, "#6a4c3a", x - 4, y - 4, 8, 9);
    fillBox(ctx, "#ffe49d", x - 2.5, y - 2.5, 5, 5.5);
    fillFlat(ctx, "#54483e", [x - 6, y - 4, x, y - 9, x + 6, y - 4]);
  }
  if (sky.night > .02) {
    for (const [worldX, worldY] of HOUSES) {
      if (!onScreen(worldX, worldY, cam, view)) continue;
      for (const dx of [-28, 15]) {
        softGlow(ctx, worldX - cam.x + dx, worldY - cam.y + 11, 21, "255,182,81", sky.night * .45);
      }
    }
  }
}

function paintGulls(ctx, view, t) {
  const clock = t * .00018;
  for (let i = 0; i < 5; i++) {
    const x = fracPart(.15 + clock * .04 + i * .151) * view.w;
    const y = view.h * (.2 + .16 * Math.sin(clock + i * .8)) + (i % 2) * 23;
    const flap = 3 + 3 * Math.sin(t * .005 + i);
    ctx.beginPath();
    ctx.moveTo(x - 10, y - flap);
    ctx.quadraticCurveTo(x - 5, y - 2, x, y + 1);
    ctx.quadraticCurveTo(x + 4, y - 3, x + 11, y - flap);
    ctx.strokeStyle = "#3a5668bb";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function paintDrift(ctx, cam, view, sky, biomeId, t) {
  const snowing = biomeId === "snow";
  const leafFall = biomeId === "pine";
  const fireflies = biomeId === "marsh" || biomeId === "meadow";
  if (!snowing && !leafFall && !(fireflies && sky.night > .08)) return;
  const total = snowing ? 52 : leafFall ? 17 : 22;
  for (let i = 0; i < total; i++) {
    const seedA = hashCell(i, 1);
    const seedB = hashCell(i, 7);
    const speed = .55 + seedA;
    const x = fracPart(seedA + t * (snowing ? .000038 : .000015) * speed - cam.x * .00017) * view.w;
    const y = fracPart(seedB + t * (snowing ? .000075 : leafFall ? .000033 : .000009) * speed - cam.y * .00023) * view.h;
    if (snowing) {
      fillEllipse(ctx, "#fffaf0ad", x, y, 1 + seedA, 1.5 + seedA);
    } else if (leafFall) {
      fillFlat(ctx, "#efc885ac", [x - 3, y, x + 1, y - 2.6, x + 4, y - 1, x, y + 2]);
    } else {
      const alpha = sky.night * (.55 + .38 * Math.sin(t * .0018 + i));
      fillEllipse(ctx, "rgba(255,228,147," + alpha + ")", x, y, 1.8, 1.8);
    }
  }
}

export function paintAir(ctx, cam, view, state, t) {
  ctx.save();
  const sky = skyAt(state.dayPhase);
  const biomeId = biomeAt(state.player.x, state.player.y).id;
  const wash = ctx.createLinearGradient(0, 0, view.w * .85, view.h);
  wash.addColorStop(0, "rgba(255,200,118," + (.065 + .22 * sky.gold) + ")");
  wash.addColorStop(1, "rgba(66,87,131,.085)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, view.w, view.h);
  if (sky.night > .002) {
    ctx.fillStyle = "rgba(28,37,78," + (.45 * sky.night) + ")";
    ctx.fillRect(0, 0, view.w, view.h);
  }
  paintLanterns(ctx, cam, view, sky);
  if (biomeId === "shore" || state.player.inBoat) paintGulls(ctx, view, t);
  paintDrift(ctx, cam, view, sky, biomeId, t);
  // Beacon reflection shimmering on the sea once the signal is lit.
  if (state.lit && onScreen(3300, 2280, cam, view, 220)) {
    for (let band = 0; band < 20; band++) {
      const y = SEA.y - cam.y + 6 + band * 5;
      const x = 3300 - cam.x + Math.sin(band * .42 + t * .001) * 9;
      strokeFlat(ctx, "rgba(253,221,143," + (.34 * (1 - band / 21)) + ")", 1.6,
        [x - 4 - band * .6, y, x + 4 + band * .6, y]);
    }
  }
  ctx.restore();
}

// --- Trees and stones -----------------------------------------------------

function drawPalm(ctx, rand, t) {
  const wind = Math.sin(t * .0008 + rand * 6) * 1.8;
  fillFlat(ctx, "#8b6948", [-5, 2, 2, -28, 7, -49, 11, -47, 6, -24, 3, 3]);
  for (let frond = 0; frond < 7; frond++) {
    const angle = -Math.PI * .95 + frond * .44;
    const dx = Math.cos(angle) * 31;
    const dy = Math.sin(angle) * 18;
    ctx.beginPath();
    ctx.moveTo(8, -48);
    ctx.quadraticCurveTo(8 + dx * .55, -60 + dy, 8 + dx + wind, -42 + dy);
    ctx.quadraticCurveTo(8 + dx * .35, -53 + dy * .64, 8, -48);
    ctx.fillStyle = frond % 2 ? "#5b8a59" : "#376c50";
    ctx.fill();
  }
}

const WILLOW_CROWNS = ["#4c7562", "#789565", "#638359", "#89a670"];
function drawWillow(ctx, rand, t) {
  const sway = Math.sin(t * .0007 + rand * 6) * 2;
  fillFlat(ctx, "#846950", [-5, 4, -3, -32, 2, -39, 4, -32, 3, 4]);
  for (let cluster = 0; cluster < 4; cluster++) {
    const cx = (-1.5 + cluster) * 10;
    const cy = -35 - (cluster % 2) * 8;
    fillEllipse(ctx, WILLOW_CROWNS[cluster], cx + sway * .4, cy, 15, 14);
    for (let strand = 0; strand < 3; strand++) {
      ctx.beginPath();
      ctx.moveTo(cx - 13 + strand * 8, cy + 2);
      ctx.quadraticCurveTo(cx - 16 + strand * 8 + sway, cy + 17,
        cx - 11 + strand * 8 + sway, cy + 21 + (strand % 2) * 5);
      ctx.strokeStyle = "#58795d";
      ctx.lineWidth = 2.1;
      ctx.stroke();
    }
  }
}

const CONIFER_SHADES = {
  snow: { body: ["#7099a8", "#9bb8c1", "#c0d5db"], lit: "#eff6eb", fleck: "#dce9eccc" },
  green: { body: ["#254e43", "#2e624c", "#40795a"], lit: ["#54835e", "#619467", "#77a573"], fleck: "#85a77a77" },
};
function drawConiferTiers(ctx, icy) {
  const palette = icy ? CONIFER_SHADES.snow : CONIFER_SHADES.green;
  for (let tier = 0; tier < 3; tier++) {
    const w = 32 - tier * 7;
    const base = -7 - tier * 16;
    const peak = -39 - tier * 17;
    fillFlat(ctx, palette.body[tier], [
      0, peak, w * .26, peak + 12, w * .2, peak + 12, w * .62, base - 10,
      w * .45, base - 11, w, base - 1, w * .65, base - 2, w * .73, base + 1,
      w * .27, base, w * .14, base + 3, -w * .12, base + 1, -w * .55, base + 2,
      -w * .46, base - 1, -w, base + 1, -w * .53, base - 11, -w * .69, base - 9,
      -w * .25, peak + 11, -w * .36, peak + 13,
    ]);
    fillFlat(ctx, icy ? palette.lit : palette.lit[tier], [
      -1, peak, -w * .17, peak + 15, -w * .09, peak + 13, -w * .5, base - 6,
      -w * .3, base - 8, -w * .58, base - 2, -w * .88, base, -w * .48, base - 11,
      -w * .62, base - 10, -w * .2, peak + 10,
    ]);
    if (!icy) strokeFlat(ctx, "#a6b78088", 1, [0, peak + 3, -w * .29, peak + 15]);
    for (let fleck = 0; fleck < 3; fleck++) {
      const fx = -w * .5 + fleck * w * .38;
      strokeFlat(ctx, palette.fleck, 1, [fx, base - 5, fx + 3, base - 6]);
    }
  }
}

function broadleafCrown(ctx, rand, t, coastal = false) {
  // Layered irregular lobes and leaf clusters: an orchard canopy distinct
  // from the pine silhouette. Highlights follow the same upper-left sun.
  const scaleY = coastal ? .83 : 1;
  const drift = Math.sin(t / 1600 + rand * 9) * 1.3;
  ctx.save(); ctx.translate(coastal ? 9 : 0, -9); ctx.scale(1,scaleY);
  const palette = coastal ? ["#325d52","#4f7865","#81a87d"] : ["#315b40","#54834d","#8ea95b"];
  fillFlat(ctx,"#7a6245",[-4,11,-2,-28,-11,-38,-6,-40,1,-30,13,-45,16,-41,6,-28,4,11]);
  const lobes=[[-22,-30,19,15],[-16,-48,21,18],[4,-55,21,19],[21,-44,19,16],[24,-28,17,16],[3,-26,24,17],[-9,-31,20,20]];
  for(let i=0;i<lobes.length;i++){
    const [cx,cy,rx,ry]=lobes[i];
    const wobble = (hashCell(i,Math.floor(rand*100),8)-.5)*5;
    fillEllipse(ctx,palette[0],cx+drift+wobble,cy+2,rx,ry);
    fillEllipse(ctx,palette[1],cx+drift-2,cy-3,rx*.86,ry*.86);
  }
  for(let i=0;i<40;i++){
    const r=hashCell(i,Math.floor(rand*301),6), theta=i*2.399963;
    const x=Math.cos(theta)*35*Math.sqrt(r)+drift-4;
    const y=-39+Math.sin(theta)*24*Math.sqrt(r);
    const leafScale=3.8+hashCell(i,Math.floor(rand*71),4)*3.2;
    const colour=i%5===0?palette[0]:i%3===0?palette[2]:palette[1];
    ctx.save();ctx.translate(x,y);ctx.rotate(theta*.7);
    fillEllipse(ctx,colour,0,0,leafScale,leafScale*.55);
    ctx.restore();
  }
  ctx.restore();
}

export function paintConifer(ctx, x, y, rand, biome, t) {
  const scale = .77 + rand * .82;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Long cast shadows + a compact contact shadow ground each tree.
  fillFlat(ctx, "#25443932",[-12,0,5,-11,53,17,67,23,35,22,14,10]);
  fillEllipse(ctx, "#294b4149", 5, 4, 22, 6);
  fillFlat(ctx, "#6c5139", [-3, -31, 4, -31, 5, 3, -4, 3]);
  fillBox(ctx, "#b18b5f", -3, -17, 1.7, 18);
  if (biome === "dunes") drawPalm(ctx, rand, t);
  else if (biome === "marsh") drawWillow(ctx, rand, t);
  else if (biome === "shore" || biome === "estuary") broadleafCrown(ctx,rand,t,true);
  else if (biome === "meadow" && rand < .62) broadleafCrown(ctx,rand,t,false);
  else drawConiferTiers(ctx, biome === "snow");
  // Sparse amber lichen beneath old woodland trunks.
  if(rand > .68) {
    fillEllipse(ctx,"#d0b16e", -6, 3, 3.1, 1.7);
    fillEllipse(ctx,"#e4c881", -6.5, 2, 1.7, .7);
  }
  ctx.restore();
}

export function paintStones(ctx, x, y, scale, variant) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  fillEllipse(ctx, "#35443b32", .18, .49, 1.13, .29);
  const slate = variant > .5;
  fillFlat(ctx, slate ? "#81949e" : "#8d978f",
    [-1, .46, -.73, -.08, -.3, -.66, .49, -.48, 1, .42, .61, .59, -.54, .63]);
  fillFlat(ctx, slate ? "#a8bac0" : "#b7baab",
    [-1, .46, -.73, -.08, -.3, -.66, .49, -.48, .13, -.14, -.34, .05]);
  fillFlat(ctx, slate ? "#617983" : "#697c75",
    [.49, -.48, 1, .42, .61, .59, .13, -.14]);
  strokeFlat(ctx, "#dce0c4", .04, [-.7, -.03, -.27, -.59, .12, -.49]);
  ctx.restore();
}

// --- Road wear ------------------------------------------------------------

export function paintRoadMarks(ctx, cam, view, points, width) {
  ctx.save();
  ctx.lineCap = "round";
  for (let seg = 1; seg < points.length; seg++) {
    const [ax, ay] = points[seg - 1];
    const [bx, by] = points[seg];
    const segLen = Math.hypot(bx - ax, by - ay);
    const normalX = (ay - by) / segLen;
    const normalY = (bx - ax) / segLen;
    const marks = Math.floor(segLen / 14);
    for (let k = 1; k <= marks; k++) {
      const u = k / (marks + 1);
      const rand = hashCell(seg, k);
      const sideways = (k % 2 ? 1 : -1) * (width * (.16 + rand * .24));
      const worldX = ax + (bx - ax) * u + normalX * sideways;
      const worldY = ay + (by - ay) * u + normalY * sideways;
      if (!onScreen(worldX, worldY, cam, view, 12)) continue;
      const sx = worldX - cam.x;
      const sy = worldY - cam.y;
      strokeFlat(ctx, rand > .48 ? "#a9885b88" : "#f4d9abcc", 1.2,
        [sx - 2, sy + 1, sx + 2 + rand * 3, sy - 1]);
    }
  }
  ctx.restore();
}
