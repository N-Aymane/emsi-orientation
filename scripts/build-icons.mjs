import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Compass } from '@phosphor-icons/react/ssr';
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';

// The existing Phosphor compass mark, with an application-specific background.
const glyph = renderToStaticMarkup(
  React.createElement(Compass, { size: 192, weight: 'duotone', color: '#f4fbf6' }),
).replace('<svg ', '<svg x="32" y="32" ');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="256" rx="56" fill="#246548"/>${glyph}</svg>`;
await writeFile('app/icon.svg', svg);
await sharp(Buffer.from(svg)).resize(180, 180).png().toFile('app/apple-icon.png');
const sizes = [16, 32, 48, 64];
const images = await Promise.all(
  sizes.map((s) => sharp(Buffer.from(svg)).resize(s, s).png().toBuffer()),
);
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((s, i) => {
  const at = 6 + 16 * i;
  header[at] = s;
  header[at + 1] = s;
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(images[i].length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
await writeFile('app/favicon.ico', Buffer.concat([header, ...images]));
console.log('Created SVG favicon, multi-size ICO and Apple touch icon.');
