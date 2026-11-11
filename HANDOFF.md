# Handoff: simulation (content engine) + social-tools (publishing & analytics)

Two repositories built on 2026-11-10/11 to run an original short-form channel of "satisfying"
algorithm and physics simulations on Instagram Reels and TikTok (YouTube Shorts optional).
This file is identical in both repos.

| Repo | What it is | State |
|---|---|---|
| `~/projects/simulation` | **algoreel**: a deterministic code→video engine (TypeScript, Skia canvas, ffmpeg, procedural audio) plus 7 finished episodes | 7 videos rendered; renders reproduce with `npm run render:all` |
| `~/projects/social-tools` | **socialctl**: a CLI, library and MCP server for the official Instagram and TikTok APIs (auth, publish, stats) | 32 commands and 23 tests passing against a fake API; **not yet run against live accounts** |
| `~/projects/media-saver` (pre-existing) | Downloads public reference videos for research | unchanged |

## Why
A channel needs two things: (1) a steady stream of **original, high-retention videos** in a niche
with proven demand, and (2) an **agent-operable publish → measure → iterate loop**. Reposts
and templated sameness are down-ranked (Instagram's originality rules, YouTube's
"inauthentic content" policy), so every video is generated from code with its own outcome.

## simulation: process and key decisions
**Process.**
1. Analysed the anchor reel (algorithmbattles; `research/case-study.md`).
2. Researched what wins (`research/market.md`) and platform rules (`research/engagement.md`).
3. Built the engine and rendered 4 algorithm-battle episodes.
4. A fresh-eyes reviewer scored them 5–6/10 (`research/review-round1.md`).
5. Applied round-2 fixes to the territory episodes.
6. Studied @odd_simulations (`research/odd-simulations.md`), added a physics engine and made 3 physics episodes.

**Decisions and reasons.**
- **Offline rendering (Skia → raw frames → ffmpeg), not screen recording.** Frame-perfect 60 fps, faster than real time, and identical every run.
- **Determinism everywhere.** A seeded RNG, plus sims stepped by *video time* (`TimeWarp`), so `plan()` runs the whole simulation headless before rendering. This enables **seed casting**: score hundreds of seeds and render the most dramatic (photo finishes, comebacks, lead changes, spaced eliminations).
- **Pacing as data.** `WarpBuilder` gives slow motion into close finishes, fast-forward through one-sided stretches, and freezes on wins.
- **Defaults taken from the research.**
  - Hook question visible on frame 0 and motion from frame 0.
  - Critical text inside the safe zone (y 288–1320; left of x≈880 below y 840), labels ≥ 44–56 px.
  - Audio at −14 LUFS with a −2.3 dBFS limiter.
  - Seamless loop crossfade.
  - A 30 fps derivative for IG/TikTok.
  - Team colours separated by brightness.
  - No end cards and no "comment X to vote".
- **Engagement levers built into the formats.**
  - Live % scoreboards and lead highlights.
  - Mid-match hazards (meteor on the leader).
  - "SURROUNDED!" and "JACKPOT… BUST!" story beats.
  - Meme characters (Bogo sort, the Gambler).
  - Recognisable public-domain melodies (Mountain King, Für Elise).
  - Maths reveals (×2 vs +30, polyrhythm arms).
- **Lessons learned.**
  - Never let renderer code touch simulation state: a shared cache once made a render diverge from its plan, and the territory format now warns on divergence.
  - Tune with headless sweeps before rendering.
  - Get an independent review: it caught text under the app UI, a silent loop seam, weak climaxes and red/green colour pairs.

**Assets** (`out/<id>/`; 60 fps master and `-30fps.mp4`; captions, hashtags and pinned comment in `*.meta.json`; gallery at `out/index.html`):

| Episode | Seed | Length | Hook | Status |
|---|---|---|---|---|
| territory-duel (SERPENT vs GAMBLER) | 140 | 30.6 s | "Who wins?", meteor flips the lead, jackpot→bust | round-2 fixed; reviewer's #1 pick |
| territory-war (4-way) | 47 | 32.7 s | "Who takes it all?", hunter rises, meteor, comeback | round-2 fixed |
| glass-core | 45 | 30.2 s | "Every broken pane = +1 ball. Will the core break?" | new, not yet reviewed |
| polyrhythm | 1 | 43.4 s | "When do they line up again?", perfect loop | new, not yet reviewed |
| double-or-add | 1 | 27.2 s | "×2 or +30?", overtake at the last gate | new, not yet reviewed |
| maze-race | 230 | 24.5 s | DFS upsets A* in a photo finish | **needs round-2 fixes** (see review) |
| sorting-race | 181 | 25.1 s | "Which sorting algorithm finishes first?" | **needs round-2 fixes** (1st place decided too early) |

New episodes: copy a `videos/*` module, or call a format factory (`videos/territory-war/format.ts` →
`territoryVideo({...})`). Run `--cast N` to pick seeds, `--contact 2` / `--still t --overlay` for QA,
and `--pace 1.4` for longer cuts with the same outcome.

## social-tools: process and key decisions
**Process.**
1. Designed an agent-first command registry.
2. Implemented Instagram (Graph API v27.0, Instagram Login) and TikTok (Login Kit v2, Content Posting, Display API).
3. A research agent verified every endpoint against the official docs (`docs/api-notes.md`); the code was reconciled with it.
4. Tested against a scriptable fake of both APIs.

