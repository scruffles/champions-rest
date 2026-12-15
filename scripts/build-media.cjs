// Makes the Media page's pictures from the untouched cuts in unpublished/media/pictures/originals:
//   node scripts/build-media.cjs [--preview]
// Featured pictures are cleaned (trimmed, greyed, evened out, spots on the plain background filled
// from beside them, thin scratches evened out, print dots softened; nothing is redrawn) and saved to unpublished/media/pictures/cleaned/. Without --preview, the
// web copies go to public/images/pictures/media/ (npm run upload-images syncs that folder).
// The list and captions are in data/media.js; how each picture is cut and cleaned is in RECIPES below.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "unpublished/media/pictures/originals");
const CLEAN = path.join(ROOT, "unpublished/media/pictures/cleaned");
const WEB = path.join(ROOT, "public/images/pictures/media");
const THUMB = 600; // px on the long side

// crop: [left, top, right, bottom] in original px. spots: [x, y, radius] and lines: [x at the top, x at the
// bottom] (thin straight scratches), both in original px. descreen: blur, in px, that hides the halftone dots. flat: even out the paper
// (line art only). levels: [low, high, strength] percentiles taken to black and white, and how far (0-1).
const RECIPES = {
  "266-fighting-pose": { crop: [10, 18, 1048, 1588], levels: [0.2, 99.8, 0.35] },
  "255-top-hat": { crop: [16, 16, 1014, 1412], spots: [[38, 534, 22], [926, 804, 15], [970, 588, 15], [126, 187, 13]], descreen: 1.7, levels: [0.3, 99.7, 0.55] },
  "1000-top-hat": { crop: [28, 22, 486, 968], lines: [[180, 175], [416, 422]], descreen: 1.6, levels: [0.3, 99.7, 0.55] },
  "909-portrait": { crop: [26, 38, 1590, 2176], flat: true, levels: [1, 75, 0.8] },
  "996-champions-rest-street": { crop: [26, 32, 1438, 1268], descreen: 1.4, levels: [0.3, 99.7, 0.6] },
  "267-portrait-1865": { crop: [82, 120, 1054, 1506], flat: true, levels: [1, 98, 0.7] },
  // thumbnails: trims only
  "180-allen": { crop: [20, 50, 800, 1010] },
  "203-portrait": { crop: [0, 55, 668, 1077] },
  "203-interior": { crop: [0, 0, 1720, 1075] },
  "209-saloon-and-allen": { crop: [0, 0, 3868, 2960] },
  "220-saloon-and-portraits": { crop: [60, 40, 4540, 2960] },
  "281-mace-fight": { crop: [0, 0, 1424, 1025] },
  "255-fighting-pose": { crop: [16, 40, 1005, 1425] },
  "117-quite-at-home": { crop: [35, 130, 880, 1030] },
  "josports-allen-full-length": { crop: [6, 6, 465, 594] }, // the dealer's listing photo, from unpublished/media/pictures/josports/
};

async function grey(file) {
  const { data, info } = await sharp(file).flatten({ background: "#fff" }).greyscale().toColourspace("b-w").raw().toBuffer({ resolveWithObject: true });
  return { d: Float32Array.from(data), w: info.width, h: info.height };
}

// Fills a round mark with the plain background just beside it, fading in at the edge.
function healSpot(im, [cx, cy, r]) {
  const src = Float32Array.from(im.d);
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > r || x < 0 || y < 0 || x >= im.w || y >= im.h) continue;
      const sx = Math.min(im.w - 1, Math.max(0, x + 2 * r + 1 < im.w ? x + 2 * r + 1 : x - 2 * r - 1));
      const mix = Math.min(1, (r - d) / (r * 0.4)); // soft edge, so the patch leaves no ring
      im.d[y * im.w + x] += (src[y * im.w + sx] - im.d[y * im.w + x]) * mix;
    }
  }
}

