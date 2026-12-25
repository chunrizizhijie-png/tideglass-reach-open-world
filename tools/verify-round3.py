#!/usr/bin/env python3
"""Offline release regression: actual desktop Chrome, v1 saves, files and dossier.

Run at repository root: python3 tools/verify-round3.py --chrome /path/to/chrome
Requires Playwright for Python and Pillow for screenshot-header validation only.
Pass --packaging-only for the no-browser subset; no game dependency is added.
The fixture was captured using trusted T, K keypresses in Chrome on c2047a2.
"""
import argparse
import copy
import hashlib
import json
import os
from pathlib import Path
import statistics
import subprocess
import tempfile
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parent.parent
KEY = "tideglass-reach:waybill:v1"
BASE = "c2047a2"


def command(*args, env=None, capture=False):
    return subprocess.run(args, cwd=ROOT, env=env, check=True,
                          capture_output=capture).stdout


def verify_packaging():
    from PIL import Image
    command("node", "tools/build-file-entry.mjs", "--check")
    tests = sorted(str(p.relative_to(ROOT)) for p in (ROOT / "tests").glob("*.test.mjs"))
    # No audio playback or generation is part of this check.
    tests = [p for p in tests if Path(p).name not in {"music.test.mjs", "sfx.test.mjs"}]
    command("node", "--test", *tests)
    for rel in ("vendor/makefun-game.ts", ".makefun/owner.json", "LICENSE"):
        old = command("git", "show", f"{BASE}:{rel}", capture=True)
        assert (ROOT / rel).read_bytes() == old, f"protected file changed: {rel}"
    old_readme = command("git", "show", f"{BASE}:README.md", capture=True).decode()
    readme = (ROOT / "README.md").read_text()
    for line in old_readme.splitlines():
        if line.startswith("[![") and "make.fun/badge/" in line:
            assert line in readme, f"protected README badge missing: {line}"
    shots = json.loads((ROOT / "shots.json").read_text())
    pictures = sorted(p.name for p in (ROOT / "screenshots").iterdir()
                      if p.suffix.lower() in (".jpg", ".jpeg", ".png"))
    assert 3 <= len(pictures) <= 4
    assert sorted(s["name"] for s in shots) == pictures, "shots.json mismatch"
    for name in pictures:
        path = ROOT / "screenshots" / name
        with Image.open(path) as im:
            assert im.format in {"JPEG", "PNG"}
            assert max(im.size) <= 1280 and min(im.size) >= 480, (name, im.size)
            im.verify()
        assert 0 < path.stat().st_size <= 262144, (name, path.stat().st_size)
    with tempfile.TemporaryDirectory(prefix="tideglass-release-") as tmp:
        dirs = [Path(tmp) / v for v in ("run1", "run2")]
        hashes = []
        for output in dirs:
            command("node", "main.ts", env={**os.environ, "MAKEFUN_OUTPUT_DIR": str(output)})
            assert (output / "game" / "index.html").is_file()
            hashes.append(hashlib.sha256((output / "dossier.json").read_bytes()).hexdigest())
        assert hashes[0] == hashes[1], "dossier not deterministic"
        expected = sorted(p.relative_to(ROOT / "game") for p in (ROOT / "game").rglob("*")
                          if p.is_file())
        actual = sorted(p.relative_to(dirs[0] / "game") for p in (dirs[0] / "game").rglob("*")
                        if p.is_file())
        assert expected == actual, "game tree differs in package"
        for rel in expected:
            assert (ROOT / "game" / rel).read_bytes() == (dirs[0] / "game" / rel).read_bytes()
        print("PASS deterministic dossier", hashes[0], flush=True)
    print("PASS build, non-audio unit tests, protected files, screenshot caps and package tree", flush=True)


