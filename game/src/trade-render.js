// Painting for the four courier stations, the shore ledger and trade HUD.
import {
  TRADE_STOPS,
  COMMISSIONS,
  nearestTradeStop,
  tradeDial,
  tradeInstruction,
  currentTradeGoal,
} from "./activities.js";

const INK = "#142d36";
const CREAM = "#ffefce";
const TEAL = "#91d6c8";
const GOLD = "#f8c675";

function roundedBox(ctx, x, y, width, height, radius, fill, edge) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function strokePath(ctx, points, colour, width = 2) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  points.forEach(([px, py], index) => {
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
}

function fillPath(ctx, points, colour) {
  ctx.beginPath();
  points.forEach(([px, py], index) => {
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}

function write(ctx, wording, x, y, size, colour = CREAM, weight = 600, align = "left", maxWidth = 900) {
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.font = weight + " " + size + "px system-ui, sans-serif";
  ctx.fillText(wording, x, y, maxWidth);
}

function paintNet(ctx, now) {
  strokePath(ctx, [[-38, 1], [-35, -31], [-11, -19], [21, -14], [32, -36], [34, 4]], "#734e37", 4);
  for (let mesh = 0; mesh <= 6; mesh += 1) {
    const meshX = -34 + mesh * 11;
    const meshY = -25 + Math.sin(mesh * Math.PI / 6) * 10;
    strokePath(ctx, [[meshX, meshY], [meshX + 1, meshY + 14], [meshX + 5, meshY + 18]], "#d8c8a0", 1.6);
    if (mesh < 6) {
      strokePath(ctx, [[meshX + 1, meshY + 8], [meshX + 9, meshY + 13]], "#d8c8a0", 1.4);
    }
  }
  const bobbing = Math.sin(now / 440) * 2;
  strokePath(ctx, [[31, -34], [45, -28], [58, 9 + bobbing]], "#e6d9b7", 1.4);
  roundedBox(ctx, 54, 7 + bobbing, 8, 8, 3, "#f17855", "#203e41");
}

function paintHearth(ctx, now) {
  roundedBox(ctx, -24, -41, 46, 43, 7, "#826b66", "#403e41");
  roundedBox(ctx, 11, -59, 10, 22, 2, "#9b7973", "#403e41");
  roundedBox(ctx, -14, -21, 25, 23, 9, "#392f37");
  const flameTip = -17 + Math.sin(now / 310) * 4;
  fillPath(ctx, [[-11, -1], [-7, -12], [0, -7], [4, flameTip], [8, -1]], "#ffc96c");
  for (let puff = 0; puff < 3; puff += 1) {
    const rise = (now / 2300 + puff / 3) % 1;
    ctx.globalAlpha = 0.32 * (1 - rise);
    ctx.beginPath();
    ctx.arc(16 + rise * 9, -59 - 27 * rise, 3 + 5 * rise, 0, 7);
    ctx.fillStyle = "#ece7d2";
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function paintLode(ctx) {
  fillPath(ctx, [[-31, 0], [-22, -19], [-10, -26], [5, -10], [15, -27], [27, -21], [34, 0]], "#63556a");
  const crystals = [[-15, -3, 28], [3, 0, 20], [18, -3, 31]];
  for (const [baseX, baseY, height] of crystals) {
    fillPath(ctx, [[baseX - 6, baseY], [baseX - 7, baseY - height + 6], [baseX, baseY - height], [baseX + 6, baseY - height + 4], [baseX + 4, baseY]], "#bf9cdd");
    fillPath(ctx, [[baseX, baseY - height], [baseX + 6, baseY - height + 4], [baseX + 4, baseY], [baseX, baseY]], "#8870b0");
    strokePath(ctx, [[baseX - 5, baseY - height + 8], [baseX - 1, baseY - height + 4]], "#f9d4a0", 1.5);
  }
}

function paintStall(ctx, now) {
  for (const postX of [-27, 26]) {
    strokePath(ctx, [[postX, 1], [postX, -42]], "#664a36", 4);
  }
  fillPath(ctx, [[-38, -34], [-25, -49], [24, -48], [37, -34]], "#2f6666");
  for (let stripe = 0; stripe < 5; stripe += 1) {
    const left = -36 + stripe * 14;
    const flutter = -26 + Math.sin(now / 800 + stripe);
    fillPath(
      ctx,
      [[left, -34], [left + 14, -34], [left + 12, flutter], [left + 6, -24], [left, -27]],
      stripe % 2 ? "#eac187" : "#4f8781",
    );
  }
  roundedBox(ctx, -27, -13, 54, 14, 2, "#916144", "#644b3c");
  for (const crateX of [-21, -5, 11]) {
    roundedBox(ctx, crateX, -23, 13, 10, 1, "#d4af7a", "#6b5747");
  }
}

const STATION_PAINTERS = { net: paintNet, hearth: paintHearth, lode: paintLode, stall: paintStall };

// The main renderer draws these before characters, so a courier can stand
// in front of a station rather than behind its sign.
export function drawTradeStations(ctx, camera, view, state, now) {
  ctx.save();
  for (const stop of TRADE_STOPS) {
    const screenX = stop.x - camera.x;
    const screenY = stop.y - camera.y;
    if (screenX < -90 || screenX > view.w + 90) continue;
    if (screenY < -30 || screenY > view.h + 100) continue;
    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.beginPath();
    ctx.ellipse(0, 2, 36, 7, 0, 0, 7);
    ctx.fillStyle = "rgba(25,34,34,.3)";
    ctx.fill();
    STATION_PAINTERS[stop.id](ctx, now);
    const closeBy = Math.hypot(state.player.x - stop.x, state.player.y - stop.y) <= 108;
    const heading = closeBy ? stop.name + "  ·  " + tradeInstruction(stop) : stop.name;
    ctx.font = "700 12px system-ui, sans-serif";
    const signWidth = ctx.measureText(heading).width + 19;
    roundedBox(ctx, -signWidth / 2, -85, signWidth, 23, 7, INK, stop.color);
    write(ctx, heading, 0, -69, 12, CREAM, 700, "center");
    ctx.restore();
  }
  ctx.restore();
}

function paintLedgerMap(ctx, state, goal) {
  // Projection matches the station locations used in this hand-drawn inset.
  const inset = TRADE_STOPS.map((stop) => [29 + stop.x / 3600 * 201, 164 + stop.y / 2600 * 148]);
  roundedBox(ctx, 28, 163, 203, 151, 6, "#d8e3ca", "#adbda2");
  fillPath(ctx, [[29, 280], [60, 278], [90, 281], [118, 273], [166, 277], [230, 269], [230, 312], [29, 312]], "#96c4bf");
  strokePath(ctx, [inset[0], inset[1], inset[3], inset[2]], "#a99060", 3);
  write(ctx, "N ↑", 39, 181, 11, "#496e66", 800);
  TRADE_STOPS.forEach((stop, index) => {
    const [pinX, pinY] = inset[index];
    ctx.fillStyle = stop.id === goal.id ? "#bb5f37" : "#335d60";
    ctx.beginPath();
    ctx.arc(pinX, pinY, 10, 0, 7);
    ctx.fill();
    write(ctx, stop.sigil, pinX, pinY + 4, 11, "#fff4d8", 800, "center");
  });
  const clampedX = Math.max(0, Math.min(3600, state.player.x));
  const clampedY = Math.max(0, Math.min(2600, state.player.y));
  const youX = 29 + clampedX / 3600 * 201;
  const youY = 164 + clampedY / 2600 * 148;
  ctx.fillStyle = "#fff8da";
  ctx.strokeStyle = "#283e45";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(youX, youY, 4, 0, 7);
  ctx.fill();
  ctx.stroke();
  if (state.player.x > 3600) write(ctx, "Eastreach > outside map", 32, 307, 10, "#355d60", 700);
  write(ctx, "○ You     ● Next work station", 30, 334, 12, "#47655d");
}

function paintLedger(ctx, view, state) {
  const cargo = state.provisions || { fish: 0, ore: 0, meals: 0, delivered: 0 };
  const goal = currentTradeGoal(cargo);
  const order = COMMISSIONS[cargo.delivered];
  const scale = Math.min(1, (view.w - 16) / 624, (view.h - 16) / 390);
  if (scale <= 0) return;
  ctx.fillStyle = "rgba(7,19,28,.58)";
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.translate((view.w - 624 * scale) / 2, (view.h - 390 * scale) / 2);
  ctx.scale(scale, scale);
  roundedBox(ctx, 0, 0, 624, 390, 16, "#162e39", "#77aca4");
  roundedBox(ctx, 10, 10, 604, 370, 11, "#f5e6c7", "#c4ad82");
  write(ctx, "S A L T S H O R E    /    P O S T A L    G U I L D", 28, 38, 11, "#40645f", 800);
  write(ctx, "The Shore Ledger", 27, 72, 31, INK, 850);
  write(ctx, "B / Esc  ·  close", 594, 39, 12, "#385856", 700, "right");
  write(ctx, "Western vale courier work    |    Story objectives are unchanged", 29, 93, 13, "#40645f");
  roundedBox(ctx, 28, 110, 568, 38, 6, "#dcd1b1");
  write(ctx, "CARGO", 40, 134, 12, "#48655c", 850);
  write(ctx, cargo.fish + " silverfin    /    " + cargo.ore + " ore    /    " + cargo.meals + " rations", 113, 135, 16, INK, 760);
  paintLedgerMap(ctx, state, goal);
  write(ctx, "CONSIGNMENT  " + Math.min(3, cargo.delivered + 1) + " / 3", 252, 178, 12, "#60766c", 850);
  write(ctx, order ? order.name : "All orders delivered", 251, 207, 23, INK, 800, "left", 334);
  const orderSub = order
    ? order.who + "   /   " + order.coins + " coin reward"
    : "The Packet Exchange buys spare rations.";
  write(ctx, orderSub, 252, 231, 14, "#40655f", 680);
  let orderDetail;
  if (order) {
    orderDetail = order.meals + " smoked ration" + (order.meals > 1 ? "s" : "");
    if (order.ore) orderDetail += " + " + order.ore + " ore";
  } else {
    orderDetail = "Complete · " + cargo.delivered + " seals";
  }
  write(ctx, orderDetail, 252, 258, 16, INK, 700);
  write(ctx, goal.line, 252, 283, 14, "#754a2e", 740, "left", 336);
  write(ctx, cargo.delivered >= 2 ? "Fitted tools: double harvest" : "Two seals unlock double harvest.", 252, 306, 13, "#4f6862");
  write(ctx, "N  Net    H  Hearth    O  Ochre seam    P  Packet Exchange", 30, 356, 13, INK, 700);
  write(ctx, "F works on foot   ·   R eats a ration for health and stamina", 30, 374, 12, "#4f6862");
}

function paintDial(ctx, view, session, dial) {
  const panelWidth = Math.min(342, view.w - 28);
  const panelX = (view.w - panelWidth) / 2;
  const panelY = Math.max(28, view.h * 0.62 - 54);
  roundedBox(ctx, panelX, panelY, panelWidth, 88, 10, INK, TEAL);
  const heading = session.round.id === "net" ? "REEL THE BELL NET" : "CHIP THE OCHRE SEAM";
  write(ctx, heading, panelX + 14, panelY + 23, 14, CREAM, 850);
  const trackLeft = panelX + 14;
  const trackWidth = panelWidth - 28;
  roundedBox(ctx, trackLeft, panelY + 35, trackWidth, 14, 5, "#526567");
  const bandLeft = trackLeft + trackWidth * dial.range[0];
  const bandWidth = trackWidth * (dial.range[1] - dial.range[0]);
  roundedBox(ctx, bandLeft, panelY + 35, bandWidth, 14, 3, GOLD);
  const needleX = trackLeft + dial.pos * trackWidth;
  strokePath(ctx, [[needleX, panelY + 30], [needleX, panelY + 54]], "#fff9df", 3);
  write(ctx, "Tap F when the needle crosses the amber band.", panelX + 14, panelY + 74, 13, TEAL, 650, "left", panelWidth - 28);
}

function paintNotice(ctx, view, session) {
  const panelWidth = Math.min(595, view.w - 28);
  const panelX = (view.w - panelWidth) / 2;
  const panelY = Math.max(20, view.h - 179);
  roundedBox(ctx, panelX, panelY, panelWidth, 32, 8, INK, TEAL);
  write(ctx, session.notice, panelX + panelWidth / 2, panelY + 21, 14, CREAM, 690, "center", panelWidth - 20);
}

export function drawTradeHud(ctx, view, state, session) {
  if (state.showMap || state.showQuests) return;
  ctx.save();
  if (session.ledger) {
    paintLedger(ctx, view, state);
    ctx.restore();
    return;
  }
  const dial = tradeDial(session);
  if (dial) paintDial(ctx, view, session, dial);
  else if (session.notice && session.clock < session.until) paintNotice(ctx, view, session);

  if (view.w >= 1050) {
    const hintX = view.w - 191;
    roundedBox(ctx, hintX, view.h - 55, 173, 31, 8, INK, "#5c8d85");
    write(ctx, "B  Shore ledger    R  Eat", hintX + 12, view.h - 34, 13, TEAL, 720);
  } else if (nearestTradeStop(state.player)) {
    write(ctx, "B · Shore ledger", view.w - 16, view.h - 65, 13, GOLD, 800, "right");
  }
  ctx.restore();
}
