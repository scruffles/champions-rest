// Fetches today's downtown St. Louis from OpenStreetMap (Overpass) and normalizes it to GeoJSON.
//   node scripts/lifemap/osm.cjs   -> review/work/maps/osm/*.json (raw, gitignored) + mapdata/stl-modern.geojson
// Data © OpenStreetMap contributors (ODbL). The page credits it.
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "../..");
const RAW = path.join(ROOT, "review/work/maps/osm");
const ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];

function kindOf(t) {
  if (t.leisure === "park") return "park";
  if (t.railway === "rail" || t.railway === "light_rail") return t.bridge ? "bridge" : "rail";
  const h = t.highway;
  if (!h) return null;
  if (t.bridge && t.bridge !== "no") return "bridge";
  if (/^(motorway|motorway_link|trunk|trunk_link)$/.test(h)) return "motorway";
  if (/^(primary|primary_link|secondary|secondary_link)$/.test(h)) return "major";
  if (/^(tertiary|tertiary_link|unclassified|residential|living_street)$/.test(h)) return "minor";
  if (h === "pedestrian") return "pedestrian";
  return null;
}

function normalize(osm) {
  const seen = new Set();
  const features = [];
  for (const el of osm.elements || []) {
    if (el.type !== "way" || !el.geometry || seen.has(el.id)) continue;
    const kind = kindOf(el.tags || {});
    if (!kind) continue;
    const coords = el.geometry.map((p) => [p.lon, p.lat]);
    const closed = coords.length > 3 && coords[0][0] === coords.at(-1)[0] && coords[0][1] === coords.at(-1)[1];
    if (kind === "park" && !closed) continue;
    seen.add(el.id);
    features.push({
      type: "Feature",
      properties: { osm: el.id, kind, name: (el.tags || {}).name || null },
      geometry: kind === "park" ? { type: "Polygon", coordinates: [coords] } : { type: "LineString", coordinates: coords },
    });
  }
  return { type: "FeatureCollection", features };
}

// banks: arrays of {lon,lat} (river bank ways). Bank ways west of splitLon are the Missouri side.
// Along this stretch the river runs roughly north-south, so sorting by latitude orders each bank.
function riverPolygon(banks, splitLon) {
  const pts = banks.flat().map((p) => [p.lon, p.lat]);
  return ringFrom(pts.filter((p) => p[0] < splitLon), pts.filter((p) => p[0] >= splitLon));
}

// West and east bank points (already separated) -> closed ring, west bank north to south, then east bank south to north.
function ringFrom(westPts, eastPts) {
  const uniq = (arr) => arr.filter((p, i) => i === 0 || p[0] !== arr[i - 1][0] || p[1] !== arr[i - 1][1]);
  const west = uniq([...westPts].sort((a, b) => b[1] - a[1]));
  const east = uniq([...eastPts].sort((a, b) => a[1] - b[1]));
  return [...west, ...east, west[0]];
}

// Bank ways ([[lon, lat]] each) -> one line running north to south (or south to north): each way is oriented,
// the ways are ordered, and points that turn back in latitude are dropped. Sorting loose points by latitude
// instead zigzags wherever the bank runs east-west for a moment (small notches showed as ticks).
function bankLine(ways, northToSouth) {
  const sign = northToSouth ? -1 : 1;
  const oriented = ways.filter((w) => w.length).map((w) => (sign * (w.at(-1)[1] - w[0][1]) < 0 ? [...w].reverse() : w));
  oriented.sort((a, b) => sign * (a[0][1] - b[0][1]));
  const out = [];
  for (const p of oriented.flat()) if (!out.length || sign * (p[1] - out.at(-1)[1]) > 0) out.push(p);
  return out;
}

const BBOX = { s: 38.6155, w: -90.2055, n: 38.6435, e: -90.172 };

// Landmarks drawn on today's map, by OSM element: kind, the name shown and where (default: the outline's
// middle). The Arch's museum is underground; its glass entrance (the Visitor Center) stands for it.
const LANDMARKS = {
  relation12627717: { kind: "park", label: "Gateway Arch National Park", at: [-90.1838, 38.6262] },
  relation12813920: { kind: "arch", label: "Gateway Arch", at: [-90.1843, 38.62465] },
  way1265941497: { kind: "landmark", label: "Arch museum entrance", at: [-90.1866, 38.62535] },
  way42341614: { kind: "landmark", label: "Old Courthouse", at: [-90.1894, 38.6262] },
  relation2511955: { kind: "stadium", inner: "pitch", label: "Busch Stadium" },
};

