"""Real Chrome offline smoke test for Tideglass Reach, run on local checkout.
Requires Python Playwright + installed Chrome; no runtime internet. Not a screenshot producer.
Usage: python tools/check-offline.py [chrome.exe]
"""
from pathlib import Path
import os, sys, json, tempfile
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ENTRY = (ROOT / "game/index.html").as_uri()
CHROME = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("CHROME")
if not CHROME:
    paths = [Path(os.environ.get("PROGRAMFILES", "C:/Program Files")) / "Google/Chrome/Application/chrome.exe",
             Path(os.environ.get("PROGRAMFILES(X86)", "C:/Program Files (x86)")) / "Google/Chrome/Application/chrome.exe"]
    CHROME = next((str(p) for p in paths if p.is_file()), None)
if not CHROME:
    raise SystemExit("Set CHROME or pass the installed Google Chrome executable.")

def sampled_colors(page):
    return page.locator("#game").evaluate("""canvas => {
      const c=canvas.getContext("2d"), data=c.getImageData(0,0,canvas.width,canvas.height).data;
      const colors=new Set(); let opaque=0;
      for(let i=0;i<data.length;i+=4*97){
        if(data[i+3]) opaque++;
        colors.add([data[i],data[i+1],data[i+2],data[i+3]].join(','));
      }
      return {colors: colors.size, opaque, width:canvas.width,height:canvas.height};
    }""")

def run():
    errors, external, results = [], [], []
    with sync_playwright() as p:
        # Keep profile, cache and ephemeral work outside C: on Windows if checkout is elsewhere.
        with tempfile.TemporaryDirectory(prefix="chrome-smoke-",dir=ROOT.parent) as profile:
            context=p.chromium.launch_persistent_context(profile, executable_path=CHROME, headless=True,
                viewport={"width":1280,"height":800}, offline=True, args=["--disable-background-networking"])
            def check_request(request):
                if request.url.startswith(("http://","https://","ws://","wss://")):
                    external.append(request.url)
            context.on("request", check_request)
            page=context.pages[0]
            page.on("pageerror", lambda error:errors.append(str(error)))
            page.on("console",lambda msg: errors.append(msg.text) if msg.type=="error" else None)
            for pose in ["village","drive","map","lighthouse",""]:
                page.goto(ENTRY+("?shot="+pose if pose else ""),wait_until="load")
                page.wait_for_timeout(700)
                sample=sampled_colors(page)
                assert sample["colors"]>32 and sample["opaque"]>1000, (pose,"canvas appears blank",sample)
                assert page.locator("#game").is_visible(), (pose,"canvas not visible")
                if not pose:
                    page.keyboard.down("d"); page.wait_for_timeout(700); page.keyboard.up("d")
                    for key in ["m","m","q","q","e","Space"]:
                        page.keyboard.press(key); page.wait_for_timeout(80)
                    sample=sampled_colors(page)
                    assert sample["colors"]>32
                results.append({"pose":pose or "start and inputs",**sample})
            context.close()
    print(json.dumps({"chrome":CHROME,"renders":results,"errors":errors,"external_requests":external},ensure_ascii=False,indent=2))
    assert not errors,errors
    assert not external,external

if __name__=="__main__":
    run()
