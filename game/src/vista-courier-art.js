// The Reach courier's recognizable silhouette: canvas sailcloth, brass,
// teal workwear and a rust-red weather cape. All details are real 3D faces
// in a local character frame; no app state, sprites or external textures.
const TAU = Math.PI * 2;
const CAPE = ["#a94538", "#bd5941", "#cf6e4d", "#a94b36", "#923b32", "#bb573d"];
const BRASS = "#e7ba77";
const CLOTH = "#315c63";
const LEATHER = "#6d4937";

function norm(v) {
  const n = Math.hypot(...v) || 1;
  return v.map(a => a / n);
}
function cross(a, b) {
  return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
}

// A tapered limb or wooden pole along an arbitrary vector. The small
// three-dimensional joint solids keep the knees and elbows articulated.
export function jointedTube(mesh, a, b, r1, r2, colour, sides = 6) {
  const axis = norm(b.map((v, i) => v - a[i]));
  const helper = Math.abs(axis[0]) > .85 ? [0, 1, 0] : [1, 0, 0];
  const u = norm(cross(axis, helper));
  const v = cross(axis, u);
  const ring = (c, r) => Array.from({length:sides}, (_, i) => {
    const angle = TAU * i / sides;
    return c.map((k,j)=>k + r*(Math.cos(angle)*u[j] + Math.sin(angle)*v[j]));
  });
  const lo = ring(a,r1), hi = ring(b,r2);
  mesh.face(lo, mesh.tint(colour,.68));
  mesh.face(hi, mesh.tint(colour,1.13));
  for(let i=0;i<sides;i++) {
    const j=(i+1)%sides;
    mesh.face([lo[i],lo[j],hi[j],hi[i]], mesh.tint(colour,.78+.30*(i/sides)));
  }
}

export function courierArtPose(now, opts = {}) {
  const stride = Math.max(-10, Math.min(10, Number(opts.stride) || 0));
  const pace = Math.max(0, Math.min(1, Number(opts.pace) || Math.abs(stride)/7));
  const swing = Math.max(0, Math.min(1, Number(opts.swing)/330 || 0));
  const dash = Math.max(0, Math.min(1, Number(opts.dash)/220 || 0));
  const mounted = Boolean(opts.mounted);
  const action = Math.sin(Math.PI*swing);
  const ready = opts.danger ? 1 : 0;
  const bob = mounted ? 0 : Math.abs(stride)*.16 + Math.sin(now/430)*.36 - 2*ready;
  const lean = mounted ? 1 : dash*5 + pace*1.5 + ready*2;
  const arms = [-1,1].map(side=>{
    const left = side < 0;
    const shoulder = [side*12,lean,46+bob];
    const elbow = [side*(left?17:19),lean - side*stride*.2 + (left?1:4+action*8),36+bob];
    const hand = left ? [-16,lean + 4 + stride*.3,28+bob] : [21 + action*5,lean+8+action*17,35+bob+action*8];
    return {shoulder,elbow,hand};
  });
  const feet = [-1,1].map(side=>{
    const s = side * stride;
    const lift = mounted ? 0 : Math.max(0,s)*.35;
    const foot = [side*(6.5+ready*2), mounted ? 6 : s+side*ready*3, 4+lift];
    return {foot, knee:[side*6.5, (mounted?7:s*.60)+lean*.3, mounted?15:16+bob], hip:[side*6.2,lean*.2,29+bob]};
  });
  const right=arms[1].hand;
  const staffTip=[right[0] + 8 + action*13 + ready*4, right[1]+2+action*17+ready*5, right[2]+25-action*7-ready*2];
  const staffFoot=[right[0]-5-action*9, right[1]-3-action*12, right[2]-25+action*9];
  return {stride,pace,swing,dash,bob,lean,arms,feet,staffTip,staffFoot,mounted};
}

