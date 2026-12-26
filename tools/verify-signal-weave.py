#!/usr/bin/env python3
"""Real Chrome keyboard-only relay playthrough and checkpoint QA.

Usage: python3 tools/verify-signal-weave.py --chrome /path/to/chrome
Only the real game entry, its normal inputs, and its save UI are used. The
legacy-checkpoint test removes solely the new optional field from a snapshot.
"""
import argparse
import copy
import json
import math
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

KEY = "tideglass-reach:waybill:v1"
ROOT = Path(__file__).resolve().parents[1]
LENSES = [(860,2120), (1020,2090), (1170,2005)]

def test(chrome, width=1280, height=800, captures=None):
    errors, external = [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=chrome,headless=True,
            args=["--no-sandbox","--disable-dev-shm-usage","--mute-audio"])
        context=browser.new_context(viewport={"width":width,"height":height},service_workers="block")
        context.add_init_script("""
            Object.defineProperty(window,'AudioContext',{value:undefined});
            Object.defineProperty(window,'webkitAudioContext',{value:undefined});
        """)
        page=context.new_page()
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.on("request",lambda req:external.append(req.url) if req.url.startswith(("http:","https:","ws:","wss:")) else None)
        context.route("http://**/*",lambda route:route.abort())
        context.route("https://**/*",lambda route:route.abort())
        uri=(ROOT/"game/index.html").as_uri()
        page.goto(uri)
        page.wait_for_function("document.querySelector('#game')?.dataset.signalStage==='0'")
        canvas=page.locator("canvas")
        def stage():return int(canvas.get_attribute("data-signal-stage"))
        def key(value):page.keyboard.press(value)
        def hold(value,ms):
            page.keyboard.down(value);page.wait_for_timeout(ms);page.keyboard.up(value)
        def snap():
            key("t");page.wait_for_timeout(45);key("k")
            raw=page.evaluate("key=>localStorage.getItem(key)",KEY)
            key("t")
            result=json.loads(raw)
            assert result["version"]==1
            return result
        def nav(point,tolerance=36):
            # Arrow moves in the chart's stable world axes. Ordinary T/K
            # checkpoint data measures progress, not an injected position.
            for _ in range(14):
                live=snap()
                dx=point[0]-live["p"]["x"];dy=point[1]-live["p"]["y"]
                if math.hypot(dx,dy)<tolerance:return live
                if abs(dx)>abs(dy):
                    action="d" if dx>0 else "a";delta=abs(dx)
                else:
                    action="s" if dy>0 else "w";delta=abs(dy)
                hold(action,max(65,min(850,(delta-8)/212.5*1000)))
            raise AssertionError(f"Could not walk to {point}: {snap()['p']}")
        started=time.monotonic()
        # Default playable third person: initial W approaches the highlighted
        # real shard. If the renderer runs slowly, W can continue in chart.
        assert canvas.get_attribute("data-view")=="3d"
        hold("w",650)
        before=snap()
        key("v");page.wait_for_function("document.querySelector('#game').dataset.view==='2d'")
        first=nav((780.5688,2185.1864))
        assert 21 in first["taken"] and first["parts"]["signal-weave"]=={"stage":0}
        first_sec=round(time.monotonic()-started,2)
        for idx,point in enumerate(LENSES):
            nav(point)
            # Visible ready cue is the same actual condition used by E.
            for _ in range(8):
                if stage()==idx+1:break
                page.wait_for_function("document.querySelector('#game').dataset.signalReady==='true'",timeout=18000)
                key("e");page.wait_for_timeout(110)
            assert stage()==idx+1,(idx,stage())
            live=snap()
            assert live["parts"]["signal-weave"]=={"stage":idx+1}
            if idx<2:assert live["p"]["coins"]==first["p"]["coins"]
        finished=snap()
        elapsed=round(time.monotonic()-started,2)
        assert finished["p"]["coins"]==first["p"]["coins"]+12
        assert finished["quest"]==first["quest"]
        key("e");assert snap()["p"]["coins"]==finished["p"]["coins"]
        # Save/load in normal gameplay: checkpoint part stays locked.
        page.reload();page.wait_for_function("document.querySelector('#game').dataset.signalStage==='0'")
        key("t");key("l");key("t")
        page.wait_for_function("document.querySelector('#game').dataset.signalStage==='3'")
        assert snap()["p"]["coins"]==finished["p"]["coins"]

        # Real preceding v1 schema (same save, absent optional expansion).
        legacy=copy.deepcopy(finished);legacy["parts"].pop("signal-weave")
        page.evaluate("([k,v])=>localStorage.setItem(k,JSON.stringify(v))",[KEY,legacy])
        key("t");key("l");key("t")
        page.wait_for_function("document.querySelector('#game').dataset.signalStage==='0'")
        assert snap()["taken"]==finished["taken"]

        for pose,want in [("signal",2),("beacon",3),("signal&view=2d",2)]:
            page.goto(uri+"?shot="+pose)
            page.wait_for_function("want=>document.querySelector('#game').dataset.signalStage===String(want)",arg=want)
            if captures:
                captures.mkdir(parents=True,exist_ok=True)
                page.screenshot(path=str(captures/(str(width)+"-"+pose.replace("&","-")+".jpg")),type="jpeg",quality=85)
        assert not errors,errors
        assert not external,external
        print(json.dumps({"viewport":[width,height],"first_shard_s":first_sec,"all_three_lenses_s":elapsed,
            "initial_3d_W_displacement":round(math.hypot(before["p"]["x"]-600,before["p"]["y"]-2140),1),
            "reward":finished["p"]["coins"]-first["p"]["coins"],
            "checkpoint":"completed persists; previous v1 accepted","poses":"signal/beacon/direct 2d",
            "external_requests":len(external),"js_errors":len(errors)}),flush=True)
        browser.close()

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--chrome",required=True)
    parser.add_argument("--capture-dir",type=Path)
    parser.add_argument("--both",action="store_true",help="also verify 1920x1080")
    opts=parser.parse_args()
    test(opts.chrome,captures=opts.capture_dir)
    if opts.both:test(opts.chrome,1920,1080,captures=opts.capture_dir)
