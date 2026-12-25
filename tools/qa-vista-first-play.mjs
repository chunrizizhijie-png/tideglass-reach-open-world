// Genuine Chrome perspective-view first-play test. No application state hooks,
// synthetic game events, altered screenshots or imported game assets.
// CHROME=/path/to/chrome node tools/qa-vista-first-play.mjs --repo . --out /tmp/vista-qa
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const opt = (name, fallback) => process.argv.includes(name) ? process.argv[process.argv.indexOf(name)+1] : fallback;
const repo = path.resolve(opt("--repo", path.join(import.meta.dirname, "..")));
const echoOnly=process.argv.includes("--echo-only");
const out = path.resolve(opt("--out", "/tmp/tideglass-vista-qa"));
const chrome = process.env.CHROME;
assert(chrome,"CHROME must point to an actual Chrome/Chromium executable");
await fs.mkdir(out,{recursive:true});
const url = pathToFileURL(path.join(repo,"game","index.html")).href;
const game = name => import(pathToFileURL(path.join(repo,"game","src",name)));
const [{WORLD,LANDMARKS,SHARDS,NPCS,inWater},{makePerspective,wrapYaw},{guidancePath,routeReading}] =
  await Promise.all([game("world.js"),game("perspective-camera.js"),game("quest-guidance.js")]);
