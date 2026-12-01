// Railroads in operation by YEAR, from Jeremy Atack's historical railroad GIS database (Vanderbilt), for the
// America map. The shapefile is downloaded once into review/work/maps/rr/ (gitignored):
//   node scripts/lifemap/railroads.cjs  -> mapdata/america-rail.geojson
// Citation: Jeremy Atack, "Historical Geographic Information Systems (GIS) database of U.S. Railroads for 1877"
// (May 2016; revised October 2023). https://my.vanderbilt.edu/jeremyatack/data-downloads/
const fs = require("fs");
const path = require("path");
const { BBOX, clipLine } = require("./natural-earth.cjs");
const { simplify } = require("./geo.cjs");

const ROOT = path.join(__dirname, "../..");
const CACHE = path.join(ROOT, "review/work/maps/rr");
const ZIP_URL = "https://cdn.vanderbilt.edu/t2-my/my-prd/wp-content/uploads/sites/133/2024/09/RR1826-1911Modified103123.zip";
const BASE = "RR1826-1911Modified103123";
// The database is in snapshots (1872, 1877, 1881, ...). 1877 covers his American fighting years.
const YEAR = 1877;
const SIMPLIFY_DEG = 0.01;

// ---- Inverse Albers equal-area conic on the GRS 1980 ellipsoid (Snyder, Map Projections, pp. 98–103),
// with the shapefile's parameters: central meridian −96, parallels 29.5 and 45.5, origin 37.5.
const A = 6378137;
const F = 1 / 298.257222101;
const E2 = 2 * F - F * F;
const E = Math.sqrt(E2);
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const mOf = (phi) => Math.cos(phi) / Math.sqrt(1 - E2 * Math.sin(phi) ** 2);
const qOf = (phi) => {
  const s = Math.sin(phi);
  return (1 - E2) * (s / (1 - E2 * s * s) - (1 / (2 * E)) * Math.log((1 - E * s) / (1 + E * s)));
};

function albers({ lon0 = -96, lat1 = 29.5, lat2 = 45.5, lat0 = 37.5 } = {}) {
  const m1 = mOf(rad(lat1));
  const m2 = mOf(rad(lat2));
  const q1 = qOf(rad(lat1));
  const q2 = qOf(rad(lat2));
  const n = (m1 * m1 - m2 * m2) / (q2 - q1);
  const C = m1 * m1 + n * q1;
  const rho0 = (A * Math.sqrt(C - n * qOf(rad(lat0)))) / n;
  const forward = (lon, lat) => {
    const rho = (A * Math.sqrt(C - n * qOf(rad(lat)))) / n;
    const theta = n * rad(lon - lon0);
    return [rho * Math.sin(theta), rho0 - rho * Math.cos(theta)];
  };
  const inverse = (x, y) => {
    const rho = Math.hypot(x, rho0 - y);
    const theta = Math.atan2(x, rho0 - y);
    const q = (C - (rho * rho * n * n) / (A * A)) / n;
    let phi = Math.asin(q / 2);
    for (let i = 0; i < 10; i++) {
      const s = Math.sin(phi);
      const d = ((1 - E2 * s * s) ** 2 / (2 * Math.cos(phi))) * (q / (1 - E2) - s / (1 - E2 * s * s) + (1 / (2 * E)) * Math.log((1 - E * s) / (1 + E * s)));
      phi += d;
      if (Math.abs(d) < 1e-12) break;
    }
    return [lon0 + deg(theta / n), deg(phi)];
  };
  return { forward, inverse };
}

// ---- Shapefile (polylines only) and dBASE readers.
function readShp(buf) {
  const lines = [];
  let o = 100;
  while (o < buf.length) {
    const len = buf.readInt32BE(o + 4) * 2;
    const rec = o + 8;
    const type = buf.readInt32LE(rec);
    const parts = [];
    if (type === 3) {
      const nParts = buf.readInt32LE(rec + 36);
      const nPts = buf.readInt32LE(rec + 40);
      const starts = Array.from({ length: nParts }, (_, i) => buf.readInt32LE(rec + 44 + i * 4));
      const p0 = rec + 44 + nParts * 4;
      for (let i = 0; i < nParts; i++) {
        const end = i + 1 < nParts ? starts[i + 1] : nPts;
        const pts = [];
        for (let j = starts[i]; j < end; j++) pts.push([buf.readDoubleLE(p0 + j * 16), buf.readDoubleLE(p0 + j * 16 + 8)]);
        parts.push(pts);
      }
    }
    lines.push(parts);
    o = rec + len;
  }
  return lines;
}

function readDbf(buf) {
  const n = buf.readUInt32LE(4);
  const headerLen = buf.readUInt16LE(8);
  const recLen = buf.readUInt16LE(10);
  const fields = [];
  for (let o = 32; buf[o] !== 0x0d; o += 32) fields.push({ name: buf.toString("latin1", o, o + 11).replace(/\0.*/, ""), len: buf[o + 16] });
  return Array.from({ length: n }, (_, i) => {
    let o = headerLen + i * recLen + 1;
    const r = {};
    for (const f of fields) {
      r[f.name] = buf.toString("latin1", o, o + f.len).trim();
      o += f.len;
    }
    return r;
  });
}

