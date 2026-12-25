// The remembered trail is generated from the same waypoints used by gameplay.
// Gold remains the ordinary story path; violet belongs only to the Echo.
import { ECHO_LANTERN, ECHO_WAYPOINTS, echoAvailable, echoNearby, echoComplete, echoTarget } from "./tideglass-echo.js";

const VIOLET = "#dbd1ff", LAVENDER = "#bba8f7", DARK = "#29223c";
const TAU = Math.PI * 2;
const path = [ECHO_LANTERN, ...ECHO_WAYPOINTS];

function line(ctx, points, color, width) {
  if (points.length < 2) return;
  ctx.beginPath();
  points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
}

function disc(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}

function halo(ctx, x, y, radius, color, thickness) {
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * .58, 0, 0, TAU);
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.stroke();
}

function diamond(ctx, x, y, size, color) {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size * .60, y);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size * .60, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function tag(ctx, text, x, y) {
  ctx.font = "700 14px system-ui, sans-serif";
  const width = ctx.measureText(text).width + 22;
  ctx.fillStyle = "rgba(38,30,60,.94)";
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - 19, width, 25, 8);
  ctx.fill();
  ctx.strokeStyle = "rgba(225,216,255,.72)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = "#f1eaff";
  ctx.textAlign = "center";
  ctx.fillText(text, x, y - 2);
}

