// Artwork for chance encounters: crates, the courier cart and starfall.
import { WORLD } from "./world.js";
import { INCIDENTS, encounterSite, eventTargets, incidentProgress, bitCount } from "./encounters.js";

const PINE_INK = "#18383c";
const MOSS = "#a7efd0";
const SHELL = "#fff3d5";

function roundedPanel(ctx, x, y, width, height, radius, fill, edge) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

function write(ctx, wording, x, y, size, fill = SHELL, weight = 650, align = "left", width = 1000) {
  ctx.fillStyle = fill;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.font = weight + " " + size + "px system-ui, sans-serif";
  ctx.fillText(wording, x, y, width);
}

function traceLine(ctx, points, colour, width = 1.5) {
  ctx.beginPath();
  points.forEach(([px, py], index) => {
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.stroke();
}

function filledShape(ctx, points, colour) {
  ctx.beginPath();
  points.forEach(([px, py], index) => {
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}

function dashedRing(ctx, radius, now) {
  ctx.save();
  ctx.setLineDash([6, 5]);
  ctx.lineDashOffset = -now / 130;
  ctx.strokeStyle = "rgba(170,239,188,.9)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 1, radius, radius, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function bobbingPin(ctx, colour, now) {
  const pinY = -51 + Math.sin(now / 370) * 3;
  filledShape(ctx, [[0, pinY + 12], [-9, pinY], [0, pinY - 13], [9, pinY]], PINE_INK);
  filledShape(ctx, [[0, pinY + 7], [-5, pinY], [0, pinY - 8], [5, pinY]], colour);
}

function paintOpenCrate(ctx, now) {
  dashedRing(ctx, 29, now);
  filledShape(ctx, [[-16, 0], [-16, -20], [9, -25], [20, -15], [20, 0]], "#a17049");
  filledShape(ctx, [[-16, -20], [-5, -29], [20, -24], [9, -15]], "#e0b67d");
  traceLine(ctx, [[-14, -2], [17, -2], [17, -16]], "#674b38", 2);
  traceLine(ctx, [[-12, -17], [18, -4]], "#634b36", 3);
  traceLine(ctx, [[16, -17], [-12, -4]], "#634b36", 3);
  ctx.strokeStyle = "#d6e7bf";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, -10, 12, 5, 0, 0.2, 6.2);
  ctx.stroke();
  bobbingPin(ctx, MOSS, now);
}

function paintCrate(ctx, stillOpen, now) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 3, 25, 7, 0, 0, 7);
  ctx.fillStyle = "rgba(25,58,58,.32)";
  ctx.fill();
  if (stillOpen) {
    paintOpenCrate(ctx, now);
  } else {
    roundedPanel(ctx, -16, -10, 33, 11, 3, "#758b75", "#386359");
    traceLine(ctx, [[-4, -4], [0, 0], [8, -9]], MOSS, 2);
  }
  ctx.restore();
}

function paintWheel(ctx, centreX, active) {
  ctx.beginPath();
  ctx.arc(centreX, 2, 12, 0, 7);
  ctx.fillStyle = "#563f33";
  ctx.fill();
  ctx.strokeStyle = "#b18e69";
  ctx.stroke();
  for (let spoke = 0; spoke < 4; spoke += 1) {
    const spokeAngle = spoke * Math.PI / 2 + active.progress / 130;
    const tipX = centreX + 10 * Math.cos(spokeAngle);
    const tipY = 2 + 10 * Math.sin(spokeAngle);
    traceLine(ctx, [[centreX, 2], [tipX, tipY]], "#b69b70", 1.5);
  }
}

function paintCart(ctx, active, now) {
  ctx.save();
  dashedRing(ctx, 118, now);
  ctx.fillStyle = "rgba(20,44,39,.29)";
  ctx.beginPath();
  ctx.ellipse(0, 8, 47, 12, 0, 0, 7);
  ctx.fill();
  for (const wheelX of [-28, 27]) paintWheel(ctx, wheelX, active);
  roundedPanel(ctx, -41, -25, 86, 23, 4, "#ad754b", "#664c38");
  for (const parcelX of [-34, -6, 22]) {
    roundedPanel(ctx, parcelX, -38, 23, 17, 3, "#c2ac78", "#886446");
  }
  filledShape(ctx, [[-26, -34], [-20, -62], [15, -62], [26, -35]], "#355b56");
  traceLine(ctx, [[-26, -35], [25, -35]], "#f0ca87", 3);
  ctx.fillStyle = "#eed4aa";
  ctx.beginPath();
  ctx.arc(-49, -28, 7, 0, 7);
  ctx.fill();
  roundedPanel(ctx, -55, -20, 14, 20, 5, "#5f9d86", "#305048");
  traceLine(ctx, [[-47, -1], [-51, 8]], "#4a4541", 4);
  traceLine(ctx, [[-43, -1], [-40, 8]], "#4a4541", 4);
  bobbingPin(ctx, "#ffd5a6", now);
  ctx.restore();
}

function paintStarfall(ctx, active, now) {
  ctx.save();
  const halo = ctx.createRadialGradient(0, 0, 3, 0, 0, 69);
  halo.addColorStop(0, "rgba(229,255,184,.65)");
  halo.addColorStop(0.55, "rgba(166,238,189,.24)");
  halo.addColorStop(1, "rgba(161,224,193,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 69, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#807c60";
  ctx.beginPath();
  ctx.ellipse(0, 2, 24, 11, 0.15, 0, 7);
  ctx.fill();
  filledShape(ctx, [[-16, 2], [-13, -17], [-3, -28], [9, -19], [17, -4], [6, 6]], "#a6d8a2");
  filledShape(ctx, [[-3, -28], [6, -14], [6, 6], [17, -4], [9, -19]], "#547f75");
  traceLine(ctx, [[-3, -28], [-9, -9], [-4, 1]], "#edf3c0", 2);
  for (let spark = 0; spark < 5; spark += 1) {
    const drift = (spark / 5 + now / 1800) % 1;
    const orbit = spark * 2.4 + now / 1000;
    const sparkX = Math.cos(orbit) * (21 + 27 * drift);
    const sparkY = Math.sin(orbit) * (15 + 18 * drift) - 20 * drift;
    ctx.globalAlpha = 1 - drift;
    ctx.fillStyle = "#d8f8c6";
    ctx.beginPath();
    ctx.arc(sparkX, sparkY, 2, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  dashedRing(ctx, 32, now);
  bobbingPin(ctx, MOSS, now);
  ctx.restore();
}

function targetPrompt(site, active) {
  if (site.kind === "salvage") return "G  Recover crate";
  if (site.kind === "escort") return active.started ? "Keep close" : "G  Escort courier";
  return active.started ? "Read the afterglow" : "G  Read starfall";
}

export function drawEncounterWorld(ctx, camera, view, state, now) {
  const active = state.encounters?.active;
  const site = encounterSite(active);
  if (!site) return;
  const targets = eventTargets(active);
  ctx.save();
  for (const target of targets) {
    const screenX = target.x - camera.x;
    const screenY = target.y - camera.y;
    if (screenX < -140 || screenX > view.w + 140) continue;
    if (screenY < -90 || screenY > view.h + 120) continue;
    ctx.save();
    ctx.translate(screenX, screenY);
    if (site.kind === "salvage") paintCrate(ctx, target.open, now);
    if (site.kind === "escort") paintCart(ctx, active, now);
    if (site.kind === "survey") paintStarfall(ctx, active, now);
    const heroGap = Math.hypot(state.player.x - target.x, state.player.y - target.y);
    const canInteract = target.open && heroGap <= 64
      && !state.player.inVehicle && !state.player.inBoat;
    if (canInteract) {
      const prompt = targetPrompt(site, active);
      ctx.font = "700 12px system-ui";
      const promptWidth = ctx.measureText(prompt).width + 16;
      roundedPanel(ctx, -promptWidth / 2, -92, promptWidth, 23, 6, PINE_INK, MOSS);
      write(ctx, prompt, 0, -76, 12, SHELL, 760, "center");
    }
    ctx.restore();
  }
  ctx.restore();
}

export function markEncounterMap(ctx, x, y, width, height, state) {
  const active = state.encounters?.active;
  const site = encounterSite(active);
  if (!site) return;
  const point = eventTargets(active).find((target) => target.open) ?? site;
  const markerX = x + point.x / WORLD.w * width;
  const markerY = y + point.y / WORLD.h * height;
  ctx.save();
  ctx.strokeStyle = PINE_INK;
  ctx.lineWidth = 2;
  ctx.fillStyle = MOSS;
  ctx.beginPath();
  ctx.moveTo(markerX, markerY - 6);
  ctx.lineTo(markerX + 6, markerY);
  ctx.lineTo(markerX, markerY + 6);
  ctx.lineTo(markerX - 6, markerY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function hudPlacement(view) {
  const wide = view.w >= 940;
  const width = wide ? 304 : Math.min(320, view.w - 24);
  return {
    width,
    x: view.w - width - 18,
    y: wide ? 266 : Math.max(20, view.h - 267),
  };
}

function holdSuffix(state) {
  if (state.combat?.danger) return "  ·  SAFE HOLD";
  if (state.player.inVehicle || state.player.inBoat) return "  ·  ON FOOT TO RESUME";
  return "";
}

function hudInstruction(site, active) {
  if (site.kind === "salvage") return "G near crates: " + bitCount(active.mask) + " / 3";
  if (site.kind === "escort") {
    return active.started ? "Stay inside cart's ring" : "G beside courier to start";
  }
  return active.started ? "Remain in the small ring" : "G inside the small ring";
}

function paintActiveHud(ctx, view, state, log, active, site) {
  const { width, x, y } = hudPlacement(view);
  const kind = INCIDENTS[site.kind];
  const fraction = incidentProgress(active);
  roundedPanel(ctx, x, y, width, 137, 12, "rgba(17,45,46,.91)", kind.color);
  const countdown = "CHANCE ENCOUNTER  /  " + Math.ceil(active.left / 1000) + "s" + holdSuffix(state);
  write(ctx, countdown, x + 12, y + 20, 11, MOSS, 850, "left", width - 24);
  write(ctx, kind.title, x + 12, y + 41, 18, SHELL, 800, "left", width - 24);
  const remaining = eventTargets(active)
    .filter((target) => target.open)
    .sort((first, second) => {
      const firstGap = Math.hypot(first.x - state.player.x, first.y - state.player.y);
      const secondGap = Math.hypot(second.x - state.player.x, second.y - state.player.y);
      return firstGap - secondGap;
    });
  const metres = Math.round(Math.hypot(remaining[0].x - state.player.x, remaining[0].y - state.player.y) / 10);
  write(ctx, hudInstruction(site, active), x + 12, y + 63, 13, SHELL, 690, "left", width - 24);
  roundedPanel(ctx, x + 12, y + 75, width - 24, 9, 4, "#365858");
  if (fraction > 0) {
    roundedPanel(ctx, x + 12, y + 75, (width - 24) * fraction, 9, 4, kind.color);
  }
  write(ctx, site.place + "  " + metres + "m  /  +" + kind.reward + " coins", x + 12, y + 101, 12, "#afcfc0", 650, "left", width - 24);
  if (log.noticeMs > 0 && log.notice) {
    write(ctx, log.notice, x + 12, y + 123, 11, MOSS, 650, "left", width - 24);
  }
}

export function drawEncounterHud(ctx, view, state) {
  const log = state.encounters;
  const active = log.active;
  const site = encounterSite(active);
  if (!site && (!log.notice || log.noticeMs <= 0)) return;
  ctx.save();
  if (active && site) {
    paintActiveHud(ctx, view, state, log, active, site);
  } else {
    const { width, x, y } = hudPlacement(view);
    roundedPanel(ctx, x, y, width, 45, 10, "rgba(17,45,46,.9)", MOSS);
    write(ctx, log.notice, x + 12, y + 27, 13, SHELL, 730, "left", width - 24);
  }
  ctx.restore();
}
