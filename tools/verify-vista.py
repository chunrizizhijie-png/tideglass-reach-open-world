#!/usr/bin/env python3
"""Actual Chrome regression for Tideglass Reach's dual-view renderer.

Run python3 tools/verify-vista.py --chrome /path/to/chrome
Optional --capture-dir writes unretouched real game screenshots for reviewer.
Uses real trusted keyboard/pointer input and the public user save UI. No debug
state injection other than putting authentic v1-schema fixtures in localStorage
(as if restoring an existing journey). It does not generate or play audio.
"""
import argparse
import copy
import io
import importlib.util
import json
import math
import os
from pathlib import Path
import statistics
from urllib.parse import unquote, urlparse

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
KEY = "tideglass-reach:waybill:v1"
spec = importlib.util.spec_from_file_location("baseline_qa", HERE / "verify-round3.py")
baseline = importlib.util.module_from_spec(spec)
spec.loader.exec_module(baseline)

# Browser-side frame and text observation only; actual rendering, movement,
# checkpoint and all game simulation remain unmodified.
INIT = """
Object.defineProperty(window, 'AudioContext', {value: undefined});
Object.defineProperty(window, 'webkitAudioContext', {value: undefined});
window.__vistaFrames = [];
window.__vistaText = [];
const monitor = t => {
  window.__vistaFrames.push(t);
  if(window.__vistaFrames.length > 360) window.__vistaFrames.shift();
  requestAnimationFrame(monitor);
};
requestAnimationFrame(monitor);
const originalText = CanvasRenderingContext2D.prototype.fillText;
CanvasRenderingContext2D.prototype.fillText = function(text, ...args) {
  if (this.canvas.id === 'game') {
    window.__vistaText.push(String(text));
    if(window.__vistaText.length > 1600) window.__vistaText.shift();
  }
  return originalText.call(this, text, ...args);
};
"""

def displacement(a,b):
    return math.hypot(a["x"]-b["x"], a["y"]-b["y"])

def close_coords(a,b,threshold=1e-5):
    assert displacement(a,b)<threshold, (a,b)

def same_core(actual, expected, exact=True):
    for field in ("version","p","cart","boat","quest","taken","enemies","discovered","masts","trips","day"):
        if exact:
            assert actual[field] == expected[field], (field,actual[field],expected[field])
    for part, data in expected["parts"].items():
        assert actual["parts"].get(part) == data, f"Restore mismatch in {part}"

def image_delta(a,b):
    from PIL import Image, ImageChops, ImageStat
    size=(80,50)
    a=Image.open(io.BytesIO(a)).convert("RGB").resize(size)
    b=Image.open(io.BytesIO(b)).convert("RGB").resize(size)
    return statistics.mean(ImageStat.Stat(ImageChops.difference(a,b)).mean)