function capePanels(mesh, now, pose) {
  const {bob,lean,pace,dash}=pose;
  const ripple = (i, k) => Math.sin(now/210+i*.83+k*.6) * (1.1+pace*2.2+dash*2.5);
  // Seven columns round the back of the body, then spread into a short
  // wind-swept hem. The contour leaves the front and legs unobscured.
  const rows=[
    Array.from({length:7},(_,i)=>{const a=-1.32+i*.44;return [Math.sin(a)*15,lean-3-Math.cos(a)*8,48+bob-Math.abs(i-3)*.45]}),
    Array.from({length:7},(_,i)=>{const a=-1.22+i*.4067;return [Math.sin(a)*(16+pace*2),lean-6-Math.cos(a)*7+ripple(i,1)*.5,34+bob+Math.abs(i-3)*.7]}),
    Array.from({length:7},(_,i)=>{const a=-1.18+i*.3933;return [Math.sin(a)*(22+pace*4)+ripple(i,2),lean-9-Math.cos(a)*(9+pace*7+dash*5),16+bob+Math.abs(i-3)*1.8+ripple(i,2)*.65]})
  ];
  for(let row=0;row<2;row++)for(let i=0;i<6;i++) {
    mesh.face([rows[row][i],rows[row][i+1],rows[row+1][i+1],rows[row+1][i]], mesh.tint(CAPE[i], row===0?1.08:.96));
  }
  // Real gold binding, and an embroidered tideglass diamond on the back.
  const hem=rows[2];
  mesh.stroke(hem.map(p=>[p[0],p[1]-.30,p[2]+.65]),"#efbf7a",2.2);
  // A small side patch, not covered by the courier's central satchel.
  for(const i of [1,5]) {
    const mid=rows[1][i];const r=mid[0], f=mid[1]-.55,z=mid[2]-3;
    mesh.face([[r-2.8,f,z],[r,f-.5,z+4.6],[r+2.8,f,z],[r,f-.55,z-4.6]], "#f8d99a");
    mesh.stroke([[r,f-.8,z+2.5],[r,f-.8,z-2.5]],"#99603e",1);
  }
}

function courierSatchel(mesh, bob, lean) {
  // A bevelled leather messenger pack, lashings, dispatch scroll and
  // copper Tideglass crest: especially visible in rear and side views.
  mesh.rings([[0,lean-11,30+bob,8,4.0],[0,lean-12.4,36+bob,11,5.5],[0,lean-11.8,44+bob,10,4],[0,lean-10.8,47+bob,7.5,3]],"#b17a48",8);
  mesh.face([[-9,lean-16.8,45+bob],[9,lean-16.8,45+bob],[8,lean-18,40+bob],[0,lean-18.3,37+bob],[-8,lean-18,40+bob]],"#dea962");
  mesh.stroke([[-9,lean-17.1,44+bob],[-8,lean-18.3,40+bob],[0,lean-18.8,37+bob],[8,lean-18.3,40+bob],[9,lean-17.1,44+bob]],"#674734",1.2);
  for(const r of [-5,5]) {
    mesh.face([[r-1,lean-17.6,33+bob],[r+1,lean-17.6,33+bob],[r+1,lean-18.2,43+bob],[r-1,lean-18.2,43+bob]],"#654632");
    mesh.box(r,lean-18.4,36+bob,3,1.2,3.2,BRASS);
  }
  mesh.gem(0,lean-18.9,39+bob,2.6,5,"#83d8c8",4);
  jointedTube(mesh,[-13,lean-9.7,34+bob],[-14,lean-10.5,51+bob],2.9,2.9,"#ddc59a",8);
  jointedTube(mesh,[-13.4,lean-10,39+bob],[-13.7,lean-10,41.5+bob],3.2,3.2,"#893f32",8);
}

