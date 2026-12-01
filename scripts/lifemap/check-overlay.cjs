// Tracing check images (never shipped):
//   node scripts/lifemap/check-overlay.cjs 1875        our downtown 1875 layer over the warped Wilson scan
//   node scripts/lifemap/check-overlay.cjs today       our downtown today layer over OSM tiles
//   node scripts/lifemap/check-overlay.cjs city-1875   our city 1875 layer over the warped Studley 1870 scan
//   node scripts/lifemap/check-overlay.cjs city-today  our city today layer over OSM tiles
// Writes review/work/maps/check/<level>-<era>.png at twice the city frame's size (the downtown frame's own
// size), with a labelled lon/lat grid (for reading off coordinates) and the level's pins.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const ROOT = path.join(__dirname, "../..");
const OUT = path.join(ROOT, "review/work/maps/check");
const TILES = path.join(ROOT, "review/work/maps/tiles");

// Least squares, 2nd order: x = a0 + a1 u + a2 v + a3 u² + a4 uv + a5 v², u/v = lon/lat minus an origin.
const terms = (u, v) => [1, u, v, u * u, u * v, v * v];

function solve(A, b) {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]];
    for (let k = 0; k < n; k++) {
      if (k === i) continue;
      const f = M[k][i] / M[i][i];
      for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}

function fitPoly2(points, { lon0, lat0, S = 1000 }) {
  if (points.length < 6) throw new Error("need at least 6 control points");
  // S scales degrees so the normal equations stay well conditioned
  const rows = points.map((p) => terms((p.lon - lon0) * S, (p.lat - lat0) * S));
  const ATA = Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => rows.reduce((s, r) => s + r[i] * r[j], 0)));
  const fitAxis = (key) => solve(ATA, Array.from({ length: 6 }, (_, i) => rows.reduce((s, r, k) => s + r[i] * points[k][key], 0)));
  const fit = { lon0, lat0, S, ax: fitAxis("x"), ay: fitAxis("y") };
  const res = points.map((p) => {
    const [x, y] = evalPoly2(fit, p.lon, p.lat);
    return Math.hypot(x - p.x, y - p.y);
  });
  fit.residuals = res;
  fit.rms = Math.sqrt(res.reduce((s, r) => s + r * r, 0) / res.length);
  return fit;
}

function evalPoly2(fit, lon, lat) {
  const t = terms((lon - fit.lon0) * fit.S, (lat - fit.lat0) * fit.S);
  const dot = (a) => a.reduce((s, c, i) => s + c * t[i], 0);
  return [dot(fit.ax), dot(fit.ay)];
}

// Fills a width×height RGB buffer: map(x, y) -> [sx, sy] in the source, bilinear sampled.
function warp(width, height, src, map) {
  const { data, info } = src;
  const out = Buffer.alloc(width * height * 3, 255);
  const ch = info.channels;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [sx, sy] = map(x, y);
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      if (x0 < 0 || y0 < 0 || x0 >= info.width - 1 || y0 >= info.height - 1) continue;
      const dx = sx - x0;
      const dy = sy - y0;
      for (let c = 0; c < 3; c++) {
        const g = (xx, yy) => data[(yy * info.width + xx) * ch + c];
        out[(y * width + x) * 3 + c] = Math.round(
          g(x0, y0) * (1 - dx) * (1 - dy) + g(x0 + 1, y0) * dx * (1 - dy) + g(x0, y0 + 1) * (1 - dx) * dy + g(x0 + 1, y0 + 1) * dx * dy,
        );
      }
    }
  }
  return out;
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function layerSvg(layer, frame, pins, grid) {
  const p = layer.paths;
  const stroke = (d, color, w, extra = "") => (d ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" ${extra}/>` : "");
  const fill = (d, color) => (d ? `<path d="${d}" fill="${color}" fill-opacity="0.35" stroke="${color}" stroke-width="2"/>` : "");
  const labels = layer.labels
    .map((l) => `<text transform="translate(${l.x} ${l.y}) rotate(${l.angle})" text-anchor="middle" dominant-baseline="central" font-family="Arial" font-size="13" font-weight="bold" fill="#c00" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(l.text)}</text>`)
    .join("");
  const pinMarks = pins
    .map(([x, y, id]) => `<circle cx="${x}" cy="${y}" r="7" fill="#f0f" stroke="#000" stroke-width="2"/><text x="${x + 10}" y="${y - 8}" font-family="Arial" font-size="12" fill="#000" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(id)}</text>`)
    .join("");
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${frame.width}" height="${frame.height}" viewBox="0 0 ${frame.width} ${frame.height}">` +
      grid +
      fill(p.water, "#06c") + fill(p.channel, "#06c") + fill(p.bar, "#ca0") + fill(p.town, "#a50") + fill(p.levee, "#a60") + fill(p.park, "#0a0") +
      stroke(p.minor, "#e00", 2) + stroke(p.major, "#e00", 3.5) + stroke(p.motorway, "#e0e", 4) + stroke(p.bridge, "#e00", 4, 'stroke-dasharray="8 4"') + stroke(p.rail, "#333", 2, 'stroke-dasharray="4 4"') +
      stroke(p.limits, "#a0f", 4, 'stroke-dasharray="14 8"') +
      labels + pinMarks +
      "</svg>",
  );
}

