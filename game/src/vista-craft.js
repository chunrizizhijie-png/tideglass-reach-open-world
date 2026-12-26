// Tideglass craft: hand-painted coastal architecture drawn from world-space
// polygons. Decorative surfaces never alter the path, collision or quest
// geometry; near-field detail is bounded by the caller's distance tiers.
const TAU = 2 * Math.PI;
const TIMBER = "#72614e";
const TRIM = "#eee1c3";
const SLATE = "#39575c";

function plane(scene, at, x1, z1, x2, z2, color, depth = 0) {
  scene.poly([at(x1,z1,depth),at(x2,z1,depth),at(x2,z2,depth),at(x1,z2,depth)],color);
}

function timberLine(scene, at, a, b, color=TIMBER, width=2) {
  scene.line([at(a[0],a[1],1.0),at(b[0],b[1],1.0)],color,width);
}

function shutterWindow(scene, at, mid, z, h, wide, trim) {
  const w = wide / 2;
  plane(scene,at,mid-w-1.7,z-2,mid+w+1.7,z+h+1.6,trim,.8);
  plane(scene,at,mid-w,z,mid+w,z+h,"#3e5557",1.1);
  plane(scene,at,mid-w+1.3,z+1.6,mid+w-1.3,z+h-1.6,"#b2d5bf",1.3);
  plane(scene,at,mid-w+1.3,z+1.6,mid-.7,z+h-1.6,"#efd799",1.45);
  plane(scene,at,mid-.6,z+.4,mid+.6,z+h-.4,"#78694d",1.6);
  plane(scene,at,mid-w+.5,z+h*.53,mid+w-.5,z+h*.53+1.2,"#78694d",1.65);
  for (const side of [-1,1]) {
    const edge=mid+side*(w+2);
    plane(scene,at,edge,z+1,edge+side*4,z+h,"#527c71",1.4);
    timberLine(scene,at,[edge+side*.8,z+2],[edge+side*3,z+h-2],"#94a68a",.7);
  }
  plane(scene,at,mid-w-2.8,z-2.7,mid+w+2.8,z-.7,"#ab9773",1.9);
}

function cottageFace(scene, at, width, eave, sideGable, roofColor, near) {
  const half=width/2;
  // Whitewashed field panels capped by exposed structural timber.
  plane(scene,at,-half,5,half,9,"#a09e88",.6);
  plane(scene,at,-half,eave-5,half,eave,"#84694e",.7);
  for(const edge of [-half+2.8,half-2.8]) {
    plane(scene,at,edge-2.2,9,edge+2.2,eave-4,TIMBER,.7);
  }
  if(sideGable) {
    plane(scene,at,-half+5,18,-half+7,eave-9,TRIM,.8);
    plane(scene,at,half-7,18,half-5,eave-9,TRIM,.8);
    shutterWindow(scene,at,0,22,16,13,TRIM);
    // Gable rosette, a small diamond of sea-glass reflecting the light.
    scene.poly([at(-6,eave+6,1.3),at(0,eave+14,1.3),at(6,eave+6,1.3),at(0,eave+1,1.3)],"#d8e5c3","#687f71");
    if(near) {
      timberLine(scene,at,[-half+4,12],[-half+14,20],TIMBER,1);
      timberLine(scene,at,[half-4,12],[half-14,20],TIMBER,1);
    }
  } else {
    for(const pos of [-width*.29,width*.29]) shutterWindow(scene,at,pos,22,14,12,TRIM);
    plane(scene,at,-9,5,9,32,TIMBER,1.0);
    plane(scene,at,-6.3,6,6.3,30,"#b27953",1.3);
    plane(scene,at,-5,22,5,28,"#496b63",1.6);
    plane(scene,at,2,15,3.7,17.2,"#edcf8a",1.8);
    if (near) {
      for(const u of [-4.2,0,4.2]) timberLine(scene,at,[u,7],[u,20],"#714e3b",.8);
      for (const side of [-1,1]) {
        timberLine(scene,at,[side*(half-4),eave-6],[side*(half-14),eave-15],TIMBER,1.35);
        timberLine(scene,at,[side*(half-4),10],[side*(half-14),18],TIMBER,1.35);
      }
    }
  }
  // Brickwork is sparse and aligned, not noisy stippling.
  if(near) for(let i=-2;i<=2;i++) {
    const a=i*width/6;
    timberLine(scene,at,[a-3,6.5],[a+3,6.5],"#d0cab0",.85);
  }
}

