import { WORLD } from "./world.js";
import { POSTS, startFlight, stepFlight, nearbyPost } from "./travel-motion.js";
import { checkpoint } from "./travel-checkpoint.js";

// Windpost travel presentation: the masts standing in the world, the
// sailwing the player rides between them, and the courier route book
// overlay. Flight physics and checkpoint saving live in the sibling
// modules; this file owns input routing and drawing only.

const PALETTE = {
  ink: "#122535",
  cream: "#fff1cb",
  teal: "#7fe8d3",
  ochre: "#f9bc77",
  mastWood: "#553a2c",
  braceWood: "#795331",
  pennant: "#e68a56",
  unlitDiamond: "#a9b3ab",
  shadow: "rgba(14,32,38,.23)",
  flightShadow: "rgba(14,32,38,.24)",
};

function strokePath(ctx, points, color, width) {
  ctx.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function fillPath(ctx, points, color) {
  ctx.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function writeText(ctx, text, x, y, size, color = PALETTE.cream, bold = false) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? "700" : "500"} ${size}px system-ui, sans-serif`;
  ctx.fillText(text, x, y);
}

// Consume only our keys; returning true prevents the old Space/E/mouse
// controls from firing under the open travel ledger or while aloft.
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
    const result = checkpoint(state, key === "l");
    travel.note = result.text;
    if (result.ok && key === "l") refresh();
  }
  return true;
}

function drawMast(ctx, post, screenX, screenY, state, now) {
  ctx.save();
  ctx.translate(screenX, screenY);

  // Ground shadow, tripod braces and the mast itself.
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(2, 3, 20, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  strokePath(ctx, [[-11, 0], [0, -24], [12, 0]], PALETTE.braceWood, 4);
  strokePath(ctx, [[0, 2], [0, -62]], PALETTE.mastWood, 5);

  // Pennant swaying in the wind, with a cream stitch line.
  const sway = Math.sin(now / 390 + post.x) * 3;
  fillPath(
    ctx,
    [[1, -62], [24, -57 + sway], [17, -49 + sway], [1, -49]],
    PALETTE.pennant,
  );
  strokePath(ctx, [[2, -57], [11, -55], [15, -53 + sway]], PALETTE.cream, 2);

  // Diamond marker: teal once this mast is known, grey before that.
  const known = state.travel.seen.has(post.id);
  fillPath(
    ctx,
    [[0, -42], [7, -35], [0, -28], [-7, -35]],
    known ? PALETTE.teal : PALETTE.unlitDiamond,
  );

  const playerNear = Math.hypot(
    state.player.x - post.x,
    state.player.y - post.y,
  ) < 130;
  if (playerNear && !state.travel.flight) {
    ctx.fillStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.roundRect(-56, -89, 112, 20, 9);
    ctx.fill();
    writeText(ctx, "T  •  Windpost", 0, -75, 12, PALETTE.teal, true);
  }

  ctx.restore();
}

function drawSailwing(ctx, camera, state, now) {
  const flight = state.travel.flight;
  const screenX = state.player.x - camera.x;
  const screenY = state.player.y - camera.y;
  const altitude = 5 + flight.height;

  ctx.fillStyle = PALETTE.flightShadow;
  ctx.beginPath();
  ctx.ellipse(screenX + 7, screenY + 3, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(screenX, screenY - altitude);
  ctx.rotate(flight.heading + Math.PI / 2);
  const bob = Math.sin(now / 220) * 1.4;

  // Wing silhouette, then the two coloured panels and centre spine.
  fillPath(
    ctx,
    [[0, -27], [-36, 15 + bob], [-10, 8], [0, 17], [10, 8], [36, 15 + bob]],
    PALETTE.ink,
  );
  fillPath(ctx, [[0, -24], [-32, 12 + bob], [-9, 5]], PALETTE.teal);
  fillPath(ctx, [[0, -24], [32, 12 + bob], [8, 5]], PALETTE.ochre);
  fillPath(ctx, [[0, -20], [-6, 4], [0, 12], [6, 4]], PALETTE.cream);
  strokePath(ctx, [[-10, 8], [0, 19], [10, 8]], "#765438", 2);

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
    const offscreen = screenX < -80
      || screenX > view.w + 80
      || screenY < -10
      || screenY > view.h + 100;
    if (offscreen) continue;
    drawMast(ctx, post, screenX, screenY, state, now);
  }

  if (state.travel.flight) drawSailwing(ctx, camera, state, now);
  ctx.restore();
}

const LEDGER = { width: 590, height: 424 };
const ROUTE_LINKS = [[0, 1], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4]];

function drawRouteMap(ctx, travel) {
  ctx.strokeStyle = "#4f716e";
  ctx.beginPath();
  ctx.roundRect(22, 118, 194, 202, 9);
  ctx.stroke();

  const project = (post) => [
    34 + (post.x / WORLD.w) * 168,
    126 + (post.y / WORLD.h) * 175,
  ];

  ctx.setLineDash([3, 4]);
  for (const [from, to] of ROUTE_LINKS) {
    const bothKnown = travel.seen.has(POSTS[from].id)
      && travel.seen.has(POSTS[to].id);
    strokePath(
      ctx,
      [project(POSTS[from]), project(POSTS[to])],
      bothKnown ? "#89b9a7" : "#355357",
      1.5,
    );
  }
  ctx.setLineDash([]);

  return project;
}

function drawLedgerRows(ctx, travel, nearest, project) {
  POSTS.forEach((post, index) => {
    const [mapX, mapY] = project(post);
    const known = travel.seen.has(post.id);
    const here = nearest?.id === post.id;

    ctx.fillStyle = known ? PALETTE.teal : "#3a5058";
    ctx.beginPath();
    ctx.arc(mapX, mapY, here ? 9 : 6, 0, Math.PI * 2);
    ctx.fill();
    if (here) {
      ctx.strokeStyle = PALETTE.cream;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    const rowY = 142 + index * 39;
    writeText(ctx, `0${index + 1}`, 230, rowY, 15, known ? PALETTE.ochre : "#8b9b9e", true);
    writeText(ctx, post.name, 262, rowY, 17, known ? PALETTE.cream : "#9bafae", true);
    const status = here ? "HERE" : known ? "BOARD" : "UNMAPPED";
    const statusColor = here ? PALETTE.ochre : known ? PALETTE.teal : "#a4aaa5";
    writeText(ctx, status, 483, rowY, 12, statusColor, true);
    writeText(ctx, post.at, 262, rowY + 15, 11, "#b6c8c0");
  });
}

export function drawTravelLedger(ctx, width, height, state) {
  if (!state.travel.open) return;
  const travel = state.travel;
  const nearest = nearbyPost(state.player);

  ctx.save();
  ctx.fillStyle = "rgba(5,16,27,.77)";
  ctx.fillRect(0, 0, width, height);

  const scale = Math.min(
    1,
    (width - 14) / LEDGER.width,
    (height - 14) / LEDGER.height,
  );
  ctx.translate(
    (width - LEDGER.width * scale) / 2,
    (height - LEDGER.height * scale) / 2,
  );
  ctx.scale(scale, scale);

  ctx.fillStyle = PALETTE.ink;
  ctx.strokeStyle = "#6e9a8e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(1, 1, 588, 422, 18);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = "left";

  writeText(ctx, "REACH COURIER SERVICE    /    ROUTE BOOK 01", 23, 34, 12, PALETTE.teal, true);
  writeText(ctx, "Windpost passage", 22, 72, 30, PALETTE.cream, true);
  writeText(ctx, "Visit masts on foot. Return by sailwing from any known mast.", 23, 98, 15);

  const project = drawRouteMap(ctx, travel);
  drawLedgerRows(ctx, travel, nearest, project);

  writeText(
    ctx,
    `${travel.seen.size}/5 stamps    •    ${travel.trips} passages`,
    28,
    309,
    12,
    PALETTE.teal,
    true,
  );
  const hint = travel.note
    || (nearest
      ? `At ${nearest.name} • press 1–5 to board.`
      : "Away from a mast. Walk to a pennant first.");
  writeText(ctx, hint, 23, 352, 15, PALETTE.ochre, true);
  strokePath(ctx, [[23, 369], [567, 369]], "#47666c", 1);
  writeText(
    ctx,
    "K  Save journey       L  Load journey       T / Esc  Close",
    23,
    399,
    15,
    PALETTE.cream,
    true,
  );

  ctx.restore();
}

// Optional art-direction poses use the same mast, sailwing and ledger
// renderers as normal play, so screenshots show the real thing.
export function travelShot(state, name) {
  if (name !== "waybill" && name !== "passage") return;
  state.travel.seen = new Set(["quay", "green", "sails"]);
  state.travel.trips = 2;
  Object.assign(state.player, { x: POSTS[1].x, y: POSTS[1].y });
  state.discovered = new Set(["harbor", "village", "windmill"]);
  state.questIndex = 1;

  if (name === "waybill") {
    state.travel.open = true;
  } else {
    startFlight(state, 2);
    stepFlight(state, state.travel.flight.duration * 190);
    state.message = "A silk sail and a pouch of letters, bound for Miller's Rise.";
  }
}
