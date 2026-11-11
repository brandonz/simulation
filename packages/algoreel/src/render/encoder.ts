import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';

export interface EncoderOptions {
  out: string;
  width: number;
  height: number;
  fps: number;
  /** x264 constant rate factor. Lower = higher quality. Platforms re-encode, so feed them a clean master. */
  crf?: number;
  preset?: string;
  ffmpeg?: string;
}

/**
 * Streams raw RGBA frames into ffmpeg (libx264, yuv420p, BT.709 tagged).
 * Uses stdin backpressure so memory stays flat regardless of video length.
 */
export class FrameEncoder {
  private proc: ChildProcessWithoutNullStreams;
  private stderr = '';
  readonly opts: Required<EncoderOptions>;
  frames = 0;

  constructor(opts: EncoderOptions) {
    this.opts = { crf: 16, preset: 'slow', ffmpeg: 'ffmpeg', ...opts };
    fs.mkdirSync(path.dirname(this.opts.out), { recursive: true });
    const { width, height, fps, crf, preset, out } = this.opts;
    const args = [
      '-y',
      '-hide_banner',
      '-loglevel', 'error',
      '-f', 'rawvideo',
      '-pix_fmt', 'rgba',
      '-s', `${width}x${height}`,
      '-r', String(fps),
      '-i', '-',
      '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-c:v', 'libx264',
      '-preset', preset,
      '-crf', String(crf),
      '-profile:v', 'high',
      '-tune', 'animation',
      '-g', String(Math.round(fps / 2)),
      '-keyint_min', String(Math.round(fps / 2)),
      '-sc_threshold', '0',
      '-bf', '2',
      '-flags', '+cgop',
      '-color_primaries', 'bt709',
      '-color_trc', 'bt709',
      '-colorspace', 'bt709',
      '-movflags', '+faststart',
      out,
    ];
    this.proc = spawn(this.opts.ffmpeg, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    this.proc.stderr.on('data', (d) => (this.stderr += d.toString()));
  }

  async write(rgba: Buffer | Uint8Array): Promise<void> {
    this.frames++;
    if (!this.proc.stdin.write(rgba)) await once(this.proc.stdin, 'drain');
  }

  async finish(): Promise<void> {
    this.proc.stdin.end();
    const [code] = await once(this.proc, 'close');
    if (code !== 0) throw new Error(`ffmpeg exited ${code}: ${this.stderr}`);
  }
}

export async function run(cmd: string, args: string[]): Promise<string> {
  const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  p.stdout.on('data', (d) => (out += d.toString()));
  p.stderr.on('data', (d) => (out += d.toString()));
  const [code] = await once(p, 'close');
  if (code !== 0) throw new Error(`${cmd} ${args.join(' ')} failed (${code}):\n${out}`);
  return out;
}

/** Mux a silent video with a WAV into the final MP4 (AAC 48k stereo). */
export async function muxAudio(video: string, wav: string, out: string, ffmpeg = 'ffmpeg'): Promise<void> {
  await run(ffmpeg, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', video,
    '-i', wav,
    '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'copy',
    '-c:a', 'aac', '-b:a', '256k', '-ar', '48000',
    '-shortest',
    '-movflags', '+faststart',
    out,
  ]);
}

/**
 * Platform derivative from the 60 fps master: frame-rate conversion (drop
 * frames), capped VBR for Instagram / TikTok ingest (≤ 25 Mbps), AAC 48 kHz.
 */
export async function exportDerivative(master: string, out: string, opts: { fps: number; crf?: number; maxrate?: string; audioKbps?: number }, ffmpeg = 'ffmpeg'): Promise<void> {
  const g = String(Math.round(opts.fps / 2));
  await run(ffmpeg, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', master,
    '-vf', `fps=${opts.fps}`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', String(opts.crf ?? 17),
    '-maxrate', opts.maxrate ?? '20M', '-bufsize', '40M',
    '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-g', g, '-keyint_min', g, '-sc_threshold', '0', '-bf', '2', '-flags', '+cgop',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
    '-c:a', 'aac', '-b:a', `${opts.audioKbps ?? 192}k`, '-ar', '48000',
    '-movflags', '+faststart',
    out,
  ]);
}
