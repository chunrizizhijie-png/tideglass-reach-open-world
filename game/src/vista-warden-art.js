// The Stone Warden's face is an ancient beaked sandstone mask, its rib
// plates join around a tideglass heart, and its arms telegraph actual
// Riven Seam / Hollow Ring / Three Chimes casts. No change to combat logic.
const DARK_STONE="#39565d";
const STONE="#7a9690";
const BONE_STONE="#c6b995";
const FROST="#a8fbf0";
const HOT="#ffd087";
const TAU=Math.PI*2;

export function wardenArtPose(foe, now) {
  const fractured=foe.hp < foe.maxHp*.5;
  const cast=foe.tell?.label || "";
  const progress=foe.tell ? Math.max(0,Math.min(1,1-foe.tell.left/(foe.tell.total||1))) : 0;
  const swell=foe.tell ? .25+.75*Math.sin(progress*Math.PI/2) : 0;
  const breathe=1.0*Math.sin(now/520);
  const arms=[-1,1].map(side=>{
    const hollow=cast==="HOLLOW RING", chimes=cast==="THREE CHIMES", seam=cast==="RIVEN SEAM";
    const rise= (hollow?33:chimes?39:seam&&side===1?36:0)*swell;
    const reach=(hollow?3:chimes?16:seam&&side===1?38:0)*swell;
    return {side, elbow:[side*(33+8*swell), 3+reach*.36, 60+rise*.38],
      fist:[side*(37+(hollow?17:chimes?6:0)*swell),10+reach,33+rise+breathCounter(breathe,side)]};
  });
  return {arms,fractured,cast,progress,swell,breathe,glow:fractured?HOT:FROST};
}
function breathCounter(breathe, side) { return side*breathe; }

