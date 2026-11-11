# Market research: algorithm-battle and satisfying-simulation shorts

Data pulled 2026-11-10. Sources: public YouTube watch/channel pages (page data), public TikTok profile and video pages, the TikTok public comment endpoint as loaded in a browser, YouTube storyboard frames (1 frame per second) for frame checks, and the public Instagram profile page.

How to read this file:
- All view, like and comment counts are as of 2026-11-10. TikTok grid counts are rounded by TikTok (for example "430.7K").
- **[frame-checked]** means I looked at actual frames (YouTube storyboard sprites or the thumbnail). **[not frame-checked]** means the hook is inferred from the title, description or comments.
- Instagram reel view counts could not be retrieved without logging in. Every Instagram number below is a follower count from the public profile, not a view count.
- Since 2025-03-31 a YouTube Shorts view counts every start or replay ([TechCrunch](https://techcrunch.com/2025/03/26/youtube-is-changing-how-youtube-shorts-views-are-counted)). So very short looping Shorts inflate view counts compared with older long-form numbers.

---

## (a) Best examples (30)

Abbreviations: L/C = likes/comments. YT = YouTube. TT = TikTok.

| # | Video (creator) | URL | Plat | Views | L / C | Len | Date | Format | Hook in the first 2 seconds |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Prism vs Lightning (algorithmbattles) | https://www.tiktok.com/@laboutcome/video/7703249035347463457 | TT | 1.0M | 49.4K / 449 (3.6K saves, 1.1K shares) | 31s | 2026-11-01 | 1v1 territory duel in a circle | House template: an empty grey circle with two coloured names under it; both start growing within 1s. (The YT twin got 12.7K.) [template frame-checked on the YT twins] |
| 2 | Dragon vs Prism, Living Laser event (algorithmbattles) | https://www.tiktok.com/@laboutcome/video/7704083946501311776 | TT | 974.2K | 49.3K / 590 | 41s | 2026-11-03 | 1v1 + mid-match hazard | Same template. A laser/cannon hazard appears mid-match. (The YT twin `Gk1Afy4Dsfw` got 5.7K.) |
| 3 | Ricochet vs RNG, Orbital Railgun event (algorithmbattles) | https://www.tiktok.com/@laboutcome/video/7705104468446088481 (YT twin https://youtube.com/shorts/RzRytd1wI60, 142K) | TT | 707.2K | 19.3K / 269 | 40s | 2026-11-06 | 1v1 + hazard + arena breach | t=0 empty circle with "RICOCHET RNG"; at t=1 purple bounce-lines and a green blob appear. At about 18s a satellite fires and the circle wall breaks, the fight spills off-arena, and the winner's name is stamped over the screen. [frame-checked] |
| 4 | Prism vs Explorer, Living Laser (algorithmbattles) | https://www.tiktok.com/@laboutcome/video/7704826164635913504 | TT | 654.9K | 21.0K / 358 | 38s | 2026-11-05 | 1v1 + hazard | Same template. Comments argue the laser decided the match. |
| 5 | Prism vs RNG (algorithmbattles) | https://www.tiktok.com/@laboutcome/video/7702182119283477792 | TT | 650.1K | 16.2K / 117 | 31s | 2026-10-29 | 1v1, no event | Same template. (The YT twin `NlcgcMMU2Nk` got 41K.) |
| 6 | Circle Crossfire (algorithmbattles), the reference reel | https://youtube.com/shorts/auszwJWLAVM | YT | 320K | 2,838 / 44 | 34s | 2026-10-22 | 4-way: RICOCHET, RNG, EXPLORER, DFS | t=0 empty grey circle with a 4-name coloured legend and no title text. By t=1 all four colours are spreading. Ending: "RNG" plus "FOLLOW FOR DAILY ALGORITHM BATTLES", then a fade back to the empty circle (seamless loop). [frame-checked] |
| 7 | "4 search algorithms, 1 circle" (algorithmbattles) | https://www.tiktok.com/@laboutcome/video/7696194475177086240 | TT | 321.6K | 7.9K / 56 | 28s | 2026-10-13 | 4-way | Caption: "Pick your winner before the arena fills." The top comment is the single word "yellow" (4.8K likes). |
| 8 | 4 Algorithms Battle for Total Territory control (Brainy Byte; repost, on-screen "Credit - ppixel.theory") | https://youtube.com/shorts/RvSTM7ls5o4 | YT | **9.92M** | 44.9K / 570 | **9s** | 2026-08-29 | 4-way territory in a circle | Title text above the arena. Under it are four cards (Flood (BFS), Snake (DFS), Chaos (Random), Sniper (Greedy)), each with a **live % bar**. [thumbnail-checked only] |
| 9 | Arena War, 4 algorithms fighting for their life (swap.) | https://youtube.com/shorts/w31JkwWaFNo | YT | 1.45M | 9.5K / 184 | 27s | 2026-03-31 | 4-way in a circle with an obstacle | t=0: beige minimal UI, "Arena War" title, four spawn dots and a **live leaderboard with %** that re-sorts as the lead changes. By t=1 snakes are growing. [frame-checked] |
| 10 | Territory War, Algo vs Algo vs Algo (swap.) | https://youtube.com/shorts/Ougm1ywT2SU | YT | 722K | 5.7K / 102 | 30s | 2026-03-26 | 3-way on a square grid | An empty beige grid; within 1-2s a "Border" algorithm starts drawing a black wall line. The caption gives the algorithms a backstory ("brings home food for its family"). [frame-checked] |
| 11 | Which Strategy Wins Territory War (abrar) | https://youtube.com/shorts/mswpZyr-akY | YT | 1.07M | 6.9K / 53 | 16s | 2026-04-23 | 4-way, rooms with gates | t=0: dark UI, "Territory War" title, a subtitle ending "PICK A COLOR TO WIN", four agents (Greedy, Spiral, Hunter, Random) with a live % list. [frame-checked, subtitle partly illegible] |
| 12 | One Hunter. Three Prey. Who wins? (NodeNotFound) | https://youtube.com/shorts/pfM1kptViY8 | YT | 102K | 2.2K / 100 | 43s | 2026-04-28 | Asymmetric 1-vs-3 | The asymmetric premise is in the title. [not frame-checked] |
| 13 | 15 Sorting Algorithms in 6 Minutes (Timo Bingmann) | https://www.youtube.com/watch?v=kPRA0W1kECg | YT | 29.39M | 566K / 37K | 5:50 | 2013-05-20 | Long-form sorting sonification | t=0 selection sort is already running: white bars with red markers, and a top bar reading "Selection Sort - N comparisons, N array accesses". Each sort ends with a green sweep. [frame-checked] |
| 14 | 16 Sorts - Color Circle (w0rthy) | https://www.youtube.com/watch?v=y9Ecb43qw98 | YT | 13.81M | 146K / 11K | 5:12 | 2017-07-15 | A colour wheel being sorted, sonified | Scrambled hue circle. [not frame-checked] Comments fixate on the "screeching" audio and on gravity sort. |
| 15 | sorting algorithms to relax/study to (Musicombo) | https://www.youtube.com/watch?v=vr5dCRHAgb0 | YT | 3.16M | 88K / 3K | 58:05 | 2022-02-26 | Hour-long ArrayV compilation | [not frame-checked] |
| 16 | Visualizing 70 Sorting Algorithms (Kuvina Saydaki) | https://www.youtube.com/watch?v=Uq6URzo9q6g | YT | 527K | 6.1K / 710 | 29:24 | 2024-05-07 | Long-form companion to a 2-hour explainer (180K views) | [not frame-checked] |
| 17 | Bubble Sort (onjsdev) | https://youtube.com/shorts/KmoZaD-PcCg | YT | 7.12M | 131K / 1.1K | 28s | 2025-12-26 | Single-algorithm sonified short | t=0: a "Bubble Sort" title and a one-line definition, grey bars, and a code panel below with the active line highlighted. Swaps flash red/green. [frame-checked] |
| 18 | How Quick Sort can become slow (Algo Andre) | https://youtube.com/shorts/DqTukNSMb6E | YT | 5.78M | 116K / 607 | 46s | 2026-05-05 | Explainer-spectacle, **perfect loop** | t=0: rainbow bars labelled "unsorted" are already sorting. The next case is labelled "nearly sorted" (the worst case). [frame-checked] |
| 19 | how bad is bogosort? (Algo Andre) | https://youtube.com/shorts/HBXTbFz3g8A | YT | 2.75M | 91K / 1K | 33s | 2026-06-02 | Meme algorithm, loop | A flashing-visuals warning is in the title. [not frame-checked] |
| 20 | Quicksort vs Mergesort in 35 Seconds (Dubious Code) | https://youtube.com/shorts/7E7awVFzbRw | YT | 1.11M | 41K / 548 | 39s | 2021-01-30 | 2-way sorting race | t=0: two side-by-side panels of scrambled rainbow rows, labelled Quick Sort and Merge Sort, with a shared "#Operations" counter. [frame-checked] |
| 21 | BFS vs. DFS (onjsdev) | https://youtube.com/shorts/1-elk8F8_UM | YT | 5.71M | 77K / 796 | **14s** | 2025-12-24 | 2-way grid search | [not frame-checked] Comments praise the "addictive" sound effect and ask for the exit to be moved. |
| 22 | Dijkstra's Algorithm vs A* Search (onjsdev) | https://youtube.com/shorts/aXdS8QC2f1M | YT | 2.33M | 21.5K / 268 | **12s** | 2025-12-20 | 2-way pathfinding | [not frame-checked] |
| 23 | Dijkstra's Algorithm vs A* Search (Algo Andre) | https://youtube.com/shorts/bTEzBlmM0xk | YT | 1.83M | 33.6K / 289 | 35s | 2026-05-19 | 2-way maze race, stacked panels | t=0: two stacked panels ("Dijkstra's algorithm" on top, "A*" below) on the same empty maze; rainbow flood starts at t=1. [frame-checked] |
| 24 | Will the ball escape 5 million rings? (bouncyball) | https://youtube.com/shorts/BKgfcouT1J0 | YT | **86.3M** | 1.05M / 29K | 23s | 2025-06-07 | Ball vs shrinking rings, music from collisions | Top text appears to read "CAN YOU GUESS 5 MEME SOUNDS?" over a psychedelic ring background. Bounces play a melody, then meme sounds. [frame-checked, low-res] |
| 25 | Will a ball escape? (Satisfying Shapes) | https://youtube.com/shorts/aLYWAlq9X_Y | YT | 36.7M | 1.68M / 9.2K | 35s | 2024-05-19 | Escape the ring + **countdown** | Top text: "Each ball has only 4 seconds to escape". The ring changes colour red to yellow to green as a timer. Bounces play a song (Avicii "Levels", per the top comments). [frame-checked] |
| 26 | Unreal comeback, crazy marble race (Melissa Brown) | https://youtube.com/shorts/61iZ3NcJc4M | YT | 10.8M | 166K / 12K | 85s | 2026-10-04 | Physical marble race | **t=0: a hand holds a sign reading "Pick one, no switching"** over the start gate. [frame-checked] |
| 27 | Marble League 2019 Qualifiers (Jelle's Marble Runs) | https://www.youtube.com/watch?v=O2AbcCbyJ2U | YT | 14.6M | 306K / 29K | 16:48 | 2019-01-26 | Team-based sports-style league | [not frame-checked] Built on named teams, commentary and standings. |
| 28 | Multiply or Release, 24 Color Battle Royale (MIKAN) | https://www.youtube.com/watch?v=pkxbWK48MWU | YT | 6.96M | n/a | 8:40 | 2021-11-18 | Algodoo colour elimination | Description: "Who will win?" The last-place colour is dropped from the next race (persistent stakes). [not frame-checked] |
| 29 | Americas Countries Battle Royale (Win Geo) | https://youtube.com/shorts/H55cAuCENsY | YT | 1.30M | 48.5K / 512 | 59s | 2024-12-19 | Country territory elimination with voiceover | A map with word-by-word captions asking a question along the lines of "...only one remained?" [frame-checked] |
| 30 | Conway's Game of Chess (Green Lemon Games) | https://youtube.com/shorts/xTCiw_gDh3E | YT | 1.52M | 49.7K / 385 | 47s | 2025-04-04 | Game of Life "can it do X" | A 3D chessboard with voiceover and word-by-word captions ("chessboard", "Rick Rolling"...). [frame-checked] |

Also notable, but not in the top 30:
- Geo Facts "The WORLD BATTLE ROYALE", 390K, 34s, 2022 (https://youtube.com/shorts/xAkcK28GtJU).
- Satisfying Shapes "Can the ball escape or not", 26.0M, 59s. The ball grows each bounce, ending in a jumpscare; the comments are dominated by the jumpscare (https://youtube.com/shorts/iYUA2M1FC64).
- BetOnTheColor "Which color wins before it explodes?", 294K in 4 days, 65s. Crushed balls split into 3 of the crusher's colour (https://youtube.com/shorts/A2aqs7IBDEw).
- Square Derby "Which color do you think will win?", 308K in 2 days, 72s (https://youtube.com/shorts/9zeP1bRw6JA).
- Jeff's Momentum "Pick a color and DON'T switch", 384K, 27s (https://youtube.com/shorts/puCdNAjnSZ0).
- Veritasium "How to solve any maze", 9.7M, a 2:56 Short (https://youtube.com/shorts/q6WlXhtVvkg).
- Algo Andre "Making breadth-first search even faster", 2.56M, 47s (https://youtube.com/shorts/4j_8iD5HXSs).
- DonevDev "Prim's algorithm vs ASTAR", 965K, 15s (https://youtube.com/shorts/H_ZvgKFvgtI).

---

## (b) algorithmbattles

### Platforms and stats (2026-11-10)

| Platform | Handle | Followers / subs | Content | Views | Source |
|---|---|---|---|---|---|
| TikTok | **@laboutcome** (display name "algorithmbattles"; the first video's sound was "original sound - OutcomeLab") | 8,508 followers, 330.4K likes | 72 videos, the first on 2026-10-10 | **About 11.4M** total across the 71 visible videos. Median 76K. 32 of 71 have 100K+; 6 have 500K+. | https://www.tiktok.com/@laboutcome |
| YouTube | @algorithmbattles (channel UCmzXVJs_vuBLGgQ37s3CWvQ) | 1K subs | 61 videos. The first Short ("Switchback Siege") was 2026-10-21. | About 1.41M across the 48 Shorts on the first page. Median 12K. Best is 320K. | https://www.youtube.com/@algorithmbattles/shorts |
| Instagram | @algorithmbattles | 6,173 followers, following 1 | Reels from 2026-10-22 on; the pinned reel is from 10-22 (probably Circle Crossfire). | **Unverified.** Reel view counts are hidden behind login. | https://www.instagram.com/algorithmbattles/ |
| Facebook | algorithmbattles (named in the IG bio) | not checked | | | |

The TikTok bio reads "absolutely insane nail biters." The Instagram bio reads "Algorithm battles and visual simulations."

### Format, from frame checks of auszwJWLAVM and RzRytd1wI60
- **Arena:** a 9:16 frame on a near-black background. A grey circular pixel arena sits in the upper-middle. Under it is a legend of the contenders' names in their own colours. There is no title text at the top.
- **t=0:** an empty arena plus the names, so the viewer can pick a side. **t=1s:** every contender is already visibly growing.
- **Win:** last colour standing. The winner's name appears large under the arena, then "FOLLOW FOR DAILY ALGORITHM BATTLES". The final frames fade back to the empty grey circle with the legend, so the video loops seamlessly.
- **Audio:** pitched blips that trace recognisable melodies. Commenters identified Hall of the Mountain King and the "digits of pi" song on Circle Crossfire, Rondo alla Turca ("Turkish March") on BFS Returns, and the Pi song / Bad Apple on the Prism vs Explorer Living Laser video. TikTok tags the audio as "original sound".
- **Lengths:** 28-41s.
- **Roster, each with a one-line behaviour in the caption:** BFS (expands in layers), DFS (follows a path, then backtracks), RNG/Random (random available cell), Explorer (straight lines, then sideways branches), Ricochet (follows a bouncing ray), Prism (reflects and splits rays into branching fans), Arcs (curved probes), Dragon (folding path that mirrors its turns when blocked), Lightning (winding paths with alternating curl).
- **Arena variants (named in YT titles):** Circle, Square, Ring, pillars, staggered gates, Heart, Butterfly, Smiley, Shield, Vault, Bad Apple.
- **Hazard events (named in YT titles):** Living Laser, Orbital Railgun, Laser Cannon, and a Slither (slither.io) Snake that "eats the board".

### How the series evolved (TikTok, from the post ID timestamps)
1. **Oct 10-14: 4-way only, 5 posts.** Captions were stakes questions with no algorithm descriptions:
   - "4 search algorithms. 1 arena. Last one standing wins. Call it before the end." (178K)
   - "4 search algorithms, 1 circle. Pick your winner before the arena fills." (322K)
   - "Same 4 algorithms, new map. Does the shape change who wins?" (205K)
   - "Four pillars in the way. Which algorithm takes the whole arena?" (59K)

   Hashtags were #algorithm #coding #programming #simulation #satisfying. Median **178K**.
2. **Oct 15-24: still 3-4-way, with mixed rosters and new algorithms (Ricochet, Lightning, Dragon, Prism, Arcs).** The caption template switched to "Which strategy would you pick? #algorithms #simulation #satisfying" plus one line per algorithm. Median **16K** (n=24), a slump.
3. **Oct 25-Nov 7: mostly 1v1 duels, then hazard events, plus new arena shapes.** The first duel was Prism vs Arcs on Oct 25, at 269K. Median **204K** (n=33). All of the top 10 TikToks come from this phase.
4. **Nov 8-10:** median 24K (n=9). These are only 0-2 days old, so their counts are still incomplete. (Dates are UTC, taken from the TikTok post IDs.)

**Cadence:** TikTok went from about 1/day to 2-3/day, and has been a steady 3/day since Nov 3. YouTube posts are scheduled on the hour (09:00, 12:00, 13:00 or 15:00 PT), about 3/day. The same files go to every platform.

### What performed (same posting window on TikTok, Oct 30 to Nov 8)
- **1v1 duels:** median **282K** (n=19), mean 372K. **4-way:** median **102K** (n=5).
  Caveat: the account was also growing during this window.
- **Hazard events:** 3 of the top 4 TikToks contain one (974K, 707K, 655K). On TikTok the top comments about the event have about 2.5K likes (on #2). On YT the top comment on RzRytd1wI60 calls it a plot twist (175 likes).
- **Prism is the breakout character.** It appears in 7 of the top 10 TikToks (1.0M, 974K, 655K, 650K, 486K, 435K, 431K). Comment fights are about nerfing Prism or claiming it was rigged (3.3K, 2.6K likes), and others call it pretty.
- **On YouTube the order is reversed:**
  - The best YT video is a 4-way named battle (Circle Crossfire, 320K).
  - Named titles (mostly multi-algorithm, e.g. "Four-way Pressure", 123K) have a median of 18K (n=13) against 12K for "A vs B" titles (n=31).
  - YouTube runs about 6x lower than TikTok at the median.
- **The same asset varies wildly across platforms:**

  | Video | TikTok | YouTube |
  |---|---|---|
  | Prism vs Lightning | 1.0M | 12.7K |
  | Dragon vs Prism, Living Laser | 974K | 5.7K |
  | Prism vs RNG | 650K | 41K |

  These twins were matched by title, date and length. Distribution is close to a lottery for each platform, so post to all of them.

### Comment patterns (TikTok and YT top comments)
- **Picks and bets:** a single colour name as the whole comment (4.8K likes), "all on yellow" variants, "$5 on prism", and "I picked it because it's my favourite colour".
- **Rigged, nerf, plot armour:** "rigged", "admins had to rig the match", "plot armor". Russian-speaking viewers repeatedly call the winner the plot's favourite son.
- **Gambling meme for RNG:** "Let's go gambling" is the top comment on Circle Crossfire (316 likes).
- **Underdog pity:** "Explorer got done dirty" is the top comment on two videos (100 and 58 likes).
- **Analogies:** petri dish, mold, fungi, infection breaking containment, colonisation, "Explorer created the U.S.", USSR/communism spread.
- **Music identification:** Pi song, Hall of the Mountain King, Turkish March, Bad Apple, Spamton.
- **Requests:** rematches and specific matchups ("rematch when?", "pls do arcs vs explorer"), "buff Explorer".
- **Explainers:** "what's DFS?", with other viewers answering in replies.

### Other creators in the same format
- **Pixel Theory (@ppixel.theory, Instagram, 33.2K followers).** Credited on screen in the 9.92M Brainy Byte repost (RvSTM7ls5o4). Brainy Byte is a general tech-curiosity channel with 120K subs, which suggests the format travels well on a big unrelated channel. Pixel Theory's own reel views are unverified. Their visible reels date from Jul 24 to Aug 11 and Nov 6-10, 2026.
- **swap. (@swapjs on YT, 9.28K subs; @swapjs.tt on TikTok, 6,905 followers, 375K likes).**
  - Hits: "Arena War" (1.45M) and "Territory War | Algo vs Algo vs Algo" (722K).
  - Later spin-offs: hex, triangle and Einstein-tile wars (18-34K); "4 mimics. nobody to copy." (92K); sorting gag shorts ("NPC Sort", 65K).
- **abrar (@abrar.videos, 7.33K subs).** "Which Strategy Wins Territory War" (1.07M) and "4 way strategy war with multiple rooms" (120K). Most other posts get 4-46K.
- **NodeNotFound (5.05K subs).** "One Hunter. Three Prey." got 102K and the Discord-suggested algorithms video got 34K. The current outcome-spoiling titles ("X gets eliminated but still wins by 1.2 points") get 1-3K each.
- **the sorter (@rolltofreedom on TikTok, 17.4K followers, 3.1M likes, 391 videos).** Recent algorithm-fight posts get 2-30K.

---

## (c) Patterns that correlate with high views

1. **Let viewers commit before anything happens.**
   - The 10.8M marble race opens with a "Pick one, no switching" sign at t=0.
   - abrar's 1.07M subtitle ends "PICK A COLOR TO WIN".
   - algorithmbattles' best early TikTok captions were "Pick your winner before the arena fills" (322K) and "Call it before the end" (178K).
   - Algorithmbattles' t=0 frame is a blank arena plus a labelled legend: a 1-second window to pick.
   - The payoff shows in the comments: single-word picks rank as top comments (4.8K likes).

2. **Name the contenders like characters, not as colours.** Prism, Ricochet, RNG, Mimic, Sniper and Chaos each pick up fandoms and nerf demands. Algorithmbattles' top 10 is dominated by one visually distinctive character (Prism, 7 of 10). Keep a recurring roster so rivalries build across episodes.

3. **On TikTok, 1v1 beats 4-way for this account** (282K vs 102K median in the same window). Two contenders make the pick binary and the momentum easy to read. On YouTube a single 4-way ("Circle Crossfire") is still the account's best, so test both per platform.

4. **Put a reversal or hazard about 45-60% of the way in.**
   - The railgun breaks the arena wall at about 18 of 40 seconds (frame-checked).
   - The comments that follow: "plot twist", "broke containment", "live events".
   - 3 of algorithmbattles' top 4 TikToks have an event.
   - Comeback language dominates the other big hits too: "Holy clutch from red" (1.9K likes on the 9.9M), "Unreal comeback" is the title of the 10.8M marble race, and "Red did a crazy comeback" appears on BetOnTheColor.

5. **Loop the ending into the start.**
   - Algorithmbattles fades the winner back to the empty arena.
   - Algo Andre's 5.78M Quick Sort short has loop-praise comments at 9.3K and 2.6K likes. A commenter on the bogosort short (848 likes) called it the first Short they had seen with an unnoticeable loop.
   - On YouTube every replay counts as a view (TechCrunch, above). That helps explain the extreme views-per-second of very short videos: 9s at 9.9M, 12s at 2.3M, 14s at 5.7M, 16s at 1.07M.

6. **Collisions or growth steps should play a melody people recognise.**
   - 86.3M rings: the top comment (71K likes) names the Geometry Dash song.
   - 36.7M ball escape: the "Levels by Avicii" ID comment has 31K likes.
   - Algorithmbattles: Pi song, Hall of the Mountain King and Turkish March IDs recur.
   - Sorting: Bingmann's "audibilization" is the joke engine of its top comments (62K and 39K likes), and onjsdev's Bubble Sort comments are mostly Deltarune melody IDs (17K, 7.6K).
   - Prefer public-domain classical or original motifs. Avicii and Geometry Dash melodies are copyrighted compositions.

7. **Use a visible clock or scoreboard.**
   - Ball escape: "Each ball has only 4 seconds to escape" plus a ring that changes colour as a timer (36.7M).
   - Territory hits by swap., abrar and Pixel Theory all show a **live % per contender** that re-sorts as the lead changes. Algorithmbattles shows names only, and adding a live % is untested there.

8. **Make the outcome look like something.** The most-liked comments on territory videos are analogies:
   - "medieval kingdom" (5.6K likes on the 9.9M)
   - mold or fungi in a petri dish (386 likes)
   - "this shows how borders are drawn" (1.2K)
   - geopolitics and colonisation

   Organic, map-like growth invites these comments. Real maps (Win Geo, 1.30M) push it further.

9. **Leave room for experts to argue.** Long technical replies get hundreds of likes:
   - a spawn-bias critique on the 9.9M (873 likes)
   - "quick sort vs merge sort" stability debates (6.4K on Dubious Code)
   - "BFS is optimal, DFS uses less memory" (35K on onjsdev's BFS vs DFS)

   One-line algorithm descriptions in the caption (as algorithmbattles does) seed these arguments without slowing the video.

10. **Meme algorithms are reliable engagement.**
    - Bogosort: Bingmann's bogosort explanation comment has 40K likes, and Algo Andre's bogosort short has 2.75M views.
    - RNG as the "gambler": "Let's go gambling" is the top comment on both algorithmbattles' 320K and Algo Andre's bogosort.
    - Stalin Sort: 963K views in 12s (https://youtube.com/shorts/oQoOOyCpmaE).
    - Sleep sort: 2.1M (Algo Andre).

11. **Don't spoil the result in the title.**
    - Titles that withhold the winner: "4 Algorithms Battle for Total Territory control" (9.9M), "Arena War | 4 algorithms fighting for their life" (1.45M), "Which Strategy Wins Territory War" (1.07M).
    - NodeNotFound's result-in-title posts ("X gets eliminated but still wins...") sit at 1-3K. This is correlational; other factors differ.

12. **Volume across platforms beats polish on any one.** Algorithmbattles posts 2-3/day and cross-posts identical files. Per-platform outcomes for the same file differ by up to about 170x (974K vs 5.7K). Hit rate on TikTok: 45% of posts reach 100K and 8% reach 500K, within 1 month of account creation.

13. **Subscriber count barely matters for Shorts reach.** Algo Andre has 30.9K subs and 10+ Shorts over 1M. abrar has 7.3K subs and a 1.07M. The 9.9M territory battle ran on a channel whose usual topic is unrelated.

14. **Instagram specifics (for Reels), from published statements rather than our data.** Mosseri names watch time, likes per reach and **sends per reach** as the top Reels ranking signals ([Social Media Today](https://www.socialmediatoday.com/news/instagram-shares-algorithm-insights-2025/738034/)). Pick-a-side and rivalry content is naturally "send to a friend" material.

---

## (d) Concepts ranked by expected views

Ranking reflects strength of evidence × size of the comparable hits. These are estimates, not forecasts.

1. **"Prism-style" fan favourite vs a chaotic spammer, 1v1, with a mid-match hazard (laser or railgun) that flips the lead; about 30-40s; loops.** This is algorithmbattles' exact top cluster: 1.0M, 974K, 707K, 655K on TikTok, with the 1v1 median at 2.8x the 4-way median.
2. **Containment breach: the arena wall breaks and the winner spills over the whole screen, then the name is stamped on top.** Ricochet vs RNG Orbital Railgun reached 707K TT and 142K YT (the channel's #2 on YT). "Broke containment" and "plot twist" are the top comments, and escape mechanics are the biggest adjacent genre (86M, 36.7M).
3. **9-16s 4-way territory battle with live % bars and a title stating the stakes, built as a perfect loop.** The 9.9M (9s), 1.07M (16s) and 1.45M (27s) territory shorts all use live % bars, and replays count as views on YT.
4. **"Pick one. No switching." 4-way circle battle with an on-screen pick prompt at t=0 and a late comeback.** The 10.8M marble race and 384K "DON'T switch" race use this hook. Algorithmbattles' "Call it before the end" posts got 178-322K, and single-word picks top the comments.
5. **RNG/Bogo "the gambler" vs three smart algorithms (BFS, DFS, Greedy), where the gambler sometimes wins.** "Let's go gambling" is the top comment on the 320K reference reel and on the 2.75M bogosort short. The bogosort comment has 40K likes on Bingmann's video.
6. **Countdown escape: each algorithm gets N seconds to reach the arena's exit gap, and the losers freeze grey.** This is the "Each ball has only 4 seconds to escape" format (36.7M) applied to our pathfinders.
7. **BFS vs DFS (or Dijkstra vs A*) maze race in 12-15s, with a growth sound and a loop.** onjsdev got 5.71M (14s) and 2.33M (12s); Algo Andre got 1.83M. Comments ask to move the exit, which is a built-in sequel.
8. **Sorting race duel (Quick vs Merge, Insertion vs Bubble) with a melody-mapped sonification and a perfect loop.** Algo Andre has 5.78M, 3.25M and 1.4M from this. Bingmann's sonification is the genre's 29M anchor.
9. **Real-map territory war: algorithms conquer a country or continent outline.** Win Geo's battle royale got 1.30M, and "medieval kingdom / borders" analogies get thousands of likes on the territory videos. Risk: political comment wars.
10. **Viewer-suggested matchup or rematch with swapped spawns (answering the "rigged" and spawn-bias comments).** Requests for rematches are frequent, but direct evidence of views is weak (NodeNotFound's suggestions episode got 34K). Good for retention and comments rather than for breakout reach.
11. **Arena shape variants (heart, butterfly, hex).** The evidence is middling: algorithmbattles' shape titles got 23-27K on YT, and swap.'s hex and triangle wars got 27-34K. Use them as variety, not as the lead.

---

### Unverified or not obtainable
- Instagram reel views for every creator, including algorithmbattles and Pixel Theory.
- algorithmbattles' Facebook stats.
- Pixel Theory's original posts behind the 9.9M repost.
- The TikTok algorithmbattles videos were not frame-checked individually. Their template is inferred from the YT twins, which are the same files posted at the same times with matching titles.
- The "Prism vs Lightning" TikTok count of 1,000,000 is TikTok's rounded figure.
- TikTok search and hashtag-level discovery need login, so other TikTok-native creators in this niche may be missing.
