import { runVideo, text, NEON, ease, prog, midiToFreq, valueToMidi, SCALES, Pulse, Particles, Rng } from 'algoreel';

runVideo({
  id: 'hello-world',
  plan: () => ({}),
  duration: () => 4,
  post: { bloom: 0.5, vignette: 0.4 },
  create(ctx) {
    const parts = new Particles(new Rng(3));
    const pulse = new Pulse(120, 4);
    let lastSlot = -1;
    return {
      update(t, dt) {
        const s = pulse.slot(t);
        if (s !== lastSlot) {
          lastSlot = s;
          const m = valueToMidi((s % 16) / 15, 60, 84, 60, SCALES.majorPentatonic);
          ctx.audio.tone(pulse.timeOf(s), { freq: midiToFreq(m), wave: s % 2 ? 'marimba' : 'bell', vel: 0.3, dur: 0.4 });
          if (s % 4 === 0) ctx.audio.kick(pulse.timeOf(s), 0.6);
          if (s % 8 === 0) parts.burst(540, 900, 40, [NEON.cyan, NEON.pink, NEON.yellow]);
        }
        if (Math.abs(t - 3) < dt / 2) ctx.audio.impact(3);
        parts.update(dt);
      },
      draw(g, t) {
        const p = prog(t, 0, 0.6, ease.outBack);
        g.save(); g.translate(540, 500); g.scale(p, p);
        text(g, 'ALGOREEL', 0, 0, { size: 140, weight: 900, align: 'center', color: NEON.text, glow: NEON.cyan, glowBlur: 30 });
        g.restore();
        g.strokeStyle = NEON.pink; g.lineWidth = 8; g.beginPath(); g.arc(540, 1000, 200 + 50 * Math.sin(t * 3), 0, Math.PI * 2); g.stroke();
        parts.draw(g);
      },
    };
  },
});
