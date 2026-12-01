// Fetches today's St. Louis and its stretch of the river from OpenStreetMap for the city level, and normalizes
// it to GeoJSON:
//   node scripts/lifemap/osm-city.cjs  -> review/work/maps/osm-city/*.json (raw, gitignored) + mapdata/stl-city-modern.geojson
// Data © OpenStreetMap contributors (ODbL). The page credits it.
const fs = require("fs");
const path = require("path");
const { joinRings, overpass } = require("./osm.cjs");
const { clampRing, clipLine } = require("./natural-earth.cjs");
const { simplify } = require("./geo.cjs");
const SIMPLIFY_DEG = 0.00008; // ~8 m: a third of a map unit on the city frame, so the build's own pass decides the look

const ROOT = path.join(__dirname, "../..");
const RAW = path.join(ROOT, "review/work/maps/osm-city");
const BBOX = "38.3,-90.42,38.82,-89.95"; // FRAMES.city
// The Mississippi, Missouri and Meramec river areas (multipolygons; their inner rings are today's islands).
const RIVERS = { 2647103: "Mississippi River", 11604788: "Missouri River", 2647123: "Meramec River" };
const MIN_LAKE_DEG2 = 2e-6; // ~0.15 km²: smaller ponds vanish at this scale
const CITY_BOUNDARY = 1180533; // the City of St. Louis: the limits set in 1876, unchanged since
// Today's map shows every named park, nature reserve and cemetery of at least MIN_GREEN_DEG2 (~0.1 km²: the
// Gateway Arch grounds, the riverfront and county parks), so zooming out keeps the city's landmarks. These are
// always kept whatever their size; the 1875 layer picks those that existed by then from them (build.cjs).
const MIN_GREEN_DEG2 = 1e-5;
const GATEWAY_ARCH_PARK = 12627717; // Gateway Arch National Park, tagged as a protected area rather than a park
const GREEN = [
  "Forest Park",
  "Tower Grove Park",
  "Lafayette Park",
  "Missouri Botanical Garden",
  "Fairground Park",
  "Benton Park",
  "Hyde Park",
  "O'Fallon Park",
  "Carondelet Park",
  "Calvary Cemetery",
  "Bellefontaine Cemetery",
  "Jefferson Barracks Park",
  "Jefferson Barracks National Cemetery",
];

const QUERIES = {
  water: `[out:json][timeout:180];(rel["natural"="water"]["water"~"^(river|oxbow|lake|reservoir)$"](${BBOX});way["natural"="water"]["water"~"^(river|oxbow|lake|reservoir)$"](${BBOX}););out geom;`,
  roads: `[out:json][timeout:180];way["highway"~"^(motorway|trunk|primary)$"](${BBOX});out geom;`,
  rail: `[out:json][timeout:180];way["railway"="rail"]["usage"~"^(main|branch)$"][!"service"](${BBOX});out geom;`,
  green: `[out:json][timeout:180];(way["leisure"~"^(park|nature_reserve)$"]["name"](${BBOX});rel["leisure"~"^(park|nature_reserve)$"]["name"](${BBOX});way["landuse"="cemetery"]["name"](${BBOX});rel["landuse"="cemetery"]["name"](${BBOX});way["amenity"="grave_yard"]["name"](${BBOX});rel(${GATEWAY_ARCH_PARK}););out geom;`,
  bound: `[out:json][timeout:120];rel(${CITY_BOUNDARY});out geom;`,
};

const r5 = (n) => Math.round(n * 1e5) / 1e5; // ~1 m
const geom = (g) => (g || []).filter(Boolean).map((p) => [r5(p.lon), r5(p.lat)]);
const feature = (kind, name, geometry, extra = {}) => ({ type: "Feature", properties: { kind, name: name || null, ...extra }, geometry });

// Shoelace area in square degrees (only used to drop small ponds).
function ringArea(ring) {
  let s = 0;
  for (let i = 1; i < ring.length; i++) s += ring[i - 1][0] * ring[i][1] - ring[i][0] * ring[i - 1][1];
  return Math.abs(s) / 2;
}

// A multipolygon relation -> one Polygon per outer ring, each with the inner rings that fall inside it.
function multipolygon(el) {
  const outers = joinRings(el.members.filter((m) => m.type === "way" && m.role === "outer").map((m) => geom(m.geometry)));
  const inners = joinRings(el.members.filter((m) => m.type === "way" && m.role === "inner").map((m) => geom(m.geometry)));
  return outers.map((outer) => [outer, ...inners.filter((ring) => pointInRing(ring[0], outer))]);
}

function pointInRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function waterFeatures(osm) {
  const out = [];
  for (const el of osm.elements || []) {
    const t = el.tags || {};
    if (el.type === "relation" && RIVERS[el.id]) {
      for (const poly of multipolygon(el)) out.push(feature("water", RIVERS[el.id], { type: "Polygon", coordinates: poly }));
    } else if (t.water === "lake" || t.water === "oxbow" || t.water === "reservoir") {
      const polys = el.type === "relation" ? multipolygon(el) : joinRings([geom(el.geometry)]).map((r) => [r]);
      for (const poly of polys) if (ringArea(poly[0]) >= MIN_LAKE_DEG2) out.push(feature("lake", t.name, { type: "Polygon", coordinates: poly }));
    }
  }
  return out;
}

function roadFeatures(osm) {
  return (osm.elements || [])
    .filter((el) => el.type === "way" && el.geometry)
    .map((el) => {
      const h = el.tags.highway;
      return feature(h === "primary" ? "major" : "motorway", el.tags.name, { type: "LineString", coordinates: geom(el.geometry) }, { osm: el.id, ref: el.tags.ref || null });
    });
}

function railFeatures(osm) {
  return (osm.elements || []).filter((el) => el.type === "way" && el.geometry).map((el) => feature("rail", null, { type: "LineString", coordinates: geom(el.geometry) }, { osm: el.id }));
}

function greenFeatures(osm) {
  const out = [];
  for (const el of osm.elements || []) {
    const t = el.tags || {};
    if (!t.name) continue;
    const kind = t.landuse === "cemetery" || t.amenity === "grave_yard" ? "cemetery" : "park";
    const polys = el.type === "relation" ? multipolygon(el) : joinRings([geom(el.geometry)]).map((r) => [r]);
    const keep = GREEN.includes(t.name) || el.id === GATEWAY_ARCH_PARK || polys.reduce((a, poly) => a + ringArea(poly[0]), 0) >= MIN_GREEN_DEG2;
    if (!keep) continue;
    for (const poly of polys) out.push(feature(kind, t.name, { type: "Polygon", coordinates: poly }, { osm: el.id }));
  }
  return out;
}

function boundaryFeatures(osm) {
  const el = (osm.elements || []).find((e) => e.id === CITY_BOUNDARY);
  if (!el) return [];
  return multipolygon(el).map((poly) => feature("limits", "City of St. Louis", { type: "LineString", coordinates: poly[0] }));
}

// Keep the drawing to the frame plus a margin: rings are pinned to its edge, lines cut at it.
const CLIP = { w: -90.45, e: -89.92, s: 38.28, n: 38.84 };
function clip(features) {
  const out = [];
  for (const f of features) {
    const g = f.geometry;
    if (g.type === "Polygon") {
      const rings = g.coordinates.map((r) => simplify(clampRing(r, CLIP), SIMPLIFY_DEG)).filter((r) => r.length >= 4 && ringArea(r) > 0);
      if (rings.length && ringArea(rings[0]) > 0) out.push({ ...f, geometry: { type: "Polygon", coordinates: rings } });
    } else {
      for (const run of clipLine(g.coordinates, CLIP)) out.push({ ...f, geometry: { type: "LineString", coordinates: simplify(run, SIMPLIFY_DEG) } });
    }
  }
  return out;
}

async function main() {
  fs.mkdirSync(RAW, { recursive: true });
  const get = (k) => overpass(QUERIES[k], path.join(RAW, `${k}.json`));
  const features = clip([
    ...waterFeatures(await get("water")),
    ...greenFeatures(await get("green")),
    ...railFeatures(await get("rail")),
    ...roadFeatures(await get("roads")),
    ...boundaryFeatures(await get("bound")),
  ]);
  const out = path.join(ROOT, "mapdata/stl-city-modern.geojson");
  fs.writeFileSync(out, JSON.stringify({ type: "FeatureCollection", features }));
  const n = (k) => features.filter((f) => f.properties.kind === k).length;
  console.log(`${path.relative(ROOT, out)}: ${(fs.statSync(out).size / 1024).toFixed(0)} KB (water ${n("water")}, lake ${n("lake")}, park ${n("park")}, cemetery ${n("cemetery")}, rail ${n("rail")}, major ${n("major")}, motorway ${n("motorway")}, limits ${n("limits")})`);
}

if (require.main === module) main();
module.exports = { multipolygon, pointInRing, ringArea, waterFeatures, roadFeatures, greenFeatures, boundaryFeatures, GREEN, RIVERS };
