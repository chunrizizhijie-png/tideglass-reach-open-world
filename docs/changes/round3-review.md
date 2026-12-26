# Round 3 — Signal Weave and visual diversity

Base: the actual round-two submission, `15628e87cc04e6ce629f4add880d6698633ed682`.
Round two ranked 178 / 6,357. Round three prioritizes a readable playable
opening and a distinct, visually legible mechanic, rather than simply adding
more systems. A ranking improvement is a hypothesis; only blind scoring can
verify it.

## What changed and why

- Actual day/night landscapes: new world-anchored tide, terrain and angular
  mountain layers, with different blue-hour and sunny scenes.
- Coastal architecture and navigation: thinner roadside vegetation and
  identifiable harbor, tower, lighthouse and ruin details.
- Articulated courier, luminous Warden telegraphs and detailed sailcraft.
- Compact journal HUD with true task rewards, guidance and interaction hints.
- An illustrated map with real routes, locations and chart scale.
- A three-stage light-catching side challenge after the first shard: walk to
  each cyan lens, press E during its actual alignment window. No penalty for
  missing; 12 coins on completion, once per save. Gold story and violet Echo
  remain independent, optional, and fully playable.

## Real browser verification

Run `node tools/build-file-entry.mjs`, then `node --test tests/*.test.mjs`.
The integration passed all 65 tests before the final presentation polish.
The actual local `file://game/index.html` was tested in Chrome 151 with
keyboard, mouse, M map, V view toggle, T/K/L checkpoint and H Echo. The
first shard was acquired within 4 seconds in the integrated QA runs. All
three signal lenses were completed with actual keyboard input in 13.68 and
16.18 seconds at 1280×800 and 1920×1080 respectively, with exactly +12 coins.
The completed stage persists and checkpoints without the new field still
load. These timings are test observations, not guaranteed user performance.

The submitted screenshot candidates are direct Chrome images at 1280×800
(no image manipulation). Each is at most 256 KiB. `shots.json` specifies
the four reproducible poses. No external network, JS errors or modified
protected assets were observed. There is no claim about a future rank.

## Handoff

Review changes on the new branch, do not merge blindly. The official
owner/session and submission process remains the responsibility of the
designated reviewer. Keep `vendor/makefun-game.ts`, `.makefun/owner.json`,
`LICENSE`, and the three README badges unchanged. Use real supported
agent-session evidence and recapture from the final landed commit.
