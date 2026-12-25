// A compact field journal with an imperative action, compass and distance.
// Text stays in screen pixels even while the world camera zooms in/out.
import { LANDMARKS, biomeAt } from "./world.js";
import { objectiveCopy, routeReading, guidanceLayout } from "./quest-guidance.js";

const INK = "#e9edf0", MUTED = "#afc9c8", AMBER = "#ffdb85";
const FONT = "system-ui, sans-serif";

function box(ctx, x, y, w, h, r, fill, stroke) {
  if (w <= 0 || h <= 0) return;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function line(ctx, text, x, y, size, color, weight = 600, maxWidth = Infinity, align = "left") {
  ctx.font = weight + " " + size + "px " + FONT;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  if (Number.isFinite(maxWidth)) ctx.fillText(text, x, y, maxWidth);
  else ctx.fillText(text, x, y);
}

function wrap(ctx, text, width, size, weight = 600, limit = 2) {
  ctx.font = weight + " " + size + "px " + FONT;
  const words = text.split(/\s+/);
  const lines = [];
  let row = "";
  for (const word of words) {
    const append = row ? row + " " + word : word;
    if (row && ctx.measureText(append).width > width) {
      lines.push(row);
      row = word;
    } else row = append;
  }
  if (row) lines.push(row);
  if (lines.length <= limit) return lines;
  return lines.slice(0, limit - 1).concat(lines.slice(limit - 1).join(" "));
}

function meter(ctx, x, y, w, fraction, color) {
  box(ctx, x, y, w, 4, 2, "#405753");
  box(ctx, x, y, w * Math.min(1, Math.max(0, fraction)), 4, 2, color);
}

function statusCard(ctx, state, layout) {
  const { margin: x, cardWidth: w } = layout;
  const y = x;
  const hero = state.player;
  const location = biomeAt(hero.x, hero.y).name;
  box(ctx, x, y, w, 92, 12, "rgba(12,32,38,.93)", "rgba(249,219,148,.52)");
  ctx.fillStyle = AMBER;
  ctx.fillRect(x + 12, y + 13, 3, 23);
  line(ctx, "TIDEGLASS REACH", x + 22, y + 23, 16, AMBER, 800, w - 34);
  line(ctx, location + "  ·  " + state.discovered.size + "/" + LANDMARKS.length + " places", x + 22, y + 39, 11, MUTED, 620, w - 34);
  const slot = (w - 36) / 2;
  line(ctx, "HEALTH " + Math.ceil(hero.hp), x + 13, y + 56, 10, INK, 750, slot);
  line(ctx, "STAMINA " + Math.ceil(hero.stamina), x + 23 + slot, y + 56, 10, INK, 750, slot);
  meter(ctx, x + 13, y + 61, slot, hero.hp / hero.maxHp, "#a1d99c");
  meter(ctx, x + 23 + slot, y + 61, slot, hero.stamina / 100, "#80d5df");
  line(ctx, "◆ " + state.collected + "/24 shards", x + 13, y + 81, 12, "#bce5eb", 700, slot);
  line(ctx, "● " + hero.coins + " coins", x + 23 + slot, y + 81, 12, AMBER, 700, slot);
}

function compass(ctx, cx, cy, angle) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-8, -6);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-8, 6);
  ctx.closePath();
  ctx.fillStyle = AMBER;
  ctx.fill();
  ctx.restore();
}