export function queueCottageFacade(scene, cam, x, y, width, depth, shell, roofColor, dist) {
  if(dist>1350) return;
  // Render only facades that face this camera, so depth sorting never
  // exposes the decorations belonging to a hidden wall.
  const sy=cam.y<y?-1:1, sx=cam.x<x?-1:1;
  const wallY=y+sy*depth/2, wallX=x+sx*width/2;
  const yFace=(u,z,d)=>[x+u,wallY+sy*(d+.5),z];
  const xFace=(u,z,d)=>[wallX+sx*(d+.5),y+u,z];
  cottageFace(scene,yFace,width,shell.eave,false,roofColor,dist<700);
  cottageFace(scene,xFace,depth,shell.eave,true,roofColor,dist<700);
  if(dist>760)return;
  // Chimney-side awning kept within the former door step footprint.
  const frontY=wallY+sy*4;
  scene.poly([[x-12,wallY+sy,35],[x+12,wallY+sy,35],
    [x+11,frontY+sy*6,31],[x-11,frontY+sy*6,31]],"#527a74");
  scene.poly([[x-11,frontY+sy*6,31],[x+11,frontY+sy*6,31],
    [x+11,frontY+sy*6,28],[x-11,frontY+sy*6,28]],"#375e59");
  // Shadowed tile edges in staggered horizontal courses, highlights at
  // the exposed eaves. All on top of the roof rather than screen decals.
  for(const side of [-1,1]) {
    for(let row=1;row<=4;row++) {
      const u=row/5, yy=y+side*(depth/2+5)*u;
      const z=shell.ridge-(shell.ridge-shell.eave)*u+.65;
      scene.line([[shell.left-3,yy,z],[shell.right+3,yy,z]],"#694c3f",.9);
      if(dist<440) for(let j=0;j<5;j++) {
        const tx=shell.left+((j+.5+(row%2)*.4)/5.5)*width;
        const u2=(row+.39)/5;
        const y2=y+side*(depth/2+5)*u2;
        const z2=shell.ridge-(shell.ridge-shell.eave)*u2+.7;
        scene.line([[tx,yy,z],[tx,y2,z2]],"#e9caa0",.65);
      }
    }
    const yy=y+side*(depth/2+5);
    scene.line([[shell.left-4,yy,shell.eave+.4],[shell.right+4,yy,shell.eave+.4]],TRIM,2.2);
  }
}

function ring(scene,x,y,z,r,color,width=1.4,count=10) {
  const points=[];
  for(let i=0;i<=count;i++) {
    const a=i*TAU/count;
    points.push([x+Math.cos(a)*r,y+Math.sin(a)*r,z]);
  }
  scene.line(points,color,width);
}

