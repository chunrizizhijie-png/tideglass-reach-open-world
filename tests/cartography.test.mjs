import assert from "node:assert/strict";
import test from "node:test";
import { chartProject, chartScalePixels, isFullChart, surveyRoads, drawSurveyRoads, drawSurveyLandmark, paintSurveyFurniture } from "../game/src/cartography.js";
import { WORLD, LANDMARKS, ROAD, ROAD_NORTH, ROAD_WEST, LAKES } from "../game/src/world.js";
import { EAST_ROADS, LOCK_SPAN } from "../game/src/eastreach.js";

const frame = {x:80,y:64,w:1120,h:650};
const at = point => chartProject(frame.x,frame.y,frame.w,frame.h,point);
const recorder=()=>{
  const operations=[];
  const ctx=new Proxy({},{
    get(target,key){
      if(key in target)return target[key];
      return (...args)=>operations.push([key,...args]);
    },
    set(target,key,value){target[key]=value;return true}
  });
  return {ctx,operations};
};

test("the survey uses the even north-up map projection and real metre scale",()=>{
  assert.deepEqual(at([0,0]),[80,64]);
  assert.deepEqual(at([WORLD.w,WORLD.h]),[1200,714]);
  for(const p of LANDMARKS) {
    const [x,y]=at([p.x,p.y]);
    assert.ok(x>frame.x && x<frame.x+frame.w && y>frame.y && y<frame.y+frame.h);
    assert.equal(x,frame.x+p.x/WORLD.w*frame.w);
    assert.equal(y,frame.y+p.y/WORLD.h*frame.h);
  }
  const [x0]=at([0,0]),[x1]=at([1000,0]);
  assert.ok(Math.abs(chartScalePixels(frame.w,100)-(x1-x0))<1e-8);
  assert.ok(isFullChart(1120,650));
  assert.ok(!isFullChart(280,163));
  assert.ok(!isFullChart(720,160));
});

test("all eight roads use their exact live-world point sequences and bridges are real",()=>{
  const expected=[ROAD,ROAD_NORTH,ROAD_WEST,...EAST_ROADS];
  const original=JSON.stringify(expected);
  const roads=surveyRoads();
  assert.deepEqual(roads.map(r=>r.points),expected);
  assert.equal(roads.filter(r=>r.trunk).length,1);
  const {ctx,operations}=recorder();
  drawSurveyRoads(ctx,frame.x,frame.y,frame.w,frame.h);
  const lines=operations.filter(op=>['moveTo','lineTo'].includes(op[0]));
  const all=[];
  for(const road of expected)for(let coat=0;coat<3;coat++) {
    for(let i=0;i<road.length;i++)all.push([i?"lineTo":"moveTo",...at(road[i])]);
  }
  assert.deepEqual(lines,all);
  const [bx,by]=at([LOCK_SPAN.x,LOCK_SPAN.y]);
  const bw=LOCK_SPAN.w/WORLD.w*frame.w,bh=LOCK_SPAN.h/WORLD.h*frame.h;
  assert.ok(operations.some(op=>op[0]==="fillRect"&&op[1]===bx-bw/2&&op[2]===by-bh/2&&op[3]===bw&&op[4]===bh));
  assert.equal(JSON.stringify(expected),original);
});

test("every actual landmark gets bounded map glyphs without changing its coordinates",()=>{
  for(const place of LANDMARKS)for(const full of [false,true]) {
    const p=JSON.stringify(place);
    const {ctx,operations}=recorder();
    const centre=at([place.x,place.y]);
    drawSurveyLandmark(ctx,...centre,place,true,full);
    assert.deepEqual(operations.find(op=>op[0]==="translate"),["translate",...centre]);
    assert.equal(operations.filter(op=>op[0]==="save").length,operations.filter(op=>op[0]==="restore").length);
    const circles=operations.filter(op=>op[0]==="arc");
    assert.ok(circles.every(op=>op[3] <= (full?13:4)));
    assert.ok(full?circles.length>=1:operations.some(op=>op[0]==="arc"||op[0]==="rect"));
    assert.equal(JSON.stringify(place),p);
  }
});

test("survey furniture shows real lake names, explored places and 100 m without mutating progress",()=>{
  const state={discovered:new Set(["harbor","village"])};
  const {ctx,operations}=recorder();
  paintSurveyFurniture(ctx,frame.x,frame.y,frame.w,frame.h,state);
  const allText=operations.filter(op=>op[0]==="fillText").map(op=>op[1]);
  for(const lake of LAKES)assert.ok(allText.includes(lake.name));
  assert.ok(allText.includes("100 m"));
  assert.ok(allText.includes("COURIER'S CHART  ·  2/"+LANDMARKS.length+" SITES"));
  assert.deepEqual([...state.discovered],["harbor","village"]);
});