def browser_fixture():
    # A progressed v1 save: keep the baseline's exact enemy roster and vessel
    # positions, alter only documented game-state values. For legacy migration,
    # omit the two optional round-two parts.
    full = json.loads((ROOT / "tests/fixtures/c2047a2-waybill-v1.json").read_text())
    full["p"].update(x=1420, y=1420, hp=78, stamina=91, coins=97, facing=-1)
    full.update(quest=5, taken=[0, 3, 9, 18],
                discovered=["harbor", "village", "windmill"],
                masts=["quay", "green"], trips=2, day=0.22)
    full["parts"]["combat"]["sparks"] = 2
    full["parts"]["provisions"] = dict(fish=4, ore=3, meals=2, delivered=1)
    full["parts"]["east-relay"] = dict(tide=True, lens=True, lit=True)
    full["parts"]["encounters"] = {
        "seed": 424242, "serial": 2, "completed": 1, "cooldown": 0,
        "lastSite": "dune-flotsam",
        "active": dict(site="harbor-flotsam", id=2, left=30000, progress=0, mask=1, started=False),
    }
    full["parts"]["marsh-chimes"]["stage"] = 2
    legacy = copy.deepcopy(full)
    legacy["parts"].pop("encounters")
    legacy["parts"].pop("marsh-chimes")
    return full, legacy