def main(chrome, capture_dir, quick=False):
    from playwright.sync_api import sync_playwright
    uri=(ROOT/"game/index.html").as_uri()
    tree=(ROOT/"game").resolve()
    full,legacy=baseline.browser_fixture()
    errors,remote=[],[]
    frames_report={}
    if capture_dir:
        capture_dir.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=chrome,headless=True,
                                  args=["--no-sandbox","--disable-dev-shm-usage","--mute-audio"])
        for width,height in ([(1280,800)] if quick else [(1280,800),(1920,1080)]):
            context=browser.new_context(viewport={"width":width,"height":height},
                                        service_workers="block")
            context.add_init_script(INIT)
            context.route("http://**/*",lambda route: route.abort())
            context.route("https://**/*",lambda route: route.abort())
            page=context.new_page()
            page.on("pageerror",lambda e:errors.append(str(e)))
            def request(req):
                u=urlparse(req.url)
                if u.scheme in {"http","https","ws","wss"}:
                    remote.append(req.url)
                if u.scheme == "file" and not Path(unquote(u.path)).resolve().is_relative_to(tree):
                    remote.append(req.url)
            page.on("request",request)
            page.on("websocket",lambda ws:remote.append(ws.url))

            def mode(expected):
                page.wait_for_function("want=>document.querySelector('#game')?.dataset.view===want",
                                       arg=expected,timeout=20000)
            def go(url,expected="3d"):
                page.goto(url)
                mode(expected)
                page.wait_for_function("window.__vistaFrames.length>=8",timeout=20000)
            def key(k):
                page.keyboard.press(k)
                page.wait_for_timeout(70)
            def hold(k,ms=700):
                page.keyboard.down(k)
                page.wait_for_timeout(ms)
                page.keyboard.up(k)
                page.wait_for_timeout(60)
            def put(value):
                page.evaluate("([k,v])=>localStorage.setItem(k,JSON.stringify(v))",[KEY,value])
            def raw():
                return page.evaluate("k=>localStorage.getItem(k)",KEY)
            def saved():
                return json.loads(raw())
            def snap():
                key("k")
                data=saved()
                assert data["version"]==1
                return data
            def openbook():
                key("t")
                page.wait_for_function("window.__vistaText.some(s=>/Windpost passage/.test(s))",
                                       timeout=5000)
            def closebook():
                key("t")
            def load(data):
                put(data)
                key("l")
                got=snap()
                same_core(got,data)
                return got
            def current(next_mode):
                mode(next_mode)
                return next_mode
            def capture(name):
                data=page.screenshot(type="jpeg",quality=90)
                if capture_dir:
                    (capture_dir/f"{width}-{name}.jpg").write_bytes(data)
                return data
            def measure(label):
                page.evaluate("window.__vistaFrames.length=0")
                page.wait_for_timeout(2200)
                f=page.evaluate("window.__vistaFrames.slice()")
                assert len(f)>=8,f"render loop stalled at {label}: {len(f)} frames"
                delta=sorted(b-a for a,b in zip(f,f[1:]))
                med=statistics.median(delta)
                p95=delta[max(0,math.ceil(len(delta)*.95)-1)]
                frames_report[f"{width}x{height}/{label}"]={"median_ms":round(med,1),"p95_ms":round(p95,1),"samples":len(delta)}
                if med>50 or p95>125:
                    print("WARN slow headless frame pacing (shared runner):",label,round(med,1),round(p95,1),flush=True)

            go(uri)
            first3=capture("live-3d")
            assert page.evaluate("window.__vistaText.some(x=>/Find your first shard/i.test(x))"), "opening objective absent"
            openbook()
            fresh=snap()
            assert fresh["p"]["riding"]=="foot"
            legacy3=load(legacy)
            assert legacy3["parts"]["encounters"]["serial"]==0
            assert legacy3["parts"]["marsh-chimes"]["stage"]==0
            if "tideglass-echo" in legacy3["parts"]:
                assert legacy3["parts"]["tideglass-echo"]=={"stage":0}
            original=load(full)
            bad=copy.deepcopy(full);bad["p"]["coins"]=999999;bad["parts"]["marsh-chimes"]["stage"]=11
            put(bad);key("l");same_core(snap(),original)
            closebook()

            # Orbit changes the actual perspective without teleporting the courier.
            before_orbit=page.screenshot()
            hold(".",500)
            current("3d")
            after_orbit=page.screenshot()
            assert image_delta(before_orbit,after_orbit)>1.5,"orbit had no significant visible effect"
            openbook();orbit=snap()
            close_coords(orbit["p"],original["p"])
            closebook()

            # V toggles the live game, not just a screenshot query.
            key("v");current("2d")
            live2=capture("live-2d")
            assert image_delta(after_orbit,live2)>9,"view toggle did not substantially change the actual render"
            openbook();toggled=snap()
            close_coords(toggled["p"],orbit["p"])
            assert toggled["p"]["coins"]==orbit["p"]["coins"] and toggled["quest"]==orbit["quest"]
            assert toggled["taken"]==orbit["taken"],"toggles alter save state"
            closebook()

            # 2-D input compatibility; a held key in an overlay cannot leak.
            key("m");key("v");current("2d")
            hold("d",350)
            openbook();modal=snap()
            close_coords(modal["p"],toggled["p"])
            closebook();hold("d")
            openbook();walk2=snap()
            assert walk2["p"]["x"]>modal["p"]["x"]+12,"2D D movement changed/broken"
            closebook();key("v");current("3d");hold("w")
            openbook();walk3=snap()
            assert displacement(walk3["p"],walk2["p"])>12,"3D camera-relative W did not move player"
            closebook()
            # Pointer target well below the horizon; expected movement toward ground.
            page.mouse.move(width*.70,height*.72)
            page.mouse.down();page.wait_for_timeout(650);page.mouse.up()
            openbook();mouse=snap()
            assert displacement(mouse["p"],walk3["p"])>5,"3D mouse-hold walk failed"
            current("3d")
            closebook()

            if width==1280:
                # The optional new memory-trail mechanic is stored in the
                # same v1 checkpoint (older v1 saves default to stage 0).
                if "tideglass-echo" in legacy3["parts"]:
                    echo=copy.deepcopy(full)
                    echo["p"].update(x=700,y=2160)
                    echo["parts"]["tideglass-echo"]={"stage":0}
                    openbook();load(echo);closebook()
                    key("h");openbook();active=snap()
                    assert active["parts"]["tideglass-echo"]["stage"]==1,"H did not reveal Echo"
                    closebook();capture("echo-active-3d")
                    key("v");current("2d");openbook()
                    switched=snap()
                    assert switched["parts"]["tideglass-echo"]["stage"]==1
                    # Exercise resume on a legitimate progressed save beside
                    # the final ring. Walking the last few feet pays once.
                    final=copy.deepcopy(full)
                    final["p"].update(x=1150,y=1710)
                    final["parts"]["tideglass-echo"]={"stage":3}
                    load(final);closebook();page.wait_for_timeout(450)
                    openbook();paid=snap()
                    assert paid["parts"]["tideglass-echo"]["stage"]==4
                    assert paid["p"]["coins"]==final["p"]["coins"]+18
                    malformed=copy.deepcopy(paid)
                    malformed["p"]["coins"]=999999
                    malformed["parts"]["tideglass-echo"]["stage"]=99
                    put(malformed);key("l");same_core(snap(),paid)
                    closebook();key("v");current("3d");key("h")
                    openbook();again=snap()
                    assert again["p"]["coins"]==paid["p"]["coins"],"Echo reward paid twice"
                    assert again["parts"]["tideglass-echo"]["stage"]==4
                    closebook()
                # Real player interaction and shared combat state in both views.
                for view in ("3d","2d"):
                    current(view)
                    npc=copy.deepcopy(full);npc["p"].update(x=470,y=2080)
                    openbook();load(npc);closebook()
                    page.evaluate("window.__vistaText.length=0")
                    key("e")
                    page.wait_for_function("window.__vistaText.some(x=>/three nights ago|lighthouse went dark/i.test(x))",timeout=5000)
                    combat=copy.deepcopy(full);combat["p"].update(x=650,y=2000)
                    openbook();c0=load(combat);closebook()
                    key("Space");openbook();c1=snap()
                    assert c1["enemies"][-2]["hp"]<c0["enemies"][-2]["hp"], f"{view}: staff attack did not affect real enemy"
                    assert c1["parts"]["combat"]["sparks"]==3
                    closebook();key("x");openbook();c2=snap()
                    assert c2["parts"]["combat"]["sparks"]==0 and c2["enemies"][-2]["hp"]==0,f"{view}: pulse failed"
                    assert c2["p"]["coins"]>=c1["p"]["coins"]+6
                    closebook()
                    key("v")

                # Cart and skiff steer through the same simulation and survive
                # mode toggles and saves while riding.
                for kind,px,py in [("cart",2200,1780),("boat",620,2220)]:
                    current("3d")
                    fixture=copy.deepcopy(full);fixture["p"].update(x=px,y=py,riding="foot")
                    if kind=="cart":
                        fixture["cart"].update(x=2250,y=1780,angle=0)
                    openbook();load(fixture);closebook()
                    key("e");openbook();board=snap()
                    assert board["p"]["riding"]==kind,f"did not board {kind}"
                    close_coords(board["p"],board[kind])
                    closebook()
                    page.keyboard.down("w");page.keyboard.down("d")
                    page.wait_for_timeout(1000)
                    page.keyboard.up("d");page.keyboard.up("w")
                    openbook();driven=snap()
                    assert displacement(driven[kind],board[kind])>5,f"{kind} throttle did not move"
                    assert abs(driven[kind]["angle"]-board[kind]["angle"])>.01,f"{kind} steering did not turn"
                    close_coords(driven["p"],driven[kind])
                    if capture_dir:
                        closebook();capture(f"{kind}-3d-live");openbook()
                    closebook();key("v");current("2d")
                    openbook();switched=snap()
                    assert switched["p"]["riding"]==kind
                    close_coords(switched["p"],switched[kind])
                    put(switched);key("l");same_core(snap(),switched)
                    closebook();key("e");openbook();off=snap()
                    assert off["p"]["riding"]=="foot"
                    closebook();key("v")

                # Genuine flight from a discovered mast. It remains the same
                # route/trip bookkeeping and cannot be interrupted by V.
                flight=copy.deepcopy(full);flight["p"].update(x=1480,y=1420)
                flight["masts"]=["quay","green","sails"]
                openbook();start=load(flight);key("1")
                key("v");current("3d")
                page.wait_for_function("window.__vistaText.some(s=>/sailwing lands/i.test(s))",timeout=22000)
                openbook();landed=snap()
                assert landed["trips"]==start["trips"]+1
                close_coords(landed["p"],{"x":508,"y":1985},threshold=3)
                closebook()

            # Save from 3D, reopen explicitly in 2D, load and compare all
            # checkpoint fields; view itself must not be a new required part.
            current("3d");openbook();latest=snap();latest_raw=raw()
            go(uri+"?view=2d","2d")
            assert raw()==latest_raw,"fallback boot overwrote stored journey"
            openbook();put(latest);key("l");same_core(snap(),latest)
            closebook();measure("2d")
            key("v");current("3d");measure("3d")

            if width==1280:
                # All existing game poses are still actual 3-D renders. A
                # pose must not write a real save in either view.
                poses=["opening","echo","village","drive","map","warden","eastreach","passage","waybill","lighthouse"]
                expected_raw=raw()
                for pose in poses:
                    go(f"{uri}?shot={pose}")
                    assert raw()==expected_raw,f"shot={pose} overwrote live save"
                    capture(f"shot-{pose}")
                for pose in ("opening","map","warden"):
                    go(f"{uri}?shot={pose}&view=2d","2d")
                    assert raw()==expected_raw,f"2D shot={pose} overwrote live save"
                    capture(f"shot-2d-{pose}")
            context.close()
            print(f"PASS {width}x{height}: default/perspective toggle, orbit, modal isolation, both movement modes, v1 restore & atomic rejection, persisted journey",flush=True)
        browser.close()
    assert not errors,errors
    assert not remote,remote
    print("PASS zero external requests / zero JS errors; actual Chrome file://",flush=True)
    print(json.dumps(frames_report,indent=2),flush=True)
    if capture_dir:
        (capture_dir/"frame-report.json").write_text(json.dumps(frames_report,indent=2))

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chrome",default=os.environ.get("CHROME"))
    parser.add_argument("--capture-dir",type=Path)
    parser.add_argument("--quick",action="store_true",help="1280x800 only")
    parser.add_argument("--package",action="store_true",help="also run original packaging verification")
    args=parser.parse_args()
    if not args.chrome:
        parser.error("Provide --chrome or CHROME")
    if args.package:
        baseline.verify_packaging()
    main(args.chrome,args.capture_dir,args.quick)