export function drawCourierArt(mesh, now, opts = {}) {
  const pose = courierArtPose(now, opts);
  const {bob,lean,arms,feet,staffFoot,staffTip}=pose;
  const hair = "#563d30";
  // Separate trousers and boots, actual hip-knee-ankle articulation rather
  // than two tall vertical strips underneath a robe.
  for(const leg of feet) {
    jointedTube(mesh,leg.hip,leg.knee,4.5,3.9,"#41545a");
    jointedTube(mesh,leg.knee,leg.foot,3.8,3.6,"#34444a");
    const [r,f,z]=leg.foot;
    mesh.rings([[r,f+1,z-3.6,4.8,7.2],[r,f+1.9,z-.8,4.9,7.6],[r,f,z+3,4.5,5.2],[r,f-1,z+7.8,4,4]],LEATHER,8);
    mesh.rings([[r,f-1,z+6.5,4.2,4.3],[r,f-1,z+8,4.2,4.3]],opts.gear>=2?"#5ba9aa":"#a77b52",6);
  }
  mesh.rings([[0,lean*.3,24+bob,10.3,6.4],[0,lean*.55,33+bob,11.2,7.7],[0,lean,44+bob,14.5,8],[0,lean,50+bob,8.4,5.7]],CLOTH,8);
  mesh.rings([[0,lean*.5,29+bob,11.8,8.3],[0,lean*.55,33.3+bob,11.8,8.3]],"#805238",8);
  mesh.gem(0,lean+8.6,29.5+bob,3.8,5.2,BRASS,4);
  mesh.face([[-8,lean+7.9,45+bob],[-5,lean+8.9,47+bob],[8,lean+8.5,34+bob],[5,lean+9.1,32+bob]],"#b07d4f");
  capePanels(mesh,now,pose);

  for(let i=0;i<arms.length;i++) {
    const {shoulder,elbow,hand}=arms[i];
    jointedTube(mesh,shoulder,elbow,5.7,4.4,i===0?"#a84938":"#406971",8);
    jointedTube(mesh,elbow,hand,4.3,3.2,"#43666a",6);
    const cuff=hand.map((v,j)=>v+(elbow[j]-v)*.27);
    jointedTube(mesh,cuff,hand,3.8,3.5,"#a26d43",7);
    jointedTube(mesh,hand,[hand[0],hand[1]+1,hand[2]-2],3.35,2.6,"#d5aa7d",6);
  }
  // Cream cowl and contrasting cap, cheeks and a deliberately visible face.
  mesh.rings([[0,lean,49+bob,8.8,6.9],[0,lean,52.2+bob,10.8,7.6],[0,lean,55+bob,7.1,6.2]],"#e1c18d",10);
  mesh.rings([[0,lean+1,53+bob,5.9,5.8],[0,lean+1.2,57+bob,9,7.6],[0,lean+.3,67+bob,10.2,8],[0,lean-.3,71+bob,7.3,6.4]],"#d6a983",10);
  mesh.rings([[0,lean-2,58+bob,10,7.4],[0,lean-2.8,68+bob,10.4,8.5],[0,lean-2.4,73+bob,8.6,7.3]],hair,10);
  mesh.face([[-7,lean+6.8,56+bob],[7,lean+6.8,56+bob],[8.1,lean+7.9,64+bob],[5.4,lean+7.3,68+bob],[-5.4,lean+7.3,68+bob],[-8.1,lean+7.9,64+bob]],"#e3b98c");
  for(const side of [-1,1]){
    mesh.face([[side*3-1.55,lean+8.3,63+bob],[side*3+1.55,lean+8.3,63+bob],[side*3+1.45,lean+8.3,61.5+bob],[side*3-1.45,lean+8.3,61.5+bob]],"#344c51");
    mesh.face([[side*3-.5,lean+8.38,62.8+bob],[side*3+.3,lean+8.38,62.8+bob],[side*3+.3,lean+8.38,62+bob],[side*3-.5,lean+8.38,62+bob]],"#f7e6c6");
  }
  mesh.face([[0,lean+8,64+bob],[-1.4,lean+9.7,59+bob],[1.4,lean+9.7,59+bob]],"#c9956f");
  mesh.stroke([[-2.7,lean+7.8,57.5+bob],[2.7,lean+7.8,57.5+bob]],"#945d50",1);
  // Weather cap: soft crown and overhanging broad brim, badge on the front.
  mesh.rings([[0,lean+.1,66.5+bob,12.4,10.9],[0,lean-.1,68.4+bob,12.6,11.2],[0,lean-.6,70+bob,10.8,8.4]],"#7e3d32",10);
  mesh.rings([[0,lean-.6,69.9+bob,10.5,8.4],[0,lean-1.2,74.5+bob,10.1,8.2],[-1,lean-2,78+bob,7.5,6],[-1.8,lean-3,79.5+bob,3,3.4]],"#c36447",10);
  mesh.gem(0,lean+9.1,69.7+bob,2.4,4.8,BRASS,4);
  // Loose scarf tails flow away from the back, keeping the upper-body
  // outline readable even in the side-on screenshot poses.
  const flutter=Math.sin(now/165)*2.8;
  mesh.face([[-7,lean-6,54+bob],[-11,lean-8,51+bob],[-25,lean-15-pose.pace*7,46+bob+flutter],[-24,lean-16-pose.pace*7,51+bob+flutter]],"#efd2a0");
  mesh.stroke([[-7,lean-6,54+bob],[-15,lean-10,51+bob],[-24,lean-16-pose.pace*7,51+bob+flutter]],"#f7dfb2",1.5);
  courierSatchel(mesh,bob,lean);

  // The staff follows the hand as the simulation swings. A mounted courier
  // keeps the familiar lantern clipped to the satchel, avoiding mast overlap.
  if (!pose.mounted) {
    jointedTube(mesh,staffFoot,staffTip,1.8,1.5,"#8a5d3a",7);
    const [r,f,z]=staffTip;
    mesh.glow?.(r,f,z+4,14,opts.gear?"#a3fff1":"#ffe3a3");
    mesh.lantern(r,f,z-3,opts.gear?"#a3fff1":"#ffe3a3");
    mesh.gem(r,f,z+3,2.4,8.8,opts.gear?"#d2fff3":"#fff1c6",5);
  } else {
    mesh.glow?.(11,lean-13,33+bob,11,opts.gear?"#a3fff1":"#ffe3a3");
    mesh.lantern(11,lean-13,26+bob,opts.gear?"#a3fff1":"#ffe3a3");
  }
}
