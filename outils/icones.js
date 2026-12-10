// Fabrique les icônes PNG (fond vert, sablier blanc). node outils/icones.js
const fs = require('fs'), zlib = require('zlib');
function crc(b) { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; }
function bloc(type, data) { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); }
function icone(n) {
  const px = Buffer.alloc(n * (n * 4 + 1)); const c = n / 2;
  const seg = (x, y, x1, y1, x2, y2, w) => { const dx = x2 - x1, dy = y2 - y1; let t = ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy);
    t = Math.max(0, Math.min(1, t)); return Math.hypot(x - x1 - t * dx, y - y1 - t * dy) < w; };
  for (let y = 0; y < n; y++) { px[y * (n * 4 + 1)] = 0; for (let x = 0; x < n; x++) {
    const r = Math.hypot(x + .5 - c, y + .5 - c); let blanc = (r > n * .30 && r < n * .36);
    blanc = blanc || seg(x + .5, y + .5, c, c, c, c - n * .2, n * .03) || seg(x + .5, y + .5, c, c, c + n * .14, c, n * .03);
    const o = y * (n * 4 + 1) + 1 + x * 4; const col = blanc ? [255, 255, 255] : [22, 110, 90];
    px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = 255; } }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(n, 0); ih.writeUInt32BE(n, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ih), bloc('IDAT', zlib.deflateSync(px)), bloc('IEND', Buffer.alloc(0))]);
}
for (const n of [192, 512]) fs.writeFileSync(__dirname + '/../icone-' + n + '.png', icone(n));
