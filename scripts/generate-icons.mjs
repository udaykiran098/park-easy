import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function inRoundedRect(x, y, size, radius) {
  const dx = Math.max(radius - x, 0, x - (size - 1 - radius));
  const dy = Math.max(radius - y, 0, y - (size - 1 - radius));
  return dx * dx + dy * dy <= radius * radius;
}

function inGlyphP(nx, ny) {
  // Vertical stem
  if (nx >= 0.345 && nx <= 0.455 && ny >= 0.265 && ny <= 0.745) return true;
  // Top & middle horizontal bars
  if (nx >= 0.345 && nx <= 0.56 && ny >= 0.265 && ny <= 0.37) return true;
  if (nx >= 0.345 && nx <= 0.56 && ny >= 0.53 && ny <= 0.635) return true;
  // Right semicircular bowl
  const cx = 0.55;
  const cy = 0.45;
  const d = Math.hypot(nx - cx, ny - cy);
  if (nx >= cx && d <= 0.185 && d >= 0.08) return true;
  return false;
}

function inDot(nx, ny) {
  return Math.hypot(nx - 0.675, ny - 0.715) <= 0.048;
}

function generatePng(size, outPath) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const radius = Math.round(size * 0.22);

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      if (!inRoundedRect(x, y, size, radius)) {
        raw[idx] = 0; raw[idx + 1] = 0; raw[idx + 2] = 0; raw[idx + 3] = 0;
        continue;
      }
      // Subtle diagonal brand gradient #15803D -> #0F5132
      const nx = x / size;
      const ny = y / size;
      const gMix = Math.min(1, Math.max(0, (nx + ny) * 0.5));
      let r = Math.round(21 + (15 - 21) * gMix);
      let g = Math.round(128 + (81 - 128) * gMix);
      let b = Math.round(61 + (50 - 61) * gMix);

      if (inGlyphP(nx, ny)) {
        r = 255; g = 255; b = 255;
      } else if (inDot(nx, ny)) {
        r = 232; g = 245; b = 236;
      }

      raw[idx] = r; raw[idx + 1] = g; raw[idx + 2] = b; raw[idx + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, png);
}

generatePng(192, path.resolve('public/icon-192.png'));
generatePng(512, path.resolve('public/icon-512.png'));
console.log('Generated public/icon-192.png and public/icon-512.png');
