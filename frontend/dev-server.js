const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = parseInt(process.env.FRONTEND_PORT, 10) || 5500;
const FRONTEND_DIR = __dirname;
const CHART_UMD_PATH = path.resolve(__dirname, '..', 'backend', 'node_modules', 'chart.js', 'dist', 'chart.umd.min.js');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

const server = http.createServer((req, res) => {
  const rawPath = decodeURIComponent((req.url || '/').split('?')[0]);

  if (rawPath === '/vendor/chart.umd.min.js') {
    fs.readFile(CHART_UMD_PATH, (err, buf) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Chart.js not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      res.end(buf);
    });
    return;
  }

  let relPath = rawPath === '/' ? '/index.html' : rawPath;
  if (relPath.endsWith('/')) relPath += 'index.html';

  const safeTarget = path.resolve(FRONTEND_DIR, '.' + relPath);
  if (!safeTarget.startsWith(FRONTEND_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(safeTarget, (statErr, stats) => {
    const filePath = (!statErr && stats.isDirectory())
      ? path.join(safeTarget, 'index.html')
      : safeTarget;

    fs.readFile(filePath, (readErr, data) => {
      if (readErr) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      res.end(data);
    });
  });
});

server.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🎨 TechGear Frontend Server đang chạy tại: http://localhost:${PORT}`);
  console.log(`🔗 Kết nối REST API Backend tại: http://localhost:3000`);
  console.log(`=======================================================`);
});
