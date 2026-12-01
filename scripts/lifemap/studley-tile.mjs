// Tracing aid for mapdata/stl-city-1870.geojson: the Studley 1870 scan warped into a lon/lat box, with a
// labelled grid to read coordinates off (needs the scan fetched by `node scripts/lifemap/check-overlay.cjs city-1875`).
//   node scripts/lifemap/studley-tile.mjs west south east north widthPx gridStep out.png
import fs from "fs";
import path from "path";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const sharp = require(path.join(ROOT, "node_modules/sharp"));
const { fitPoly2, evalPoly2, warp } = require(path.join(ROOT, "scripts/lifemap/check-overlay.cjs"));
const [w, s, e, n, pw, step, out] = process.argv.slice(2);
const W = +w,
  S = +s,
  E = +e,
  N = +n,
  PW = +pw,
  ST = +step;
const ref = JSON.parse(fs.readFileSync(path.join(ROOT, "mapdata/reference/studley1870-control.json")));
const fit = fitPoly2(ref.points, { lon0: -90.19, lat0: 38.63, S: 10 });
const mx = (lon) => (lon + 180) / 360,
  my = (lat) => {
    const r = (lat * Math.PI) / 180;
    return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2;
  };
const ilat = (y) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
const sx = PW / (mx(E) - mx(W));
const PH = Math.round((my(S) - my(N)) * sx);
const src = await sharp(path.join(ROOT, "review/work/maps/city/studley-half.jpg")).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const bg = warp(PW, PH, src, (x, y) => {
  const lon = (x / sx + mx(W)) * 360 - 180,
    lat = ilat(y / sx + my(N));
  const [a, b] = evalPoly2(fit, lon, lat);
  return [(a - 4400) * 0.5, (b - 2400) * 0.5];
});
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PW}" height="${PH}">`;
const f = (v) => v.toFixed(3);
for (let lon = Math.ceil(W / ST) * ST; lon <= E; lon += ST) {
  const x = (mx(lon) - mx(W)) * sx;
  svg += `<line x1="${x}" y1="0" x2="${x}" y2="${PH}" stroke="#e0f" stroke-opacity="0.55"/>`;
  for (let lat = Math.ceil(S / ST) * ST; lat <= N; lat += ST * 2) {
    const y = (my(lat) - my(N)) * sx;
    svg += `<text x="${x + 2}" y="${y - 2}" font-size="10" font-family="Arial" fill="#a0a">${f(lon)}</text>`;
  }
}
for (let lat = Math.ceil(S / ST) * ST; lat <= N; lat += ST) {
  const y = (my(lat) - my(N)) * sx;
  svg += `<line x1="0" y1="${y}" x2="${PW}" y2="${y}" stroke="#e0f" stroke-opacity="0.55"/>`;
  for (let lon = Math.ceil(W / ST) * ST + ST; lon <= E; lon += ST * 2) {
    const x = (mx(lon) - mx(W)) * sx;
    svg += `<text x="${x + 2}" y="${y + 11}" font-size="10" font-family="Arial" fill="#06a">${f(lat)}</text>`;
  }
}
svg += "</svg>";
await sharp(bg, { raw: { width: PW, height: PH, channels: 3 } })
  .composite([{ input: Buffer.from(svg) }])
  .png()
  .toFile(out);
console.log(out, PW, PH);