export function queueGalleryCraft(scene,x,y,z,distance,t,lit) {
  // Eight cast gallery supports echo the eight facets of the lamp house.
  // Low detail retains the copper railing silhouette even on distant views.
  for(let i=0;i<8;i++) {
    const a=i*TAU/8;
    const nx=Math.cos(a),ny=Math.sin(a),px=-ny,py=nx;
    scene.poly([[x+nx*14+px*3,y+ny*14+py*3,z-16],
      [x+nx*30+px*3,y+ny*30+py*3,z-3],
      [x+nx*30-px*3,y+ny*30-py*3,z-3],
      [x+nx*14-px*3,y+ny*14-py*3,z-16]],"#647c6e");
    scene.box(x+nx*27,y+ny*27,z,1.8,1.8,8,"#3c5c57");
  }
  ring(scene,x,y,z+8.2,27,"#d4b377",1.55,8);
  ring(scene,x,y,z+2.4,27,"#3e6059",1.1,8);
  if(distance>850)return;
  for(let i=0;i<8;i++) {
    const a=(i+.5)*TAU/8, nx=Math.cos(a),ny=Math.sin(a),px=-ny,py=nx;
    // Facet centre of octagonal glass bay. Lens glints read as a vertical
    // strip inside the bronze windows, without claiming the beacon is lit.
    const r=17.4;
    const base=[x+nx*r,y+ny*r];
    const lensColor=lit?"#fff1b5":"#b0d4cf";
    scene.poly([[base[0]-px*5,base[1]-py*5,z+3],[base[0]+px*5,base[1]+py*5,z+3],
      [base[0]+px*3,base[1]+py*3,z+17],[base[0]-px*3,base[1]-py*3,z+17]],lensColor);
    scene.line([[base[0]-px*5,base[1]-py*5,z+6],[base[0]+px*5,base[1]+py*5,z+6]],"#8d9d86",.7);
  }
  // Functional-looking nautical weather vane, a clear roof finial.
  scene.line([[x,y,z+45],[x,y,z+59]],"#644f38",1.25);
  const angle=t*.00032,ax=Math.cos(angle)*13,ay=Math.sin(angle)*13;
  scene.line([[x-ax,y-ay,z+55],[x+ax,y+ay,z+55]],"#d7bc77",1.8);
  scene.poly([[x+ax*1.38,y+ay*1.38,z+55],[x+ax*.48,y+ay*.48,z+59],
    [x+ax*.48,y+ay*.48,z+51]],"#ad754e");
}

function rope(scene,a,b,z,color) {
  scene.line([[a[0],a[1],z],[a[0]*.67+b[0]*.33,a[1]*.67+b[1]*.33,z-4],
    [a[0]*.33+b[0]*.67,a[1]*.33+b[1]*.67,z-4],[b[0],b[1],z]],color,1.15);
}

export function queueHarborRoofCraft(scene,x,y,z,distance,t) {
  // Sturdy timber brackets and gilded anchor motif make the ferry gate
  // immediately recognizable from either direction.
  for (const side of [-1,1]) {
    const yy=y+side*13;
    scene.line([[x-49,yy,z-1],[x+49,yy,z-1]],TRIM,2.5);
    for(const s of [-1,1]) {
      const dx=s*40;
      scene.poly([[x+dx,yy,z-27],[x+dx,yy,z-5],[x+dx-s*21,yy,z-5]],"#b18c58");
      scene.line([[x+dx,yy+side*.4,z-26],[x+dx-s*21,yy+side*.4,z-5]],TIMBER,1.6);
    }
    const plateY=yy+side*1.8;
    scene.poly([[x-19,plateY,z-12],[x+19,plateY,z-12],
      [x+17,plateY,z+2],[x-17,plateY,z+2]],"#315c5b",TRIM);
    // Maritime emblem (original geometric ornament, not text or an icon).
    scene.line([[x,plateY+side*.3,z-10],[x,plateY+side*.3,z+0]],"#d9be79",1.8);
    scene.line([[x-7,plateY+side*.3,z-6],[x,plateY+side*.3,z-10],
      [x+7,plateY+side*.3,z-6]],"#d9be79",1.8);
    scene.line([[x-3,plateY+side*.3,z-2],[x+3,plateY+side*.3,z-2]],"#d9be79",1.5);
  }
  if(distance>780)return;
  for (const side of [-1,1]) {
    for(let q=1;q<4;q++) {
      const f=q/4,yy=y+side*18*f,zz=z+20*(1-f)+.8;
      scene.line([[x-51,yy,zz],[x+51,yy,zz]],"#355f60",1.3);
    }
  }
  // A short string of canvas signal flags above the awning's ridge.
  for(const s of [-1,1]) scene.box(x+s*46,y,z+20,2,2,19,"#695641");
  const cloth=["#d6b76f","#427f81","#b36e59","#e9d7b8","#4f8b82"];
  for(let i=0;i<5;i++) {
    const px=x-36+i*18,pz=z+36-Math.sin(i*Math.PI/4)*4;
    const sway=Math.sin(t*.002+i*1.1)*3.6;
    scene.poly([[px,y,pz],[px+12,y,pz],[px+6,y+sway,pz-13]],cloth[i]);
    if(i<4)scene.line([[px,y,pz],[px+18,y,z+36-Math.sin((i+1)*Math.PI/4)*4]],TIMBER,.8);
  }
  scene.line([[x-46,y,z+38],[x-36,y,z+36]],TIMBER,.8);
  scene.line([[x+36,y,z+36],[x+46,y,z+38]],TIMBER,.8);
}

