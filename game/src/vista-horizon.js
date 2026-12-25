// A continuous, procedural coastal panorama. Angular ridges and cloud decks
// belong to the surrounding world, not a camera-facing matte or static image.
const TAU=Math.PI*2;
const N=720;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mod=(v,n)=>((v%n)+n)%n;
const lerp=(a,b,t)=>a+(b-a)*t;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function hash(a,b,c=0){
  let n=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(c|0,1274126177);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967295;
}
function periodicNoise(a,count,salt){
  const q=mod(a+Math.PI,TAU)/TAU*count, i=Math.floor(q), x=q-i, w=x*x*(3-2*x);
  return lerp(hash(i,salt),hash((i+1)%count,salt),w);
}
function blend(a,b,t){
  const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
  const aa=rgb(a),bb=rgb(b),q=clamp(t);
  return "#"+aa.map((v,i)=>Math.round(lerp(v,bb[i],q)).toString(16).padStart(2,"0")).join("");
}
function polygon(ctx,points,color){
  if(points.length<3)return;
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
}
function line(ctx,points,color,w=1){
  if(points.length<2)return;
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineJoin="round";ctx.lineCap="round";ctx.stroke();
}
// Silhouette peaks are asymmetric clusters. Their south-facing counterparts
// break into little offshore islands so the open sea stays open. All values
// are deterministic and periodic over 360 degrees.
const LAYERS=[
  {seed:6,count:17,height:.31,base:.010,color:"#91bccb",shadow:"#7498b0",face:"#c4d8e1",snow:true},
  {seed:18,count:22,height:.195,base:.007,color:"#709fa3",shadow:"#537f8b",face:"#a8c1b1",snow:false},
  {seed:32,count:29,height:.093,base:.004,color:"#598980",shadow:"#42746c",face:"#83ad95",snow:false}
];
function makeRidge(layer){
  const peaks=Array.from({length:layer.count},(_,i)=>{
    const az=-Math.PI+(i+.15+.7*hash(i,layer.seed,1))*TAU/layer.count;
    const north=(1-Math.sin(az))*.5;
    const southMask=north<.33?(hash(i,layer.seed,2)>.58?.21:0):.25+.75*Math.pow(north,1.8);
    return {az,amp:(.44+.56*hash(i,layer.seed,3))*southMask,
      width:.11+.30*hash(i,layer.seed,4),left:.73+.46*hash(i,layer.seed,5),exp:.62+.45*hash(i,layer.seed,7)};
  });
  const out=Array.from({length:N},(_,i)=>{
    const a=-Math.PI+i/N*TAU;
    let crest=0;
    for(const p of peaks){
      const d=wrap(a-p.az),u=Math.abs(d)/(p.width*(d<0?p.left:1.13));
      const primary=Math.pow(Math.max(0,1-u),p.exp)*p.amp;
      // A weathered flank, not a perfect triangular cone.
      const flank=Math.pow(Math.max(0,1-Math.abs(d+.053)/(p.width*.56)),1.4)*p.amp*.44;
      crest=Math.max(crest,primary,flank);
    }
    // Jagged high-elevation spurs and smooth foothills are sampled once.
    const grit=(periodicNoise(a,157,layer.seed+31)-.5)*.12+
      (periodicNoise(a,81,layer.seed+19)-.5)*.16;
    return clamp(crest*(1.0+grit)+(crest>.03?.014:0));
  });
  return out;
}
const RIDGES=LAYERS.map(makeRidge);
export function coastalRidgeHeight(azimuth,layer=0){
  const arr=RIDGES[clamp(Math.round(layer),0,RIDGES.length-1)];
  const f=mod(azimuth+Math.PI,TAU)/TAU*N,i=Math.floor(f);
  return lerp(arr[i],arr[(i+1)%N],f-i);
}
function colorAtTime(day,warm,night,sky){
  return blend(blend(day,warm,clamp(sky.gold*.74+(sky.dusk||0)*.18)),night,sky.night*.87);
}
function ridgeY(cam,x,layerIndex){
  const theta=cam.yaw+Math.atan((x-cam.cx)/cam.focal);
  const l=LAYERS[layerIndex];
  return cam.horizon+cam.h*l.base-cam.h*l.height*coastalRidgeHeight(theta,layerIndex);
}