def verify_browser(chrome, capture_dir=None):
    from playwright.sync_api import sync_playwright
    full, legacy = browser_fixture()
    uri = (ROOT / "game/index.html").as_uri() + "?view=2d"
    failures, external = [], []
    allowed_tree = (ROOT / "game").resolve()
    # Isolate browser playback: don't instantiate any audio synthesis while
    # exercising navigation/saves. The actual renderer/input handlers remain.
    silent_and_frame_probe = """
      Object.defineProperty(window, 'AudioContext', {value: undefined});
      Object.defineProperty(window, 'webkitAudioContext', {value: undefined});
      window.__qaFrames = [];
      const mark = t => { window.__qaFrames.push(t);
        if (window.__qaFrames.length > 360) window.__qaFrames.shift();
        requestAnimationFrame(mark); };
      requestAnimationFrame(mark);
    """
    if capture_dir:
        capture_dir.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=chrome, headless=True,
                                    args=["--no-sandbox", "--disable-dev-shm-usage", "--mute-audio"])
        for width, height in [(1280, 800), (1920, 1080)]:
            context = browser.new_context(viewport=dict(width=width, height=height), service_workers="block")
            context.add_init_script(silent_and_frame_probe)
            page = context.new_page()
            page.on("pageerror", lambda err: failures.append(str(err)))

            def check_request(req):
                url = urlparse(req.url)
                if url.scheme in {"http", "https", "ws", "wss"}:
                    external.append(req.url)
                elif url.scheme == "file":
                    if not Path(unquote(url.path)).resolve().is_relative_to(allowed_tree):
                        external.append(req.url)

            page.on("request", check_request)
            page.on("websocket", lambda ws: external.append(ws.url))
            context.route("http://**/*", lambda route: route.abort())
            context.route("https://**/*", lambda route: route.abort())
            page.goto(uri)
            page.wait_for_function("window.__qaFrames.length >= 10", timeout=12000)
            page.wait_for_timeout(500)

            def put(data):
                page.evaluate("([k,v])=>localStorage.setItem(k,JSON.stringify(v))", [KEY, data])

            def saved():
                return page.evaluate("k=>JSON.parse(localStorage.getItem(k))", KEY)

            def key(k):
                page.keyboard.press(k)
                page.wait_for_timeout(80)

            def snapshot():
                key("k")
                data = saved()
                assert data and data["version"] == 1, "K did not save v1 in route book"
                return data

            def unchanged(actual, expected, fields=("version", "p", "cart", "boat", "quest",
                                                    "taken", "enemies", "discovered", "masts",
                                                    "trips", "day")):
                for field in fields:
                    assert actual[field] == expected[field], f"Mismatch in {field}"
                for part, data in expected["parts"].items():
                    assert actual["parts"][part] == data, f"Mismatch in checkpoint part {part}"

            # Fresh game must save through actual trusted keys. Legacy reload
            # is initiated via the same L key a player presses.
            key("t")
            snapshot()
            put(legacy)
            key("l")
            restored = snapshot()
            unchanged(restored, legacy)
            assert restored["parts"]["marsh-chimes"]["stage"] == 0
            assert restored["parts"]["encounters"]["serial"] == 0
            # Newer v1 retains the active encounter and chime puzzle progress.
            put(full)
            key("l")
            restored = snapshot()
            unchanged(restored, full)
            # A malformed optional part must not partially apply a core coin change.
            corrupt = copy.deepcopy(full)
            corrupt["p"]["coins"] = 999999
            corrupt["parts"]["marsh-chimes"]["stage"] = 11
            put(corrupt)
            key("l")
            unchanged(snapshot(), restored)

            # Movement keys cannot leak beneath open route-book or map.
            page.keyboard.down("d")
            page.wait_for_timeout(450)
            page.keyboard.up("d")
            unchanged(snapshot(), restored)
            key("t")
            key("m")
            page.keyboard.down("d")
            page.wait_for_timeout(450)
            page.keyboard.up("d")
            key("t")
            before = snapshot()
            assert before["p"]["x"] == restored["p"]["x"], "map leaked held movement"
            # Trusted keyboard movement works after closing overlays.
            key("t")
            page.keyboard.down("d")
            page.wait_for_timeout(750)
            page.keyboard.up("d")
            key("t")
            walked = snapshot()
            assert walked["p"]["x"] > before["p"]["x"] + 15, "keyboard movement did not resume"
            # Trusted mouse hold walks toward the cursor, including viewports
            # above the internal canvas pixel cap. Aim right, away from HUD.
            key("t")
            page.mouse.move(width * 0.75, height * 0.53)
            page.mouse.down()
            page.wait_for_timeout(650)
            page.mouse.up()
            key("t")
            mouse = snapshot()
            assert mouse["p"]["x"] > walked["p"]["x"] + 8, "mouse walk did not move right"
            # Reload, then restore the user's actual most recent save.
            page.reload()
            page.wait_for_function("window.__qaFrames.length >= 10", timeout=12000)
            assert saved() == mouse, "boot unexpectedly changed a saved waybill"
            key("t")
            key("l")
            unchanged(snapshot(), mouse)
            # Screenshot poses must not overwrite the live journey.
            if width == 1280:
                poses = ["opening", "echo", "village", "drive", "map", "warden", "eastreach", "passage", "waybill", "lighthouse"]
                for pose in poses:
                    page.goto(f"{uri}&shot={pose}")
                    page.wait_for_function("window.__qaFrames.length >= 10", timeout=12000)
                    assert saved() == mouse, f"shot={pose} overwrote the real save"
                    if capture_dir:
                        page.screenshot(path=str(capture_dir / f"{pose}.png"))
            page.goto(uri)
            page.wait_for_function("window.__qaFrames.length >= 10", timeout=12000)
            page.wait_for_timeout(2000)
            frames = page.evaluate("window.__qaFrames.slice()")
            gaps = [b-a for a, b in zip(frames, frames[1:])]
            assert len(gaps) >= 10, "render loop stalled"
            print(f"PASS {width}x{height}: backward migration, full v1 restore, atomic corruption rejection, "
                  f"modal input, keyboard+mouse, reload; frame median {statistics.median(gaps):.1f}ms", flush=True)
            if capture_dir and width == 1280:
                page.screenshot(path=str(capture_dir / "normal-start.png"))
            context.close()
        browser.close()
    assert not external, external
    assert not failures, failures
    print("PASS no external requests or page errors (real Chrome file://)", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chrome", default=os.environ.get("CHROME"))
    parser.add_argument("--packaging-only", action="store_true")
    parser.add_argument("--browser-only", action="store_true")
    parser.add_argument("--capture-dir", type=Path, help="optional raw Chrome captures outside submission")
    args = parser.parse_args()
    if not args.browser_only:
        verify_packaging()
    if not args.packaging_only:
        if not args.chrome:
            parser.error("provide --chrome /path/to/chrome or CHROME")
        verify_browser(args.chrome, args.capture_dir)
