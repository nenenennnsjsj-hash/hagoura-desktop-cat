// Tiny server: interactive Hagoura preview (root) + gallery + screenshots.
// Usage: node scripts/serve-gallery.mjs [port]  (default 8085)
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] || 8085);

const GALLERY = join(root, 'hagoura-gallery.html');
const PREVIEW = join(root, 'desktop-cat-preview.html');
const SHOTS = join(root, 'screenshots');

const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.html': 'text/html; charset=utf-8',
};

const SAFE = /^[A-Za-z0-9._-]+$/;

function sendHtml(res, file) {
  if (!existsSync(file)) {
    res.writeHead(404);
    res.end('not built');
    return;
  }
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-cache',
  });
  res.end(readFileSync(file));
}

createServer((req, res) => {
  const url = (req.url ?? '/').split('?')[0];
  // the interactive desktop preview is the main experience
  if (url === '/' || url === '/index.html' || url === '/play' || url === '/preview') {
    sendHtml(res, PREVIEW);
    return;
  }
  if (url === '/gallery' || url === '/shots') {
    sendHtml(res, GALLERY);
    return;
  }
  if (url.startsWith('/img/')) {
    const name = decodeURIComponent(url.slice('/img/'.length));
    if (!SAFE.test(name)) {
      res.writeHead(403);
      res.end('forbidden');
      return;
    }
    const filePath = join(SHOTS, basename(name));
    const ext = name.slice(name.lastIndexOf('.')).toLowerCase();
    const mime = MIME[ext];
    if (!mime || !existsSync(filePath)) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'max-age=3600' });
    res.end(readFileSync(filePath));
    return;
  }
  res.writeHead(404);
  res.end('not found');
}).listen(port, '0.0.0.0', () => {
  console.log(`hagoura preview+gallery on http://0.0.0.0:${port}`);
});