function objectiveCard(ctx, state, viewState, relay, layout) {
  const { margin: x, cardWidth: w } = layout;
  const y = x + 101;
  const copy = objectiveCopy(state, viewState, relay);
  if (!copy) {
    box(ctx, x, y, w, 82, 12, "rgba(12,32,38,.94)", AMBER);
    line(ctx, "The lighthouse burns again!", x + 14, y + 28, 18, AMBER, 800, w - 28);
    line(ctx, "Free-roam the Reach · M opens the map", x + 14, y + 54, 13, INK, 600, w - 28);
    return;
  }
  const distance = routeReading(state.player, viewState.objective);
  const bodyRows = wrap(ctx, copy.detail, w - 28, 12);
  const hintRows = wrap(ctx, copy.hint, w - 28, 12);
  const height = 105 + (bodyRows.length + hintRows.length - 2) * 15;
  box(ctx, x, y, w, height, 12, "rgba(12,32,38,.95)", "rgba(255,219,133,.86)");
  ctx.fillStyle = "#c19d51";
  ctx.fillRect(x + 12, y + 12, 22, 2);
  line(ctx, copy.chapter, x + 42, y + 17, 9, AMBER, 800, w - 55);
  line(ctx, copy.action, x + 13, y + 42, 19, "#fff5d7", 800, w - 26);
  let rowY = y + 60;
  for (const text of bodyRows) {
    line(ctx, text, x + 13, rowY, 12, INK, 650, w - 26);
    rowY += 15;
  }
  for (const text of hintRows) {
    line(ctx, text, x + 13, rowY, 12, MUTED, 550, w - 26);
    rowY += 15;
  }
  if (distance) {
    const navY = y + height - 16;
    box(ctx, x + 13, navY - 13, 28, 22, 6, "#30483f");
    compass(ctx, x + 27, navY - 2, distance.angle);
    const bearing = distance.arrived ? "Here" : distance.direction + "  ·  " + distance.metres + " m";
    line(ctx, bearing + "  /  GOLD PATH", x + 48, navY + 2, 11, AMBER, 800, w - 60);
  }
  // A restrained progress rule, not a competing full-width meter.
  const fraction = Math.min(1, Math.max(0, copy.progress || 0));
  if (fraction) {
    ctx.fillStyle = "#c7a95f";
    ctx.fillRect(x + 12, y + height - 2, (w - 24) * fraction, 2);
  }
}

function controlStrip(ctx, view, layout, viewState, state) {
  const { margin: x } = layout;
  const opening = Boolean(viewState.openingGuide || viewState.onboardingHint) || state.questIndex === 0;
  const w = Math.min(view.w - x * 2, opening ? 390 : 600);
  const y = view.h - 48;
  box(ctx, x, y, w, 36, 10, "rgba(12,32,38,.89)", "rgba(188,221,211,.35)");
  const perspective = viewState.vistaMode === "3d";
  line(ctx, opening ? "WASD / arrows Walk  •  Hold mouse Move" : "WASD Move   •   E Interact   •   M Map   •   Q Journal   •   Space Attack", x + 12, y + 15, 12, INK, 800, w - 24);
  line(ctx, perspective ? (opening ? "V Chart view  •  , . Orbit  •  E Talk  •  M Map" : "V Chart view  •  , . Orbit  •  Z Dodge  •  X Pulse  •  T Travel  •  B Cargo") : (opening ? "V Vista view  •  E Talk  •  Shift Sprint  •  M Map" : "V Vista view  •  Shift Sprint  •  Z Dodge  •  X Pulse  •  T Travel  •  G Event"), x + 12, y + 29, 10, MUTED, 650, w - 24);
}

function messageBanner(ctx, view, state, layout, now) {
  if (!state.message || now >= state.messageUntil + 6000) return;
  const narrow = view.w < 800;
  const available = narrow ? view.w - layout.margin * 2 : view.w - 250;
  const width = Math.min(680, available);
  const lines = wrap(ctx, state.message, width - 30, 14, 650, 2);
  const height = 21 + 18 * lines.length;
  const x = (view.w - width) / 2;
  const y = view.h - (narrow ? 137 : 64) - height;
  box(ctx, x, y, width, height, 10, "rgba(18,30,31,.92)", "rgba(239,211,147,.62)");
  lines.forEach((text, i) => line(ctx, text, x + width / 2, y + 20 + i * 18, 14, "#fff3d6", 650, width - 28, "center"));
}

export function drawJourneyHud(ctx, view, state, viewState, relay, now) {
  const layout = guidanceLayout(view);
  ctx.save();
  statusCard(ctx, state, layout);
  objectiveCard(ctx, state, viewState, relay, layout);
  controlStrip(ctx, view, layout, viewState, state);
  messageBanner(ctx, view, state, layout, now);
  ctx.restore();
  return layout;
}