function gridSvg(frame, project, step = 0.002) {
  let s = "";
  for (let lon = Math.ceil(frame.west / step) * step; lon <= frame.east; lon += step) {
    const [x] = project(frame, lon, frame.north);
    s += `<line x1="${x}" y1="0" x2="${x}" y2="${frame.height}" stroke="#08f" stroke-width="1" stroke-opacity="0.6"/><text x="${x + 3}" y="14" font-family="Arial" font-size="12" fill="#08f">${lon.toFixed(3)}</text>`;
  }
  for (let lat = Math.ceil(frame.south / step) * step; lat <= frame.north; lat += step) {
    const [, y] = project(frame, frame.west, lat);
    s += `<line x1="0" y1="${y}" x2="${frame.width}" y2="${y}" stroke="#08f" stroke-width="1" stroke-opacity="0.6"/><text x="3" y="${y - 3}" font-family="Arial" font-size="12" fill="#08f">${lat.toFixed(3)}</text>`;
  }
  return s;
}

async function tileMosaic(frame, z) {
  const mx = (lon) => ((lon + 180) / 360) * 2 ** z;
  const my = (lat) => {
    const r = (lat * Math.PI) / 180;
    return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z;
  };
  const tx0 = Math.floor(mx(frame.west)), tx1 = Math.floor(mx(frame.east));
  const ty0 = Math.floor(my(frame.north)), ty1 = Math.floor(my(frame.south));
  fs.mkdirSync(TILES, { recursive: true });
  const comps = [];
  for (let tx = tx0; tx <= tx1; tx++) {
    for (let ty = ty0; ty <= ty1; ty++) {
      const f = path.join(TILES, `${z}_${tx}_${ty}.png`);
      if (!fs.existsSync(f)) {
        const r = await fetch(`https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`, { headers: { "User-Agent": "historic-map-check/1.0" } });
        if (!r.ok) throw new Error(`tile ${z}/${tx}/${ty}: ${r.status}`);
        fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
        await new Promise((res) => setTimeout(res, 200));
      }
      comps.push({ input: f, left: (tx - tx0) * 256, top: (ty - ty0) * 256 });
    }
  }
  const w = (tx1 - tx0 + 1) * 256, h = (ty1 - ty0 + 1) * 256;
  const src = await sharp({ create: { width: w, height: h, channels: 3, background: "#fff" } }).composite(comps).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { src, toSrc: (lon, lat) => [(mx(lon) - tx0) * 256, (my(lat) - ty0) * 256] };
}

// Studley 1870 (SHSMO Maps:196): the region fetched for checks, in full-size scan pixels, at half size.
const STUDLEY = { file: "review/work/maps/city/studley-half.jpg", url: "https://digital.shsmo.org/iiif/2/Maps:196/4400,2400,7000,7600/3500,/0/default.jpg", x0: 4400, y0: 2400, scale: 0.5 };

