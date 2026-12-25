// Optional developer QA, not shipped as a game dependency.
// Run with Node 22+ and separately installed Playwright + real Chrome:
// CHROME=/path/to/chrome-headless-shell node tools/qa-first-play.mjs --repo . --out /tmp/tideglass-qa
// --baseline audits the prior release, which has no starter-shard objective.
// --legacy-view forces the retained 2D view when auditing a perspective build.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const args = process.argv.slice(2);
const opt = (name, fallback) => args.includes(name) ? args[args.indexOf(name)+1] : fallback;
const repo = path.resolve(opt("--repo", path.join(import.meta.dirname, "..")));
const out = path.resolve(opt("--out", path.join("/tmp", "tideglass-first-play")));
const baseline = args.includes("--baseline");
const legacyView = args.includes("--legacy-view");
const browserPath = process.env.CHROME;
assert(browserPath, "Set CHROME to the real Chrome/Chromium executable");
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: browserPath, headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--mute-audio"],
});
const checkpointKey = "tideglass-reach:waybill:v1";
const url = pathToFileURL(path.join(repo, "game", "index.html")).href;
const world = await import(pathToFileURL(path.join(repo, "game", "src", "world.js")));
const guidance = baseline ? null : await import(pathToFileURL(path.join(repo, "game", "src", "quest-guidance.js")));
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const errors = [], network = [];
// Collect actual canvas text without changing the values or draw call.
await context.addInitScript(() => {
  const native = CanvasRenderingContext2D.prototype.fillText;
  const last = new Map();
  window.__firstPlayQaText = () => [...last.entries()]
    .filter(([, at]) => performance.now() - at < 1200)
    .map(([text]) => text);
  CanvasRenderingContext2D.prototype.fillText = function(text, ...args) {
    last.set(String(text), performance.now());
    if (last.size > 600) for (const [t, at] of last) {
      if (performance.now() - at > 2000) last.delete(t);
    }
    return native.call(this, text, ...args);
  };
});
const page = await context.newPage();
page.on("pageerror", error => errors.push(String(error)));
page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
page.on("request", req => { if (!/^(file:|data:|blob:)/.test(req.url())) network.push(req.url()); });
page.on("websocket", ws => network.push(ws.url()));
await context.route(/^https?:\/\//, route => route.abort());

const log = [];
async function textNow() {
  return await page.evaluate(() => [...window.__firstPlayQaText(), document.body.innerText].filter(Boolean));
}
async function screenshot(name) {
  const file = path.join(out, name + ".jpg");
  await page.screenshot({ path: file, type: "jpeg", quality: 83 });
  log.push({ screenshot: file, bytes: (await fs.stat(file)).size });
}
async function snapshot() {
  // All saved state comes from normal player input, not private game hooks.
  await page.keyboard.press("t");
  await page.keyboard.press("k");
  const raw = await page.evaluate(k => localStorage.getItem(k), checkpointKey);
  assert(raw, "Route book K must produce a browser save");
  await page.keyboard.press("t");
  return JSON.parse(raw);
}
async function hold(keys, ms) {
  for (const key of keys) await page.keyboard.down(key);
  try { await page.waitForTimeout(ms); }
  finally { for (const key of [...keys].reverse()) await page.keyboard.up(key); }
}
const gap = (p,q) => Math.hypot(p.x-q.x,p.y-q.y);
function assertDryPath(points, description) {
  assert(points.length >= 2, description + " absent");
  for (let i=1; i<points.length; i++) {
    const a=points[i-1], b=points[i], steps=Math.max(1, Math.ceil(gap(a,b)/15));
    for (let j=0; j<=steps; j++) {
      assert(!world.inWater(a.x+(b.x-a.x)*j/steps, a.y+(b.y-a.y)*j/steps),
        description + " intersects water");
    }
  }
}
function assertDirectionText(actual, player, target) {
  const read=guidance.routeReading(player,target);
  const pattern = new RegExp(read.direction + "[\\s·]+" + read.metres + "\\s*m\\s*/\\s*GOLD PATH", "i");
  assert(actual.some(t => pattern.test(t)), "HUD bearing or metres must match the actual active target: " + pattern);
}
async function walkTo(destination, radius, maxSteps = 16) {
  let s = await snapshot();
  for (let i=0; i<maxSteps && gap(s.p,destination)>radius; i++) {
    const dx = destination.x-s.p.x, dy = destination.y-s.p.y;
    const keys = [];
    if (Math.abs(dx) > radius*0.48) keys.push(dx > 0 ? "d" : "a");
    if (Math.abs(dy) > radius*0.48) keys.push(dy > 0 ? "s" : "w");
    const speed = keys.length === 2 ? 0.15 : 0.2125; // approximate unit/ms
    const axis = Math.min(...[Math.abs(dx), Math.abs(dy)].filter(v => v > radius*0.48));
    await hold(keys, Math.max(100, Math.min(2200, axis/speed*0.88)));
    s = await snapshot();
  }
  assert(gap(s.p,destination)<=radius,
    `Could not walk within ${radius} of ${destination.x},${destination.y}; got ${s.p.x},${s.p.y}`);
  return s;
}
try {
  await page.goto(legacyView ? url + "?view=2d" : url, { waitUntil: "load" });
  await page.waitForFunction(() => window.__firstPlayQaText().some(t => /Tideglass Reach/i.test(t)));
  await page.waitForTimeout(500);
  // The 2D compatibility harness still works when the default view is 3D.
  if (await page.locator("canvas#game").getAttribute("data-view") === "3d") {
    await page.keyboard.press("v");
    await page.waitForFunction(() => document.querySelector("canvas#game").dataset.view === "2d");
    await page.waitForTimeout(1400);
  }
  assert.equal(await page.locator("canvas#game").count(), 1);
  const opening = await textNow();
  log.push({ initialText: opening });
  assert(opening.some(t => /WASD|arrow keys|move|walk/i.test(t)), "Opening must explain movement");
  assert(opening.some(t => /route|Lanternwick Village|first shard/i.test(t)), "Opening must explain destination");
  if (!baseline) {
    assert(opening.some(t => /find your first shard/i.test(t)), "New live game must show the actual starter objective");
    assert(opening.some(t => /walk over the glowing tideglass/i.test(t)), "Starter objective must explain collection");
  }
  await screenshot("01-start-live");
  const start = await snapshot();
  log.push({ initialState: { p:start.p, quest:start.quest, taken:start.taken }});
  assert.equal(start.quest, 0, "New game must start before completing first quest");
  assert.equal(start.taken.length, 0, "New game may not fake collection");
  // First action is a fresh shard in the same harbor, counted by live state.
  const firstShard = world.SHARDS.find(s => s.id === 21);
  assert(firstShard, "Expected original starter shard #21");
  if (guidance) {
    assertDryPath(guidance.guidancePath(start.p, firstShard),"Starter shard route");
    assertDirectionText(opening,start.p,firstShard);
  }
  const t0 = Date.now();
  const afterShard = await walkTo(firstShard, 35);
  const secs = (Date.now()-t0)/1000;
  assert(afterShard.taken.includes(firstShard.id), "Walking to shard must genuinely collect it");
  assert.equal(afterShard.quest, 0, "Starter pickup must not skip the main quest");
  await page.waitForTimeout(1350);
  const nextText = await textNow();
  log.push({ shardCollectedSeconds: secs, postPickupText:nextText,
    p:afterShard.p, quest:afterShard.quest, taken:afterShard.taken });
  if (!baseline) {
    assert(secs < 30, "Starter pickup must fit within the first 30 seconds");
    assert(nextText.some(t => /Reach Lanternwick Village/i.test(t)),
      "After collection, prompt/route must direct toward the main quest");
    assert(!nextText.some(t => /find your first shard/i.test(t)), "Completed opening prompt must disappear");
    const village = world.LANDMARKS.find(l => l.id==="village");
    assertDryPath(guidance.guidancePath(afterShard.p,village),"From starter to Lanternwick");
    assertDirectionText(nextText,afterShard.p,village);
  }
  await screenshot("02-real-shard-picked-up");
  // Mouse walk is exercised from a settled, open-world position.
  await page.mouse.move(1030,430);
  await page.mouse.down();
  await page.waitForTimeout(420);
  await page.mouse.up();
  const afterMouse = await snapshot();
  assert(gap(afterMouse.p,afterShard.p)>10, "Holding mouse must move the courier");
  // While the full map is open, movement input must not drive the courier.
  await page.keyboard.press("m");
  await page.waitForTimeout(180);
  await hold(["d"], 330);
  await page.keyboard.press("m");
  const afterMap = await snapshot();
  assert(gap(afterMap.p,afterMouse.p)<1, "Map modal must suppress movement");
  // Go to Lanternwick and verify the main quest still awards actual progress.
  const village = world.LANDMARKS.find(l => l.id==="village");
  // Where the road-guidance module exists, walk its actual waypoints rather
  // than teleporting or cutting a straight line across the fen.
  if (!baseline) {
    const points = guidance.guidancePath(afterMap.p, village);
    for (const p of points.slice(1,-1)) await walkTo(p, 53);
    log.push({ followedRoute: points });
  }
  const atVillage = await walkTo(village, 125);
  assert(atVillage.quest >= 1, "Main quest did not advance on village arrival");
  assert(atVillage.p.coins >= 10, "Village quest did not award coins");
  const tobin = world.NPCS.find(person => person.name === "Old Tobin");
  await walkTo(tobin, 22);
  await page.keyboard.press("e");
  await page.waitForTimeout(200);
  const villageText = await textNow();
  assert(villageText.some(t => /Old Tobin:\s*|shards fell all over the vale/i.test(t)),
    "E on nearby NPC should render actual interaction");
  await screenshot("03-village-live");
  log.push({ completedFirstQuest: atVillage.quest, coins:atVillage.p.coins, villageText });
  assert.equal(errors.length,0,errors.join("\n"));
  assert.equal(network.length,0,`Unexpected network requests: ${network.join(", ")}`);
  log.push({ pass:true, browser:browser.version(), network, errors });
  console.log(JSON.stringify(log,null,2));
} catch(error) {
  log.push({ pass:false, error:String(error), network,errors, latestText:await textNow().catch(()=>[]) });
  await screenshot("failure").catch(()=>{});
  console.error(JSON.stringify(log,null,2));
  throw error;
} finally {
  await fs.writeFile(path.join(out, "first-play-report.json"), JSON.stringify(log,null,2));
  await browser.close();
}
