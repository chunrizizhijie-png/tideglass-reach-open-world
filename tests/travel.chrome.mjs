// Real-Chrome keyboard/fixture smoke. Does not modify shipped screenshots.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { resolve, join, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import { POSTS } from "../game/src/travel-motion.js";
import { LANDMARKS } from "../game/src/world.js";

const exe=process.env.CHROME ?? (process.platform==="win32"?"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe":"google-chrome");
const disk=process.argv.includes("--file");
const root=fileURLToPath(new URL("../game",import.meta.url));
const server=createServer((req,res)=>{
  const p=decodeURIComponent((req.url||"/").split("?")[0]), file=resolve(root,"."+(p==="/"?"/index.html":p));
  if(!file.startsWith(root+sep)||!existsSync(file)){res.writeHead(404);res.end();return;}
  res.setHeader("Content-Type",file.endsWith(".js")?"text/javascript":"text/html");res.end(readFileSync(file));
});
if(!disk) await new Promise(r=>server.listen(0,"127.0.0.1",r));
const base=disk?pathToFileURL(join(root,"index.html")).href:"http://127.0.0.1:"+server.address().port+"/";
const prof=mkdtempSync(join(process.env.TRAVEL_TEST_TMP||tmpdir(),"tideglass-chrome-"));
const chrome=spawn(exe,["--headless=new","--no-first-run","--no-default-browser-check","--disable-background-networking","--disable-sync","--disable-gpu","--window-size=1280,800","--user-data-dir="+prof,"--remote-debugging-port=0","about:blank"],{windowsHide:true,stdio:"ignore"});
let ws; const fails=[],external=new Set(),pending=new Map();let id=0;
function rpc(method,params={}){return new Promise((ok,no)=>{const n=++id;pending.set(n,{ok,no});ws.send(JSON.stringify({id:n,method,params}));});}
async function until(fn,desc,ms=11000){const end=Date.now()+ms;while(Date.now()<end){try{const a=await fn();if(a)return a;}catch{}await sleep(80);}throw Error("Timeout: "+desc);}
try{
  const port=await until(()=>readFileSync(join(prof,"DevToolsActivePort"),"utf8").split(/\r?\n/)[0],"Chrome startup");
  const list=await(await fetch("http://127.0.0.1:"+port+"/json/list")).json();
  ws=new WebSocket(list.find(t=>t.type==="page").webSocketDebuggerUrl);
  await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  ws.onmessage=e=>{const a=JSON.parse(e.data);
    if(a.id){const p=pending.get(a.id);if(p){pending.delete(a.id);a.error?p.no(Error(a.error.message)):p.ok(a.result);}return;}
    if(a.method==="Runtime.exceptionThrown")fails.push(JSON.stringify(a.params.exceptionDetails));
    if(a.method==="Network.requestWillBeSent"){const u=a.params.request.url;if(/^https?:/.test(u)&&(disk||new URL(u).origin!==new URL(base).origin))external.add(u);}
  };
  for(const method of ["Page.enable","Runtime.enable","Network.enable"])await rpc(method);
  async function run(expression){const r=await rpc("Runtime.evaluate",{expression,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;}
  await rpc("Page.addScriptToEvaluateOnNewDocument",{source:`window.recentLabels=[];const orig=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(t,...args){recentLabels.push(String(t));if(recentLabels.length>800)recentLabels.splice(0,80);return orig.call(this,t,...args)};`});
  async function key(k){await run('window.dispatchEvent(new KeyboardEvent("keydown",{key:'+JSON.stringify(k)+',bubbles:true}));window.dispatchEvent(new KeyboardEvent("keyup",{key:'+JSON.stringify(k)+',bubbles:true}));');}
  async function label(msg){await until(()=>run('window.recentLabels?.some(x=>x.includes('+JSON.stringify(msg)+'))'),msg);}
  async function clearLabels(){await run("window.recentLabels.length=0");}
  const slot="tideglass-reach:waybill:v1", read=()=>run("JSON.parse(localStorage.getItem("+JSON.stringify(slot)+"))");
  await rpc("Page.navigate",{url:base});await label("Windpost");await key("t");await label("Windpost passage");
  await key("2");await label("Visit that mast");await key("k");await label("Journey saved");const start=await read();assert.deepEqual(start.masts,["quay"]);
  // Cross-system menu exclusion: opening the other ledger must not stack it.
  await key("t");await clearLabels();await key("b");await label("The Shore Ledger");
  await clearLabels();await key("t");await label("The Shore Ledger");
  assert.equal(await run('recentLabels.some(x=>x.includes("Windpost passage"))'),false);
  await key("Escape");await clearLabels();await key("t");await label("Windpost passage");
  await clearLabels();await key("b");await label("Windpost passage");
  assert.equal(await run('recentLabels.some(x=>x.includes("The Shore Ledger"))'),false);
  // Position fixtures shorten travel time without adding a debug API to the game.
  async function fixture(value){await run("localStorage.setItem("+JSON.stringify(slot)+","+JSON.stringify(JSON.stringify(value))+")");await key("l");await key("t");}
  const second=structuredClone(start);Object.assign(second.p,{x:POSTS[1].x,y:POSTS[1].y});
  await fixture(second);await sleep(350);await key("t");await key("k");assert.deepEqual((await read()).masts,["quay","green"]);await key("1");await label("The sailwing lands");
  await key("t");await key("k");const arrived=await read();assert.equal(arrived.trips,1);assert.deepEqual(arrived.masts,["quay","green"]);assert.equal(arrived.p.x,POSTS[0].x);
  // Existing story gates: cannot pass Warden or cart check on foot. Also
  // check early shard collection and all eight quest transitions against real code.
  const lm=id=>LANDMARKS.find(v=>v.id===id);
  async function phase(index,landmark,modify=()=>{}){const state=structuredClone(start);
    state.quest=index;if(landmark)Object.assign(state.p,{x:lm(landmark).x,y:lm(landmark).y});
    modify(state);await fixture(state);await sleep(160);await key("t");await key("k");return read();}
  assert.equal((await phase(0,"village")).quest,1);
  assert.equal((await phase(1,null,v=>{v.taken=[0,1,2,3,4];})).quest,2);
  assert.equal((await phase(2,"tower")).quest,3);
  assert.equal((await phase(3,"ruins")).quest,3);
  assert.equal((await phase(3,"ruins",v=>{v.enemies.find(e=>e.kind==="warden").hp=0;})).quest,4);
  assert.equal((await phase(4,"market")).quest,4);
  assert.equal((await phase(4,"market",v=>{v.p.riding="cart";Object.assign(v.cart,{x:v.p.x,y:v.p.y});})).quest,5);
  assert.equal((await phase(5,"cave")).quest,6);
  assert.equal((await phase(6,"shrine")).quest,7);
  assert.equal((await phase(7,"lighthouse")).quest,8);
  const saved=await read();
  for(const [pose,txt] of [["village","Old Tobin"],["drive","Driving the sail-cart"],["map","golden dashes"],["lighthouse","Captain Lio"],["passage","silk sail"],["waybill","Windpost passage"]]){
    await clearLabels();await rpc("Page.navigate",{url:base+"?shot="+pose});await label(txt);
  }
  assert.deepEqual(await read(),saved,"deep links must not write saves");
  assert.deepEqual(fails,[]);assert.deepEqual([...external],[]);
  console.log("travel.chrome: PASS",disk?"file":"localhost","; real Chrome, all 8 quest transitions, both quest gates, all 6 poses, save/load/flight, 0 external requests. Profile:",prof);
}finally{if(ws?.readyState===1){try{await Promise.race([rpc("Browser.close"),sleep(300)]);}catch{}ws.close();}chrome.kill();if(server.listening)server.closeAllConnections();server.close();}

