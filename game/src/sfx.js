// Optional local interaction sound. All cues are one-shot broadband noise
// filtered and enveloped like material impacts. No oscillator, sequencer,
// music, external file, loop, timed score or network access.
const prefKey="tideglass:sfx:v1";
const limit=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const FX={
  grass:[[.095,"lowpass",640,.22],[.060,"bandpass",2350,.10]],
  snow:[[.105,"bandpass",1240,.19],[.055,"lowpass",460,.13]],
  sand:[[.11,"bandpass",980,.13],[.095,"highpass",4200,.085]],
  water:[[.19,"bandpass",2200,.19],[.095,"lowpass",780,.14]],
  attack:[[.14,"bandpass",950,.25],[.085,"highpass",2900,.16]],
  hit:[[.12,"lowpass",440,.31],[.055,"bandpass",1850,.18]],
  hurt:[[.19,"lowpass",270,.39],[.095,"bandpass",790,.20]],
  dodge:[[.19,"bandpass",800,.21],[.12,"highpass",2200,.13]],
  pulse:[[.29,"lowpass",340,.45],[.24,"bandpass",1400,.26]],
  shard:[[.13,"highpass",4200,.30],[.06,"bandpass",2400,.22]],
  quest:[[.33,"bandpass",1700,.21],[.095,"lowpass",310,.30]],
};
const browserContext=()=>{
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
  return Audio?new Audio():null;
};
export function createSfx({disabled=false,contextFactory=browserContext,storage=null}={}){
  let volume=.36,muted=false,paused=false,context=null,master=null,noise=null,seed=891721,stride=0,lastStep=0;
  let retry=null;
  const active=new Set();
  const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
  if(!disabled&&storage){
    try{
      const pref=JSON.parse(storage.getItem(prefKey)||"null");
      if(pref&&typeof pref.muted==="boolean"&&Number.isFinite(pref.volume)){
        volume=limit(pref.volume,0,1);muted=pref.muted;
      }
    }catch{}
  }
  const persist=()=>{if(!disabled&&storage)try{storage.setItem(prefKey,JSON.stringify({volume,muted}));}catch{}};
  function updateMaster(){
    if(!master)return;
    const now=context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(paused||muted?0:volume,now,.012);
  }
  function stopActive(){
    for(const source of active){try{source.stop();}catch{}}
    active.clear();
    stride=0;lastStep=0;
  }
  // Called solely from a trusted pointer or key gesture by the entrypoint.
  // Do not queue old sounds while the browser's audio policy suspends the context.
  function unlock(){
    if(disabled)return Promise.resolve(false);
    if(retry)return retry;
    try{
      if(!context){
        context=contextFactory();
        if(!context)return Promise.resolve(false);
        master=context.createGain();master.gain.value=paused||muted?0:volume;master.connect(context.destination);
        noise=context.createBuffer(1,Math.ceil(context.sampleRate*.55),context.sampleRate);
        const samples=noise.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=random()*2-1;
      }
      if(context.state==="running")return Promise.resolve(true);
      retry=Promise.resolve(context.resume()).then(()=>context.state==="running",()=>false).finally(()=>{retry=null;});
      return retry;
    }catch{return Promise.resolve(false);}
  }
  function setVolume(next){
    if(!Number.isFinite(next))return;
    volume=limit(next,0,1);
    if(volume===0)stopActive();
    updateMaster();persist();
  }
  function setMuted(on){muted=!!on;if(muted)stopActive();updateMaster();persist();}
  function setPaused(on){
    if(paused===!!on)return;
    paused=!!on;if(paused)stopActive();updateMaster();
  }
  function cue(name,intensity=1){
    if(disabled||paused||muted||volume===0||context?.state!=="running"||!FX[name]||!Number.isFinite(intensity))return false;
    const now=context.currentTime; let produced=0;
    for(const [len,type,freq,amplitude] of FX[name]){
      if(active.size>=12)break;
      const source=context.createBufferSource(), filter=context.createBiquadFilter(), gain=context.createGain();
      source.buffer=noise;filter.type=type;filter.frequency.value=Math.min(freq*(.94+.12*random()),context.sampleRate*.44);filter.Q.value=.7;
      const peak=amplitude*limit(intensity,.15,1);
      gain.gain.setValueAtTime(.0001,now);
      gain.gain.linearRampToValueAtTime(peak,now+.008);
      gain.gain.exponentialRampToValueAtTime(.0001,now+len);
      source.connect(filter);filter.connect(gain);gain.connect(master);active.add(source);
      source.onended=()=>{active.delete(source);source.disconnect();filter.disconnect();gain.disconnect();};
      source.start(now,random()*(noise.duration-len),len); produced++;
    }
    return produced>0;
  }
  function resetStride(){stride=0;lastStep=0;}
  function walk(distance,terrain,fast=false){
    if(disabled||paused||muted||context?.state!=="running"){resetStride();return;}
    if(!Number.isFinite(distance)||distance<=0||distance>55){resetStride();return;}
    stride+=distance;
    // A contact happens after traversing ground, not on a looped beat.
    const length=(fast?80:64)+lastStep;
    if(stride>=length){stride-=length;lastStep=8*(random()-.5);cue(terrain,fast?.9:.66);}
  }
  const status=()=>({volume,muted,paused,ready:context?.state==="running",active:active.size});
  return {unlock,setVolume,setMuted,setPaused,cue,walk,resetStride,status};
}

