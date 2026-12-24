import {spawn} from "node:child_process";import fs from "node:fs";import path from "node:path";import assert from "node:assert/strict";import {pathToFileURL} from "node:url";import os from "node:os";
const wait=ms=>new Promise(r=>setTimeout(r,ms)),base=path.resolve(process.env.TIDEGLASS_QA_ROOT||os.tmpdir()),profile=fs.mkdtempSync(path.join(base,"tideglass-sfx-"));
const child=spawn(process.env.CHROME_BIN||(process.platform==="win32"?"C:/Program Files/Google/Chrome/Application/chrome.exe":"google-chrome"),["--headless=new","--no-first-run","--no-default-browser-check","--disable-background-networking","--disable-component-update","--disable-sync","--window-size=1280,800","--remote-debugging-address=127.0.0.1","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{windowsHide:true,stdio:"ignore"});
let ws;
try{
 let port;for(let i=0;i<100&&!port;i++){await wait(100);try{port=fs.readFileSync(path.join(profile,"DevToolsActivePort"),"utf8").split("\n")[0]}catch{}}
 assert.ok(port);
 console.log((await(await fetch("http://127.0.0.1:"+port+"/json/version")).json()).Browser);
 const target=(await(await fetch("http://127.0.0.1:"+port+"/json/list")).json()).find(x=>x.type==="page");
 ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0,requests=[],errors=[],pending=new Map();
 ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id&&pending.has(m.id)){const [ok,no]=pending.get(m.id);pending.delete(m.id);if(m.error)no(Error(m.error.message));else ok(m.result)}
 if(m.method==="Network.requestWillBeSent")requests.push(m.params.request.url);if(m.method==="Runtime.exceptionThrown")errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
 const send=(method,params={})=>new Promise((ok,no)=>{pending.set(++id,[ok,no]);ws.send(JSON.stringify({id,method,params}));});
 const ev=async expression=>(await send("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true})).result.value;
 await send("Page.enable");await send("Runtime.enable");await send("Network.enable");
 await send("Page.addScriptToEvaluateOnNewDocument",{source:`
 window.probe={contexts:0,starts:[],stops:0,osc:0,draws:0,lines:[],pos:null,peak:0};
 const Classic=window.AudioContext;
 window.AudioContext=class extends Classic{
   constructor(...args){super(...args);probe.contexts++;window.ctxAudio=this;}
   createBufferSource(...args){const n=super.createBufferSource(...args),conn=n.connect.bind(n),start=n.start.bind(n),stop=n.stop.bind(n);let fx;
     n.connect=(dest,...tail)=>{fx=dest;return conn(dest,...tail);};n.start=(...a)=>{probe.starts.push([fx?.type,Math.round(fx?.frequency?.value||0),a[2]]);return start(...a)};n.stop=(...a)=>{probe.stops++;return stop(...a)};return n;}
   createGain(...args){const n=super.createGain(...args),connect=n.connect.bind(n);n.connect=(dest,...tail)=>{if(dest===this.destination){window.ana=this.createAnalyser();ana.fftSize=256;connect(ana);}return connect(dest,...tail);};return n;}
   createOscillator(...args){probe.osc++;return super.createOscillator(...args);}
 };
 setInterval(()=>{if(window.ana){const f=new Float32Array(ana.fftSize);ana.getFloatTimeDomainData(f);probe.peak=Math.max(probe.peak,...f.map(Math.abs));}},14);
 const old=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(...a){probe.draws++;if(probe.lines.length>200)probe.lines.splice(0,100);probe.lines.push(String(a[0]));return old.apply(this,a);};
 const arc=CanvasRenderingContext2D.prototype.arc;CanvasRenderingContext2D.prototype.arc=function(x,y,r,...a){if(r===6&&this.fillStyle==="#e4572e"&&x>=this.canvas.width-338&&x<=this.canvas.width-18&&y>=18&&y<=250)probe.pos=[(x-this.canvas.width+338)*5000/320,(y-18)*2600/232];return arc.call(this,x,y,r,...a);};
 `});
 const key=async(k,down)=>{const code=k===" "?"Space":k==="Shift"?"ShiftLeft":k==="]"?"BracketRight":k==="["?"BracketLeft":"Key"+k.toUpperCase();await send("Input.dispatchKeyEvent",{type:down?"keyDown":"keyUp",key:k,code,windowsVirtualKeyCode:k===" "?32:k==="Shift"?16:k.length===1?k.toUpperCase().charCodeAt(0):0,modifiers:k==="Shift"&&down?8:0});};
 const tap=async k=>{await key(k,true);await key(k,false);};
 const info=()=>ev('({contexts:probe.contexts,n:probe.starts.length,stops:probe.stops,peak:probe.peak,osc:probe.osc,draws:probe.draws,status:window.ctxAudio?.state,volume:document.querySelector("input[type=range]")?.value,button:document.querySelector("button")?.textContent,pos:probe.pos,lines:probe.lines.slice(-100)})');
 const file=pathToFileURL(path.join(process.cwd(),"game/index.html")).href;
 await send("Page.navigate",{url:file});await wait(800);
 let a=await info();assert.ok(a.draws>0);assert.equal(a.contexts,0);console.log("file:// no autoplay",a.draws);
 await tap(" ");await wait(420);await tap(" ");await wait(230);a=await info();assert.equal(a.contexts,1);assert.equal(a.status,"running");assert.ok(a.n>=2);assert.ok(a.peak>0);console.log("WebAudio rendered sample peak",a.peak,"starts",a.n);
 await tap("u");a=await info();assert.equal(a.button,"SFX OFF");let starts=a.n;await tap(" ");await key("d",true);await wait(450);await key("d",false);assert.equal((await info()).n,starts);
 const initial=Number(a.volume);await tap("]");assert.equal(Number((await info()).volume),initial+10);await tap("[");assert.equal(Number((await info()).volume),initial);
 await tap("u");await wait(360);await tap(" ");await wait(220);assert.ok((await info()).n>starts);console.log("mute, resume, volume hotkeys confirmed");
 for(const menu of ["m","q","b","t"]){
   await tap(menu);await wait(150);starts=(await info()).n;await tap(" ");await key("d",true);await wait(320);await key("d",false);assert.equal((await info()).n,starts,menu+" pause");await tap(menu);
 }
 console.log("four game overlays silence audio");
 const go=async(x,y,range)=>{
   const held=new Set(),end=Date.now()+20000;
   try{while(Date.now()<end){
    const pos=await ev("probe.pos");if(!pos){await wait(60);continue}
    const dx=x-pos[0],dy=y-pos[1];if(Math.hypot(dx,dy)<range)return pos;
    let want=new Set();if(Math.abs(dx)>25)want.add(dx>0?"d":"a");if(Math.abs(dy)>25)want.add(dy>0?"s":"w");
    for(const k of held)if(!want.has(k)){await key(k,false);held.delete(k)}
    for(const k of want)if(!held.has(k)){await key(k,true);held.add(k)}
    await wait(70);
   }}finally{for(const k of held)await key(k,false)}
   throw Error("could not reach "+x+","+y+" from "+JSON.stringify(await ev("probe.pos")));
 };
 starts=(await info()).n;console.log("walk to shard",await go(1201,1663,32));await wait(400);a=await info();assert.ok(a.lines.some(x=>x.includes("1/24 shards")));assert.ok(a.n>starts+5);console.log("walking and shard collection",a.n-starts);
 starts=(await info()).n;console.log("walk to village",await go(1420,1240,95));await wait(400);a=await info();assert.ok(a.lines.some(x=>x.includes("QUEST 2/8")));assert.ok(a.n>starts);assert.ok((await ev("probe.starts")).some(x=>x[0]==="lowpass"&&x[1]>=291&&x[1]<=329&&x[2]===.095));console.log("main quest advanced and completion impact triggered");
 assert.equal(a.osc,0);
 await send("Page.navigate",{url:file+"?shot=warden"});await wait(500);await tap(" ");await tap("u");await wait(250);a=await info();assert.ok(a.draws>0);assert.equal(a.contexts,0);assert.equal(a.button,undefined);assert.equal(a.n,0);console.log("shot silent, no context and no sound controls");
 assert.equal(errors.length,0,errors.join("\n"));assert.equal(requests.filter(x=>/^https?:/.test(x)).length,0);
 console.log("0 external requests; 0 uncaught errors; no oscillators");
}finally{try{ws?.send(JSON.stringify({id:99999,method:"Browser.close"}));ws?.close()}catch{}setTimeout(()=>{try{child.kill()}catch{}},450).unref();}
