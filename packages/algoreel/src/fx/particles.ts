import type { Ctx } from '../render/draw.ts';
import { Rng } from '../core/rng.ts';
import { css, hex, type RGB } from '../core/color.ts';

interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; size: number; color: RGB;
  rot: number; vr: number; shape: 0 | 1 | 2 | 3; // 0 rect (confetti), 1 dot, 2 spark line, 3 glass shard
  sk: number; // shard skew
}

/** Deterministic particle system for confetti bursts, sparks and dust. */
export class Particles {
  private ps: Particle[] = [];
  gravity = 1400;
  drag = 1.6;
  constructor(private rng: Rng) {}

  get count(): number {
    return this.ps.length;
  }

  burst(x: number, y: number, n: number, colors: (string | RGB)[], opts: { speed?: number; spread?: number; angle?: number; life?: number; size?: number; shape?: 0 | 1 | 2 | 3; gravity?: number } = {}): void {
    const r = this.rng;
    for (let i = 0; i < n; i++) {
      const ang = (opts.angle ?? -Math.PI / 2) + (r.float() - 0.5) * (opts.spread ?? Math.PI * 2);
      const sp = (opts.speed ?? 900) * (0.35 + r.float() * 0.75);
      const c = r.pick(colors);
      this.ps.push({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        life: 0,
        max: (opts.life ?? 1.6) * (0.6 + r.float() * 0.6),
        size: (opts.size ?? 14) * (0.6 + r.float() * 0.8),
        color: typeof c === 'string' ? hex(c) : c,
        rot: r.float() * Math.PI * 2,
        vr: (r.float() - 0.5) * 18,
        shape: opts.shape ?? 0,
        sk: r.float(),
      });
    }
  }

  update(dt: number): void {
    const k = Math.exp(-this.drag * dt);
    for (const p of this.ps) {
      p.life += dt;
      p.vx *= k;
      p.vy = p.vy * k + this.gravity * dt * (p.shape === 0 ? 0.35 : p.shape === 3 ? 1.6 : 1);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.ps = this.ps.filter((p) => p.life < p.max);
  }

  draw(g: Ctx): void {
    for (const p of this.ps) {
      const a = 1 - Math.pow(p.life / p.max, 3);
      g.save();
      g.globalAlpha = a;
      g.fillStyle = css(p.color);
      g.translate(p.x, p.y);
      if (p.shape === 0) {
        g.rotate(p.rot);
        const flip = Math.abs(Math.cos(p.rot * 1.7));
        g.fillRect(-p.size / 2, (-p.size / 4) * flip, p.size, (p.size / 2) * flip + 1);
      } else if (p.shape === 3) {
        g.rotate(p.rot);
        const s = p.size;
        g.beginPath();
        g.moveTo(-s * 0.6, -s * 0.4);
        g.lineTo(s * (0.2 + 0.5 * p.sk), -s * 0.5);
        g.lineTo(s * 0.1, s * 0.6);
        g.closePath();
        g.fill();
        g.globalAlpha = a * 0.6;
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.5;
        g.stroke();
      } else if (p.shape === 1) {
        g.beginPath();
        g.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        g.fill();
      } else {
        g.strokeStyle = css(p.color);
        g.lineWidth = p.size * 0.25;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(-p.vx * 0.03, -p.vy * 0.03);
        g.stroke();
      }
      g.restore();
    }
  }
}

/** Decaying camera shake. Call kick() on impacts; offset() each frame. */
export class Shake {
  private amp = 0;
  private t = 0;
  kick(amount: number): void {
    this.amp = Math.max(this.amp, amount);
  }
  update(dt: number): void {
    this.t += dt;
    this.amp *= Math.exp(-dt * 7);
    if (this.amp < 0.05) this.amp = 0;
  }
  offset(): [number, number] {
    if (this.amp === 0) return [0, 0];
    const t = this.t;
    return [Math.sin(t * 91.7) * this.amp + Math.sin(t * 37.1) * this.amp * 0.5, Math.cos(t * 83.3) * this.amp + Math.sin(t * 29.9) * this.amp * 0.5];
  }
}

/** Full-screen flash that decays. */
export class Flash {
  private a = 0;
  color = '#ffffff';
  trigger(alpha = 0.35, color = '#ffffff'): void {
    this.a = alpha;
    this.color = color;
  }
  update(dt: number): void {
    this.a *= Math.exp(-dt * 9);
  }
  draw(g: Ctx, w: number, h: number): void {
    if (this.a < 0.01) return;
    g.save();
    g.globalAlpha = this.a;
    g.fillStyle = this.color;
    g.fillRect(0, 0, w, h);
    g.restore();
  }
}
