# Review round 1: four renders before posting

Reviewed 2026-11-11 from 1 fps contact sheets, 2.5–10 fps strips around hooks, climaxes and loop seams, full-res frames (1080 wide, also checked at 386 px phone scale), `ebur128`, band-split RMS and `showspectrumpic`. Benchmarked against the anchor reel (algorithmbattles, 33.5 s) and `engagement.md` / `market.md`. Coordinates are 1080x1920 master pixels.

## Cross-cutting problems (fix once, in the renderer)

1. **Critical text sits in the caption/UI zone (y > 1320).** Every event pill is drawn at y≈1400–1475: METEOR INCOMING, X ELIMINATED, PHOTO FINISH!. Bottom-row labels sit at y≈1305–1380, including the eventual winner in three of the four videos (GAMBLER in the war, DFS in the maze, the RADIX panel in the sort). TikTok's caption and username will sit on top of them. The y 1480–1920 band below them is empty in all four.
   Fix: drop the event pills and instead make the kicker line (y≈320, e.g. "4 ALGORITHMS · 1 ARENA") a live event ticker that swaps to "METEOR INCOMING", "HUNTER ELIMINATED", "PHOTO FINISH!" at 72 px+. Move the bottom labels into a top label block, or pull the arena up and shrink it about 60 px.
2. **Audio hole at the loop seam.** The last 0.4 s RMS is -39 (sort), -52 (maze), -50 (war) and -52 dB (duel). The first 0.4 s is -36 / -26 / -25 / -28 dB, against a body of about -15 dB. The reference opens at -17.5 dB, the same as its body.
   Fix: render the tail at full bed level and crossfade it into the head (the research spec), so frame 0 is loud on every replay.
3. **Quiet intros.** Momentary loudness is about -22 LUFS for 0–4 s in the war and -22 to -24 for 0–5 s in the duel (about 8 dB under the body). The sort has a thin riser and no beat until 1.6 s; the maze has only a sine sweep until 1.7 s. The research asks for "clearly audible by 1.5 s".
   Fix: start the beat and melody at full level on frame 0.
4. **True peak is -1.0 to -1.2 dBTP on all four** (spec ≤ -1.5). Add a true-peak limiter at -1.5 on the master. Integrated loudness is already on target (-14.1 to -14.3 LUFS).
5. **Static scrim seam on end boards.** The results-board dim layer stops under the header, so there is a hard horizontal edge at y≈520–528 in the sort (21–25 s) and the maze (21–24 s). It looks cheap. Dim the whole frame or feather the scrim edge.
6. **Loop crossfade overlaps UI.** For about 0.3–0.4 s at each loop, the end-state labels overlap the start-state labels (war/duel: "GAMBLER 2100%", "2%T 02%"). Fade the labels out before crossfading the arena, then fade the start labels in.

---

## 1. Sorting race (s181, 25.1 s): **5/10**

**What works:** a strong question hook at frame 0 (WHICH SORTING ALGORITHM / FINISHES FIRST?, about 100 px yellow), six labelled panels, an identical array (fair and legible), a nice ×5 SPEED pill, and the Bogo "STILL SHUFFLING… ETA 10^66 YRS" gag.

