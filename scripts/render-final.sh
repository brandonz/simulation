#!/usr/bin/env bash
# Re-render the 7 finished episodes (60 fps masters + 30 fps Instagram/TikTok cuts) into out/,
# then rebuild out/index.html. Seeds are the casted (most dramatic) ones; output is deterministic.
set -euo pipefail
cd "$(dirname "$0")/.."
npx tsx videos/sorting-race/index.ts --seed 181
npx tsx videos/maze-race/index.ts --seed 230
npx tsx videos/territory-war/index.ts --seed 47
npx tsx videos/territory-duel/index.ts --seed 140
npx tsx videos/glass-core/index.ts --seed 45
npx tsx videos/polyrhythm/index.ts --seed 1
npx tsx videos/double-or-add/index.ts --seed 1
npx tsx scripts/gallery.ts