// ---- Join segments that meet end to end into longer lines, so the drawing simplifies well and stays small.
// Ends are matched after rounding to `snap` degrees (~200 m): neighbouring segments in the data often stop a little short of each other.
// Each end snaps to its node's first-seen point, so joined lines really meet. The same stretch of track listed
// twice (same two nodes) is kept once. Walking carries on through junctions along any unused segment: a
// stroke drawn through a junction looks the same as two strokes meeting there, and there are far fewer lines.
function chain(lines, snap = 2e-3) {
  const key = (p) => `${Math.round(p[0] / snap)},${Math.round(p[1] / snap)}`;
  const nodePt = new Map();
  const node = (p) => {
    const k = key(p);
    if (!nodePt.has(k)) nodePt.set(k, p);
    return k;
  };
  const edges = [];
  const seen = new Set();
  for (const l of lines) {
    const a = node(l[0]);
    const b = node(l.at(-1));
    if (a === b && l.length <= 2) continue;
    const pair = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (a !== b && seen.has(pair)) continue;
    seen.add(pair);
    edges.push({ a, b, pts: [nodePt.get(a), ...l.slice(1, -1), nodePt.get(b)] });
  }
  const at = new Map();
  edges.forEach((e, i) => {
    for (const k of [e.a, e.b]) at.set(k, [...(at.get(k) || []), i]);
  });
  const used = new Array(edges.length).fill(false);
  const walk = (from) => {
    const line = [nodePt.get(from)];
    let k = from;
    for (;;) {
      const i = (at.get(k) || []).find((j) => !used[j]);
      if (i === undefined) return line;
      used[i] = true;
      const e = edges[i];
      const pts = e.a === k ? e.pts : [...e.pts].reverse();
      line.push(...pts.slice(1));
      k = e.a === k ? e.b : e.a;
    }
  };
  const out = [];
  // Start from line ends (nodes with an odd count) first, so through-lines aren't cut in the middle.
  const starts = [...at.keys()].sort((x, y) => (at.get(y).length % 2) - (at.get(x).length % 2));
  for (const k of starts) {
    while ((at.get(k) || []).some((j) => !used[j])) out.push(walk(k));
  }
  return out;
}

function ensureShapefile() {
  const shp = path.join(CACHE, "rr", `${BASE}.shp`);
  if (fs.existsSync(shp)) return;
  fs.mkdirSync(CACHE, { recursive: true });
  const zip = path.join(CACHE, "rr.zip");
  const { execFileSync } = require("child_process");
  execFileSync("curl", ["-sL", "-o", zip, ZIP_URL]);
  execFileSync("unzip", ["-o", "-q", zip, "-d", path.join(CACHE, "rr")]);
}

// Lines in operation by YEAR, clipped to bbox, joined, simplified by `tol` degrees and rounded to `digits`.
function railLines(shapes, rows, bbox, tol, digits) {
  const { inverse } = albers();
  const segs = [];
  shapes.forEach((parts, i) => {
    const y = Number(rows[i].InOpBy);
    if (!y || y > YEAR) return;
    for (const part of parts) {
      const ll = part.map(([x, yy]) => inverse(x, yy)).map(([lon, lat]) => [Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5]);
      for (const run of clipLine(ll, bbox)) segs.push(run);
    }
  });
  const r = (n) => Math.round(n * 10 ** digits) / 10 ** digits;
  const chains = chain(segs)
    .map((c) => simplify(c, tol).map(([lon, lat]) => [r(lon), r(lat)]))
    .filter((c) => c.length >= 2 && !(c.length === 2 && c[0][0] === c[1][0] && c[0][1] === c[1][1]));
  return { segs: segs.length, chains };
}

function write(file, chains, segs) {
  const features = chains.map((coords) => ({ type: "Feature", properties: { kind: "rail", name: null }, geometry: { type: "LineString", coordinates: coords } }));
  const out = path.join(ROOT, file);
  fs.writeFileSync(out, JSON.stringify({ type: "FeatureCollection", year: YEAR, features }));
  console.log(`${file}: ${segs} segments in operation by ${YEAR} -> ${chains.length} lines, ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
}

function main() {
  ensureShapefile();
  const dir = path.join(CACHE, "rr");
  const shapes = readShp(fs.readFileSync(path.join(dir, `${BASE}.shp`)));
  const rows = readDbf(fs.readFileSync(path.join(dir, `${BASE}.dbf`)));
  // America: ~1 km, half a map unit on that frame.
  const us = railLines(shapes, rows, BBOX, SIMPLIFY_DEG, 3);
  write("mapdata/america-rail.geojson", us.chains, us.segs);
  // The St. Louis city level (FRAMES.city plus a margin): ~25 m, about one map unit there.
  const city = railLines(shapes, rows, { w: -90.45, e: -89.92, s: 38.28, n: 38.84 }, 0.00025, 5);
  write("mapdata/stl-city-rail-1877.geojson", city.chains, city.segs);
}

if (require.main === module) main();
module.exports = { albers, readShp, readDbf, chain, YEAR };