**Decisions and reasons.**
- **Official APIs only; no account creation.** Neither platform has an API for creating accounts, and scripting sign-ups means defeating verification, against their terms. Humans create accounts and apps; the tools check they're ready (`*.account.info`).
- **Built for agents.**
  - One JSON envelope per call; stable error codes mapped to exit codes, each with `retryable`, `retryAfter` and a `hint`.
  - `socialctl commands` self-describes every command with schemas, and unknown parameters are rejected.
  - `--dry-run` on every write.
  - **Idempotency keys** backed by a local ledger, so a retry never double-posts (a crash mid-publish gives `CONFLICT` with the IDs).
  - An MCP server exposing the same commands.
  - Zero runtime dependencies; secrets are never printed.
- **Normalised `PostStats`** across platforms, plus a `stats.snapshot` JSONL time series for the feedback loop.
- Platform realities discovered and encoded:
  - Instagram local-file (resumable) upload is documented only for Facebook-Login apps; Instagram-Login profiles need a public `--video-url`.
  - TikTok unaudited apps post **SELF_ONLY** from **private** accounts only, and at most 5 users per 24 h.
  - TikTok access tokens last about 2 h (auto-refresh); refresh tokens rotate and expire 180 days after first issue.
  - `tt.videos.list` returns public videos only.
  - TikTok post IDs are int64, so a lossless JSON parser keeps them exact.
  - The Instagram daily publish cap is read live via `ig.limits`.

## The loop the two repos form
```
render (simulation)  →  media.inspect  →  *.publish.* --dry-run  →  publish with --idempotency-key
        ↑                                                                      ↓
 new episodes ← analysis (format, length, hook vs views/watch time/shares) ← stats.snapshot (hourly)
```

## Open items
- **Human-only:**
  - Create an Instagram Professional account and a TikTok account.
  - Create the Meta and TikTok developer apps (redirects: IG HTTPS; TikTok `http://127.0.0.1:*/callback/`).
  - Approve the OAuth consent screens.
  - Request the TikTok Direct Post audit (needed for public posts).
  - Provide public HTTPS hosting for Instagram video URLs, or link Instagram via Facebook Login.
- First live smoke test of socialctl: dry-run, then one private or test post.
- Round-2 fixes for maze and sorting, a reviewer pass on the 3 physics videos, and longer cuts (`--pace`) for Reels/TikTok (40–60 s performs best there).
- Grow the backlog: merge and crusher physics formats, 1v1 duels, rematches answering comments, new arenas.

---

## Prompt for the next agent

```
You are taking over a project whose goal is to build a successful short-form social media account
(Instagram Reels + TikTok; YouTube Shorts optional) around ORIGINAL "satisfying" algorithm and
physics simulation videos. Two local git repos are yours to use:

1. ~/projects/simulation — "algoreel", a deterministic code→video engine (TypeScript, Skia, ffmpeg,
   procedural audio) with 7 finished episodes (videos/*; renders in out/, reproducible with
   `npm run render:all`; captions/hashtags in out/*/*.meta.json). Read HANDOFF.md, README.md and
   research/*.md first: engagement.md (platform rules, safe zones, hooks, loudness, CTAs),
   market.md (what gets views in this niche), odd-simulations.md (physics-sim style),
   review-round1.md (known weaknesses).
2. ~/projects/social-tools — "socialctl", an official-API CLI + MCP server for Instagram and TikTok:
   auth, publishing with --dry-run and idempotency keys, normalised stats, and stats.snapshot
   (JSONL time series). Read README.md and docs/api-notes.md. Run `node dist/cli.js commands`
   (after `npm install && npm run build`) to see every command with its input schema.

Only the human may: create the Instagram (Professional) and TikTok accounts, create the Meta and
TikTok developer apps, approve OAuth consent screens, submit the TikTok Direct Post audit, and
choose public hosting for Instagram video URLs (or link Instagram via Facebook Login). Ask the user
for these; never automate account creation, bypass verification/CAPTCHAs, buy followers or
engagement, use engagement-bait CTAs ("comment X to vote"), or repost others' content.

Plan:
1. Setup: with the user, configure profiles (`socialctl profiles.add`), link accounts
   (`ig.auth.url`/`ig.auth.exchange`, `tt.auth.login`), and confirm `*.account.info` reports ready.
   Smoke-test: `--dry-run`, then one real post (TikTok SELF_ONLY while the app is unaudited).
   socialctl has only been tested against fakes — verify each command carefully on first use.
2. Brand: propose a channel name/handle, bio, profile image and a recurring series format based on
   the existing neon-on-black look; get the user's approval before creating anything public.
3. Content: apply the pending round-2 fixes (maze, sorting), review the 3 physics videos against
   research/engagement.md, make longer cuts with `--pace` for Reels/TikTok, then build a backlog of
   at least 20 substantively different episodes (new matchups, arenas, seeds, physics formats such
   as merge/crusher, 1v1 duels, rematches that answer comments). QA every video with contact sheets
   and the --overlay safe-zone check before posting.
4. Cadence: 1–2 posts per day per platform (≥5/week), each with a question-led caption, a one-line
   explanation of the algorithms, 3–6 relevant hashtags and a unique idempotency key. Always
   --dry-run first; get the user's OK before the first public posts and before any change to
   posting settings.
5. Measure & iterate: schedule `socialctl stats.snapshot` hourly; every week report views, average
   watch time, shares/saves and follower change per post, compare by format/length/hook, and steer
   production toward what works (use Instagram Trial Reels for hook A/B tests).

Success (first 30 days, refine targets with the user): steady cadence, median views per post rising
week over week, at least one post above 100K views, and consistent follower growth.
Constraints to remember: Instagram local-file upload needs Facebook Login (otherwise use a public
--video-url); unaudited TikTok apps post SELF_ONLY from private accounts (≤5 users/day); TikTok
access tokens last ~2 h (auto-refresh), refresh tokens 180 days; read the Instagram daily publishing
cap with `ig.limits`. Report progress to the user regularly and ask before anything that publishes
publicly, spends money or changes account settings.
```