// Kept separate from the canvas and its interactions. Hidden in screenshot
// poses. Sliders and the button consume their own key/mouse input.
export function installSfxControls(sfx,{hidden=false}={}){
  if(hidden)return {handleKey:()=>false,update:()=>{}};
  const panel=document.createElement("div");
  Object.assign(panel.style,{position:"fixed",right:"18px",bottom:"66px",zIndex:"4",display:"flex",alignItems:"center",gap:"7px",padding:"6px 9px",borderRadius:"8px",border:"1px solid #72a9aa",background:"#122638e8",color:"#edf4e4",font:"600 12px system-ui",userSelect:"none"});
  panel.setAttribute("aria-label","Sound effects");
  const button=document.createElement("button"),slider=document.createElement("input"),readout=document.createElement("span");
  button.type="button";button.style.cssText="padding:3px 6px;border:0;border-radius:4px;background:#26475a;color:#e5f8e9;font:inherit;cursor:pointer";
  slider.type="range";slider.min="0";slider.max="100";slider.step="1";slider.style.cssText="width:62px;accent-color:#8edbcf";slider.setAttribute("aria-label","Sound effects volume");slider.title="Effects volume ([ / ])";
  panel.append(button,slider,readout);
  document.body.append(panel);
  const update=()=>{const s=sfx.status();button.textContent=s.muted?"SFX OFF":"SFX ON";button.title="Mute / unmute sound effects (U)";button.setAttribute("aria-pressed",String(s.muted));button.setAttribute("aria-label",s.muted?"Unmute sound effects":"Mute sound effects");slider.value=String(Math.round(s.volume*100));readout.textContent=Math.round(s.volume*100)+"%";};
  function toggle(){sfx.setMuted(!sfx.status().muted);update();}
  button.addEventListener("click",toggle);
  slider.addEventListener("input",()=>{sfx.setVolume(Number(slider.value)/100);update();});
  panel.addEventListener("keydown",e=>{if([" ","Enter","Tab","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Home","End","PageUp","PageDown"].includes(e.key))e.stopPropagation();});
  function handleKey(e){
    const key=e.key.toLowerCase();
    if(!["u","[","]"].includes(key))return false;
    e.preventDefault();
    if(key==="u"){if(!e.repeat)toggle();}
    else{sfx.setVolume(sfx.status().volume+(key==="]"?.1:-.1));update();}
    return true;
  }
  update();
  return {handleKey,update};
}
