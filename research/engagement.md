# Engagement and Delivery Research: Short-Form Algorithm-Simulation Videos

Scope: Instagram Reels, TikTok, YouTube Shorts (9:16), programmatic render, procedural audio.
Compiled 2026-11-10. Tags: **[OFFICIAL]** = platform doc or staff statement, **[DATA]** = third-party dataset,
**[RESEARCH]** = peer-reviewed, **[EST]** = our own estimate or derivation, **[FOLK]** = folk wisdom, unverified.
Coordinates: origin top-left, canvas 1080x1920.

---

## (a) Defaults for our renderer

### Canvas and layout
| Key | Default | Basis |
|---|---|---|
| Canvas | 1080x1920, 9:16, square pixels, progressive | All three platforms recommend it, and Shorts max out at 1080p [OFFICIAL] (sec. 7) |
| `SAFE_ALL` (critical text, labels, counters, winner reveal) | x 120 to 888, y 288 to 1248 (768x960) | Largest margin per side across the three platforms (sec. 5) |
| `SAFE_ALL` right-side notch | When y > 840, keep critical content at x <= 780 | TikTok action column runs from y~840 down; width reports range from 180 to 300 px [EST conservative] |
| `CORE` (one simple rect, safe everywhere) | x 120 to 780, y 288 to 1248 (660x960) | The intersection of the two items above |
| Hook-text band | y 288 to 560, x 120 to 888 | Top of `SAFE_ALL`, above the TikTok column [EST] |
| Simulation area | May fill the whole canvas, but finish lines, leaders and scores stay inside `CORE` | UI overlays cover the edges [EST] |
| Cover/grid frame | Key subjects inside y 240 to 1680 (the center 1080x1440) | IG profile grid crops covers to 3:4 ([Hopper](https://www.hopperhq.com/blog/instagram-reel-size/)) |
| Borders / letterbox | None. Draw the full-bleed background to every edge | IG makes bordered reels "less visible" [OFFICIAL] |

### Text
| Key | Default | Basis |
|---|---|---|
| Absolute min glyph size (cap-to-descender em) | 48 px | Apple's 17 pt body x 2.88 px/pt on a 375-pt-wide phone is about 49 px [EST derived] |
| Labels, counters, algorithm names | 60 to 72 px, bold (700+) | Between HIG Title 2 and Title 1 (22 to 28 pt) [EST derived] |
| Hook headline | 96 to 120 px, bold, at most 2 lines | HIG Large Title is 34 pt, about 98 px [EST derived] |
| Chars per line | at most `floor(768 / (0.58 * size_px))`, which is about 13 at 104 px and about 20 at 64 px | Bold sans averages roughly 0.55 to 0.6 em per glyph [EST] |
| Hook length | 7 words or fewer, 40 chars or fewer | Readable in about 2 s at 17 to 20 cps (Netflix) [EST] |
| On-screen duration per text event | at least `max(0.83 s, chars / 17)` | Netflix: 5/6 s minimum, 17 to 20 cps reading speed [OFFICIAL, broadcast] |
| Style | White (or very light) fill, 5 to 6 px dark stroke or a 60 to 70% opacity dark box; never color-only contrast | Luma survives compression and chroma does not (sec. 7) [EST] |
| Text coverage | Text covers well under half the frame at all times | IG makes "majority text" reels less visible [OFFICIAL] |

### Hook timeline (director)
| Time | Requirement |
|---|---|
| Frame 0 | The simulation is already in motion. No title card, black frame, fade-in or logo sting. The hook text and contestant labels are already on screen [EST + sec. 2] |
| 0 to 1.0 s | The question or stakes are stated in text, e.g. "Which sort finishes first?" or "4 empires, 1 map. Who survives?" Contestants are identifiable by color and label |
| by 1.5 s | Audio is clearly audible, and the first sonified events have fired |
| by 3.0 s | A first visible "event" has happened (lead change, capture, swap burst). IG measures skip rate over the first 3 s [OFFICIAL] |
| Middle | Keep the outcome uncertain: aim for at least 1 lead change per 8 to 10 s and avoid early runaway leads [RESEARCH-informed EST] |
| Last 10 to 15% | Winner reveal, with the result held 1.0 to 1.5 s readable inside `CORE` |
| Final 0.5 to 1.0 s | Seamless loop. Visual state morphs back to frame-0 state and audio crossfades into the opening. No end card [DATA + EST] |

### Length
| Platform | Target | Hard cap | Basis |
|---|---|---|---|
| YouTube Shorts | 20 to 35 s | 180 s | Median views peak at 11 to 20 s and fall after 45 s ([quso, 108k Shorts](https://quso.ai/research/youtube-shorts-length)) [DATA] |
| Instagram Reels | 40 to 60 s | 180 s (otherwise not recommended) | 45 to 60 s peaks for views and engagement ([Socialinsider, 9.8M Reels](https://www.socialinsider.io/blog/instagram-reels-length/)) [DATA] |
| TikTok | 45 to 75 s (61 s or more if pursuing Creator Rewards) | 180 s in-app (some accounts get 10 min) | Over 60 s gets more reach and watch time ([Buffer, 1.1M](https://buffer.com/resources/longer-tiktoks-get-more-views-data/)) [DATA] |
| Single-master fallback | 35 to 50 s | | Overlap of the three windows [EST] |

The renderer should support a `time_scale` so one simulation can be cut into per-platform lengths without changing outcomes.

### Audio
| Key | Default | Basis |
|---|---|---|
| Integrated loudness | -14 LUFS (+/- 1) | YouTube's reference is about -14 LUFS (observed). TikTok and IG publish none [EST/consensus] |
| True peak | -1.5 dBTP or lower | -1 dBTP is the common ceiling. The extra 0.5 dB is margin for AAC re-encode [EST] |
| Format | 48 kHz, stereo, AAC-LC | YT, IG API [OFFICIAL] |
| Never silent | Always ship an audio track with continuous content | IG makes muted reels less visible [OFFICIAL] |
| Sonification band | Fundamental pitches 200 Hz to 4 kHz; avoid content below 150 Hz carrying information | Phone speakers [EST] |
| Pulse | Underlying rhythmic bed at 120 BPM or faster | TikTok: tracks above 120 BPM "often drive higher" VTR (ads) [OFFICIAL, ads data] |
| Sync | SFX onset within 1 frame of the visual event | [EST] |
| Loop | The last 0.5 to 1 s of audio crossfades into the first 0.5 to 1 s | Seamless replay [EST] |

### Encode (per-platform export; all read the same 60 fps master)
| Key | YouTube Shorts | Instagram Reels | TikTok |
|---|---|---|---|
| Codec | H.264 High, CABAC, 2 B-frames, closed GOP = fps/2, VBR | H.264 High (HEVC allowed), closed GOP | H.264 (recommended by TikTok API) |
| Pixel format | yuv420p 8-bit, BT.709 tags (`-colorspace bt709 -color_primaries bt709 -color_trc bt709`, tv range) | same | same |
| FPS | 60 (YT supports HFR) | **30** pending test (accepts 23 to 60) [EST] | **30** pending test (accepts 23 to 60) [EST] |
| Video bitrate | CRF 16 to 18, minimum about 12 Mbps at 60 fps (YT's figure for 1080p60) | CRF 17 to 18, `-maxrate 20M -bufsize 40M` (API max 25 Mbps VBR) | CRF 17 to 18, `-maxrate 20M` |
| Audio | AAC-LC 48 kHz stereo 384 kbps | AAC 48 kHz, 128 kbps (API spec) | AAC 48 kHz, 192 to 320 kbps [EST] |
| Container | MP4, `-movflags +faststart`, no edit lists | MP4, moov first, at most 300 MB via API | MP4, at most 4 GB via API |
| Delivery | Clean file. Never re-upload a file downloaded from another platform (watermarks) | same | same |

### Detail-survival rules (all platforms) [EST, derived in sec. 7]
- Structural lines, bar outlines, grid lines: **4 px or more** (3 px absolute floor). Never use 1 px hairlines or 1 px particles.
- Strokes or dots whose *color identity* matters (team colors, territory borders): **6 px or more**, and 8 px or more for small text-like marks.
- Sorting bars: `pitch = floor(W_safe / N)`. Require `pitch >= 6 px`, so N is at most about 128 across 768 px. Above that, drop gaps and separate adjacent bars by luma ramp, not hairline gaps.
- Team palette: colors must differ in **luma** (Y' = 0.2126R' + 0.7152G' + 0.0722B'), with at least about 0.15 Y' between any two teams. Avoid pure #FF0000 on black or blue; lift red toward red-orange or pink, and add a light or dark outline.
- Backgrounds: flat or near-flat colors. Avoid large smooth gradients. If you must use one, add 1 to 2 LSB of noise or dither and still expect some banding.
- Limit motion entropy: static camera, no full-screen noise, confetti or particle storms, no per-frame global color shifts.
- Flashes: 3 or fewer per second, and never large saturated-red flashes (WCAG 2.3.1).

### CTA timing
| Moment | Default |
|---|---|
| 0 to 2 s | Implicit "pick a side" framed as the hook question ("Which one wins?"). Not "Comment RED if..." |
| about 60 to 70% | Optional 1-line tease ("Still backing blue?"), 1.5 s, inside `CORE` [FOLK] |
| End | No end card or "follow" slate. Keep the loop intact. Put "Follow for daily races" and "Ep. N" in the caption or post text [EST] |
| Platform-native | Shorts: use the native Poll sticker for pick-a-side [OFFICIAL feature]. IG: Trial Reels to A/B hooks [OFFICIAL feature] |
| Never | "Like if...", "Comment YES/a number/an emoji to...", "Tag 3 friends", or giveaway or like-for-like promises |

### Series
- Post 5 to 7 times per week per platform, and never skip a week (sec. 9).
- Every episode must differ substantively (algorithms, matchup, map, rule twist, seed with a visibly different outcome). This protects against YouTube's "inauthentic content" policy.
- Persistent identity: fixed palette and typeface, an "Ep. N" corner tag inside `SAFE_ALL` top-left, and the same opening-question template [FOLK].

---

## (b) Supporting evidence

### 1. Ranking signals (2025 to 2026)

**Instagram**
- Mosseri (Jan 2025 video): "The top three signals that matter most for ranking are watch time, likes and sends". He tells creators to watch "average watch time, likes per reach, and sends per reach". Likes matter "slightly more" for connected (follower) reach and sends "slightly more" for unconnected reach ([Social Media Today, 2025-01-22](https://www.socialmediatoday.com/news/instagram-shares-algorithm-2025/738034/)) [OFFICIAL, secondhand transcript].
- Mosseri (Jul 2024 Reel): "One of the most important signals we use in ranking is sends per reach", which he glosses as how many viewers "sent it to a friend in a DM". He adds, "don't force it" ([SEJ](https://www.searchenginejournal.com/instagram-algorithm-shift-why-sends-matter-more-than-ever/521389/)). Blog claims that sends are weighted "3 to 5x" likes are unverified [FOLK].
- "Instagram Ranking Explained" (2023): the key Reels predictions are the likelihood to reshare, watch "all the way through", like, and visit the audio page. Saves and comments appear only as generic "your activity" inputs, with no published weights. Instagram makes these less visible: "low-resolution or watermarked reels", reels that are "muted or contain borders", reels that are "majority text", and reels "already posted on Instagram" ([about.instagram.com](https://about.instagram.com/blog/announcements/instagram-ranking-explained)) [OFFICIAL].
- Originality: since Apr 2024, when an original and a copy match, the original "will directly replace the copied version in recommendations". Aggregators are removed from recommendation surfaces, and eligibility requires "no visible watermarks" ([Creators blog 2024-04-30](https://creators.instagram.com/blog/recommendations-and-originality)). In Apr 2026 this extended to photos and carousels: "75% of recommendations in the US now coming from original posts". Adding "a border, watermark, subtitles, or a credit" does not make content original, and eligibility is assessed over a rolling 30-day window ([Creators blog 2026-04-30](https://creators.instagram.com/blog/rewarding-original-creators-on-instagram)) [OFFICIAL]. Our renders are original, so the only risk is cross-platform watermarks or re-uploading downloads.
- Length: Reels uploads went to 3 min on 2025-01-18 ([SMT](https://www.socialmediatoday.com/news/instagram-officially-expands-reels-length-to-3-minutes/737766/)). "In order to be recommended, your content has to be 3 minutes or less" ([Creators blog](https://creators.instagram.com/blog/instagram-recommendations-eligibility-tips-creators)) [OFFICIAL].
- Quality is tied to popularity: Mosseri (Oct 2024) said Instagram biases toward higher-quality encodes for videos that draw more views, on a sliding scale, and re-renders a video if it gets popular again ([Tubefilter](https://tubefilter.com/2024/10/28/instagram-lowers-video-quality-creators-adam-mosseri/)) [OFFICIAL, secondhand]. New posts may therefore be served at reduced quality, so design for the worst rendition.
- Skip rate (Aug 2025): "the percentage of views from people who decided to skip your reel during those first 3 seconds". It replaced view rate in Insights, alongside a per-reel retention chart ([SMT](https://www.socialmediatoday.com/news/instagram-adds-retention-insights-reels/758464/)) [OFFICIAL].
- Recommendation Guidelines list "clickbait or engagement bait" among content Instagram avoids recommending to non-followers ([help.instagram.com](https://help.instagram.com/313829416281232); JS page, wording via search index) [OFFICIAL].

**TikTok**
- Ranking inputs are interactions (likes, shares, comments, follows), video info (captions, sounds, hashtags) and device settings (low weight). "Whether a user finishes watching a longer video from beginning to end" is a strong indicator. Follower count is not a direct factor ([TikTok Newsroom, 2020](https://newsroom.tiktok.com/en-us/how-tiktok-recommends-videos-for-you)) [OFFICIAL, old but still the canonical statement]. Claims that "rewatch rate is #1" or that a 70% completion threshold exists appear only in blogs [FOLK].
- Not eligible for the For You feed: unoriginal or reused content without new or creative changes, and content that manipulates people into giving likes, follows or gifts ([Community Guidelines: Integrity & Authenticity](https://www.tiktok.com/community-guidelines/en/integrity-authenticity)) [OFFICIAL].

**YouTube Shorts**
- Since 2025-03-31 a Shorts view counts "the number of times a Short starts to play or replay, with no minimum watch time". The old metric became "Engaged views" ([YT Help 10059070](https://support.google.com/youtube/answer/10059070)). Engaged views and average % viewed are computed "not including any loops". "Stayed to watch" is the share of times viewers stayed past the first seconds ([YT Help 12220281](https://support.google.com/youtube/answer/12220281)) [OFFICIAL]. Loops inflate public views, but monetization (YPP) uses engaged views.
- Shorts are up to 3 min (since 2024-10-15) and have "a maximum resolution of 1080p" ([YT Help](https://support.google.com/youtube/answer/10059070)) [OFFICIAL].
- From Oct 2026, Shorts will "reduce the reach of content re-uploaded from other creators without adding anything of your own" (TeamYouTube, via [PPC Land](https://ppc.land/re-uploaded-shorts-lose-reach-as-youtube-favours-original-clips/)) [OFFICIAL, secondhand].
- The "swipe-away rate above 40% is dead" thresholds are not official [FOLK].

### 2. Hooks (first 1 to 3 s)
- Platform measurement windows: IG skip rate covers the **first 3 s** [OFFICIAL]. YT "Stayed to watch" covers "the initial seconds" [OFFICIAL]. The YouTube Team says to "capture attention in the first few seconds to prevent viewers from scrolling" ([PPC Land, Apr 2025](https://ppc.land/insider-tips-for-creating-viral-youtube-shorts-revealed/)). Meta: "Great Reels nail the hook within the first few seconds". Meta names three hook types: value promise, statement of intent, and question/invitation ([SMT on Meta's "science of the hook", Dec 2025](https://socialmediatoday.com/news/meta-shares-tips-on-reels-hooks-creative-diversification-in-ads-and-threa/808182)) [OFFICIAL].
- TikTok ads data: "over 63% of all videos with the highest click-through rate (CTR) highlight their key message or product within the first 3 seconds". Vertical TikToks have "an average 25% higher 6-second watch-through rate". 40% of the highest-VTR ads use text overlays ([TikTok Auction Ads Creative Tips PDF](https://ads.tiktok.com/business/library/Auction_Ads_Creative_Tips.pdf)) [OFFICIAL, ads, undated, about 2021].
- Emplifi (Facebook brand Reels, Mar 2026): text overlays gave +5.1% retention at 3 s and +7.6% at 10 s. **Slower start** and slower pacing each gave about +7.7 to 7.8% retention at 30 s. Vertical format gave +9.1% at 3 s and +23% at 10 s ([Emplifi](https://emplifi.io/resources/facebook-reels-data/)) [DATA]. Frantic cutting is therefore not required, and an immediately legible premise matters more.
- Motion on frame 0 vs title cards: **no direct study found**. Our "motion on frame 0, no title card" default is inferred from (i) the 3 s skip-rate window, (ii) IG demoting majority-text reels, and (iii) TikTok's key-message-early data [EST]. Widely repeated drop-off figures ("50 to 60% leave in 3 s", "1.3 s scroll decision") trace to vendor blogs [FOLK].
- **Pick a side / predict the winner:** making a prediction about an uncertain outcome *reduced* enjoyment across 4 experiments, via anticipated regret ([Mandel & Nowlis 2008, JCR](https://ideas.repec.org/a/oup/jconrs/v35y2008i1p9-20.html)) [RESEARCH]. Greater outcome uncertainty *increased* enjoyment, mediated by suspense, and close games beat blowouts ([Abuhamdeh, Csikszentmihalyi & Jalal 2015](https://scholar.usuhs.edu/en/publications/enjoying-the-possibility-of-defeat-outcome-uncertainty-suspense-a/)) [RESEARCH]. Implications: keep the prompt light (an implicit question, not a forced commitment), engineer close races and lead changes, and never telegraph the winner early.
- Curiosity gaps: information-gap theory is well supported ([Golman & Loewenstein](https://www.cmu.edu/dietrich/sds/docs/golman/the-demand-for__and-avoidance-of__information.pdf)) [RESEARCH], but no controlled video-retention study was found. The "unanswered question at t=0, answered at the end" structure is [FOLK/EST].

### 3. Length, completion vs total watch time, loops
- Trade-off: shorter clips give higher completion %, while longer clips give more absolute seconds. Mosseri names watch time as a top-3 signal, and TikTok calls finishing a *longer* video a strong signal [OFFICIAL]. No platform publishes the relative weighting [gap].
- IG: in 9.77M organic Reels (Jan to Jun 2026), median views were 4,700 at 0 to 30 s, **10,374 at 45 to 60 s**, 9,790 at 60 to 90 s, 9,000 at 120 to 180 s and 4,428 above 180 s. Engagement rate was flat from 30 s to 3 min ([Socialinsider](https://www.socialinsider.io/blog/instagram-reels-length/)) [DATA, brands only].
- TikTok: in about 1.1M videos, those over 60 s had +43% reach vs 30 to 60 s and +64% watch time ([Buffer, Mar 2025](https://buffer.com/resources/longer-tiktoks-get-more-views-data/)) [DATA, Buffer users]. Socialinsider (8M TikToks, H1 2026) found views peak at 120 to 180 s and engagement peaks under 30 s ([Socialinsider](https://www.socialinsider.io/blog/short-form-video-study/)) [DATA]. Creator Rewards pays only for originals of 1 min or more (per [SMT](https://www.socialmediatoday.com/news/tiktok-announces-revamped-creator-rewards-program-to-incentivize-longer-u/710639/)) [OFFICIAL, secondhand].
- Shorts: in 108k matured Shorts, median views were 514 at 0 to 10 s, **901 at 11 to 20 s**, 542 at 21 to 30 s, 347 at 31 to 45 s and 188 at 46 to 60 s ([quso.ai, Jun 2026](https://quso.ai/research/youtube-shorts-length)) [DATA, correlational]. Another dataset (OverseerOS, 16.5k) found 16 to 30 s best and 121 to 180 s second, so the evidence conflicts.
- "Satisfying"/simulation-specific length data: **none found**. The format's precedent, "15 Sorting Algorithms in 6 Minutes", went viral in event-driven spikes ([panthema](https://panthema.net/2014/1026-1.000.000-Views-of-Sound-of-Sorting-YouTube-Video/)) [anecdote].
- Loops: for Reels up to 7 s, seamless loops gave **+18.7% replay rate, +23.6% reach, +16.1% engagement**. Emplifi notes looping gets less effective as videos get longer ([Emplifi](https://emplifi.io/resources/facebook-reels-data/)) [DATA]. On Shorts, replays add public views but not engaged views [OFFICIAL]. Loop endings are cheap, so we keep them even though their effect at 30 to 60 s is unproven [EST].

### 4. On-screen text
- Apple HIG: iOS default body text is 17 pt and the minimum is 11 pt. Large Title is 34 pt, Title 1 28 pt, Title 2 22 pt. Thin weights need larger sizes ([HIG Typography](https://developer.apple.com/design/human-interface-guidelines/typography)) [OFFICIAL].
- Conversion [EST]: full-width 1080 px video on a 375 to 430 pt-wide phone is 2.51 to 2.88 px/pt. The worst case (2.88) gives: 11 pt = 32 px, 17 pt = 49 px, 28 pt = 81 px, 34 pt = 98 px. We floor at 48 px because video adds motion, compression blur and a short dwell time.
- Reading speed: Netflix English allows 42 chars/line, up to 20 cps for adults and 17 cps for children ([Netflix TTSG](https://partnerhelp.netflixstudios.com/hc/en-us/articles/217350977-English-USA-Timed-Text-Style-Guide)). It allows at most 2 lines, a minimum of 5/6 s and a maximum of 7 s per event ([General Requirements](https://partnerhelp.netflixstudios.com/hc/en-us/articles/215758617-Timed-Text-Style-Guide-General-Requirements)) [OFFICIAL, broadcast]. We use 17 cps because viewers are also tracking the simulation [EST].
- How much text: IG makes reels with "majority text" less visible and wants text that "does not cover the majority of the screen" [OFFICIAL]. Vendor guides converge on 48 to 75 px bold for captions at 1080x1920, but cite no studies [FOLK].
- Placement: the bottom 35% and the right column are covered by UI on all three apps (sec. 5), so captions and labels go in the upper-middle band.

### 5. Safe zones (1080x1920)
All three platforms publish safe zones **for ads**. Organic UI is the same feed layout but is not separately specified.

| Platform | Top | Bottom | Left | Right | Notes / source |
|---|---|---|---|---|---|
| Instagram Reels | 14% = **269** | 35% = **672** | 6% = **65** | 6% = **65** | Meta: "leaving at least 14% of the top, 35% of the bottom, and 6% on each side" ([Meta Ads Guide](https://www.facebook.com/business/ads-guide/update/video/instagram-reels)) [OFFICIAL]. The action rail deepens the bottom-right to about 40% (~770 px) over the right ~230 px ([Hopper](https://www.hopperhq.com/blog/instagram-reel-size/)) [DATA] |
| TikTok | **240** | **660** | **120** | **120** | TikTok In-Feed safe-zone template scaled from 720x1280 (160/440/80/80) ([Socialync](https://www.socialync.io/tools/safe-zones), [Adkit](https://adkit.so/tools/safe-zones/tiktok)). TikTok itself publishes downloadable files only ([TikTok ads specs](https://ads.tiktok.com/help/article/video-ads-specifications)). The action column runs from y~840 down and is 180 px wide (measured) to 300 px (Adkit). A 4-line caption pushes the bottom to ~1014 (Adkit). Strike Social uses a stricter 14/45/11/22% |
| YouTube Shorts | **288** | **672** | **48** | **192** | Google's vertical template, clear area x48 to 888, y288 to 1248 ([Adkit](https://adkit.so/tools/safe-zones/youtube); [Google Ads specs](https://support.google.com/google-ads/answer/13547298) show the image only) [OFFICIAL via measurement] |
| **Combined** | **288** | **672** | **120** | **192** | Gives **x 120 to 888, y 288 to 1248**, plus a right-side notch (x <= 780 for y > 840). `CORE` = x 120 to 780, y 288 to 1248 [EST] |

Keep TikTok post captions to about 2 lines so the bottom stays near 660 px [EST].

### 6. Audio
- Loudness: **no official LUFS target from TikTok, Instagram or YouTube.** YouTube's reference is observed at about -14 LUFS, it turns down only, and "Stats for nerds" shows the offset. Meta reportedly uses adaptive loudness, and enforcement is "loose and inconsistent" ([Fora Soft 2026 survey](https://www.forasoft.com/learn/audio-for-video/articles-audio/lufs-targets-per-platform-2026)) [DATA]. AES TD1008 (2021) sets distribution loudness at -16 LUFS for music, -18 for speech and -17 for mixed ([Production Advice](https://productionadvice.co.uk/td1008/)) [OFFICIAL, standard]. We pick -14 because quieter uploads are not raised and a feed is a loudness-competitive context [EST].
- Sound-on: TikTok calls itself "a sound-on experience" and says 88% of users find sound essential (Kantar for TikTok, 2021) ([TikTok](https://ads.tiktok.com/business/en-US/blog/kantar-report-how-brands-are-making-noise-and-driving-impact-with-sound-on-tiktok); [PDF](https://ads.tiktok.com/business/library/Auction_Ads_Creative_Tips.pdf)) [OFFICIAL, survey]. The "80% of Reels watched with sound on" figure has no traceable primary source [FOLK], and the "85% sound-off" figure is about 2016 Facebook feed video, not Reels. Design for both: the visuals must explain the race silently, and audio adds the payoff.
- Music and voice: Meta says Reels campaigns "with music or voiceover... up to 13% higher incremental conversions" (ads) [OFFICIAL]. Emplifi found speech in the first 3 s gave +24.7% 10-s retention vs music-only, while music-only had more replays [DATA]. An optional short TTS/voice line at t=0 is worth an A/B test [EST].
- Original vs trending audio: the IG ranking model predicts audio-page visits [OFFICIAL]. The YouTube Team says "using trending audio will increase the likelihood of your shorts being shown to a wider audience" [OFFICIAL]. Because we cannot license music, we rely on distinctive, named original audio that others can reuse. This trade-off is unquantified [gap].
- Satisfying sound and sonification: ASMR raised positive affect and lowered heart rate (about 3 bpm), but only in people who experience ASMR ([Poerio et al. 2018, PLOS ONE](https://doi.org/10.1371/journal.pone.0196645)) [RESEARCH]. There are no peer-reviewed studies on "oddly satisfying" visuals ([Live Science](https://www.livescience.com/62091-oddlysatisfying-videos-satisfying.html)). Sonification of sorting ("Sound of Sorting": pitch maps to value) is the format's viral origin ([panthema](https://panthema.net/2013/1024-Sound-of-Sorting-KIT-Informatik/)) [anecdote].

### 7. Delivery specs and compression survival
- **YouTube** recommended upload settings: MP4 with faststart, H.264 High, 2 B-frames, closed GOP of half the frame rate, CABAC, VBR, 4:2:0. "Content should be encoded and uploaded in the same frame rate it was recorded". 1080p SDR is 8 Mbps at 24 to 30 fps and **12 Mbps at 48 to 60 fps**. Audio is AAC-LC 48 kHz, stereo 384 kbps ([YT Help 1722171](https://support.google.com/youtube/answer/1722171)) [OFFICIAL].
- **Instagram** (Graph API Reel spec): MOV/MP4 with moov first, H.264 or HEVC, progressive, closed GOP, 4:2:0, **23 to 60 fps**, at most 1920 px wide, **VBR at most 25 Mbps**, AAC 48 kHz 128 kbps, 3 s to 15 min, **at most 300 MB** ([Meta for Developers](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media)). The in-app spec has a 30 fps minimum and 720 px minimum ([help.instagram.com](https://help.instagram.com/1038071743007909), via search index). The ads guide recommends 1440x2560 and allows up to 4 GB ([Meta Ads Guide](https://www.facebook.com/business/ads-guide/update/video/instagram-reels)) [OFFICIAL].
- **TikTok** (Content Posting API): MP4 recommended, H.264 recommended, **23 to 60 fps**, 360 to 4096 px per side, at most 4 GB, up to 10 min via API ([TikTok Developers](https://developers.tiktok.com/doc/content-posting-api-media-transfer-guide)). Ads need 540x960 or larger, at least 516 kbps, and at most 500 MB ([TikTok Ads](https://ads.tiktok.com/help/article/video-ads-specifications)) [OFFICIAL].
- **60 fps:** YouTube supports it (HFR bitrate ladder). Instagram and TikTok *accept* 60, but whether they *serve* 60 is unverified. Vendor and anecdotal reports conflict [FOLK]. With an unknown fixed delivery bitrate, 30 fps leaves roughly twice the bits per frame for spatial detail, so it is our IG/TikTok default until tested [EST].
- **Why fine detail dies** [EST, from first principles]:
  - All platforms re-encode to 4:2:0. Chroma is half-resolution in each axis, so one color sample covers 2x2 px at 1080p, and about 3x3 master px if served at 720p. Thin colored lines and saturated text "bleed" ([RTINGS](https://www.rtings.com/tv/learn/chroma-subsampling)).
  - Red carries little luma (BT.709 weights R 0.2126, G 0.7152, B 0.0722), so red-on-dark detail lives mostly in the subsampled chroma planes. This is why red text and thin red borders smear.
  - Low-view renditions may be lower quality (IG, above), and 720p delivery turns a 2 px line into 1.33 px, which aliases and drops out.
  - Netflix's banding research notes that removing noise before compression makes banding more pronounced, and that dithering and 10-bit encoding mitigate it ([CAMBI paper](https://arxiv.org/pdf/2102.00079); [Norkin DCC 2026](https://norkin.org/pdf/DCC_2026_FGS_with_debanding.pdf)) [RESEARCH]. Platform re-encodes are 8-bit and low-bitrate, so source dither may be smoothed away. Avoiding big gradients is the robust fix.
  - These are the grounds for the 4 px structural / 6 px color minimums and the luma-separated palette in (a).
- **Photosensitivity:** content must not flash "more than three times in any one second period" or must stay below the general and **red** flash thresholds. A saturated red is R/(R+G+B) of 0.8 or more ([WCAG 2.3.1](https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold.html)) [OFFICIAL, accessibility]. This matters for capture flashes in territory wars.

### 8. CTAs
- Penalties: Meta (Facebook) demotes "posts that explicitly request engagement (such as votes, shares, comments, tags, likes...)" ([Meta Transparency](https://transparency.meta.com/features/approach-to-ranking/content-distribution-guidelines/engagement-bait/)). Since 2017 it has targeted posts that "goad" interaction, e.g. "LIKE this if you're an Aries!" ([Meta 2017](https://about.fb.com/news/2017/12/news-feed-fyi-fighting-engagement-bait-on-facebook/)). IG's Recommendation Guidelines exclude "engagement bait" from recommendations. TikTok makes content that manipulates people for likes or follows FYF-ineligible [OFFICIAL]. Claims that bait cuts reach "50 to 90%" are unsourced [FOLK].
- What works: Google's analysis of over 2,000 Shorts ads found that top videos hook viewers with calls to action and that action-driven ads should invite participation "at the very beginning" (no figures) ([Think with Google, Jul 2024](https://business.google.com/us/think/search-and-video/short-form-video-advertising-tips/)). TikTok ads advise a "short and snappy" CTA in "personal, direct language" [OFFICIAL, ads]. YouTube's own Shorts tips push native **Poll/Quiz stickers** and featuring standout comments in future videos ([SMT, Jul 2026](https://socialmediatoday.com/news/youtube-offers-tips-on-working-with-shorts-videos/825096)) [OFFICIAL]. Mosseri on sends: make content people "would want to send to a friend" and "don't force it" [OFFICIAL].
- Our reading [EST]: an integral question ("Which wins?") is content. A templated "Comment 1/2/3/4 to vote" is literal comment-baiting, so we avoid it. Comment-driven episodes ("you picked X last time") are explicitly encouraged by YouTube.

### 9. Series strategy
- Frequency (Buffer, fixed-effects within-account models):
  - TikTok, 11.4M posts: mean views per post rise up to +17% (2 to 5/wk), +29% (6 to 10/wk) and +34% (11+/wk) vs 1/wk. Median stays about 500, and p90 rises from 3.7k to 14.4k, so frequency "raises the ceiling more than the floor" ([Buffer, Oct 2025](https://buffer.com/resources/how-often-should-you-post-on-tiktok/)).
  - IG, 2.1M posts: follower growth rises with frequency, and reach per post is +12% (3 to 5), +18% (6 to 9) and +24% (10+) vs 1 to 2/wk. Weeks with no posts show a "no-post penalty" ([Buffer, Aug 2025](https://buffer.com/resources/how-often-to-post-on-instagram/)) [DATA].
  - The YouTube Team says: "Post Shorts regularly to build an audience" [OFFICIAL].
- Programmatic-series risk: YouTube's YPP "inauthentic content" rule (renamed 2025-07-15) bars "similar or repetitive content... minimal variation across videos" and templated storylines with the same outcome. It allows a recurring format where "each video has a distinct storyline, focus, or concept", and allows the same intro and outro ([YT Help 1311392](https://support.google.com/youtube/answer/1311392)) [OFFICIAL]. Episode variety is therefore a compliance requirement, not just a creative choice.
- Testing: IG **Trial Reels** show a reel only to non-followers first, with metrics after 24 h. They are available to public accounts with 1k+ followers and can be scheduled ([SMT](https://socialmediatoday.com/news/instagram-expands-access-trial-reels/752895/)) [OFFICIAL feature].
- Numbered episodes and branding: evidence is anecdotal only (e.g. playlist-based TikTok series; [TechCrunch 2025](https://techcrunch.com/2025/05/07/the-web-series-is-back-only-this-time-theyre-tiktoks)). No controlled study isolates the effect of "Part N" framing or consistent branding on growth [FOLK].

---

## (c) Open questions and uncertainties

1. **Delivered fps and bitrate.** Do IG and TikTok serve 60 fps, and at what bitrate per rendition? *Test:* post an unlisted or test-account clip at 30 and 60 fps, re-download it, and `ffprobe` r_frame_rate and bit_rate. Also screen-record on an iPhone and a mid-range Android. Until this is done, the IG/TikTok fps default is a guess.
2. **Organic safe zones are not published.** All the numbers in sec. 5 come from ad templates or measurements. TikTok's action-column width (180 to 300 px) is the least certain value. *Test:* render a calibration grid video (10 px ticks, labelled), post it to each app, and screenshot on 3 or more device sizes, including a 375-pt phone and a 19.5:9 Android, to check side cropping.
3. **Tall-phone side crop.** If apps fill 19.5:9 screens by height, 9:16 frames lose about 4 to 5% per side [EST]. Our 120 px left margin covers this, but it is unverified.
4. **Loudness handling on IG and TikTok.** Unknown whether they normalize, and to what level. *Test:* upload tones at -10, -14 and -18 LUFS, re-download, and measure (`ffmpeg -af ebur128`).
5. **Signal weights.** No platform publishes relative weights for completion vs absolute watch time vs shares vs saves vs comments. Our length targets rest on correlational, brand-heavy datasets that disagree (quso vs OverseerOS on Shorts, Buffer vs Socialinsider on TikTok engagement).
6. **No simulation- or "satisfying"-specific engagement data** exists for length, hooks or loops. We should build our own via per-episode A/B (Trial Reels, alternating hook templates) and log skip rate, stayed-to-watch, average % viewed, sends and shares.
7. **Prediction prompts.** The research suggests forced predictions reduce enjoyment, while platforms reward comments. We need to A/B "Which wins?" vs no-prompt hooks on retention and comment rate.
8. **Loop value at 30 to 60 s.** The only data (Emplifi) covers clips of 7 s or less. YT engaged views exclude loops.
9. **Trending vs original audio.** We cannot measure the cost of not using licensed trending tracks. Original audio may earn audio-page visits (an IG signal), but this is unquantified.
10. **Upload at 4K to YouTube for a better transcode** is widely claimed [FOLK]. Shorts play at 1080p maximum. This is untested by us.
11. **AI/automation labelling.** If we add synthetic voice, check each platform's AIGC disclosure rules. TikTok requires labels only for realistic AI scenes or people, which pure simulations are not.
12. Several pages (IG Help, TikTok support) are JavaScript-rendered and could not be fetched directly. Their wording is cited via search indexes or secondary outlets and should be re-checked in a browser.
