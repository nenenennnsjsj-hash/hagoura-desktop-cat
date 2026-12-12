// Minimal release-file download server (dev utility).
// Serves only the packaged artifacts in release/ with a friendly index page.
// Usage: node scripts/serve-release.mjs [port]   (default 8080)
import { createServer } from 'node:http';
import { createReadStream, readdirSync, statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const releaseDir = join(root, 'release');
const port = Number(process.argv[2] || 8080);

const ALLOWED_EXT = new Set(['.exe', '.zip', '.AppImage']);
const MIME = {
  '.exe': 'application/octet-stream',
  '.zip': 'application/zip',
  '.AppImage': 'application/octet-stream',
};

function listArtifacts() {
  return readdirSync(releaseDir)
    .filter((name) => ALLOWED_EXT.has(extname(name)) || name.endsWith('.AppImage'))
    .map((name) => {
      const stat = statSync(join(releaseDir, name));
      return { name, size: stat.size };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function sha256(name) {
  return new Promise((resolve) => {
    const hash = createHash('sha256');
    createReadStream(join(releaseDir, name))
      .on('data', (chunk) => hash.update(chunk))
      .on('end', () => resolve(hash.digest('hex')));
  });
}

function formatSize(bytes) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
  return `${(bytes / 1024).toFixed(0)} KB`;
}

async function renderIndex() {
  const files = listArtifacts();
  const rows = await Promise.all(
    files.map(async (f) => {
      const digest = await sha256(f.name);
      const badge = f.name.includes('win-x64.exe')
        ? '🪟 مثبت Windows'
        : f.name.includes('win-x64.zip')
          ? '🪟 Windows — نسخة محمولة'
          : '🐧 Linux AppImage';
      return `<tr>
        <td>${badge}</td>
        <td dir="ltr" class="name">${f.name}</td>
        <td dir="ltr">${formatSize(f.size)}</td>
        <td><a class="btn" href="/files/${encodeURIComponent(f.name)}" download>⬇ تنزيل</a></td>
      </tr>
      <tr><td colspan="4" class="hash" dir="ltr">SHA-256: ${digest}</td></tr>`;
    }),
  );
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Desktop Cat — تنزيل التطبيق</title>
<style>
  body { font-family: system-ui, "Segoe UI", Tahoma, sans-serif; background: #fdf3f6; color: #4a3040;
         margin: 0; padding: 32px 16px; display: flex; justify-content: center; }
  .card { background: #fff; border-radius: 18px; box-shadow: 0 12px 40px rgba(120,60,90,.16);
          padding: 36px; max-width: 860px; width: 100%; }
  h1 { margin: 0 0 6px; color: #8a4b6b; font-size: 28px; }
  .sub { color: #9b7488; margin: 0 0 22px; }
  table { width: 100%; border-collapse: collapse; }
  td { padding: 12px 10px; border-bottom: 1px solid #f2dfe8; font-size: 15px; vertical-align: middle; }
  .name { font-size: 13px; color: #6d5261; word-break: break-all; }
  .hash { font-size: 11px; color: #b394a4; border-bottom: 6px solid transparent; word-break: break-all; }
  .btn { display: inline-block; background: #8a4b6b; color: #fff; text-decoration: none;
         padding: 9px 18px; border-radius: 10px; font-weight: 600; }
  .btn:hover { background: #6d3a53; }
  .note { margin-top: 22px; background: #fbf1f5; border-radius: 12px; padding: 16px 18px; font-size: 14px; line-height: 2; }
  .foot { margin-top: 14px; font-size: 12px; color: #b394a4; }
</style>
</head>
<body>
<div class="card">
  <h1>🐱 Desktop Cat v1.0.0</h1>
  <p class="sub">اختر نسختك ونزّلها مباشرة — التطبيق كامل ولا يحتاج أي تثبيت إضافي</p>
  <table>${rows.join('')}</table>
  <div class="note">
    <strong>طريقة التثبيت:</strong><br/>
    🪟 <strong>Windows</strong> — شغّل ملف <span dir="ltr">.exe</span> واضغط Next حتى النهاية، ثم افتح التطبيق من قائمة Start أو أيقونة الشريط السفلي 🐱<br/>
    ⚠️ عند أول تشغيل قد يظهر تحذير SmartScreen — اضغط <strong>More info ← Run anyway</strong> (المثبت غير موقّع رقمياً).<br/>
    📦 أو نزّل الـ <span dir="ltr">.zip</span> وفكّه في أي مجلد وشغّل <span dir="ltr">Desktop Cat.exe</span> مباشرة.<br/>
    🐧 <strong>Linux</strong> — اجعل ملف الـ AppImage قابلاً للتنفيذ <span dir="ltr">chmod +x</span> ثم شغّله.
  </div>
  <div class="foot">مصدر الملفات: مجلد release في المشروع — التحققات SHA-256 أعلاه للتأكد من سلامة التنزيل.</div>
</div>
</body>
</html>`;
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  if (url.pathname === '/' || url.pathname === '/index.html') {
    const html = await renderIndex();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }
  if (url.pathname.startsWith('/files/')) {
    const name = decodeURIComponent(url.pathname.slice('/files/'.length));
    const allowed = listArtifacts().some((f) => f.name === name);
    if (!allowed) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    const filePath = join(releaseDir, name);
    const stat = statSync(filePath);
    res.writeHead(200, {
      'Content-Type': MIME[extname(name)] ?? 'application/octet-stream',
      'Content-Length': stat.size,
      'Content-Disposition': `attachment; filename="${name}"`,
    });
    createReadStream(filePath).pipe(res);
    return;
  }
  res.writeHead(404);
  res.end('not found');
}).listen(port, '0.0.0.0', () => {
  console.log(`release download server on http://0.0.0.0:${port}`);
});
