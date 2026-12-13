// Tiny gallery server: serves the self-contained Hagoura gallery page + images.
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

createServer((req, res) => {
  const url = (req.url ?? '/').split('?')[0];
  if (url === '/' || url === '/index.html' || url === '/gallery') {
    if (!existsSync(GALLERY)) {
      res.writeHead(404);
      res.end('gallery not built');
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
    });
    res.end(readFileSync(GALLERY));
    return;
  }
  if (url === '/play' || url === '/preview') {
    if (!existsSync(PREVIEW)) {
      res.writeHead(404);
      res.end('preview not built');
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
    });
    res.end(readFileSync(PREVIEW));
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
  console.log(`hagoura gallery on http://0.0.0.0:${port}`);
});