function paintRidgeline(ctx,cam,sky,j){
  const {w,h,horizon}=cam,l=LAYERS[j],bottom=horizon+Math.max(12,h*.032);
  const sampleStep=Math.max(5,w/235),pts=[];
  for(let x=-sampleStep;x<=w+sampleStep;x+=sampleStep)pts.push([x,ridgeY(cam,x,j)]);
  const outline=[[pts[0][0],bottom],...pts,[pts.at(-1)[0],bottom]];
  const daylight=blend(colorAtTime(l.color,blend(l.color,"#e3bfa1",.31),"#334968",sky),"#777e9f",(sky.dusk||0)*.36);
  const base=colorAtTime(blend(l.color,"#9fb6ac",j===0?.32:.16),"#e0bd91","#4d6072",sky);
  const face=colorAtTime(l.face,"#e3c5b5","#637789",sky);
  const shade=colorAtTime(l.shadow,"#a29298","#263e5b",sky);
  const g=ctx.createLinearGradient(0,horizon-l.height*h,0,bottom);
  g.addColorStop(0,daylight);g.addColorStop(.54,daylight);g.addColorStop(1,base);
  polygon(ctx,outline,g);
  // Fractured exposed ridges extend downward into the scree. No giant
  // identical three-point mountains; each summit has its own spur profile.
  ctx.save();ctx.beginPath();outline.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.clip();
  for(let i=6;i<pts.length-6;i++){
    const [x,y]=pts[i],extent=bottom-y;
    if(y>horizon-h*l.height*.18||y>=pts[i-1][1]||y>=pts[i+1][1])continue;
    // Only prominent summits get major faces. Small intervening shoulders
    // inherit the gradient; this prevents a repetitive chevron skyline.
    let major=true;
    for(let k=i-5;k<=i+5;k++)if(k!==i&&pts[k][1]<=y){major=false;break;}
    if(!major)continue;
    const az=cam.yaw+Math.atan((x-cam.cx)/cam.focal),cell=Math.floor(mod(az,TAU)*79);
    const left=Math.max(0,i-Math.round(7+hash(cell,l.seed,8)*10));
    const right=Math.min(pts.length-1,i+Math.round(8+hash(cell,l.seed,9)*11));
    const ridgeX=x+extent*(hash(cell,l.seed,22)-.45)*.22;
    const lowX=ridgeX+extent*(hash(cell,l.seed,10)-.32)*.38;
    // A shadowed flank fans out to the valley, while the warm exposed
    // side traces its real shoulder profile instead of descending as a slab.
    polygon(ctx,[...pts.slice(left,i+1),[ridgeX,y+extent*.47],[lowX,y+extent*.89],
      [pts[left][0]+extent*.20,bottom-extent*.12]],blend(shade,daylight,.26));
    polygon(ctx,[...pts.slice(i,right+1),[pts[right][0]-extent*.14,bottom-extent*.13],
      [lowX,y+extent*.89],[ridgeX,y+extent*.47]],blend(face,daylight,.45));
    polygon(ctx,[[x,y],[ridgeX,y+extent*.47],[lowX,y+extent*.89],[ridgeX-extent*.115,y+extent*.58]],
      blend(face,daylight,.58));
    if(l.snow&&extent>h*.105){
      const snowLine=y+extent*(.30+hash(cell,l.seed,17)*.12);
      const snow=colorAtTime("#e6f1ee","#ffe4c8","#8796b9",sky);
      const snowshade=colorAtTime("#bccfdf","#dcc0bb","#627997",sky);
      const L=[];for(let k=i;k>=left;k--){L.unshift(pts[k]);if(pts[k][1]>=snowLine)break;}
      const R=[];for(let k=i;k<=right;k++){R.push(pts[k]);if(pts[k][1]>=snowLine)break;}
      if(L.length>2)polygon(ctx,[...L,[ridgeX*.67+x*.33,snowLine+extent*.075],
        [x-extent*.07,snowLine-extent*.035],[x-extent*.14,snowLine+extent*.03]],snowshade);
      if(R.length>2)polygon(ctx,[...R,[x+extent*.16,snowLine+extent*.025],
        [ridgeX*.67+x*.33,snowLine+extent*.075],[ridgeX*.32+x*.68,snowLine-extent*.055]],snow);
      if(extent>h*.15)polygon(ctx,[[x+extent*.028,y+extent*.08],[x+extent*.06,y+extent*.43],
        [x+extent*.11,y+extent*.36]],snowshade);
    }
    if(extent>h*.07){
      const accent=blend(shade,daylight,.56)+"62";
      line(ctx,[[ridgeX,y+extent*.45],[ridgeX-extent*.065,y+extent*.61],[lowX-extent*.07,y+extent*.78]],accent,.9);
      line(ctx,[[x+extent*.092,y+extent*.30],[x+extent*.16,y+extent*.45],[lowX+extent*.1,y+extent*.70]],accent,.8);
    }
  }
  const bottomMist=ctx.createLinearGradient(0,horizon-h*.017,0,bottom);
  bottomMist.addColorStop(0,base+"00");bottomMist.addColorStop(1,base);
  ctx.fillStyle=bottomMist;ctx.fillRect(0,horizon-h*.017,w,bottom-horizon+h*.017);
  ctx.restore();
}
function cloudDeck(ctx,cam,sky,t){
  // Cloud positions are angular with two gentle wind rates so orbiting never
  // drags the cloud shapes across the landscape with the player's screen.
  const {w,h,horizon}=cam;
  for(let i=0;i<14;i++){
    const az=-Math.PI+(i+.19+hash(i,72)*.55)*TAU/14 + t*(i%3===0?1.1e-6:.7e-6);
    const d=wrap(az-cam.yaw);
    if(Math.abs(d)>1.28)continue;
    const x=cam.cx+cam.focal*Math.tan(d);
    const y=horizon*(.08+.70*hash(i,73));
    const width=w*(.070+.09*hash(i,74));
    const ht=h*(.016+.025*hash(i,75));
    if(x<-width*2||x>w+width*2)continue;
    const a=(.5+.40*hash(i,76))*(1-sky.night*.58);
    const shadow=colorAtTime("#b4cdd1","#c4a69f","#4a5778",sky)+Math.round(a*.78*255).toString(16).padStart(2,"0");
    const light=colorAtTime("#e2eee9","#ffe6c5","#7a8199",sky)+Math.round(a*.93*255).toString(16).padStart(2,"0");
    ctx.beginPath();
    ctx.moveTo(x-width,y+ht*.22);
    ctx.bezierCurveTo(x-width*.83,y-ht*.02,x-width*.78,y-ht*.45,x-width*.53,y-ht*.28);
    ctx.bezierCurveTo(x-width*.42,y-ht*.94,x-width*.06,y-ht*1.30,x+width*.13,y-ht*.56);
    ctx.bezierCurveTo(x+width*.32,y-ht*.84,x+width*.46,y-ht*.15,x+width*.66,y-ht*.12);
    ctx.bezierCurveTo(x+width*.75,y-ht*.15,x+width*.83,y+ht*.20,x+width,y+ht*.27);
    ctx.bezierCurveTo(x+width*.56,y+ht*.54,x-width*.51,y+ht*.57,x-width,y+ht*.22);
    ctx.closePath();const grad=ctx.createLinearGradient(0,y-ht,0,y+ht*.56);
    grad.addColorStop(0,light);grad.addColorStop(.56,light);grad.addColorStop(1,shadow);ctx.fillStyle=grad;ctx.fill();
    // A narrow wispy tail adds the painterly maritime wind cue.
    if(i%3===0){ctx.beginPath();ctx.moveTo(x-width*1.15,y+ht*.42);ctx.quadraticCurveTo(x-width*.68,y+ht*.32,x-width*.34,y+ht*.42);
      ctx.strokeStyle=light;ctx.lineWidth=Math.max(1,ht*.07);ctx.stroke();}
  }
  // A pair of thin high cirrus streaks, well above the summit silhouettes.
  for(let i=0;i<3;i++){
    const az=wrap(-1.0+i*2.11+t*.35e-6-cam.yaw);
    if(Math.abs(az)>1.23)continue;
    const x=cam.cx+Math.tan(az)*cam.focal,y=horizon*(.20+i*.10),width=w*.24;
    ctx.beginPath();ctx.moveTo(x-width,y+10);ctx.bezierCurveTo(x-width*.37,y-14,x+width*.32,y-14,x+width,y);
    ctx.strokeStyle=colorAtTime("#d9eee8","#ffe0ae","#697694",sky)+"45";ctx.lineWidth=2;ctx.stroke();
  }
}
export function sunPosition(cam,sky,phase){
  // The route's solar azimuth remains constant in each moment of the day.
  // Dawn and sunset mirror one another; night keeps the disc beneath skyline.
  const a=wrap(-.42+(phase-.12)/.5*Math.PI-cam.yaw);
  const sunX=cam.cx+cam.focal*Math.tan(clamp(a,-1.45,1.45));
  const sunY=cam.horizon*(.80-.55*Math.sqrt(Math.max(0,sky.sun)));
  return {x:sunX,y:sunY,visible:Math.abs(a)<1.39&&sky.sun>-.07,azimuth:a};
}
export function drawCoastalPanorama(ctx,cam,sky,phase,t){
  const {w,h,horizon}=cam;
  const day=ctx.createLinearGradient(0,0,0,horizon+45);
  const dusk=sky.dusk||0, frost=sky.climate==="frost"?.24:0, dry=sky.climate==="dry"?.18:0;
  day.addColorStop(0,blend(colorAtTime(blend("#28658c","#5a74aa",frost),"#5b6b97","#101d3b",sky),"#5c537f",dusk*.81));
  day.addColorStop(.31,blend(colorAtTime("#5195b8","#8f9cb7","#233851",sky),"#9c7d9e",dusk*.84));
  day.addColorStop(.72,blend(colorAtTime(blend("#a0c8cc","#ddbc8a",dry),"#f0b89b","#535b79",sky),"#f3a999",dusk*.88));
  day.addColorStop(1,blend(colorAtTime("#e1e8cb","#ffd195","#8a777b",sky),"#ffc47a",dusk*.90));
  ctx.fillStyle=day;ctx.fillRect(0,0,w,horizon+50);
  const sun=sunPosition(cam,sky,phase);
  // Off-screen dawn still casts warm atmospheric scattering into the scene.
  if(sky.night<.4){
    const sideX=clamp(sun.x,-w*.18,w*1.18),sideY=horizon*.72,r=h*.47;
    const scatter=ctx.createRadialGradient(sideX,sideY,r*.01,sideX,sideY,r);
    scatter.addColorStop(0,"rgba(255,214,142,"+(.13+.25*sky.gold)+")");
    scatter.addColorStop(1,"rgba(255,218,159,0)");
    ctx.fillStyle=scatter;ctx.fillRect(0,0,w,horizon+30);
  }
  if(sun.visible){
    const radius=h*(.019+.009*sky.gold),haloRadius=h*(.16+.10*sky.gold);
    const halo=ctx.createRadialGradient(sun.x,sun.y,radius*.6,sun.x,sun.y,haloRadius);
    halo.addColorStop(0,"#ffe4a6cc");halo.addColorStop(.27,"#ffd68f57");halo.addColorStop(1,"#ffcf8100");
    ctx.fillStyle=halo;ctx.fillRect(sun.x-haloRadius,sun.y-haloRadius,haloRadius*2,haloRadius*2);
    ctx.fillStyle=colorAtTime("#fff8dd","#ffedba","#e9d4c3",sky);ctx.beginPath();ctx.arc(sun.x,sun.y,radius,0,TAU);ctx.fill();
  }
  if(sky.night>.035){
    const alpha=sky.night*.76;
    for(let i=0;i<94;i++){
      const a=wrap(-Math.PI+hash(i,92)*TAU-cam.yaw);
      if(Math.abs(a)>1.2)continue;
      const x=cam.cx+Math.tan(a)*cam.focal,y=horizon*hash(i,93)*.90;
      if(x<0||x>w)continue;
      ctx.fillStyle="rgba(242,239,207,"+(alpha*(.38+hash(i,94)*.62))+")";ctx.beginPath();
      ctx.arc(x,y,.45+hash(i,96)*1.15,0,TAU);ctx.fill();
    }
  }
  cloudDeck(ctx,cam,sky,t);
  for(let j=0;j<LAYERS.length;j++)paintRidgeline(ctx,cam,sky,j);
  // Mountain feet share the same mist colour as the horizon. The ground
  // projection still paints the authoritative terrain beneath this seam.
  const fog=ctx.createLinearGradient(0,horizon,0,h);
  fog.addColorStop(0,colorAtTime("#a1bcb1","#d2bfa6","#42565e",sky));
  fog.addColorStop(1,colorAtTime("#769780","#a39266","#293e49",sky));
  ctx.fillStyle=fog;ctx.fillRect(0,horizon+3,w,h-horizon);
}
