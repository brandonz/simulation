# Case study: algorithmbattles "Circle Crossfire" (reel DezXKJlCUao)

Source file: `~/Downloads/media-saver/Video by algorithmbattles [DezXKJlCUao].mp4`. It was analysed with
ffprobe/ffmpeg using frames at 1–4 fps, a spectrogram, and EBU R128 loudness. It is the same video
as YouTube Short `auszwJWLAVM` (320K views as of 2026-11-10; see `market.md`).

## Technical
| Property | Value |
|---|---|
| Container / codecs | MP4, VP9 profile 0 (Instagram re-encode), HE-AAC 48 kHz stereo |
| Size / rate | 1080×1920, 60 fps, 33.5 s, ~1.8 Mb/s video |
| Loudness | −14.1 LUFS integrated; audio starts at 0.4 s |

## Structure
| Time | What happens |
|---|---|
| 0.0 s | An empty grey circular pixel arena (~200 cells across) on near-black. A 2×2 legend sits under it: RICOCHET (purple), RNG (green), EXPLORER (yellow), DFS (red). **No title text.** |
| 0.25 s | Motion starts. Each contender grows from a point on the rim. |
| 0–13 s | **Land grab.** Every algorithm has a distinct texture: Explorer does recursive straight-line subdivision (a grid), Ricochet draws bouncing ray lines, DFS makes a maze-like crawl, RNG is a blobby random growth. |
| 13–30 s | **War.** The territories eat each other. RNG starts slowest and steadily takes over, a comeback arc. Fronts look organic and infection-like. |
| 30–31 s | "FOLLOW FOR DAILY ALGORITHM BATTLES" fades in. The losers' names dim. |
| 31–33.5 s | The winner's name ("RNG") is stamped large over the legend. The circle is fully green, then it loops back to the empty arena. |

## Audio
The audio is dense, pitched, musical blips: discrete notes from roughly 200 Hz to 4 kHz with rich harmonics,
and a noise riser in the last ~2 s. Commenters identify melodies in this channel's audio (Hall of
the Mountain King, the "Pi song"), so growth events probably step through a melody.

## What works
- **Pick-a-side at t=0.** An empty arena plus named, colour-coded contenders. Viewers commit
  before anything happens, and the top comments are single-word picks.
- **Distinct visual personalities** make the algorithms read as characters.
- **A comeback arc** (the slow starter wins) holds viewers to the end.
- **The loop** back to the empty arena.
- **Satisfying, musical audio** tied to the action.

## Weaknesses we addressed in our versions
- **No live score.** Viewers cannot tell who is winning mid-battle. The 1M+ territory shorts all show a
  live % per contender, so ours do too, with a "leader" highlight.
- **No stated stakes or question.** Ours open with a question hook from frame 0 (research: Instagram
  measures skip rate over the first 3 s).
- **No discrete narrative beats.** Ours add a meteor strike on the leader at about 45% (the research's
  "plot twist" lever), jackpots, named eliminations with callouts, and slow-motion into the final knockout.
- **Small legend text** (about 38 px). Ours use 54 px or larger labels, inside the platform safe zones.
- **"Follow" end slate.** Research found end cards hurt the loop, so ours keep the loop clean and put
  the CTA in the caption.
