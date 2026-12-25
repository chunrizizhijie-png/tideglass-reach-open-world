// Genuine Chrome verification of the Round 3 HUD and first-play loop.
// Run CHROME=/path/to/chrome-headless-shell node tools/qa-r3-hud.mjs
// Captures are optional local QA files; never part of the source commit.
// No fake UI, debug movement, fabricated saves or remote resources.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
const require=createRequire(import.meta.url);
const {chromium}=require("playwright");
const chrome=process.env.CHROME;
assert(chrome,"CHROME points to a real Chrome/Chromium binary");
const entry=pathToFileURL(path.resolve(import.meta.dirname,"../game/index.html")).href;
const out=process.env.QA_CAPTURE_DIR;
if(out)await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:chrome,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--mute-audio"]});
const errors=[],remote=[];
const key="tideglass-reach:waybill:v1";
try{
  for(const [width,height] of [[1280,800],[1920,1080],[640,560]]){
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:"block"});
    await context.route(/^https?:\/\//,route=>route.abort());
    await context.addInitScript(()=>{
      // Observe real text drawing calls without changing canvas output.
      const orig=CanvasRenderingContext2D.prototype.fillText;
      const recent=new Map();
      window.__round3HudText=()=>[...recent].filter(([,at])=>performance.now()-at<1200).map(([text])=>text);
      CanvasRenderingContext2D.prototype.fillText=function(str,...args){
        if(this.canvas.id==="game")recent.set(String(str),performance.now());
        return orig.call(this,str,...args);
      };
    });
    const page=await context.newPage();
    page.on("pageerror",error=>errors.push(error.message));
    page.on("request",request=>{if(!/^(file:|data:|blob:)/.test(request.url()))remote.push(request.url())});
    page.on("websocket",socket=>remote.push(socket.url()));
    const observed=()=>page.evaluate(()=>window.__round3HudText());
    async function waitText(pattern){
      await page.waitForFunction(p=>window.__round3HudText().some(text=>new RegExp(p).test(text)),pattern,{timeout:15000});
    }
    async function capture(shot){
      if(out)await page.screenshot({path:path.join(out,width+"-"+shot+".png")});
    }
    for(const [shot,expected] of [
      ["opening","1 SHARD"],["echo","TIDEGLASS ECHO"],["drive","Drive to Dune Market"],
      ["eastreach","Collect the amber lens"],["warden","Defeat the Stone Warden"],["lighthouse","Relight the lighthouse"]
    ]){
      await page.goto(entry+"?shot="+shot);
      await waitText(width===640&&shot==="drive"?"Dune Market":width===640&&shot==="eastreach"?"Collect the amber":width===640&&shot==="warden"?"Defeat the Stone":expected);
      await capture(shot);
    }
    if(width===1280){
      await page.goto(entry);
      await waitText("Find your first shard");
      let before=await observed();
      assert(before.some(s=>/1 SHARD/.test(s)));
      assert(before.some(s=>/GOLD PATH/.test(s)));
      const start=Date.now();
      await page.keyboard.down("w");
      try{await waitText("FIRST SHARD FOUND");}
      finally{await page.keyboard.up("w");}
      const pickup=(Date.now()-start)/1000;
      assert(pickup<30,"first shard took more than 30s");
      await waitText("Reach Lanternwick Village");
      await waitText("H  Reveal the memory trail");
      await page.keyboard.press("h");
      await waitText("1/3 · The Crossing");
      await waitText("\\+18 COINS");
      await page.keyboard.press("v");
      await page.waitForFunction(()=>document.querySelector("#game").dataset.view==="2d");
      await waitText("1/3 · The Crossing");
      await page.keyboard.press("v");
      await page.waitForFunction(()=>document.querySelector("#game").dataset.view==="3d");
      await page.keyboard.press("t");await page.keyboard.press("k");
      const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
      assert(saved?.taken.includes(21));assert.equal(saved.quest,0);assert.equal(saved.parts["tideglass-echo"].stage,1);
      await page.reload();await waitText("Find your first shard");
      await page.keyboard.press("t");await page.keyboard.press("l");await page.keyboard.press("t");
      await waitText("Reach Lanternwick Village");await waitText("1/3 · The Crossing");
      await capture("restored-live");
      console.log("Verified trusted W pickup in "+pickup.toFixed(2)+"s, H activation, V dual-view, T/K save/reload/T/L restore.");
    }
    await context.close();
    console.log(width+"x"+height+" genuine Chrome pose renders OK");
  }
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
  console.log("Zero page errors and external requests.");
} finally{await browser.close();}
