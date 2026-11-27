/**
 * Generates the favicon set from public/favicon.svg.
 * Run after changing the logo:  node scripts/generate-icons.mjs
 * Outputs: favicon.ico (32px PNG-in-ICO), apple-touch-icon.png (180), icon-192.png, icon-512.png
 */
import fs from 'node:fs';
import sharp from 'sharp';

const svg = fs.readFileSync('public/favicon.svg');
const png = (size, pad = 0) =>
  sharp(svg, { density: 600 })
    .resize(size - pad * 2, size - pad * 2)
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: '#0b0b0d' })
    .png()
    .toBuffer();

const icoFromPng = (buf, size) => {
  // ICO header (6 bytes) + 1 directory entry (16 bytes) + PNG data
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // count
  header.writeUInt8(size, 6); // width
  header.writeUInt8(size, 7); // height
  header.writeUInt8(0, 8); // palette
  header.writeUInt8(0, 9); // reserved
  header.writeUInt16LE(1, 10); // color planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(buf.length, 14); // size of PNG
  header.writeUInt32LE(22, 18); // offset
  return Buffer.concat([header, buf]);
};

fs.writeFileSync('public/favicon.ico', icoFromPng(await png(32), 32));
fs.writeFileSync('public/apple-touch-icon.png', await png(180, 18));
fs.writeFileSync('public/icon-192.png', await png(192));
fs.writeFileSync('public/icon-512.png', await png(512));
console.log('✔ icons generated in /public');
