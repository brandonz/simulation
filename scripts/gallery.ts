/** Builds out/index.html: every final render with its caption, hashtags and pinned comment. */
import fs from 'node:fs';
import path from 'node:path';

const out = path.resolve('out');
const cards: string[] = [];
for (const dir of fs.readdirSync(out).sort()) {
  const d = path.join(out, dir);
  if (!fs.statSync(d).isDirectory()) continue;
  for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.meta.json')).sort()) {
    const meta = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
    const base = f.replace('.meta.json', '');
    const esc = (s: string) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    cards.push(`<article>
  <video src="${dir}/${base}.mp4" controls loop playsinline preload="metadata"></video>
  <h2>${esc(meta.title)}</h2>
  <p class="k">${esc(dir)} · seed ${meta.seed} · ${Number(meta.duration).toFixed(1)} s · <a href="${dir}/${base}-30fps.mp4">30 fps cut</a></p>
  <p>${esc(meta.caption)}</p>
  <p class="tags">${esc((meta.hashtags ?? []).join(' '))}</p>
  ${meta.pinnedComment ? `<p class="pin">Pinned comment: ${esc(meta.pinnedComment)}</p>` : ''}
</article>`);
  }
}
fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Algorithm battles — renders</title>
<style>
:root{color-scheme:dark}body{margin:0;background:#0b0d12;color:#e9edf5;font:15px/1.45 -apple-system,Inter,sans-serif;padding:24px}
h1{font-size:22px;margin:0 0 18px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:22px}
article{background:#141824;border-radius:16px;padding:14px}video{width:100%;aspect-ratio:9/16;border-radius:10px;background:#000}
h2{font-size:17px;margin:12px 0 4px}.k{color:#8a93a8;font-size:13px;margin:0 0 8px}.tags{color:#5ec8ff}.pin{color:#ffd23f}a{color:#5ec8ff}
</style><h1>Algorithm battles — round 1 renders</h1><main>${cards.join('\n')}</main>`);
console.log(`wrote out/index.html (${cards.length} videos)`);
