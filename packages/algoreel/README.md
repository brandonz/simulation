# algoreel

Deterministic simulation-to-video engine for short-form algorithm videos.
See the repository README for the architecture, CLI and authoring guide.

Modules: `core` (rng, math/easing, colour, TimeWarp/WarpBuilder), `render` (fonts, drawing,
bloom/vignette, PixelGrid, ffmpeg encoder), `audio` (AudioScore synth, DSP, loudness, music
helpers, MelodyPlayer, BeatBed), `fx` (particles, shake, flash), `layout` (safe zones, type scale),
`ui` (hook titles, tags, medals, result rows), `algorithms` (sorting, graph search, mazes,
territory war), `video` (VideoDef, runner CLI, seed casting).

License: MIT. Bundled fonts (Inter, Space Grotesk, JetBrains Mono) are SIL OFL via
`@expo-google-fonts/*`.
