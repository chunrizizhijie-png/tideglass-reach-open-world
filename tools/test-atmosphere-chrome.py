# Optional developer QA only: Python Playwright + installed desktop Google Chrome.
# Example: python tools/test-atmosphere-chrome.py D:/review-temp/tideglass
import sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
target = Path(sys.argv[1]).resolve()
target.mkdir(parents=True, exist_ok=True)
url = (root / "game/index.html").as_uri()
with sync_playwright() as p, tempfile.TemporaryDirectory(dir=target) as profile:
    context=p.chromium.launch_persistent_context(profile, channel="chrome", headless=True, viewport={"width":1280,"height":800}, device_scale_factor=1)
    page=context.pages[0]
    errors=[]; external=[]; failed=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("request",lambda r:external.append(r.url) if r.url.startswith(("http:", "https:", "ws:", "wss:")) else None)
    page.on("requestfailed",lambda r:failed.append(r.url))
    def pixels():
        return page.evaluate("""()=>{let c=document.querySelector('canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            let n=0,p=new Set();for(let i=0;i<d.length;i+=148){if(d[i+3]>0)n++;p.add((d[i]<<16)|(d[i+1]<<8)|d[i+2])}return [n,p.size]}""")
    for name in ["village","drive","map","lighthouse",""]:
        page.goto(url+("?shot="+name if name else ""),wait_until="load")
        page.wait_for_function("document.querySelector('canvas').getContext('2d').getImageData(300,300,1,1).data[3]===255")
        page.wait_for_timeout(80)
        n,colors=pixels();assert n>1000 and colors>90,(name,n,colors)
        if name:page.screenshot(path=str(target/(name+".jpg")),type="jpeg",quality=88)
        print(name or "playable",n,colors)
    # Compare one local terrain patch before and after the map toggle (not just any animation).
    patch="()=>Array.from(document.querySelector('canvas').getContext('2d').getImageData(320,228,32,32).data)"
    before=page.evaluate(patch);page.keyboard.press("m");page.wait_for_timeout(150)
    after=page.evaluate(patch);assert sum(x!=y for x,y in zip(before,after))>500
    page.keyboard.press("m");page.keyboard.down("d");page.wait_for_timeout(350);page.keyboard.up("d")
    print("Chrome",context.browser.version,"file:// direct open; offline",len(external),"failed requests",failed,"errors",errors)
    assert not errors and not external and not failed
    context.close()
