import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { deflateSync } from "node:zlib";

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function blendPixel(buf, size, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= size || y >= size || a <= 0) return;
  const idx = (y * size + x) * 4;
  const alpha = Math.min(1, Math.max(0, a));
  const inv = 1 - alpha;
  buf[idx] = Math.round(r * alpha + buf[idx] * inv);
  buf[idx + 1] = Math.round(g * alpha + buf[idx + 1] * inv);
  buf[idx + 2] = Math.round(b * alpha + buf[idx + 2] * inv);
  buf[idx + 3] = 255;
}

function renderBrandPng(size) {
  const rgba = Buffer.alloc(size * size * 4);
  // Fill #000000 opaque background
  for (let i = 3; i < rgba.length; i += 4) {
    rgba[i] = 255;
  }

  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const gridStep = Math.max(8, Math.round(size / 8));
  const gridWidth = Math.max(1, size >= 180 ? Math.round(size / 128) : 1);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Subtle cyan grid lines matching Ozzy Arena canvas
      const onVert = Math.abs((x - Math.round(cx)) % gridStep) < gridWidth;
      const onHorz = Math.abs((y - Math.round(cy)) % gridStep) < gridWidth;
      if (onVert || onHorz) {
        blendPixel(rgba, size, x, y, 0, 217, 255, 0.14);
      }

      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);

      // Soft radial glow around the emblem ring
      const outerR = size * 0.41;
      const glowSigma = size * 0.08;
      const glow = Math.exp(-Math.pow(dist - outerR, 2) / (2 * glowSigma * glowSigma));
      blendPixel(rgba, size, x, y, 0, 217, 255, glow * 0.18);

      // Outer subtle border ring (matches AppShell circular badge)
      const borderWidth = Math.max(1.5, size * 0.032);
      const borderDist = Math.abs(dist - outerR);
      if (borderDist < borderWidth + 1.2) {
        const cov = Math.min(1, Math.max(0, borderWidth * 0.5 + 0.8 - borderDist));
        blendPixel(rgba, size, x, y, 0, 217, 255, cov * 0.62);
      }

      // Inner geometric "O" glyph matching brand mark
      const glyphR = size * 0.215;
      const glyphStroke = Math.max(3.0, size * 0.088);
      const glyphDist = Math.abs(dist - glyphR);
      if (glyphDist < glyphStroke * 0.5 + 1.2) {
        const cov = Math.min(1, Math.max(0, glyphStroke * 0.5 + 0.6 - glyphDist));
        blendPixel(rgba, size, x, y, 0, 217, 255, cov);
      }

      // Tiny neon-green accent dot at upper-right of ring (vector tip nod)
      const dotX = cx + outerR * Math.SQRT1_2;
      const dotY = cy - outerR * Math.SQRT1_2;
      const dotDist = Math.hypot(x - dotX, y - dotY);
      const dotR = Math.max(1.6, size * 0.044);
      if (dotDist < dotR + 1.0) {
        const cov = Math.min(1, Math.max(0, dotR + 0.5 - dotDist));
        blendPixel(rgba, size, x, y, 0, 255, 136, cov);
      }
    }
  }

  const rawRows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    rawRows[y * (size * 4 + 1)] = 0; // filter type 0
    rgba.copy(rawRows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(rawRows, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function wrapPngAsIco(pngBuf, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // count: 1 image

  const entry = Buffer.alloc(16);
  entry[0] = size >= 256 ? 0 : size;
  entry[1] = size >= 256 ? 0 : size;
  entry[2] = 0; // palette
  entry[3] = 0; // reserved
  entry.writeUInt16LE(1, 4); // color planes
  entry.writeUInt16LE(32, 6); // bits per pixel
  entry.writeUInt32LE(pngBuf.length, 8);
  entry.writeUInt32LE(22, 12); // offset to image data

  return Buffer.concat([header, entry, pngBuf]);
}

const outDir = resolve("public");
mkdirSync(outDir, { recursive: true });

const png32 = renderBrandPng(32);
writeFileSync(resolve(outDir, "favicon.ico"), wrapPngAsIco(png32, 32));
writeFileSync(resolve(outDir, "apple-touch-icon.png"), renderBrandPng(180));
writeFileSync(resolve(outDir, "icon-192.png"), renderBrandPng(192));
writeFileSync(resolve(outDir, "icon-512.png"), renderBrandPng(512));

console.log("Generated public/favicon.ico, public/apple-touch-icon.png, public/icon-192.png, public/icon-512.png");