**Highest-impact fixes**
1. **The question is answered at 6.2 s of 25 s.** Radix finishes 1st at 6.2 s; the "PHOTO FINISH!" at 9.3–11.6 s is for **2nd place** (Merge 9.8 s vs Quick 10.2 s), and 75% of the runtime plays out after the hook question is resolved. Either (a) pick a seed and op weights where 1st place is the photo finish at about 60–70% of runtime (Merge vs Quick within 0.3 s, Radix close behind), or (b) keep Radix but slow everything so it lands at about 15 s, and cut the 2nd–5th places into a ≤2 s ×5 montage.
2. **Nobody can tell who is ahead.** There's no progress readout, and Radix (LSD passes) looks like the *most random* panel until 5.4 s, then snaps sorted in 0.6 s. Add a live "% sorted" chip next to each name (e.g. QUICK SORT 64%), the same template as the maze and war, with a leader highlight. Keep the Radix "out of nowhere" twist, but let the % show it jumping.
3. **The two most important panels are in UI zones.** The bottom row (y 1207–1485) holds RADIX (the winner's 1ST badge at y≈1370) and BOGO. The Bogo punchline box (x 470–880, y 1270–1460) sits under the caption, and the right column extends to x=952, so the tall sorted end of BUBBLE and BOGO is under the TikTok like/comment rail for y>840. Fix: put the title on one line (WHICH SORT FINISHES FIRST?, about 84 px) to free about 120 px, move the grid up to y≈430–1250, and inset it to x 80–880.
4. **The Bogo gag is back-loaded and its box is misaligned.** It only appears at 19–21 s, after many viewers have left, and the box is shifted about 58 px left, overlapping the Radix panel border at x 470–495. Make it a running gag from 2 s: a "shuffles: 1,204…" counter ticking up in the Bogo panel, paid off with the ETA line. Centre the box inside its panel.
5. **Dead air and a static end.** There's about 1 s of near-silence at 20.5–21.5 s (momentary -27 LUFS), then a static FINAL RESULTS board for 4 s (21–25 s) that still reads "FINISHES FIRST?". Keep the board ≤1.5 s, change the headline to "RADIX SORT WINS", and shorten the silence to ≤0.3 s or replace it with a comic sting.
6. Optional: six contenders split attention; market data favours 1v1 or a small cast. A Quick vs Merge vs Bogo three-way would read faster.

**Verdict:** polished, but the race is over before the story starts. Fix the finish order and add a progress readout before posting.

---

## 2. Maze race (s230, 24.5 s): **6/10**

**What works:** a 4-fold symmetric maze (visibly fair), corner labels with live %, an **upset winner (DFS beats A\*)** that's great comment bait, and the 20 s frame (four neon solution paths converging on the centre), the best single image of the batch and the obvious cover frame.

**Highest-impact fixes**
1. **The first 2 seconds are grey.** From 0 to 1.75 s there's only the maze carving itself (grey lines on navy, no team colour), "GO!" at 1.75–2.5 s, and the first coloured cells at about 2 s. Start with the maze pre-built and the four searches already moving on frame 0, keeping the hook text. Shows the race moving within 3 s, as in `engagement.md` (a).
2. **The photo finish is invisible on a phone.** At 13.6–15.4 s the decisive action is two white heads within about 60 px of a 22 px goal dot at (510, 918); on the phone that's about 20 px. Add a 2× punch-in or inset magnifier on the centre plus slow motion during PHOTO FINISH, and make the goal a 60 px white/gold flag or trophy with a pulsing ring. It's currently yellow, the same colour as A\*, which implies the goal belongs to A\*.
3. **The % is unexplained and looks scripted.** All four read 2%, 5%, 10%, 12%, 21% in lockstep for 0–4 s (symmetric maze), and the winner shows 98%, then "1ST" (it never hits 100%). Label it "% TO CENTER", say why the numbers match ("SAME MAZE, ROTATED ×4" as the kicker), and snap the winner to 100% on finish.
4. **37% of the runtime comes after the winner.** DFS wins at 15.4 s; then come ×4 SPEED for 3rd/4th (16–19.5 s), a path reveal (19.5–21 s) and a ROOMS EXPLORED board (21–24.4 s). Cut the ×4 section to ≤1.5 s, hold the neon-paths frame for 1.5 s, and loop from it rather than from a text board.
5. **The end board mislabels the ranking.** "ROOMS EXPLORED" is ordered by finish place (the numbers just happen to be monotonic). Retitle it "FINISH ORDER" with rooms as the stat, or drop it. Also brighten the explored fills: A\* rgb(171,148,70), BFS (51,155,183) and Greedy (53,167,118) all sit at luma 0.53–0.58, so the race phase looks muted next to the territory videos.

**Verdict:** the best story (an underdog upset) wrapped in the weakest opening and an unseeable finish. Cut it to about 16 s and it could be the best Shorts performer.

---

## 3. Territory war (s121, 34.4 s): **6/10**

**What works:** the closest match to the proven niche template (circle arena, four named characters, live % with a leader badge). There's motion and colour on frame 0, about five lead changes in 0–14 s, a meteor hazard, JACKPOT callouts that give GAMBLER a personality, and strikethrough "OUT" labels. Gambler winning feeds the "let's go gambling" meme.

**Highest-impact fixes**
1. **The meteor is wasted.** It lands at 12.2 s on the Flood/Gambler border while they're tied at 32/32, costs both about 2%, the crater heals in about 2 s, and the outcome is unchanged. The pill still says "METEOR INCOMING" after impact (12.4 s). Fire it at about 20–22 s on a clear leader (Gambler at 45%+) so it costs about 10% and hands Flood a comeback window. That's the "hazard flips the lead" beat behind 3 of the niche's top 4 TikToks. Change the pill to "DIRECT HIT!" on impact.
2. **The back third drags.** From about 14 s to the end the lead never changes, and 22–33 s is 11 s of yellow monotonically eating blue (Flood 35% → 0). Either engineer a late Flood surge (fix 1) or fast-forward the endgame (×3 pill, as in the sort and maze) so the whole video is about 26 s.
3. **The winner reveal is unreadable.** At 32.6–34 s, "GAMBLER" is white rgb(254,238,131) on yellow rgb(253,253,87), about 1.05:1; only the thin brown stroke reads. "TAKES IT ALL" is yellow on yellow. Use near-black text on the winner's colour, or a dark 70% band behind the text.
4. **Palette and labels.** SERPENT (luma 0.81) vs GAMBLER (0.94) and FLOOD (0.47) vs HUNTER (0.59) both differ by less than 0.15 luma. Green vs yellow is also a classic red-green colour-blind confusion pair. The FLOOD label rgb(66,103,240) on black (luma 0.41) is the dimmest text on screen. Darken Serpent to about 0.6 luma or lift Flood's label to a light blue.
5. **Glitches.** At 22.6 s a JACKPOT! label spawns at x≈30–320, overhanging the arena edge and the left safe margin, half-transparent. Clamp callouts inside the arena. Confetti dots draw over the GAMBLER label (5.5 s, (330,1360)); keep particles behind the UI. HUNTER is a dead slot: it peaks at 11% at 2 s, holds 2% from 6 s, and is out at 14 s. Either give it a moment or swap in a stronger fourth.

**Verdict:** the right format with live % that the reference lacks. Move the meteor to where it matters, cut the 11 s tail, and make the winner readable.

---

## 4. Territory duel (s52, 33.0 s): **6/10**

**What works:** 1v1 (the niche's best-performing TikTok format, a 282K vs 102K median). It's genuinely close, within about 3% from 0 to 25 s, with a lead flip about 3 s after the meteor (Gambler 39→37, Serpent leads by 15–16 s). The template is clear, and the jackpot rhythm keeps Gambler visible.

**Highest-impact fixes**
1. **The decisive swing looks like a rendering glitch.** At 25.8–27.0 s Serpent goes 47% → 64% in 1.2 s while Gambler's lower half dithers from yellow to green speckle. There's no callout, no SFX (the spectrogram shows nothing at 26 s) and no visible cause. Make it an event: outline the cut-off pocket, flash it, flip it in a wave, use slow motion, put "SURROUNDED!" on the kicker line, and add a big SFX hit.
2. **There's a narrative gift sitting right there.** Gambler hits JACKPOT! at 25.0–25.6 s, *immediately* before the collapse. Frame it as "ALL IN…" then "BUST!": the "let's go gambling / aw dang it" meme writes the comments for you.
3. **Green vs yellow is the weakest pair possible for a duel.** Luma is 0.81 vs 0.94 (Δ0.13), they're a red-green colour-blind confusion pair, and from 15–25 s the territories interleave into speckle, so at phone scale you can't tell who's ahead without reading the %. For duels, pick hues at least 0.3 luma apart (e.g. Serpent magenta or blue against Gambler yellow).
4. **The 8 s stalemate is visually static.** From 17–25 s the % wobbles 41–46 vs 40–43, but the map looks the same each second. Add a thin tug-of-war bar under the title (green|yellow split at the current %): the most readable "who's winning" device for 1v1. Pull the meteor or a second hazard into this window.
5. **Small issues.** The leader badge highlights one side at exact ties (2.0 s: SERPENT [8%] vs 8% GAMBLER). Show one decimal or highlight neither. Names appear twice within 200 px ("SERPENT VS GAMBLER" plus the label row); fold the % into the title line and free about 70 px. "TAKES IT ALL" is shown at 93% with grey unclaimed holes; fill them or say "WINS". The full-screen confetti storm (30–33 s) breaks the motion-entropy rule.

**Verdict:** the highest-ceiling video in the batch. Make the comeback legible and fix the colours, and it's the one to lead with.

---

## Audio notes (from metrics; I could not listen)

| | I (LUFS) | TP (dBTP) | LRA | <150 Hz RMS | 300 Hz–3 kHz RMS | Notes |
|---|---|---|---|---|---|---|
| sort | -14.2 | -1.1 | 6.0 | -23.1 | -21.0 | Riser only 0–1.6 s; ~1 s hole at 20.5–21.5 s |
| maze | -14.1 | -1.2 | 4.9 | -21.7 | -21.2 | Sine sweep only 0–1.7 s; nice rising pitch line 2–15 s |
| war | -14.2 | -1.2 | 7.2 | **-19.0** | **-26.3** | Sub-bass 7 dB over the melody band; bed wall 22–32 s |
| duel | -14.3 | -1.0 | 7.4 | **-19.6** | **-26.7** | Same imbalance |
| reference | -14.1 | -2.3 | 2.9 | -25.5 | -21.9 | Melody band leads by 3.6 dB; flat from frame 0 |

The war and duel spend their loudness budget below 150 Hz, which phone speakers barely reproduce. After loudness normalisation, the Mountain King melody (the comment-driving ID hook) will sound thin. Fix: high-pass the bed at about 100–120 Hz, cut the sub-kick about 6 dB, and raise the 500 Hz–3 kHz melody 3–4 dB. Then re-normalise to -14 LUFS with a -1.5 dBTP limiter.

---

## Ranking by expected views (after the fixes above; before them, all four are mid)

1. **Territory duel.** It's the proven 1v1 format, the race is genuinely close, and the Gambler jackpot-then-bust story writes its own comments. Its blockers (an unexplained collapse, green/yellow colours) are cheap to fix.
2. **Territory war.** A 4-way circle with live % is the template behind the 9.9M, 1.45M and 1.07M territory shorts and algorithmbattles' best YouTube video. It's held back by an inconsequential meteor and an 11 s monotone ending that will cost completion.
3. **Maze race.** The DFS-beats-A\* upset and the neon-paths cover are strong share and comment material. The grey 2 s opening and the invisible photo finish hurt the swipe-away rate. A 15–16 s recut could overtake #2 on Shorts, where 11–20 s clips peak.
4. **Sorting race.** It's the most polished-looking, but the hook question is answered at 6 s and the climax is a race for 2nd. Six panels with no progress readout is hard to follow, and the best joke (Bogo) arrives at 19 s, inside the caption zone.
