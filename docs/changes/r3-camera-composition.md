# Round 3 — route-aware live camera framing

The courier still starts at Saltshore Harbor, at the same dry land position.
Instead of centering the viewport on every character, the camera lets the road
and landmarks ahead share the frame. Standard desktop play gets a slightly
wider scene (at most 14% zoom-out), while menus, quest HUD and pointer targets
remain at native canvas resolution. Compact windows retain their original
scene scale to keep labels readable.

Changing the objective eases the framing offset over a short interval; the
camera tracks the courier immediately so controls never feel delayed. All
camera coordinates are clamped to the existing world, and no checkpoint data
or world positions are changed. Mouse movement maps CSS coordinates through
the same projection, including high-resolution windows with capped canvases.

Play normally with WASD / arrows or hold the mouse to walk. The normal opening
view shows the actual courier, harbor, first reachable shard and watchtower.
The existing village screenshot now frames the town's northern roofs above
the courier instead of cutting them off. A plain `?shot=opening` URL freezes
the true starting state for a genuine browser screenshot; it does not move
the courier or fabricate progress.

Validation: `node --test tests/camera.test.mjs`. Regenerate the classic offline
entry with `node tools/build-file-entry.mjs` when merging.