const shard = SHARDS.find(s=>s.id===21);
const village = LANDMARKS.find(l=>l.id==="village");
const tobin = NPCS.find(p=>p.name==="Old Tobin");
assert(shard && village && tobin);
const viewport = {w:1280,h:800};
const gap = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const diff=(a,b)=>({x:b.x-a.x,y:b.y-a.y});
const dotNormalized=(delta, x,y)=>(delta.x*x+delta.y*y)/(Math.hypot(delta.x,delta.y)||1);
const browser=await chromium.launch({executablePath:chrome,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--mute-audio"]});
const context=await browser.newContext({viewport:{width:viewport.w,height:viewport.h},deviceScaleFactor:1});
await context.route(/^https?:\/\//,route=>route.abort());
const errors=[],network=[],report=[];
await context.addInitScript(()=>{
  const fill=CanvasRenderingContext2D.prototype.fillText;
  const latest=new Map();
  window.__vistaQaText=()=>[...latest.entries()].filter(([,at])=>performance.now()-at<1100).map(([text])=>text);
  CanvasRenderingContext2D.prototype.fillText=function(text,...args){
    latest.set(String(text),performance.now());
    if(latest.size>650) for(const [key,at] of latest) if(performance.now()-at>2000)latest.delete(key);
    return fill.call(this,text,...args);
  };
});
const page=await context.newPage();
page.on("pageerror",error=>errors.push(String(error)));
page.on("console",msg=>{if(msg.type()==="error")errors.push(msg.text());});
page.on("request",req=>{if(!/^(file:|data:|blob:)/.test(req.url()))network.push(req.url());});
page.on("websocket",ws=>network.push(ws.url()));
const CHECKPOINT="tideglass-reach:waybill:v1";
const text=()=>page.evaluate(()=>[...window.__vistaQaText(),document.body.innerText].filter(Boolean));
async function mode(wanted){
  await page.waitForFunction(m=>document.querySelector("#game")?.dataset.view===m,wanted,{timeout:6000});
}
async function screenshot(name,quality=82){
  const filename=path.join(out,name+".jpg");
  await page.screenshot({path:filename,type:"jpeg",quality});
  report.push({screenshot:filename,bytes:(await fs.stat(filename)).size});
}
async function snapshot(){
  await page.keyboard.press("t");
  await page.keyboard.press("k");
  const raw=await page.evaluate(key=>localStorage.getItem(key),CHECKPOINT);
  assert(raw,"Actual T/K save failed");
  await page.keyboard.press("t");
  return JSON.parse(raw);
}
async function hold(keys,ms){
  for(const key of keys)await page.keyboard.down(key);
  try{await page.waitForTimeout(ms);}
  finally{for(const key of [...keys].reverse())await page.keyboard.up(key);}
}
async function mouseHold(p,ms){
  await page.mouse.move(p.x,p.y);
  await page.mouse.down();
  try{await page.waitForTimeout(ms);}
  finally{await page.mouse.up();}
}
function dryRoute(points){
  assert(points.length>=2);
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=Math.max(1,Math.ceil(gap(a,b)/15));
    for(let j=0;j<=n;j++)assert(!inWater(a.x+(b.x-a.x)*j/n,a.y+(b.y-a.y)*j/n),"Guide sends the player through water");
  }
}
function hudDirection(rows,p,target){
  const r=routeReading(p,target);
  const rx=new RegExp(r.direction+"[\\s·]+"+r.metres+"\\s*m\\s*/\\s*GOLD PATH","i");
  assert(rows.some(t=>rx.test(t)),"Displayed navigation disagrees with geometry: "+rx);
}
function objective(s){
  if(s.quest===0)return s.taken.length===0?shard:village;
  if(s.quest===1)return SHARDS.filter(x=>!s.taken.includes(x.id)).sort((a,b)=>gap(s.p,a)-gap(s.p,b))[0];
  return village;
}
function heading(p,target){return Math.atan2(target.y-p.y,target.x-p.x);}
function cameraGoal(state){
  const target=objective(state);
  const route=guidancePath(state.p,target);
  return route.find((p,i)=>i>0 && gap(state.p,p)>70) || target;
}
let yaw;
function stepKeys(p,destination,baseYaw){
  const dx=destination.x-p.x,dy=destination.y-p.y;
  const angle=wrapYaw(Math.atan2(dy,dx)-baseYaw);
  const oct=Math.round(angle/(Math.PI/4));
  const keyOptions=[["w"],["w","d"],["d"],["s","d"],["s"],["s","a"],["a"],["w","a"]];
  const index=(oct+8)%8;
  return {keys:keyOptions[index],angle:index*Math.PI/4};
}
async function walkTo(destination,radius,maxSteps=22){
  let s=await snapshot();
  for(let i=0;i<maxSteps && gap(s.p,destination)>radius;i++){
    const goal=cameraGoal(s);
    // Camera auto-follows its active goal. Estimate its bearing from the
    // observed last movement and nudge toward the actual goal when far away.
    if(yaw==null)yaw=heading(s.p,goal);
    if(gap(s.p,goal)>100)yaw=wrapYaw(yaw+wrapYaw(heading(s.p,goal)-yaw)*0.65);
    const {keys,angle}=stepKeys(s.p,destination,yaw);
    const before=s;
    const travel=Math.max(12,gap(s.p,destination)-radius*0.48);
    await hold(keys,Math.max(110,Math.min(1200,travel/0.2125*0.85)));
    s=await snapshot();
    const delta=diff(before.p,s.p);
    if(Math.hypot(delta.x,delta.y)>4){
      yaw=wrapYaw(Math.atan2(delta.y,delta.x)-angle);
    }
  }
  assert(gap(s.p,destination)<=radius,"Could not walk to "+JSON.stringify(destination)+" in 3D; stopped "+JSON.stringify(s.p));
  return s;
}
async function openLive(){
  await page.goto(url,{waitUntil:"load"});
  await mode("3d");
  await page.waitForFunction(()=>window.__vistaQaText().some(t=>/Tideglass Reach/i.test(t)),null,{timeout:15000});
  await page.waitForTimeout(350);
}
try{
  await openLive();
  const start=await snapshot();
  await page.waitForTimeout(1250);
  const intro=await text();
  assert.equal(start.quest,0);
  assert.deepEqual(start.taken,[]);
  assert(!inWater(start.p.x,start.p.y),"Spawn is not on dry land");
  assert(intro.some(t=>/Find your first shard/i.test(t)),"Missing live starter objective");
  assert(intro.some(t=>/WASD|walk|move/i.test(t)),"Missing movement controls");
  hudDirection(intro,start.p,shard);
  dryRoute(guidancePath(start.p,shard));
  report.push({start:start.p,intro});
  await screenshot("01-live-3d");
  // Switch both ways with real keypresses; the world must not reset or move.
  await page.keyboard.press("v");await mode("2d");
  await page.waitForTimeout(220);
  const legacy=await snapshot();
  assert(gap(legacy.p,start.p)<1);
  assert.equal(legacy.quest,start.quest);
  assert.deepEqual(legacy.taken,start.taken);
  await screenshot("02-live-2d-toggle");
  await page.keyboard.press("v");await mode("3d");
  await page.waitForTimeout(220);
  const back=await snapshot();
  assert(gap(back.p,start.p)<1,"View toggle moved the player");
  report.push({viewToggle:"3d > 2d > 3d",positionPreserved:true});
  const t0=Date.now();
  const cam0=makePerspective(start.p,shard,viewport);
  await hold(["w"],260);
  const afterW=await snapshot();
  const forward=diff(start.p,afterW.p);
  assert(gap(start.p,afterW.p)>12,"W did not move");
  assert(dotNormalized(forward,cam0.forwardX,cam0.forwardY)>0.9,"W must move along the visible camera forward direction");
  // Strafe before the shard is collected, as a fresh player can actually do.
  const cam1=makePerspective(afterW.p,shard,viewport);
  await hold(["d"],170);
  const afterD=await snapshot();
  const lateral=diff(afterW.p,afterD.p);
  assert(gap(afterD.p,afterW.p)>8,"D did not strafe");
  assert(dotNormalized(lateral,cam1.rightX,cam1.rightY)>0.78,"D must move right relative to the camera");
  report.push({cameraRelativeW:{from:start.p,to:afterW.p,alignment:dotNormalized(forward,cam0.forwardX,cam0.forwardY)},cameraRelativeD:{from:afterW.p,to:afterD.p,alignment:dotNormalized(lateral,cam1.rightX,cam1.rightY)}});
  assert(!afterD.taken.includes(shard.id),"Initial probes unexpectedly consumed the mouse target");
  await page.waitForTimeout(700);
  // Aim at the shard's real ground position projected onto the visible screen.
  let current=afterD;
  let movedTowardShard=false;
  for(let i=0;i<5 && !current.taken.includes(shard.id);i++){
    const cam=makePerspective(current.p,shard,viewport);
    const point=cam.project(shard.x,shard.y,0);
    assert(point && point.x>0 && point.x<viewport.w && point.y>cam.horizon && point.y<viewport.h,"Starter objective is not visible/projectable");
    const worldPoint=cam.unprojectGround(point.x,point.y);
    assert(gap(worldPoint,shard)<0.001,"Projection-to-ground round trip failed");
    const prev=current;
    await mouseHold(point,Math.min(850,Math.max(200,gap(current.p,shard)/0.2125*0.73)));
    current=await snapshot();
    if(gap(current.p,shard) < gap(prev.p,shard)-7)movedTowardShard=true;
    if(i===0)report.push({mouseGround:{screen:point,world:worldPoint,from:prev.p,to:current.p}});
  }
  assert(movedTowardShard,"Actual held mouse on visible ground did not approach the shard");
  assert(current.taken.includes(shard.id),"Player did not collect the original shard with 3D inputs");
  assert.equal(current.quest,0,"Starter item must not fake first quest completion");
  const pickupSeconds=(Date.now()-t0)/1000;
  assert(pickupSeconds<30,"First objective exceeds 30 seconds");
  await page.waitForTimeout(1500);
  const afterPickup=await text();
  assert(afterPickup.some(t=>/Reach Lanternwick Village/i.test(t)),"Main quest did not appear");
  assert(!afterPickup.some(t=>/Find your first shard/i.test(t)),"Completed tutorial still displayed");
  hudDirection(afterPickup,current.p,village);
  const route=guidancePath(current.p,village);
  dryRoute(route);
  report.push({collectedSeconds:pickupSeconds,shard:shard.id,postPickup:current.p,roadRoute:route,afterPickup});
  await screenshot("03-live-3d-shard");
  if(echoOnly){
    const {ECHO_LANTERN,ECHO_WAYPOINTS,ECHO_START_RADIUS,ECHO_REWARD}=await game("tideglass-echo.js");
    const stage=s=>s.parts["tideglass-echo"].stage;
    assert.equal(stage(current),0,"Echo cannot begin before the player invokes it");
    assert(gap(current.p,ECHO_LANTERN)<=ECHO_START_RADIUS,"Actual pickup must leave the courier close enough to invoke H");
    await page.keyboard.press("h");await page.waitForTimeout(300);
    const activated=await snapshot();
    assert.equal(stage(activated),1);
    assert.equal(activated.p.coins,current.p.coins,"Activation must not claim a reward");
    const activationText=await text();
    assert(activationText.some(t=>/Tideglass Echo revealed|violet rings/i.test(t)),"H did not display real activation");
    await screenshot("04-live-echo-active");
    report.push({echoActivation:activated.p,echoStage:stage(activated),activationText});
    yaw=heading(activated.p,cameraGoal(activated));
    let latest=activated;
    for(let i=0;i<ECHO_WAYPOINTS.length;i++){
      latest=await walkTo(ECHO_WAYPOINTS[i],38);
      assert.equal(stage(latest),i+2,"Walking through the actual ring did not advance exactly one Echo stage");
      report.push({echoRing:i+1,stage:stage(latest),position:latest.p});
      await page.waitForTimeout(250);
      await screenshot("echo-ring-"+(i+1));
    }
    assert.equal(latest.quest,0,"Optional Echo must not prematurely complete the story");
    assert.equal(latest.p.coins,activated.p.coins+ECHO_REWARD,"Echo must award exactly 18 coins");
    await page.keyboard.press("h");
    const afterRepeat=await snapshot();
    assert.equal(afterRepeat.p.coins,latest.p.coins,"Re-invoking completed Echo duplicated the reward");
    await openLive();
    await page.keyboard.press("t");await page.keyboard.press("l");await page.keyboard.press("t");
    const restored=await snapshot();
    assert.equal(stage(restored),4,"Completed Echo rejected a genuine saved v1 checkpoint");
    assert.equal(restored.p.coins,latest.p.coins);
    report.push({echoComplete:stage(restored),coins:restored.p.coins,oneTimeReward:ECHO_REWARD,saveRestored:true});
  }else{
  // Sky rays do not correspond to ground points; a sky click must not walk.
  const beforeSky=await snapshot();
  await mouseHold({x:640,y:75},300);
  const afterSky=await snapshot();
  assert(gap(beforeSky.p,afterSky.p)<1,"Sky click incorrectly moved the player");
  // Map modal must block perspective movement, as before.
  await page.keyboard.press("m");await page.waitForTimeout(160);
  await hold(["w"],250);await page.keyboard.press("m");
  const afterMap=await snapshot();
  assert(gap(afterSky.p,afterMap.p)<1,"A map modal leaked movement input");
  yaw=heading(afterMap.p,cameraGoal(afterMap));
  for(const p of route.slice(1,-1))await walkTo(p,57);
  const arrived=await walkTo(village,135);
  assert(arrived.quest>=1 && arrived.p.coins>=10,"Main village story did not complete after real 3D travel");
  await walkTo(tobin,24);
  await page.keyboard.press("e");await page.waitForTimeout(220);
  const villageText=await text();
  assert(villageText.some(t=>/Old Tobin:\s*|shards fell all over the vale/i.test(t)),"Normal E dialogue not rendered at Lanternwick");
  report.push({village:arrived.p,quest:arrived.quest,coins:arrived.p.coins,villageText});
  await screenshot("04-live-3d-village");
  // Fresh view: rotate with the user-facing key and prove subsequent W
  // travels in a genuinely altered forward direction, not world north.
  await openLive();
  const fresh=await snapshot();
  await hold(["."],650);
  const rotated=await snapshot();
  assert(gap(fresh.p,rotated.p)<1,"Camera orbit incorrectly moved the courier");
  await hold(["w"],270);
  const afterOrbitMove=await snapshot();
  const motion=diff(rotated.p,afterOrbitMove.p);
  const beforeCam=makePerspective(fresh.p,shard,viewport);
  assert(gap(rotated.p,afterOrbitMove.p)>10);
  assert(dotNormalized(motion,beforeCam.forwardX,beforeCam.forwardY)<0.90,"Orbit key did not genuinely rotate camera-relative input");
  report.push({orbitForwardCosine:dotNormalized(motion,beforeCam.forwardX,beforeCam.forwardY),orbitMotion:motion});
  await screenshot("05-live-orbit");
  }
  assert.equal(network.length,0,network.join(", "));
  assert.equal(errors.length,0,errors.join("\n"));
  report.push({pass:true,browser:browser.version(),network,errors});
  console.log(JSON.stringify(report,null,2));
}catch(error){
  report.push({pass:false,error:String(error),network,errors,latestText:await text().catch(()=>[])});
  await screenshot("failure").catch(()=>{});
  console.error(JSON.stringify(report,null,2));
  throw error;
}finally{
  await fs.writeFile(path.join(out,"vista-first-play-report.json"),JSON.stringify(report,null,2));
  await browser.close();
}