function beacon(ctx, x, y, now, lit, focused) {
  if (focused) {
    const glow = ctx.createRadialGradient(x, y - 14, 3, x, y - 14, 53);
    glow.addColorStop(0, "rgba(223,210,255,.50)");
    glow.addColorStop(1, "rgba(151,134,250,0)");
    disc(ctx, x, y - 14, 53, glow);
    halo(ctx, x, y, 32 + 5 * Math.sin(now / 260), "#e4deff", 3);
    halo(ctx, x, y, 47, "rgba(205,195,255,.65)", 1.4);
  } else halo(ctx, x, y, 18, lit ? "rgba(206,197,255,.7)" : "rgba(90,80,115,.4)", 1.8);
  // A three-legged sea-glass lantern, not another collectible.
  line(ctx, [{ x: x - 10, y }, { x, y: y - 15 }, { x: x + 10, y }], "#40354f", 3.5);
  line(ctx, [{ x, y: y - 2 }, { x, y: y - 38 }], "#473a59", 4);
  diamond(ctx, x, y - 35, 11, lit || focused ? VIOLET : "#77718e");
  if (lit || focused) diamond(ctx, x, y - 35, 5, "#fcf5ff");
  if (focused) {
    const beam = ctx.createLinearGradient(x, y - 37, x, y - 93);
    beam.addColorStop(0, "rgba(230,219,255,.6)");
    beam.addColorStop(1, "rgba(230,219,255,0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 37);
    ctx.lineTo(x - 23, y - 93);
    ctx.lineTo(x + 23, y - 93);
    ctx.lineTo(x + 9, y - 37);
    ctx.closePath();
    ctx.fill();
  }
}

function footsteps(ctx, from, to, now) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) return;
  const angle = Math.atan2(dy, dx);
  // A moving sequence of translucent footsteps: the remembered courier
  // walks ahead, so the route has direction even without a HUD panel.
  for (let distance = 12 + (now / 30) % 20; distance < length - 15; distance += 20) {
    const k = distance / length;
    const side = Math.floor(distance / 20) % 2 ? 6 : -6;
    const x = from.x + dx * k - Math.sin(angle) * side;
    const y = from.y + dy * k + Math.cos(angle) * side;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = "rgba(235,224,255,.84)";
    ctx.beginPath();
    ctx.ellipse(2, 0, 5.5, 3.2, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

export function drawEchoWorld(ctx, cam, viewport, state, now) {
  if (!echoAvailable(state)) return;
  const stage = state.tideglassEcho.stage;
  const complete = echoComplete(state);
  const target = echoTarget(state);
  const screen = (point) => ({ x: point.x - cam.x, y: point.y - cam.y });
  const visible = (point) => point.x >= -120 && point.y >= -160 && point.x <= viewport.w + 120 && point.y <= viewport.h + 120;
  ctx.save();
  if (target) {
    const reached = path.slice(0, stage).map(screen);
    if (reached.length > 1) {
      line(ctx, reached, "rgba(48,32,77,.6)", 7);
      line(ctx, reached, "rgba(180,161,248,.57)", 3.2);
    }
    const previous = screen(path[stage - 1]);
    const next = screen(target);
    // The next ribbon follows the true route instead of replacing the story's gold path.
    line(ctx, [previous, next], "rgba(55,36,86,.80)", 11);
    line(ctx, [previous, next], "rgba(170,144,249,.65)", 6.5);
    footsteps(ctx, previous, next, now);
  }
  path.forEach((point, i) => {
    if (i > 0 && i > stage) return;
    const p = screen(point);
    if (!visible(p)) return;
    const focused = stage === 0 ? i === 0 && echoNearby(state) : i === stage && !complete;
    const lit = i < stage;
    beacon(ctx, p.x, p.y, now, lit, focused);
    if (stage === 0 && i === 0) {
      tag(ctx, echoNearby(state) ? "H · Recall the Tideglass Echo" : "Echo lantern", p.x, p.y - 56);
    } else if (focused) {
      tag(ctx, "ECHO " + stage + "/3 · WALK THROUGH", p.x, p.y - 102);
    } else if (complete && i === path.length - 1) {
      tag(ctx, "Tideglass Echo · restored", p.x, p.y - 56);
    }
  });
  ctx.restore();
}

export function drawEchoMap(ctx, x, y, w, h, world, state) {
  if (!echoAvailable(state) || echoComplete(state)) return;
  const stage = state.tideglassEcho.stage;
  const project = (point) => ({ x: x + point.x / world.w * w, y: y + point.y / world.h * h });
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.clip();
  if (stage > 0) {
    line(ctx, path.slice(0, stage + 1).map(project), DARK, 3.8);
    line(ctx, path.slice(0, stage + 1).map(project), LAVENDER, 1.8);
  }
  const target = project(echoTarget(state) || ECHO_LANTERN);
  diamond(ctx, target.x, target.y, 6, DARK);
  diamond(ctx, target.x, target.y, 4.2, VIOLET);
  if (w > 600) tag(ctx, "Tideglass Echo · H", target.x + 16, target.y + 30);
  ctx.restore();
}

// Perspective version uses the same activation state and exact ring centers.
// Geometry enters the world renderer's own depth-sort queue, rather than a
// screen sticker, so it responds naturally to camera orbit and movement.
function vistaMarker(scene, p, lit, focused, now) {
  const { x, y } = p;
  scene.box(x, y, 0, 24, 24, 8, ["#8d85a4", "#534969", "#605475"]);
  scene.box(x, y, 8, 6, 6, 34, "#493d60");
  const top = 42, equator = 51, tip = 62, r = 11;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, b = (i + 1) * Math.PI / 2;
    const pa = [x + r * Math.cos(a), y + r * Math.sin(a), equator];
    const pb = [x + r * Math.cos(b), y + r * Math.sin(b), equator];
    const glass = lit || focused ? i % 2 ? "#c3aefb" : "#f3eaff" : i % 2 ? "#746588" : "#a69aba";
    scene.poly([[x, y, tip], pa, pb], glass);
    scene.poly([[x, y, top], pa, pb], glass);
  }
  if (!focused) return;
  const height = 112 + Math.sin(now / 220) * 6;
  scene.poly([[x - 12, y, 2],[x + 12, y, 2],[x + 5, y, height],[x - 5, y, height]], "rgba(196,166,255,.34)");
  scene.poly([[x, y - 12, 2],[x, y + 12, 2],[x, y + 5, height],[x, y - 5, height]], "rgba(238,218,255,.27)");
  // Active memory rings match the walking radius; the source ring is a lantern accent.
  const ring = [];
  for (let i = 0; i <= 18; i++) {
    const a = i * TAU / 18;
    ring.push([x + Math.cos(a) * 55, y + Math.sin(a) * 55, 2.1]);
  }
  scene.line(ring, "#a38ae4", 3);
  scene.line(ring, "#e7daff", 1.2);
}

function vistaFootprints(scene, from, to, now, lit) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) return;
  const ux = dx / length, uy = dy / length;
  const offset = lit ? 0 : (now / 26) % 25;
  // Each pair of floor meshes is aligned with the remembered walking route.
  // Different color/texture from the continuous amber road direction.
  for (let d = 18 + offset; d < length - 14; d += 25) {
    const side = Math.floor(d / 25) % 2 ? 8 : -8;
    const x = from.x + ux * d - uy * side;
    const y = from.y + uy * d + ux * side;
    const points = [
      [x - ux * 6 + uy * 3, y - uy * 6 - ux * 3, 2.8],
      [x + ux * 6 + uy * 3, y + uy * 6 - ux * 3, 2.8],
      [x + ux * 6 - uy * 3, y + uy * 6 + ux * 3, 2.8],
      [x - ux * 6 - uy * 3, y - uy * 6 + ux * 3, 2.8],
    ];
    scene.poly(points, lit ? "rgba(163,138,213,.6)" : "#ead5ff", "#8363b6");
  }
}

export function queueEchoVista(scene, _cam, state, now) {
  if (!echoAvailable(state)) return;
  const stage = state.tideglassEcho.stage;
  const done = echoComplete(state);
  if (stage > 0 && !done) {
    for (let i = 1; i <= stage; i++) {
      vistaFootprints(scene, path[i - 1], path[i], now, i < stage);
    }
  }
  path.forEach((point, i) => {
    if (i > stage) return;
    const gap = Math.hypot(point.x - state.player.x, point.y - state.player.y);
    if (gap > 1450) return;
    const focused = stage === 0 ? i === 0 && echoNearby(state) : i === stage && !done;
    vistaMarker(scene, point, i < stage, focused, now);
    if (focused) {
      scene.label(stage === 0 ? "H · TIDEGLASS ECHO" : "ECHO " + stage + "/3 · WALK THROUGH", point.x, point.y, 120, "#e9ddff");
    } else if (stage === 0 && i === 0) {
      scene.label("Echo lantern", point.x, point.y, 76, "#dbc8ff");
    } else if (done && i === path.length - 1) {
      scene.label("Tideglass Echo · restored", point.x, point.y, 75, "#e9ddff");
    }
  });
}
