import { WORLD } from "./world.js";
import { POSTS, startFlight, stepFlight, nearbyPost } from "./travel-motion.js";
import { checkpoint } from "./travel-checkpoint.js";

// Windpost presentation: the masts standing in the world, the sailwing the
// player rides between them, and the courier route-book overlay. Flight
// motion and checkpoint saving live in the sibling modules; this file owns
// input routing and drawing only.

const INK = "#122535";
const CREAM = "#fff1cb";
const TEAL = "#7fe8d3";
const OCHRE = "#f9bc77";
const MAST = "#553a2c";
const BRACE = "#795331";
const PENNANT = "#e68a56";
const UNLIT = "#a9b3ab";

// Trace a polyline through the given points; closed shapes also fill.
function trace(ctx, points, close) {
  ctx.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  if (close) ctx.closePath();
}

function line(ctx, points, color, width) {
  trace(ctx, points, false);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function shape(ctx, points, color) {
  trace(ctx, points, true);
  ctx.fillStyle = color;
  ctx.fill();
}

function label(ctx, text, x, y, size, color = CREAM, bold = false) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? "700" : "500"} ${size}px system-ui, sans-serif`;
  ctx.fillText(text, x, y);
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Claim only travel keys; returning true keeps Space, E and mouse controls
// from firing beneath the open route book or while aloft.
export function travelInput(state, event, refresh) {
  const travel = state.travel;
  const key = event.key.toLowerCase();

  if (travel.flight) return true;

  if (key === "t") {
    if (!event.repeat) {
      travel.open = !travel.open;
      travel.note = "";
      if (travel.open) {
        state.showQuests = false;
        state.showMap = false;
      }
    }
    return true;
  }

  if (!travel.open) return false;
  if (event.repeat) return true;

  if (key === "escape") {
    travel.open = false;
  } else if (/^[1-5]$/.test(key)) {
    travel.note = startFlight(state, Number(key) - 1);
  } else if (key === "k" || key === "l") {
    const outcome = checkpoint(state, key === "l");
    travel.note = outcome.text;
    if (outcome.ok && key === "l") refresh();
  }
  return true;
}

function mast(ctx, post, screenX, screenY, state, now) {
  ctx.save();
  ctx.translate(screenX, screenY);

  // Ground shadow, tripod braces, then the mast pole.
  ellipse(ctx, 2, 3, 20, 5, "rgba(14,32,38,.23)");
  line(ctx, [[-11, 0], [0, -24], [12, 0]], BRACE, 4);
  line(ctx, [[0, 2], [0, -62]], MAST, 5);

  // Pennant stirring in the wind, cream stitching along it.
  const sway = Math.sin(now / 390 + post.x) * 3;
  shape(ctx, [[1, -62], [24, -57 + sway], [17, -49 + sway], [1, -49]], PENNANT);
  line(ctx, [[2, -57], [11, -55], [15, -53 + sway]], CREAM, 2);

  // Diamond lamp: teal once this mast is known, grey before that.
  const known = state.travel.seen.has(post.id);
  shape(ctx, [[0, -42], [7, -35], [0, -28], [-7, -35]], known ? TEAL : UNLIT);

  const closeBy = Math.hypot(state.player.x - post.x, state.player.y - post.y) < 130;
  if (closeBy && !state.travel.flight) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(-56, -89, 112, 20, 9);
    ctx.fill();
    label(ctx, "T  •  Windpost", 0, -75, 12, TEAL, true);
  }

  ctx.restore();
}

function sailwing(ctx, camera, state, now) {
  const flight = state.travel.flight;
  const screenX = state.player.x - camera.x;
  const screenY = state.player.y - camera.y;

  ellipse(ctx, screenX + 7, screenY + 3, 24, 7, "rgba(14,32,38,.24)");

  ctx.translate(screenX, screenY - (5 + flight.height));
  ctx.rotate(flight.heading + Math.PI / 2);
  const bob = Math.sin(now / 220) * 1.4;

  // Dark wing silhouette, two coloured panels, pale centre spine.
  shape(
    ctx,
    [[0, -27], [-36, 15 + bob], [-10, 8], [0, 17], [10, 8], [36, 15 + bob]],
    INK,
  );
  shape(ctx, [[0, -24], [-32, 12 + bob], [-9, 5]], TEAL);
  shape(ctx, [[0, -24], [32, 12 + bob], [8, 5]], OCHRE);
  shape(ctx, [[0, -20], [-6, 4], [0, 12], [6, 4]], CREAM);
  line(ctx, [[-10, 8], [0, 19], [10, 8]], "#765438", 2);

  ctx.fillStyle = "#d76840";
  ctx.beginPath();
  ctx.arc(0, 14, 5, 0, Math.PI * 2);
  ctx.fill();
}

export function drawTravelWorld(ctx, camera, view, state, now) {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.textAlign = "center";

  for (const post of POSTS) {
    const screenX = post.x - camera.x;
    const screenY = post.y - camera.y;
    const beyond = screenX < -80
      || screenX > view.w + 80
      || screenY < -10
      || screenY > view.h + 100;
    if (!beyond) mast(ctx, post, screenX, screenY, state, now);
  }

  if (state.travel.flight) sailwing(ctx, camera, state, now);
  ctx.restore();
}

const BOOK = { width: 590, height: 424 };
const ROUTES = [[0, 1], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4]];

// Framed miniature map with dashed routes; returns the projector the row
// painter reuses for its dots.
function routeMap(ctx, travel) {
  ctx.strokeStyle = "#4f716e";
  ctx.beginPath();
  ctx.roundRect(22, 118, 194, 202, 9);
  ctx.stroke();

  const project = (post) => [
    34 + (post.x / WORLD.w) * 168,
    126 + (post.y / WORLD.h) * 175,
  ];

  ctx.setLineDash([3, 4]);
  for (const [from, to] of ROUTES) {
    const bothKnown = travel.seen.has(POSTS[from].id) && travel.seen.has(POSTS[to].id);
    line(ctx, [project(POSTS[from]), project(POSTS[to])], bothKnown ? "#89b9a7" : "#355357", 1.5);
  }
  ctx.setLineDash([]);

  return project;
}

function ledgerRows(ctx, travel, nearest, project) {
  POSTS.forEach((post, index) => {
    const [mapX, mapY] = project(post);
    const known = travel.seen.has(post.id);
    const here = nearest?.id === post.id;

    ctx.fillStyle = known ? TEAL : "#3a5058";
    ctx.beginPath();
    ctx.arc(mapX, mapY, here ? 9 : 6, 0, Math.PI * 2);
    ctx.fill();
    if (here) {
      ctx.strokeStyle = CREAM;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    const rowY = 142 + index * 39;
    const word = here ? "HERE" : known ? "BOARD" : "UNMAPPED";
    const wordColor = here ? OCHRE : known ? TEAL : "#a4aaa5";
    label(ctx, `0${index + 1}`, 230, rowY, 15, known ? OCHRE : "#8b9b9e", true);
    label(ctx, post.name, 262, rowY, 17, known ? CREAM : "#9bafae", true);
    label(ctx, word, 483, rowY, 12, wordColor, true);
    label(ctx, post.at, 262, rowY + 15, 11, "#b6c8c0");
  });
}

export function drawTravelLedger(ctx, width, height, state) {
  if (!state.travel.open) return;
  const travel = state.travel;
  const nearest = nearbyPost(state.player);

  ctx.save();
  ctx.fillStyle = "rgba(5,16,27,.77)";
  ctx.fillRect(0, 0, width, height);

  const scale = Math.min(1, (width - 14) / BOOK.width, (height - 14) / BOOK.height);
  ctx.translate((width - BOOK.width * scale) / 2, (height - BOOK.height * scale) / 2);
  ctx.scale(scale, scale);

  ctx.fillStyle = INK;
  ctx.strokeStyle = "#6e9a8e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(1, 1, 588, 422, 18);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = "left";

  label(ctx, "REACH COURIER SERVICE    /    ROUTE BOOK 01", 23, 34, 12, TEAL, true);
  label(ctx, "Windpost passage", 22, 72, 30, CREAM, true);
  label(ctx, "Visit masts on foot. Return by sailwing from any known mast.", 23, 98, 15);

  const project = routeMap(ctx, travel);
  ledgerRows(ctx, travel, nearest, project);

  label(ctx, `${travel.seen.size}/5 stamps    •    ${travel.trips} passages`, 28, 309, 12, TEAL, true);
  const hint = travel.note
    || (nearest
      ? `At ${nearest.name} • press 1–5 to board.`
      : "Away from a mast. Walk to a pennant first.");
  label(ctx, hint, 23, 352, 15, OCHRE, true);
  line(ctx, [[23, 369], [567, 369]], "#47666c", 1);
  label(ctx, "K  Save journey       L  Load journey       T / Esc  Close", 23, 399, 15, CREAM, true);

  ctx.restore();
}

// Art-direction poses reuse the ordinary mast, sailwing and ledger painters,
// so screenshots show exactly what play shows.
export function travelShot(state, name) {
  if (name !== "waybill" && name !== "passage") return;
  state.travel.seen = new Set(["quay", "green", "sails"]);
  state.travel.trips = 2;
  Object.assign(state.player, { x: POSTS[1].x, y: POSTS[1].y });
  state.discovered = new Set(["harbor", "village", "windmill"]);
  state.questIndex = 1;

  if (name === "waybill") {
    state.travel.open = true;
    return;
  }
  startFlight(state, 2);
  stepFlight(state, state.travel.flight.duration * 190);
  state.message = "A silk sail and a pouch of letters, bound for Miller's Rise.";
}
