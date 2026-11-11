import { createCanvas, type Canvas } from '@napi-rs/canvas';
import type { Ctx } from './draw.ts';

/**
 * Cheap full-frame bloom: downsample → blur → additive composite.
 * Gives neon lines and saturated fills a soft glow without per-element shadows.
 */
export class Bloom {
  private small: Canvas;
  private sg: Ctx;
  constructor(
    private width: number,
    private height: number,
    private downscale = 4,
  ) {
    this.small = createCanvas(Math.ceil(width / downscale), Math.ceil(height / downscale));
    this.sg = this.small.getContext('2d');
  }

  /** `src` is the canvas whose context is `g` (drawn in device pixels, identity transform). */
  apply(g: Ctx, src: Canvas, strength = 0.55, radius = 6): void {
    if (strength <= 0) return;
    const { sg, small } = this;
    sg.setTransform(1, 0, 0, 1, 0, 0);
    sg.globalCompositeOperation = 'copy';
    sg.filter = `blur(${radius}px)`;
    sg.drawImage(src, 0, 0, small.width, small.height);
    sg.filter = 'none';
    sg.globalCompositeOperation = 'source-over';
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = strength;
    g.imageSmoothingEnabled = true;
    g.drawImage(small, 0, 0, this.width, this.height);
    g.restore();
  }
}

/** Pre-rendered radial vignette overlay. */
export class Vignette {
  private layer: Canvas;
  constructor(width: number, height: number, strength = 0.55) {
    this.layer = createCanvas(width, height);
    const g = this.layer.getContext('2d');
    const r = Math.hypot(width, height) / 2;
    const grad = g.createRadialGradient(width / 2, height * 0.45, r * 0.35, width / 2, height * 0.45, r);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${strength})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, width, height);
  }
  apply(g: Ctx): void {
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.layer, 0, 0);
    g.restore();
  }
}
