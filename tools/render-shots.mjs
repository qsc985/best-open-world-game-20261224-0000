// Capture the entry screenshots with a headless Chromium: each scene is
// staged deterministically by the game itself (?shot=cover|map|town|drive in
// game/src/main.js) and rendered by the game's own draw code at 1280x720.
//
// Usage: node tools/render-shots.mjs [path-to-chrome]
// Chrome is found via $CHROME, the argument, or a Playwright browser cache.

import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const shots = [
  { name: '1-cover.jpg', query: 'cover' },
  { name: '2-map.jpg', query: 'map' },
  { name: '3-town.jpg', query: 'town' },
  { name: '4-drive.jpg', query: 'drive' },
];

function findChrome() {
  const candidates = [process.argv[2], process.env.CHROME].filter(Boolean);
  const cache = join(homedir(), '.cache', 'ms-playwright');
  if (existsSync(cache)) {
    for (const dir of readdirSync(cache).sort().reverse()) {
      candidates.push(join(cache, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell'));
      candidates.push(join(cache, dir, 'chrome-linux64', 'chrome'));
    }
  }
  candidates.push('/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome');
  const found = candidates.find((c) => existsSync(c));
  if (!found) throw new Error('No Chromium/Chrome found; pass its path as an argument.');
  return found;
}

const chrome = findChrome();
mkdirSync(join(root, 'screenshots'), { recursive: true });

// ES modules will not load from file:// (CORS), so serve game/ over a
// throwaway localhost server, exactly as a static host would.
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = join(root, 'game', path === '/' ? 'index.html' : path);
  if (!file.startsWith(join(root, 'game')) || !existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  const ext = file.slice(file.lastIndexOf('.'));
  res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const run = promisify(execFile);

try {
  for (const shot of shots) {
    const url = `http://127.0.0.1:${port}/index.html?shot=${shot.query}`;
    const out = join(root, 'screenshots', shot.name);
    const png = out.replace(/\.jpg$/, '.png');
    await run(chrome, [
      '--headless',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--window-size=1280,720',
      '--virtual-time-budget=4000',
      `--screenshot=${png}`,
      url,
    ]);
    // The detailed PNGs can exceed the 256 KiB screenshot cap; re-encode as
    // quality-90 JPEG (same 1280x720 render) when Python + Pillow are around.
    try {
      await run('python3', ['-c',
        'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2], quality=90)',
        png, out]);
      await run('rm', [png]);
    } catch {
      console.log(`(Pillow unavailable; keeping ${png} instead of JPEG)`);
    }
    const bytes = statSync(existsSync(out) ? out : png).size;
    console.log(`${shot.name}: ${bytes} bytes (${(bytes / 1024).toFixed(1)} KiB)${bytes > 262144 ? '  OVER 256 KiB!' : ''}`);
  }
} finally {
  server.close();
}