// Evens out a straight, thin, near-vertical scratch that only darkens or lightens what is under it: measures
// how far each column along it differs, on average, from the columns beside it, and takes that difference back
// out. Nothing is painted over, so the detail under the scratch stays. line: [x at the top, x at the bottom].
function evenLine(im, [top, bottom]) {
  const at = (y) => Math.round(top + ((bottom - top) * y) / im.h);
  const mean = (k) => {
    let t = 0;
    for (let y = 0; y < im.h; y++) t += im.d[y * im.w + at(y) + k];
    return t / im.h;
  };
  const left = (mean(-5) + mean(-4)) / 2;
  const right = (mean(4) + mean(5)) / 2;
  const diff = [-1, 0, 1].map((k) => [k, left + ((right - left) * (k + 4.5)) / 9 - mean(k)]);
  for (let y = 0; y < im.h; y++) for (const [k, d] of diff) im.d[y * im.w + at(y) + k] += d;
}

const toSharp = (im) => sharp(Buffer.from(Uint8Array.from(im.d, (v) => Math.max(0, Math.min(255, Math.round(v))))), { raw: { width: im.w, height: im.h, channels: 1 } });

// Divides by the paper's own brightness (a heavy blur of the lightest tone nearby), so stains and shading go.
async function flatten(im) {
  const small = await toSharp(im).resize({ width: 60 }).toColourspace("b-w").raw().toBuffer({ resolveWithObject: true });
  const { width: sw, height: sh } = small.info;
  const edge = Array.from(small.data);
  const border = edge.filter((_, i) => i % sw < 4 || i % sw >= sw - 4 || i < 4 * sw || i >= (sh - 4) * sw).sort((a, b) => a - b);
  const paper = border[Math.floor(border.length * 0.6)];
  for (let i = 0; i < im.d.length; i++) im.d[i] = Math.min(255, (im.d[i] / paper) * 250);
}

function stretch(im, [lo, hi, strength = 1]) {
  const hist = new Uint32Array(256);
  for (const v of im.d) hist[Math.max(0, Math.min(255, Math.round(v)))]++;
  const at = (p) => {
    let n = 0;
    for (let v = 0; v < 256; v++) if ((n += hist[v]) >= (im.d.length * p) / 100) return v;
    return 255;
  };
  const a = at(lo);
  const b = Math.max(a + 1, at(hi));
  for (let i = 0; i < im.d.length; i++) im.d[i] += (((im.d[i] - a) / (b - a)) * 255 - im.d[i]) * strength;
}

async function make(id, featured) {
  const file = [".png", ".jpg"].map((e) => path.join(SRC, id + e)).find(fs.existsSync);
  if (!file) throw new Error(`No original for ${id}`);
  const r = RECIPES[id] || {};
  let im = await grey(file);
  for (const l of r.lines || []) evenLine(im, l);
  if (featured && r.descreen) im.d = Float32Array.from(await toSharp(im).blur(r.descreen).toColourspace("b-w").raw().toBuffer());
  for (const s of r.spots || []) healSpot(im, s);
  let pipe = toSharp(im);
  if (r.crop) pipe = pipe.extract({ left: r.crop[0], top: r.crop[1], width: r.crop[2] - r.crop[0], height: r.crop[3] - r.crop[1] });
  const out = await pipe.toColourspace("b-w").raw().toBuffer({ resolveWithObject: true });
  im = { d: Float32Array.from(out.data), w: out.info.width, h: out.info.height };
  if (featured) {
    if (r.flat) await flatten(im);
    stretch(im, r.levels || [0.3, 99.7, 0.5]);
  }
  let done = toSharp(im);
  if (featured && r.descreen) done = done.sharpen({ sigma: 2, m1: 0, m2: 0.6 });
  return done.png().toBuffer();
}

async function main() {
  const preview = process.argv.includes("--preview");
  const { media } = await import(path.join(ROOT, "data/media.js"));
  fs.mkdirSync(CLEAN, { recursive: true });
  if (!preview) fs.mkdirSync(WEB, { recursive: true });
  for (const m of media) {
    const buf = await make(m.id, !!m.featured);
    if (m.featured) fs.writeFileSync(path.join(CLEAN, `${m.id}.png`), buf);
    if (preview) continue;
    if (m.featured) await sharp(buf).resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 88, mozjpeg: true }).toFile(path.join(WEB, `${m.id}.jpg`));
    else await sharp(buf).resize({ width: THUMB, height: THUMB, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(WEB, `${m.id}-thumb.jpg`));
  }
  console.log(`${media.length} pictures (${media.filter((m) => m.featured).length} featured)${preview ? ", cleaned copies only" : ` -> ${path.relative(ROOT, WEB)}`}`);
}

if (require.main === module) main();
module.exports = { healSpot, evenLine, stretch };