async function main() {
  const arg = process.argv[2] || "1875";
  const level = arg.startsWith("city") ? "city" : "downtown";
  const era = arg.endsWith("today") ? "today" : "1875";
  const { FRAMES, project, unproject } = await import(path.join(ROOT, "src/components/lifemap/projection.mjs"));
  const { places } = await import(path.join(ROOT, "data/places.js"));
  const base = FRAMES[level];
  // Draw the city check at 2x so the 1800-unit frame shows scan detail; layer coordinates scale with it.
  const up = level === "city" ? 2 : 1;
  const frame = { ...base, width: base.width * up, height: base.height * up, sx: base.sx * up };
  const layer = JSON.parse(fs.readFileSync(path.join(ROOT, `src/components/lifemap/geo/stl-${level}-${era}.json`), "utf8"));
  let src, toSrc;
  let errorMarks = "";
  if (era === "1875" && level === "downtown") {
    const ref = JSON.parse(fs.readFileSync(path.join(ROOT, "mapdata/reference/wilson1875-control.json"), "utf8"));
    const fit = fitPoly2(ref.points, { lon0: -90.19, lat0: 38.63 });
    reportFit(ref, fit);
    src = await sharp(path.join(ROOT, ref.image)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    toSrc = (lon, lat) => evalPoly2(fit, lon, lat);
  } else if (era === "1875") {
    const { studleyWarp, makeWarp } = require("./studley-warp.cjs"); // required here: it requires this file
    const warpS = studleyWarp();
    errorMarks = errorSvg(warpS.ref, makeWarp, frame, project);
    const file = path.join(ROOT, STUDLEY.file);
    if (!fs.existsSync(file)) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, Buffer.from(await (await fetch(STUDLEY.url)).arrayBuffer()));
    }
    src = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    toSrc = (lon, lat) => {
      const [x, y] = warpS.toScan(lon, lat);
      return [(x - STUDLEY.x0) * STUDLEY.scale, (y - STUDLEY.y0) * STUDLEY.scale];
    };
  } else {
    ({ src, toSrc } = await tileMosaic(frame, level === "city" ? 12 : 16));
  }
  const bg = warp(frame.width, frame.height, src, (x, y) => toSrc(...unproject(frame, x, y)));
  if (level === "city" && era === "1875") {
    // The bare warped scan too: the tracing tools (scripts/lifemap/trace-city.cjs) read it.
    fs.mkdirSync(OUT, { recursive: true });
    await sharp(bg, { raw: { width: frame.width, height: frame.height, channels: 3 } }).png().toFile(path.join(OUT, "city-base-1870.png"));
  }
  const levels = level === "city" ? new Set(["city", "downtown", "america"]) : new Set(["downtown"]);
  const pins = places
    .filter((p) => levels.has(p.level) && p.lat <= frame.north && p.lat >= frame.south && p.lon >= frame.west && p.lon <= frame.east)
    .map((p) => [...project(frame, p.lon, p.lat), p.id.replace(/^stl-/, "")]);
  const scaled = up === 1 ? layer : scaleLayer(layer, up);
  fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, `${level}-${era}.png`);
  await sharp(bg, { raw: { width: frame.width, height: frame.height, channels: 3 } })
    .modulate({ saturation: 0.4 })
    .composite([{ input: layerSvg(scaled, frame, pins, gridSvg(frame, project, level === "city" ? 0.02 : 0.002) + errorMarks) }])
    .png()
    .toFile(file);
  console.log(path.relative(ROOT, file));
}

// Control-point check marks for the city check. The rubber-sheet warp puts every control point exactly in
// place, so each is tested by leaving it out: a green dot where the place really is, an arrow to where the
// warp built from the other points puts it, and a ring of that radius. That is about the error to expect
// between control points.
function errorSvg(ref, makeWarp, frame, project) {
  const km = (a, b) => Math.hypot((a[0] - b[0]) * 87.0, (a[1] - b[1]) * 111.2);
  let s = `<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#d00"/></marker></defs>`;
  const errs = [];
  for (const p of ref.points) {
    const w = makeWarp(ref.points.filter((q) => q !== p));
    const shown = w.toLonLat(p.x, p.y, p.lon, p.lat);
    const [tx, ty] = project(frame, p.lon, p.lat);
    const [sx, sy] = project(frame, shown[0], shown[1]);
    const r = Math.hypot(sx - tx, sy - ty);
    const m = Math.round(km([p.lon, p.lat], shown) * 1000);
    errs.push(`${p.note} ${m} m`);
    s += `<circle cx="${tx}" cy="${ty}" r="${r}" fill="none" stroke="#d00" stroke-width="2" stroke-dasharray="6 4"/>`;
    s += `<line x1="${tx}" y1="${ty}" x2="${sx}" y2="${sy}" stroke="#d00" stroke-width="3" marker-end="url(#arr)"/>`;
    s += `<circle cx="${tx}" cy="${ty}" r="8" fill="#0a0" stroke="#fff" stroke-width="2"/>`;
    s += `<text x="${tx + 12}" y="${ty + 28}" font-family="Arial" font-size="22" font-weight="bold" fill="#d00" stroke="#fff" stroke-width="4" paint-order="stroke">${esc(p.note)}: ${m} m</text>`;
  }
  console.log(`control points: ${ref.points.length}, each left out in turn: ${errs.join(", ")}`);
  return s;
}

function reportFit(ref, fit) {
  const worst = ref.points
    .map((p, i) => [p.note, fit.residuals[i]])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([n, r]) => `${n} ${r.toFixed(1)}`)
    .join(", ");
  console.log(`control points: ${ref.points.length}, rms ${fit.rms.toFixed(1)} scan px; worst: ${worst}`);
}

// A built layer at `up` times its size: path numbers and label positions scaled.
function scaleLayer(layer, up) {
  const sc = (d) => d.replace(/-?\d+(\.\d+)?/g, (n) => String(Math.round(Number(n) * up * 10) / 10));
  return {
    ...layer,
    paths: Object.fromEntries(Object.entries(layer.paths).map(([k, d]) => [k, sc(d)])),
    labels: layer.labels.map((l) => ({ ...l, x: l.x * up, y: l.y * up })),
  };
}

if (require.main === module) main();
module.exports = { fitPoly2, evalPoly2, warp };