export function drawStoneWarden(mesh, foe, now) {
  const pose=wardenArtPose(foe,now);
  const {fractured,glow,swell,breathe,arms}=pose;
  // Grounded, broad basalt feet; cut-stone shins and separate knee bands.
  for (const side of [-1,1]) {
    mesh.rings([[side*13,4,1,10.5,14],[side*13,4,8,11,14],[side*13,0,15,8.5,10]],DARK_STONE,8);
    mesh.rings([[side*13,0,12,8,9],[side*14,-1,27,10.5,9.5],[side*12,-1,38,7.9,8]],STONE,6);
    mesh.face([[side*13-6,8,15],[side*13+6,8,15],[side*13+8,9,30],[side*13,11,34],[side*13-8,9,30]],BONE_STONE,"#788d86");
    mesh.rings([[side*12,-1,31,8,8],[side*10,0,46,10.1,9]],DARK_STONE,6);
    mesh.gem(side*13,10.4,22,2.3,9.8,glow,4);
  }
  mesh.rings([[0,-1,40,16,10],[0,0,49,20,12],[0,0,53,19,11]],DARK_STONE,8);
  mesh.rings([[0,-1,50,19,12],[0,-1,67,25,15],[0,-1,76,23,13],[0,-1,82,12,9]],STONE,8);
  // A true raised heart of faceted amber/mint tideglass. Pale ribs frame it
  // on each side like carved temple buttresses and continue around the back.
  for(const side of [-1,1]) {
    const r=side;
    mesh.face([[r*5,12.2,51],[r*19,11,55],[r*23,10.2,68],[r*16,15,75],[r*6,15.6,70]],BONE_STONE,"#657f80");
    mesh.face([[r*9,14,63],[r*17,13,61],[r*20,12,68],[r*14,15,70]],"#a18e68");
    mesh.face([[r*4,-12,53],[r*21,-12,58],[r*22,-12,69],[r*10,-12.7,76],[r*6,-13,67]],"#a1b0a0","#688784");
    const seam=[[r*3,16,72],[r*8,15.7,66],[r*4,16.8,61],[r*11,15.1,56],[r*9,15,53]];
    mesh.stroke(seam,fractured?glow:"#598a83",fractured?2.4:1.35);
  }
  const coreR=7.8+swell*2;
  mesh.face([[-coreR-3,16,62],[0,16,75],[coreR+3,16,62],[0,16,49]],"#30494d","#d8ba7f");
  mesh.glow?.(0,17,63,23+swell*4,glow);
  mesh.gem(0,17,52,coreR,22+swell*3,glow,6);
  mesh.gem(0,-14,54,6,17,fractured?"#db9c66":"#80c5bf",5);
  // Shoulder armour resembles the arches ruined behind the boss, not a
  // rectangular robot. Suspended stone fists rise according to the warning.
  for(const a of arms) {
    const {side,elbow,fist}=a;
    mesh.rings([[side*25,0,63,10,10],[side*29,-1,74,14,12],[side*28,-3,83,14,12],[side*25,-3,88,8,8]],"#81998d",7);
    mesh.face([[side*18,5,80],[side*33,8,82],[side*42,0,75],[side*30,11,72]],BONE_STONE,"#81948a");
    mesh.gem(side*29,-6,85,5.1,12,glow,5);
    mesh.tube([side*26,0,71],elbow,8.6,7.6,DARK_STONE,7);
    mesh.tube(elbow,fist,9,10.1,STONE,7);
    const [fr,ff,fz]=fist;
    mesh.rings([[fr,ff,fz-7,8.8,7.5],[fr,ff,fz,11.4,10],[fr,ff+.7,fz+8,9.4,8]],"#647f7a",6);
    mesh.face([[fr-8.5,ff+7.4,fz-4],[fr+8.5,ff+7.4,fz-4],[fr+9.3,ff+8.3,fz+4],[fr,ff+10,fz+8],[fr-9.3,ff+8.3,fz+4]],BONE_STONE,"#8c9689");
    // Three distinct luminous fingers across each fist make its action
    // obvious; the cast never changes the authoritative danger footprint.
    for(const a of [-1,0,1])mesh.stroke([[fr+a*4,ff+9.8,fz-3],[fr+a*4,ff+10.3,fz+4]],fractured?"#efb678":"#509a94",1.7);
    if(swell>0) {
      const halo=13+5*swell;
      const ring=[];for(let i=0;i<=16;i++){
        const theta=TAU*i/16+now/1800;
        ring.push([fr+Math.cos(theta)*halo,ff+3+Math.sin(theta)*halo*.45,fz+10+Math.sin(theta)*halo*.72]);
      }
      mesh.stroke(ring,fractured?"rgba(255,188,105,.80)":"rgba(160,255,239,.80)",1.7);
      mesh.glow?.(fr,ff+5,fz+19,14,glow);
      mesh.gem(fr,ff+5,fz+11,4*swell+2,8+6*swell,glow,5);
    }
  }
  // Pointed helmet with real separate cheek facets and two temple crests.
  mesh.rings([[0,-2,79,10,9],[0,-2,87+breathe*.3,14,11],[0,-3,98+breathe*.3,14,11],[0,-3,105,9.5,8],[0,-4,108.5,5,5]],DARK_STONE,8);
  for(const side of [-1,1]) {
    mesh.face([[side*4,10,88],[side*12,9,87],[side*13,10,97],[side*7,10.3,103],[side*2,12,100]],BONE_STONE,"#85978e");
    mesh.face([[side*9,3,96],[side*14,0,106],[side*19,-1,111],[side*13,-6,99]],"#9fb2a1");
    mesh.gem(side*15,-4,101,3.5,12.5,fractured?"#e9ad6b":"#8fe3dd",4);
    mesh.face([[side*2,12.2,94],[side*10,11.3,95],[side*9,12,92],[side*3,12.5,91]],glow);
  }
  mesh.face([[-3,12,99],[3,12,99],[4,14.7,88],[0,17,85],[-4,14.7,88]],"#d6c59d","#8b9c90");
  mesh.gem(0,1,104,3.2,10.8,glow,5);
  if(fractured) mesh.stroke([[-7,10.4,102],[-5,11.8,96],[-8,12.1,92],[-4,13,90]],glow,1.8);
}
