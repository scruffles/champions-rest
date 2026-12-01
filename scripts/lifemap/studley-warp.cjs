// Lines the Studley 1870 scan up with today's lon/lat: a 2nd-order polynomial for the overall shape, plus a
// thin-plate spline through what's left over at each control point (a "rubber sheet"), so every control point
// lands exactly where it really is and the map bends smoothly in between. The hand-drawn map is off by up to
// half a kilometre in places, which no single smooth fit can take out.
//   const { studleyWarp } = require("./studley-warp.cjs");
//   const w = studleyWarp(); w.toScan(lon, lat) -> [x, y] full-size scan px; w.toLonLat(x, y) -> [lon, lat]
const fs = require("fs");
const path = require("path");
const { fitPoly2, evalPoly2 } = require("./check-overlay.cjs");

const ROOT = path.join(__dirname, "../..");
const ORIGIN = { lon0: -90.19, lat0: 38.63, S: 10 };
const KM = { lon: 87.0, lat: 111.2 }; // km per degree here; the spline works in km so both axes weigh the same
// Smoothing, chosen by leaving each inner control point out in turn (2026-11-30): anywhere from 0 to 30 gives
// ~350 m between control points, so it is kept small and the warp passes within ~30 m of each point.
const LAMBDA = 3;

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

const U = (r) => (r === 0 ? 0 : r * r * Math.log(r));

// Thin-plate spline through values at points ([u, v] in km): returns f(u, v). lambda > 0 smooths it, so it
// passes near rather than through each point (for points that are themselves a little uncertain).
function thinPlate(pts, values, lambda = 0) {
  const n = pts.length;
  const A = Array.from({ length: n + 3 }, () => new Array(n + 3).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) A[i][j] = U(Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1])) + (i === j ? lambda : 0);
    A[i][n] = A[n][i] = 1;
    A[i][n + 1] = A[n + 1][i] = pts[i][0];
    A[i][n + 2] = A[n + 2][i] = pts[i][1];
  }
  const c = solve(A, [...values, 0, 0, 0]);
  return (u, v) => {
    let s = c[n] + c[n + 1] * u + c[n + 2] * v;
    for (let i = 0; i < n; i++) s += c[i] * U(Math.hypot(u - pts[i][0], v - pts[i][1]));
    return s;
  };
}

function makeWarp(points, { spline = true, lambda = LAMBDA } = {}) {
  const fit = fitPoly2(points, ORIGIN);
  const km = (lon, lat) => [(lon - ORIGIN.lon0) * KM.lon, (lat - ORIGIN.lat0) * KM.lat];
  let dx = () => 0;
  let dy = () => 0;
  if (spline) {
    const pts = points.map((p) => km(p.lon, p.lat));
    const fitted = points.map((p) => evalPoly2(fit, p.lon, p.lat));
    dx = thinPlate(pts, points.map((p, i) => p.x - fitted[i][0]), lambda);
    dy = thinPlate(pts, points.map((p, i) => p.y - fitted[i][1]), lambda);
  }
  const toScan = (lon, lat) => {
    const [x, y] = evalPoly2(fit, lon, lat);
    const [u, v] = km(lon, lat);
    return [x + dx(u, v), y + dy(u, v)];
  };
  // Newton's method, from today's St. Louis outwards.
  const toLonLat = (x, y, lon = ORIGIN.lon0, lat = ORIGIN.lat0) => {
    for (let i = 0; i < 30; i++) {
      const [fx, fy] = toScan(lon, lat);
      const h = 1e-6;
      const [ax, ay] = toScan(lon + h, lat);
      const [bx, by] = toScan(lon, lat + h);
      const j = [(ax - fx) / h, (bx - fx) / h, (ay - fy) / h, (by - fy) / h];
      const det = j[0] * j[3] - j[1] * j[2];
      const ex = x - fx;
      const ey = y - fy;
      lon += (j[3] * ex - j[1] * ey) / det;
      lat += (-j[2] * ex + j[0] * ey) / det;
      if (Math.abs(ex) + Math.abs(ey) < 1e-6) break;
    }
    return [lon, lat];
  };
  return { fit, toScan, toLonLat };
}

function studleyWarp(opts) {
  const ref = JSON.parse(fs.readFileSync(path.join(ROOT, "mapdata/reference/studley1870-control.json"), "utf8"));
  return { ref, ...makeWarp(ref.points, opts) };
}

module.exports = { makeWarp, studleyWarp, thinPlate };
