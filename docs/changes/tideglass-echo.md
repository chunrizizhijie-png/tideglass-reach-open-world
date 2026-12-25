# Tideglass Echo · a playable memory walk

The Gold Path remains the main quest. A courier who collects any actual
tideglass shard can discover a separate violet lantern on Saltshore beach.
After the first shard, **press H beside the Echo lantern**, then walk through
the three revealed violet rings toward Lanternwick. A ghostly trail of
footsteps follows the last courier's route; every completed point lights its
lantern, reveals a memory, and exposes the next point. Restore the last ring
to receive **18 coins and full stamina**, once per journey. H while active
reports the distance to the current ring. The side route never locks movement
or replaces the story destination.

All positions are ordinary game-world coordinates. The source is (700,2160),
close to the actual beach shard; the three rings are (820,2010), (950,1900),
(1150,1710). Their center-to-center path is dry and can be walked in under five
seconds at base movement speed, excluding exploration/activation. The real
proximity check is 55 world pixels. Riders and open overlays do not advance it.

The 2D canvas and perspective mesh queue draw from the same state/positions:
a violet ribbon and moving footsteps, glowing next-ring marker, and permanently
lit lanterns after restoration. No fake screenshot pose or external files.
The map marks the Echo separately from the golden quest route.

Old v1 checkpoints without the optional tideglass-echo part get a dormant
memory; new saves retain valid stage 0–4. The original eight tasks, 24 shard
IDs, core save format and other expansion parts are unchanged. The shared
save validator rejects malformed stage values before mutating live fields.

Verification: node --test tests/tideglass-echo.test.mjs (dry route, activation,
ring order, ride/overlay guards, reward-once, optional save migration, atomic
rejection, perspective geometry). Regenerate the classic entry at integration
with node tools/build-file-entry.mjs.
