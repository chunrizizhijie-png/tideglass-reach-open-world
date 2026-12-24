// Chrome QA only, never part of the offline game.
import {readFile, mkdtemp} from 'node:fs/promises';
import { extname, resolve, join, isAbsolute } from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const root=process.cwd(), game=join(root,'game'), qa=process.env.TIDEGLASS_QA_DIR;
if(!qa||!isAbsolute(qa)||!process.env.CHROME_BIN) throw Error('Set TIDEGLASS_QA_DIR and CHROME_BIN.');
const profile=await mkdtemp(join(qa,'activities-chrome-')), sleep=ms=>new Promise(r=>setTimeout(r,ms));
console.log('QA_PROFILE='+profile);
const server=createServer(async(req,res)=>{try{let path=new URL(req.url,'http://local.test').pathname;if(path==='/')path='/index.html';
const file=resolve(game,'.'+decodeURIComponent(path));if(!file.startsWith(game+(/win/.test(process.platform)?'\\':'/')))throw Error('page');
res.setHeader('Content-Type',extname(file)==='.js'?'application/javascript':extname(file)==='.html'?'text/html':'text/plain');
res.end(await readFile(file));}catch{res.writeHead(404);res.end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const port=server.address().port;
const chrome=spawn(process.env.CHROME_BIN,['--headless=new','--disable-background-networking','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-sync','--window-size=1280,800','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
let ws;
try{
 let dbg;for(let i=0;i<80&&!dbg;i++){try{dbg=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]);}catch{}if(!dbg)await sleep(200);}assert.ok(dbg,'chrome debugging ready');
 const targets=await (await fetch('http://127.0.0.1:'+dbg+'/json/list')).json();
 ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});let id=0;const pending=new Map(),errors=[],requests=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const [ok,no]=pending.get(m.id);pending.delete(m.id);m.error?no(Error(JSON.stringify(m.error))):ok(m.result);}
 if(m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description??m.params.exceptionDetails.text);
 if(m.method==='Network.requestWillBeSent') requests.push(m.params.request.url);};
 const send=(method,params={})=>new Promise((ok,no)=>{pending.set(++id,[ok,no]);ws.send(JSON.stringify({id,method,params}));});
 const evalIn=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true})).result.value;
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
 await send('Page.addScriptToEvaluateOnNewDocument',{source:"window.__lines=new Set();const orig=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text,...rest){__lines.add(String(text));return orig.call(this,text,...rest)};"});
 const fileMode=true,entry=fileMode?pathToFileURL(join(game,'index.html')).href:'http://127.0.0.1:'+port+'/';
 await send('Page.navigate',{url:entry});
 const waitLine=async needle=>{for(let i=0;i<90;i++){if(await evalIn("Boolean(window.__lines&&[...window.__lines].some(s=>s.includes("+JSON.stringify(needle)+")))"))return;await sleep(100);}throw Error('Missing visible text: '+needle+'; exceptions: '+errors.join(','));};
 const down=key=>send('Input.dispatchKeyEvent',{type:'keyDown',key,code:key.length===1?'Key'+key.toUpperCase():key});
 const up=key=>send('Input.dispatchKeyEvent',{type:'keyUp',key,code:key.length===1?'Key'+key.toUpperCase():key});
 const tap=async key=>{await down(key);await up(key);};
 await waitLine('Tideglass Reach');await waitLine('The washing tide');await waitLine('0 / 3');
 await tap('t');await waitLine('Windpost passage');await tap('k');await waitLine('Journey saved on this device');
 const saveExpression="JSON.parse(localStorage.getItem('tideglass-reach:waybill:v1'))";
 const before=await evalIn(saveExpression);assert.ok(before.parts.encounters.active);
 await sleep(850);await tap('g');await tap('k');const after=await evalIn(saveExpression);
 assert.equal(before.parts.encounters.active.left,after.parts.encounters.active.left,"paused routebook freezes incident timer");
 assert.equal(before.parts.encounters.active.mask,after.parts.encounters.active.mask);
 const oldSave=structuredClone(after);delete oldSave.parts.encounters;
 await evalIn("localStorage.setItem('tideglass-reach:waybill:v1',"+JSON.stringify(JSON.stringify(oldSave))+")");
 await evalIn("window.__lines.clear()");await tap('l');await waitLine('Journey restored.');
 await tap('t');await evalIn("window.__lines.clear()");await waitLine('The washing tide');
 async function hold(key,ms){await down(key);await sleep(ms);await up(key);await sleep(80);}
 await hold('s',620);await tap('g');await waitLine('1 / 3');
 await hold('a',260);await hold('s',190);await tap('g');await waitLine('2 / 3');
 await hold('d',720);await tap('g');await waitLine('complete  +12 coins');
 await tap('t');await tap('k');const done=await evalIn(saveExpression);
 assert.equal(done.parts.encounters.active,null);
 assert.equal(done.parts.encounters.completed,1);assert.equal(done.p.coins,12);
 assert.equal(done.quest,0);
 assert.deepEqual(errors,[]);assert.equal(requests.filter(s=>/^https?:/.test(s)).length,0);
 console.log('Chrome file://: naturally spawned encounter; T freezes countdown, G blocked; old v1 save loads; keyboard walking and G recovers all 3 crates; 12 coins and event completion persist; no JS errors / HTTP requests.');
}finally{if(ws?.readyState===1)ws.close();chrome.kill();await new Promise(resolve=>server.close(resolve));server.closeAllConnections();}
