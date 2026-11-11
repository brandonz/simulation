import { createCanvas, type Canvas, type ImageData } from '@napi-rs/canvas';
import type { Ctx } from './draw.ts';

/**
 * A low-resolution RGBA cell buffer that is uploaded once per frame and drawn
 * scaled-up with nearest-neighbour sampling. This is how grid simulations
 * (territory, mazes, cellular automata) stay crisp and fast at 1080×1920.
 *
 * Colours are written as packed 0xRRGGBB plus an alpha byte.
 */
export class PixelGrid {
  readonly canvas: Canvas;
  private g: Ctx;
  private img: ImageData;
  private u32: Uint32Array;
  dirty = true;

  constructor(
    readonly cols: number,
    readonly rows: number,
  ) {
    this.canvas = createCanvas(cols, rows);
    this.g = this.canvas.getContext('2d');
    this.img = this.g.createImageData(cols, rows);
    this.u32 = new Uint32Array(this.img.data.buffer, this.img.data.byteOffset, cols * rows);
  }

  /** Set cell (x, y) to packed RGB with alpha 0–255. */
  set(x: number, y: number, rgb: number, a = 255): void {
    this.setIndex(y * this.cols + x, rgb, a);
  }

  setIndex(i: number, rgb: number, a = 255): void {
    // ImageData is RGBA in memory; on little-endian that is 0xAABBGGRR.
    this.u32[i] = ((a & 255) << 24) | ((rgb & 255) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 255);
    this.dirty = true;
  }

  fill(rgb: number, a = 255): void {
    const v = ((a & 255) << 24) | ((rgb & 255) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 255);
    this.u32.fill(v >>> 0);
    this.dirty = true;
  }

  /** Upload (if changed) and draw at the given rect. */
  draw(g: Ctx, x: number, y: number, w: number, h: number, smooth = false, alpha = 1): void {
    if (this.dirty) {
      this.g.putImageData(this.img, 0, 0);
      this.dirty = false;
    }
    g.save();
    g.imageSmoothingEnabled = smooth;
    g.globalAlpha *= alpha;
    g.drawImage(this.canvas, x, y, w, h);
    g.restore();
  }
}
