// Aperçu local : node serveur.js  →  http://localhost:8771
const http = require('http'), fs = require('fs'), path = require('path');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const PERMIS = new Set(['index.html', 'style.css', 'calcul.js', 'donnees.js', 'app.js', 'sw.js', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png']);
http.createServer((req, res) => {
  let f = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
  if (!PERMIS.has(f)) { res.writeHead(404); return res.end('introuvable'); }
  fs.readFile(path.join(__dirname, f), (err, data) => {
    if (err) { res.writeHead(404); return res.end('introuvable'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(8771, () => console.log('Salle d attente : http://localhost:8771'));