export function queueWharfCraft(scene,x,seaY,distance) {
  if(distance>1100)return;
  // Preserve deck width and open end. Mooring posts and ropes remain
  // on its edge, not across the traversable path.
  for(const side of [-1,1]) {
    const px=x+side*32;
    for(let py=2200;py<seaY+70;py+=46) {
      scene.box(px,py,4,5.5,5.5,18,"#745b40");
      scene.box(px,py,21,8,8,2,"#aa8961");
      if(py+46<seaY+70)rope(scene,[px,py],[px,py+46],16,"#ceb889");
    }
  }
  for (const s of [-1,1]) {
    const px=x+s*40,py=seaY+54;
    scene.box(px,py,1,10,12,6,"#6a7565");
    scene.box(px,py,7,6,8,6,"#626b58");
  }
}

export function queueCourtCraft(scene,x,y,distance) {
  if(distance>1050)return;
  // Broken geometric floor mosaic sits inside the existing court platform.
  // A deliberate subdued teal (not combat-warning orange) keeps rings clear.
  const cx=x,cy=y+8;
  for(let i=0;i<8;i++) {
    const a=i*TAU/8,b=(i+1)*TAU/8;
    scene.poly([[cx+Math.cos(a)*30,cy+Math.sin(a)*20,6.2],
      [cx+Math.cos(b)*30,cy+Math.sin(b)*20,6.2],
      [cx+Math.cos(b)*36,cy+Math.sin(b)*26,6.2],
      [cx+Math.cos(a)*36,cy+Math.sin(a)*26,6.2]],i%2?"#718f87":"#a2b4a5");
  }
  // Stone chancel paving avoids the route and stays below the boss actor.
  for(let ix=-3;ix<=3;ix++) {
    for(let iy=-1;iy<=2;iy++) {
      const px=x+ix*20+(iy%2)*6,py=y+iy*17;
      if(Math.hypot(px-x,py-y)<38)continue;
      scene.poly([[px-9,py-7,6.08],[px+9,py-7,6.08],
        [px+9,py+7,6.08],[px-9,py+7,6.08]],(ix+iy)%3?"#b7c1ad":"#a1b29f");
    }
  }
  // Etched bands and verdigris damage on the existing front columns.
  for(const dx of [-72,-48,48,72]) {
    const h=dx===-72?62:87;
    for(let z=18;z<h;z+=18) {
      scene.box(x+dx,y-28,z,15.4,20.4,1.5,"#7f998c");
    }
    const side=x+dx;
    scene.line([[side-4,y-17.7,15],[side-4,y-17.7,h]],"#dae0c9",1.2);
    scene.line([[side+4,y-17.7,15],[side+4,y-17.7,h]],"#93aa99",1.2);
  }
}
