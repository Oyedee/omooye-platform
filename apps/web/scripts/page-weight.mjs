#!/usr/bin/env node
/**
 * WEB-015 / AM-08: page-weight budget for a vehicle details page on first load.
 *   - under 300 KB transferred before the first gallery image (HTML, CSS, JS, fonts)
 *   - under 1 MB transferred in total, counting every image that loads eagerly
 *
 * Usage: node scripts/page-weight.mjs http://localhost:3000/vehicles/<slug>
 * Measures compressed bytes on the wire, as a browser on a fresh visit would download them.
 */
import http from 'node:http';
import https from 'node:https';

const BEFORE_GALLERY_BUDGET = 300 * 1024;
const TOTAL_BUDGET = 1024 * 1024;

const pageUrl = process.argv[2];
if (!pageUrl) {
  console.error('Usage: node scripts/page-weight.mjs <vehicle page URL>');
  process.exit(2);
}

/** Bytes actually transferred, compressed, following redirects. */
function transferred(url, accept = '*/*', redirects = 5) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https:') ? https : http;
    const request = client.get(
      url,
      {
        headers: {
          'accept-encoding': 'br, gzip',
          accept,
          'user-agent': 'Mozilla/5.0 (page-weight check) Chrome/140',
        },
      },
      (response) => {
        if (
          response.statusCode >= 300 &&
          response.statusCode < 400 &&
          response.headers.location &&
          redirects > 0
        ) {
          response.resume();
          resolve(transferred(new URL(response.headers.location, url).href, accept, redirects - 1));
          return;
        }
        let bytes = 0;
        const chunks = [];
        response.on('data', (chunk) => {
          bytes += chunk.length;
          chunks.push(chunk);
        });
        response.on('end', () =>
          resolve({
            status: response.statusCode,
            bytes,
            encoding: response.headers['content-encoding'],
            body: Buffer.concat(chunks),
          }),
        );
      },
    );
    request.on('error', reject);
    request.setTimeout(15000, () => request.destroy(new Error(`Timed out: ${url}`)));
  });
}

async function decode({ body, encoding }) {
  const zlib = await import('node:zlib');
  if (encoding === 'br') return zlib.brotliDecompressSync(body).toString('utf8');
  if (encoding === 'gzip') return zlib.gunzipSync(body).toString('utf8');
  return body.toString('utf8');
}

const attr = (tag, name) =>
  tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'))?.[1]?.replace(/&amp;/g, '&');

const page = await transferred(pageUrl, 'text/html');
if (page.status !== 200) {
  console.error(`${pageUrl} answered ${page.status}`);
  process.exit(1);
}
const html = await decode(page);

const assets = new Set();
for (const tag of html.match(/<script[^>]+src="[^"]+"[^>]*>/g) ?? []) assets.add(attr(tag, 'src'));
for (const tag of html.match(/<link[^>]+>/g) ?? []) {
  const rel = attr(tag, 'rel');
  const as = attr(tag, 'as');
  if (
    rel === 'stylesheet' ||
    (rel === 'preload' && (as === 'font' || as === 'style' || as === 'script'))
  ) {
    assets.add(attr(tag, 'href'));
  }
}

// Eager images: every <img> without loading="lazy". Picks from srcset the way a browser does
// on a 1280px-wide, 2x-density screen: the slot width comes from `sizes`, then the smallest
// candidate that covers it.
const VIEWPORT = 1280;
const DPR = 2;
function slotWidth(sizes) {
  if (!sizes) return VIEWPORT;
  for (const part of sizes.split(',').map((p) => p.trim())) {
    const media = part.match(/^\(min-width:\s*(\d+)px\)\s+(.+)$/);
    const value = media ? (VIEWPORT >= Number(media[1]) ? media[2] : null) : part;
    if (!value) continue;
    if (value.endsWith('vw')) return (VIEWPORT * Number.parseFloat(value)) / 100;
    if (value.endsWith('px')) return Number.parseFloat(value);
  }
  return VIEWPORT;
}
const images = [];
for (const tag of html.match(/<img[^>]+>/g) ?? []) {
  if (attr(tag, 'loading') === 'lazy') continue;
  const srcset = attr(tag, 'srcset');
  let src = attr(tag, 'src');
  if (srcset) {
    // Candidates are separated by ", "; Cloudinary URLs contain bare commas themselves.
    const candidates = srcset.split(/,\s+/).map((part) => {
      const [url, descriptor = '1x'] = part.trim().split(/\s+/);
      const width = descriptor.endsWith('w') ? Number.parseInt(descriptor, 10) : 0;
      const density = descriptor.endsWith('x') ? Number.parseFloat(descriptor) : 0;
      return { url, width, density };
    });
    if (candidates.every((c) => c.density)) {
      src = (candidates.find((c) => c.density >= DPR) ?? candidates.at(-1)).url;
    } else {
      const needed = slotWidth(attr(tag, 'sizes')) * DPR;
      const sorted = candidates.sort((a, b) => a.width - b.width);
      src = (sorted.find((c) => c.width >= needed) ?? sorted.at(-1)).url;
    }
  }
  if (src) images.push(src);
}

const resolve = (path) => new URL(path, pageUrl).href;
const sizes = await Promise.all(
  [...assets].filter(Boolean).map(async (path) => [path, (await transferred(resolve(path))).bytes]),
);
const broken = [];
const imageSizes = await Promise.all(
  images.map(async (path) => {
    const result = await transferred(resolve(path), 'image/avif,image/webp,*/*');
    if (result.status !== 200) broken.push(`${path} answered ${result.status}`);
    return [path, result.bytes];
  }),
);

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const beforeGallery = page.bytes + sizes.reduce((sum, [, b]) => sum + b, 0);
const total = beforeGallery + imageSizes.reduce((sum, [, b]) => sum + b, 0);

console.log(`HTML                          ${kb(page.bytes)}`);
for (const [path, bytes] of sizes) console.log(`${path.slice(0, 60).padEnd(60)} ${kb(bytes)}`);
for (const [path, bytes] of imageSizes)
  console.log(`image …${path.slice(-53).padEnd(53)} ${kb(bytes)}`);
console.log('');
console.log(
  `Before the first gallery image: ${kb(beforeGallery)} (budget ${kb(BEFORE_GALLERY_BUDGET)})`,
);
console.log(`Total on first load:            ${kb(total)} (budget ${kb(TOTAL_BUDGET)})`);

const failures = [];
if (broken.length) {
  console.error(`\nImages that failed to load:\n  ${broken.join('\n  ')}`);
  failures.push('working-images check');
}
if (beforeGallery > BEFORE_GALLERY_BUDGET) failures.push('before-gallery budget');
if (total > TOTAL_BUDGET) failures.push('total budget');
if (failures.length) {
  console.error(`\nOver the ${failures.join(' and ')} (AM-08).`);
  process.exit(1);
}
console.log('\nWithin budget (AM-08).');
