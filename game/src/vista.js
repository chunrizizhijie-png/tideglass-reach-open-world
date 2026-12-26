// Playable third-person view of the SAME continuous Tideglass world.
// No simulation or persistence is performed by the renderers.
import { makeVistaScene } from "./vista-scene.js";
import { drawVistaLandscape } from "./vista-landscape.js";
import { queueVistaScenery } from "./vista-scenery.js";
import { queueVistaActors } from "./vista-actors.js";
import { guidancePath } from "./quest-guidance.js";
import { queueEchoVista } from "./echo-art.js";
import { queueSignalVista } from "./signal-art.js";

const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function queueGuidance(scene,state,t) {
  const target=state.objective;
  if(!target)return;
  const points=guidancePath(state.player,target);
  // A segmented golden wayline follows the same road graph as the chart.
  // Raised just above ground; the moving pattern marks the next direction.
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j],len=gap(a,b);
    if(len<1)continue;
    const ux=(b.x-a.x)/len,uy=(b.y-a.y)/len;
    for(let d=0;d<len;d+=42){
      const s=Math.max(0,d+(t*.018)%42-42),e=Math.min(len,s+25);
      if(e-s<7)continue;
      const x=a.x+ux*s,y=a.y+uy*s,x2=a.x+ux*e,y2=a.y+uy*e;
      if(Math.hypot(x-state.player.x,y-state.player.y)>1900)continue;
      scene.poly([[x-uy*4,y+ux*4,2.2],[x+uy*4,y-ux*4,2.2],[x2+uy*4,y2-ux*4,2.2],[x2-uy*4,y2+ux*4,2.2]],"#f6d17c");
    }
  }
}

function queueQuestBeacon(scene,state,t) {
  const target=state.objective;
  if(!target||gap(target,state.player)>2000)return;
  const x=target.x,y=target.y;
  const height=state.openingGuide?86:150;
  const r=state.openingGuide?8:13;
  // Two translucent sheets make an actual in-world waymarker visible from
  // both sides. Their base remains on the quest destination.
  scene.poly([[x-r,y,1],[x+r,y,1],[x+r*.26,y,height],[x-r*.26,y,height]],"rgba(255,207,91,.25)");
  scene.poly([[x,y-r,1],[x,y+r,1],[x,y+r*.26,height],[x,y-r*.26,height]],"rgba(255,221,136,.25)");
  const z=height+Math.sin(t/400)*6;
  scene.poly([[x-r,y,z],[x,y,z+r],[x+r,y,z],[x,y,z-r]],"#ffe4a2");
  scene.poly([[x,y-r,z],[x,y,z+r],[x,y+r,z],[x,y,z-r]],"#ffca6b");
  if (typeof target.id !== "number") scene.label(state.openingGuide?"FIRST SHARD":(target.name||"STORY TARGET"),x,y,z+12,"#ffe5a0");
}

export function drawVista(ctx,cam,state,t) {
  drawVistaLandscape(ctx,cam,state,t);
  const route=makeVistaScene(ctx,cam);
  queueGuidance(route,state,t);
  route.flush(false);
  const scene=makeVistaScene(ctx,cam);
  queueVistaScenery(scene,cam,state,t);
  queueVistaActors(scene,cam,state,t);
  queueQuestBeacon(scene,state,t);
  queueEchoVista(scene,cam,state,t);
  queueSignalVista(scene,cam,state,t);
  scene.flush();
  // A slim warm edge vignette focuses the view without concealing the UI.
  const shade=ctx.createRadialGradient(cam.w*.5,cam.h*.47,cam.h*.47,cam.w*.5,cam.h*.47,cam.w*.71);
  shade.addColorStop(0,"rgba(8,22,32,0)");shade.addColorStop(1,"rgba(8,22,32,.18)");
  ctx.fillStyle=shade;ctx.fillRect(0,0,cam.w,cam.h);
}
