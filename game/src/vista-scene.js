// Small dependency-free perspective painter for real world-coordinate meshes.
// The simulation stays authoritative; this module only renders projected
// geometry, clipping faces/segments against the camera's near plane.
import { guidanceLayout } from "./quest-guidance.js";
const TAU = Math.PI*2;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));

function clippedFace(vertices,near) {
  const result=[];
  for(let i=0;i<vertices.length;i++){
    const a=vertices[i],b=vertices[(i+1)%vertices.length];
    const ai=a.z>=near, bi=b.z>=near;
    if(ai)result.push(a);
    if(ai!==bi){
      const f=(near-a.z)/(b.z-a.z);
      result.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:near});
    }
  }
  return result;
}

function cornerColor(colors,i) {
  if(typeof colors==="string")return colors;
  if(Array.isArray(colors))return colors[i%colors.length]||colors[0]||"#948b72";
  return (colors && (colors[["top","north","east","south","west"][i]]||colors.side||colors.front||colors.top))||"#948b72";
}

export function makeVistaScene(ctx,cam) {
  const faces=[],labels=[];
  const near=cam.near||12;
  const projectView=p=>({x:cam.cx+p.x*cam.focal/p.z,y:cam.cy-p.y*cam.focal/p.z,z:p.z});
  const cp=v=>cam.cameraPoint(v[0],v[1],v[2]||0);
  function poly(points,fill,stroke=null) {
    if(!Array.isArray(points)||points.length<3)return;
    const raw=points.map(cp);
    if(raw.every(p=>p.z<near)||raw.every(p=>p.z>2500))return;
    const clip=clippedFace(raw,near);
    if(clip.length<3)return;
    const projected=clip.map(projectView);
    if(projected.every(p=>p.x< -30)||projected.every(p=>p.x>cam.w+30)||projected.every(p=>p.y< -30)||projected.every(p=>p.y>cam.h+30))return;
    faces.push({kind:"face",points:projected,fill,stroke,depth:clip.reduce((s,p)=>s+p.z,0)/clip.length});
  }
  function line(points,color,width=2) {
    for(let i=1;i<points.length;i++){
      let a=cp(points[i-1]),b=cp(points[i]);
      if(a.z<near&&b.z<near)continue;
      if(a.z<near||b.z<near){
        if(a.z<near){const f=(near-a.z)/(b.z-a.z);a={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:near}}
        else{const f=(near-b.z)/(a.z-b.z);b={x:b.x+(a.x-b.x)*f,y:b.y+(a.y-b.y)*f,z:near}}
      }
      const A=projectView(a),B=projectView(b);
      if((A.x< -30&&B.x< -30)||(A.x>cam.w+30&&B.x>cam.w+30)||(A.y< -30&&B.y< -30)||(A.y>cam.h+30&&B.y>cam.h+30))continue;
      faces.push({kind:"line",points:[A,B],fill:color,width,depth:(a.z+b.z)/2});
    }
  }
  function box(x,y,z,w,d,h,colors) {
    const a=x-w/2,b=x+w/2,c=y-d/2,e=y+d/2,k=z+h;
    poly([[a,c,k],[b,c,k],[b,e,k],[a,e,k]],cornerColor(colors,0));
    poly([[a,c,z],[b,c,z],[b,c,k],[a,c,k]],cornerColor(colors,1));
    poly([[b,c,z],[b,e,z],[b,e,k],[b,c,k]],cornerColor(colors,2));
    poly([[b,e,z],[a,e,z],[a,e,k],[b,e,k]],cornerColor(colors,3));
    poly([[a,e,z],[a,c,z],[a,c,k],[a,e,k]],cornerColor(colors,4));
  }
  function cone(x,y,z,r,h,color,sides=8) {
    const colors=typeof color==="string"?[color]:color;
    const n=clamp(Math.round(sides),3,16);
    for(let i=0;i<n;i++){
      const a=i*TAU/n,b=(i+1)*TAU/n;
      poly([[x+r*Math.cos(a),y+r*Math.sin(a),z],[x+r*Math.cos(b),y+r*Math.sin(b),z],[x,y,z+h]],cornerColor(colors,i));
    }
  }
  function label(text,x,y,z,color="#fff") {
    const p=cam.project(x,y,z);
    if(!p||p.depth>1350||p.x<0||p.x>cam.w||p.y<0||p.y>cam.h)return;
    labels.push({text:String(text),...p,color});
  }
  function flush(drawLabels=true) {
    faces.sort((a,b)=>b.depth-a.depth);
    ctx.save();
    ctx.lineJoin="round";ctx.lineCap="round";
    for(const face of faces){
      const ps=face.points;
      ctx.beginPath();ctx.moveTo(ps[0].x,ps[0].y);
      for(let i=1;i<ps.length;i++)ctx.lineTo(ps[i].x,ps[i].y);
      if(face.kind==="line"){ctx.strokeStyle=face.fill;ctx.lineWidth=face.width;ctx.stroke();continue}
      ctx.closePath();ctx.fillStyle=face.fill;ctx.fill();
      if(face.stroke){ctx.strokeStyle=face.stroke;ctx.lineWidth=.8;ctx.stroke()}
    }
    if(drawLabels){
      const used=[], names=new Set();
      const {margin,cardWidth,map}=guidanceLayout(cam);
      // Map frame includes its heading and bottom legend. The left reserve
      // covers the normal two mission cards, without claiming the central
      // action/signal area; compact views may wrap the mission text.
      const panels=[
        {x:map.x-4,y:map.y-28,w:map.w+8,h:map.h+55},
        {x:margin-4,y:margin-4,w:cardWidth+8,h:cam.w<760?281:222},
      ];
      const overlap=(a,b,gap=4)=>a.x<b.x+b.w+gap&&a.x+a.w+gap>b.x&&a.y<b.y+b.h+gap&&a.y+a.h+gap>b.y;
      const fits=r=>r.y>=8&&r.y+r.h<=cam.h-8&&r.x>=6&&r.x+r.w<=cam.w-6;
      labels.sort((a,b)=>a.depth-b.depth);
      for(const l of labels){
        const key=l.text.trim().toLowerCase();
        if(names.has(key))continue;
        const size=l.depth<350?14:12;
        ctx.font="700 "+size+"px system-ui,sans-serif";
        ctx.textAlign="center";ctx.textBaseline="middle";
        const w=Math.min(260,ctx.measureText(l.text).width+18),h=size+12;
        const original={x:l.x-w/2,y:l.y-h/2,w,h};
        let r=original;
        if(!fits(r))continue;
        const panel=panels.find(o=>overlap(r,o));
        if(panel){
          // Keep a nearby landmark label attached by a short leader rather
          // than allowing a HUD panel to cut its text. If no small shift is
          // possible, omit the already occluded pill instead of floating it.
          const candidates=[
            {...r,y:panel.y+panel.h+5},
            {...r,x:panel.x-r.w-5},
            {...r,x:panel.x+panel.w+5},
            {...r,y:panel.y-r.h-5},
          ].sort((a,b)=>Math.hypot(a.x-original.x,a.y-original.y)-Math.hypot(b.x-original.x,b.y-original.y));
          const free=candidates.find(c=>fits(c)&&Math.hypot(c.x-original.x,c.y-original.y)<=52
            &&!panels.some(o=>overlap(c,o))&&!used.some(o=>overlap(c,o)));
          if(!free)continue;
          r=free;
        }
        if(used.some(o=>overlap(r,o)))continue;
        used.push(r);names.add(key);
        if(r!==original){
          ctx.strokeStyle="rgba(223,230,203,.68)";ctx.lineWidth=1.2;
          ctx.beginPath();ctx.moveTo(l.x,l.y);
          ctx.lineTo(r.x+w/2,r.y+h/2);ctx.stroke();
        }
        ctx.fillStyle="rgba(14,30,37,.83)";
        ctx.beginPath();ctx.roundRect(r.x,r.y,r.w,r.h,6);ctx.fill();
        ctx.fillStyle=l.color;ctx.fillText(l.text,r.x+w/2,r.y+h/2,w-12);
      }
    }
    ctx.restore();faces.length=0;labels.length=0;
  }
  return {cam,poly,line,box,cone,label,flush};
}
