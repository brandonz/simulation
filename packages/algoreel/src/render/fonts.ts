import { GlobalFonts } from '@napi-rs/canvas';
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
let registered = false;

/** Font families available after registerFonts(). All are SIL OFL licensed. */
export const FONTS = {
  /** UI + titles. Weights 400–900. */
  sans: 'Inter',
  /** Display headlines. Weights 400–700. */
  display: 'Space Grotesk',
  /** Counters / numbers (fixed width, no jitter). Weights 400–800. */
  mono: 'JetBrains Mono',
} as const;

function registerPackage(pkg: string, family: string, prefix: string, weights: string[]) {
  let dir: string;
  try {
    dir = path.dirname(require.resolve(`${pkg}/package.json`));
  } catch {
    console.warn(`[algoreel] font package ${pkg} not installed; falling back to system fonts`);
    return;
  }
  for (const w of weights) {
    const file = path.join(dir, w, `${prefix}_${w}.ttf`);
    if (fs.existsSync(file)) GlobalFonts.registerFromPath(file, family);
  }
}

export function registerFonts(): void {
  if (registered) return;
  registered = true;
  registerPackage('@expo-google-fonts/inter', FONTS.sans, 'Inter', [
    '400Regular',
    '500Medium',
    '600SemiBold',
    '700Bold',
    '800ExtraBold',
    '900Black',
  ]);
  registerPackage('@expo-google-fonts/space-grotesk', FONTS.display, 'SpaceGrotesk', [
    '400Regular',
    '500Medium',
    '700Bold',
  ]);
  registerPackage('@expo-google-fonts/jetbrains-mono', FONTS.mono, 'JetBrainsMono', [
    '400Regular',
    '700Bold',
    '800ExtraBold',
  ]);
}

/** Build a CSS font string. */
export function font(size: number, weight = 800, family: string = FONTS.sans): string {
  return `${weight} ${Math.round(size * 100) / 100}px ${family}`;
}