// Ways ([[lon, lat]] each) -> closed rings, joining ways that share end points.
function joinRings(ways) {
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const left = ways.filter((w) => w.length > 1).map((w) => [...w]);
  const rings = [];
  while (left.length) {
    const ring = left.shift();
    let grew = true;
    while (!same(ring[0], ring.at(-1)) && grew) {
      grew = false;
      for (let i = 0; i < left.length; i++) {
        const w = left[i];
        if (same(w[0], ring.at(-1))) ring.push(...w.slice(1));
        else if (same(w.at(-1), ring.at(-1))) ring.push(...[...w].reverse().slice(1));
        else continue;
        left.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (same(ring[0], ring.at(-1)) && ring.length > 3) rings.push(ring);
  }
  return rings;
}

const centre = (ring) => [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length];

// Landmark query result -> features: the LANDMARKS outlines (plus their labels as "label" points), ponds
// and pools (closed natural=water ways), and the Gateway Arch Trail as "path" lines.
function landmarkFeatures(osm) {
  const features = [];
  const geom = (g) => (g || []).filter(Boolean).map((p) => [p.lon, p.lat]);
  for (const el of osm.elements || []) {
    const t = el.tags || {};
    const spec = LANDMARKS[el.type + el.id];
    if (spec) {
      const outer = el.type === "way" ? joinRings([geom(el.geometry)]) : joinRings(el.members.filter((m) => m.role === "outer").map((m) => geom(m.geometry)));
      const inner = el.type === "way" ? [] : joinRings(el.members.filter((m) => m.role === "inner").map((m) => geom(m.geometry)));
      for (const ring of outer) features.push({ type: "Feature", properties: { osm: el.id, kind: spec.kind, name: t.name || null }, geometry: { type: "Polygon", coordinates: [ring, ...inner] } });
      if (spec.inner) for (const ring of inner) features.push({ type: "Feature", properties: { osm: el.id, kind: spec.inner, name: null }, geometry: { type: "Polygon", coordinates: [ring] } });
      if (outer.length) features.push({ type: "Feature", properties: { kind: "label", name: spec.label, cls: "landmark" }, geometry: { type: "Point", coordinates: spec.at || centre(outer[0]) } });
    } else if (el.type === "way" && t.natural === "water" && t.water !== "river") {
      for (const ring of joinRings([geom(el.geometry)])) features.push({ type: "Feature", properties: { osm: el.id, kind: "pond", name: t.name || null }, geometry: { type: "Polygon", coordinates: [ring] } });
    } else if (el.type === "way" && t.name === "Gateway Arch Trail") {
      features.push({ type: "Feature", properties: { osm: el.id, kind: "path", name: null }, geometry: { type: "LineString", coordinates: geom(el.geometry) } });
    }
  }
  return features;
}

function quarters(b) {
  const mLat = (b.s + b.n) / 2;
  const mLon = (b.w + b.e) / 2;
  return [
    { s: b.s, w: b.w, n: mLat, e: mLon },
    { s: b.s, w: mLon, n: mLat, e: b.e },
    { s: mLat, w: b.w, n: b.n, e: mLon },
    { s: mLat, w: mLon, n: b.n, e: b.e },
  ];
}

const bb = (b) => `${b.s},${b.w},${b.n},${b.e}`;
const roadsQuery = (b) => `[out:json][timeout:90];(way["highway"](${bb(b)});way["railway"~"^(rail|light_rail)$"](${bb(b)});way["leisure"="park"](${bb(b)}););out geom;`;
const landmarksQuery = (b) =>
  `[out:json][timeout:120];(nwr["leisure"~"^(stadium|pitch|park)$"](${bb(b)});nwr["building"]["name"](${bb(b)});nwr["man_made"]["name"~"Arch"](${bb(b)});nwr["name"~"Gateway Arch|Courthouse|Busch Stadium"](${bb(b)});nwr["natural"="water"]["water"!="river"](${bb(b)}););out geom;`;
const riverQuery = (b) => `[out:json][timeout:90];relation["natural"="water"]["water"="river"](${bb(b)});way(r)(${bb(b)});out geom(${bb(b)});`;

async function overpass(query, file) {
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  for (const url of ENDPOINTS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "historic-map-build/1.0" },
          body: "data=" + encodeURIComponent(query),
        });
        if (!r.ok) throw new Error(`${url} ${r.status}`);
        const json = await r.json();
        fs.writeFileSync(file, JSON.stringify(json));
        return json;
      } catch (e) {
        console.warn("overpass:", e.message);
        await new Promise((res) => setTimeout(res, 5000));
      }
    }
  }
  throw new Error("Overpass failed for " + file);
}

async function main() {
  fs.mkdirSync(RAW, { recursive: true });
  const elements = [];
  for (const [i, q] of quarters(BBOX).entries()) elements.push(...(await overpass(roadsQuery(q), path.join(RAW, `roads-${i}.json`))).elements);
  const fc = normalize({ elements });
  const river = await overpass(riverQuery(BBOX), path.join(RAW, "river.json"));
  // Bank ways run diagonally here, so one longitude can't split them; classify each whole way by its mean longitude.
  // (Points outside the bbox come back as null.)
  const banks = river.elements.filter((e) => e.type === "way" && e.geometry).map((e) => e.geometry.filter(Boolean).map((p) => [p.lon, p.lat]));
  const meanLon = (w) => w.reduce((a, p) => a + p[0], 0) / w.length;
  const ring = ringFrom(bankLine(banks.filter((w) => meanLon(w) < -90.1805), true), bankLine(banks.filter((w) => meanLon(w) >= -90.1805), false));
  fc.features.unshift({ type: "Feature", properties: { kind: "water", name: "Mississippi River" }, geometry: { type: "Polygon", coordinates: [ring] } });
  fc.features.push(...landmarkFeatures(await overpass(landmarksQuery(BBOX), path.join(RAW, "landmarks.json"))));
  fs.mkdirSync(path.join(ROOT, "mapdata"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "mapdata/stl-modern.geojson"), JSON.stringify(fc));
  const n = (k) => fc.features.filter((f) => f.properties.kind === k).length;
  console.log(`mapdata/stl-modern.geojson: ${fc.features.length} features (major ${n("major")}, minor ${n("minor")}, motorway ${n("motorway")}, bridge ${n("bridge")}, park ${n("park")}, rail ${n("rail")}, pond ${n("pond")}, landmarks ${n("label")}, river ring ${ring.length} pts)`);
}

if (require.main === module) main();
module.exports = { normalize, riverPolygon, ringFrom, bankLine, kindOf, quarters, joinRings, landmarkFeatures, overpass };
