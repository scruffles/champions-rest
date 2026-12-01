// Builds the drawn map layers: mapdata/*.geojson -> src/components/lifemap/geo/*.json
//   npm run build-map
const fs = require("fs");
const path = require("path");
const { simplify, toPath, polylineLength, labelAt, placeLabels } = require("./geo.cjs");
const { applyEdits } = require("./edits.cjs");

const ROOT = path.join(__dirname, "../..");
const KINDS = ["water", "channel", "bar", "park", "cemetery", "town", "levee", "pond", "path", "rail", "pedestrian", "minor", "major", "motorway", "bridge", "pitch", "stadium", "landmark", "arch", "land", "lake", "river", "state", "border", "limits"];
const AREAS = new Set(["water", "channel", "bar", "park", "cemetery", "town", "levee", "pond", "pitch", "stadium", "landmark", "arch", "land", "lake"]);
const AREA_LABELS = new Set(["park", "cemetery"]); // named outlines labelled at their middle, with areaLabels
const LABELLED = { major: 0, motorway: 1, minor: 2 };
const TOL = 0.8; // map units (~1.3 m downtown)
const MIN_LABEL_LEN = 120;

function labelText(name, era) {
  if (era !== "1875") return name;
  return name
    .replace(/\bStreet\b/i, "St.")
    .replace(/\bAvenue\b/i, "Av.")
    .replace(/\bBoulevard\b/i, "Blvd.")
    .toUpperCase();
}

// An interstate's number reads better than its long name ("I-70", not "Mark Twain Expressway").
function roadName(p) {
  if (p.kind === "motorway" && p.ref) return p.ref.split(";")[0].replace(/^I /, "I-").replace(/^US /, "US ");
  return p.name;
}

// Middle of a ring's bounding box: good enough to hang a park's name on.
function middle(pts) {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

function buildLayer(fc, frame, project, { era, tol = TOL, extraLabels = [], areaLabels = false, minLabelLen = MIN_LABEL_LEN, labelSpacing = 600, minAreaLabel = 900 }) {
  const parts = Object.fromEntries(KINDS.map((k) => [k, []]));
  const cands = [];
  const areaNames = [];
  const points = []; // "label" features: names placed by hand (landmarks)
  for (const f of fc.features) {
    const { kind } = f.properties;
    const name = roadName(f.properties);
    if (kind === "label") {
      const [lon, lat] = f.geometry.coordinates;
      points.push({ text: name, lon, lat, angle: f.properties.angle || 0, cls: f.properties.cls || "major" });
      continue;
    }
    if (!(kind in parts)) continue;
    const rings = f.geometry.type === "Polygon" ? f.geometry.coordinates : [f.geometry.coordinates];
    if (areaLabels && name && AREA_LABELS.has(kind)) {
      const outer = rings[0].map(([lon, lat]) => project(frame, lon, lat));
      const [mx, my] = middle(outer);
      const xs = outer.map((p) => p[0]);
      const ys = outer.map((p) => p[1]);
      if ((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) >= minAreaLabel) areaNames.push({ text: labelText(name, era), x: mx, y: my, angle: 0, cls: "park" });
    }
    for (const ring of rings) {
      const pts = simplify(ring.map(([lon, lat]) => project(frame, lon, lat)), tol);
      if (pts.length < 2) continue;
      parts[kind].push(toPath(pts, AREAS.has(kind)));
      const len = polylineLength(pts);
      if (name && kind in LABELLED && len >= minLabelLen) {
        cands.push({ text: labelText(name, era), ...labelAt(pts), len, rank: LABELLED[kind], cls: kind === "minor" ? "minor" : "major" });
      }
    }
  }
  const r1 = (n) => Math.round(n * 10) / 10;
  const labels = placeLabels(cands, { minSpacing: labelSpacing }).map(({ text, x, y, angle, cls }) => ({ text, x: r1(x), y: r1(y), angle, cls }));
  const seenArea = new Set();
  for (const l of areaNames) {
    if (seenArea.has(l.text)) continue; // one name per park, even where it's drawn in pieces
    seenArea.add(l.text);
    labels.push({ ...l, x: r1(l.x), y: r1(l.y) });
  }
  for (const l of [...points, ...extraLabels]) {
    const [x, y] = project(frame, l.lon, l.lat);
    labels.push({ text: l.text, x: r1(x), y: r1(y), angle: l.angle, cls: l.cls });
  }
  return { frame: frame.id, width: frame.width, height: frame.height, paths: Object.fromEntries(KINDS.map((k) => [k, parts[k].join("")])), labels };
}

// Hand-placed water names for the America map: [text, lon, lat, angle]
const AMERICA_LABELS = [
  ["ATLANTIC OCEAN", -72, 36.5, 0],
  ["GULF OF MEXICO", -90.5, 28.9, 0],
  ["Lake Michigan", -87.0, 43.6, -80],
  ["Lake Erie", -81.4, 42.15, -20],
  ["Lake Ontario", -77.6, 43.3, -10],
  ["Lake Huron", -82.4, 44.6, -60],
  ["Mississippi", -91.2, 33.0, -72],
  ["Ohio", -86.4, 37.95, -12],
  ["Missouri", -93.3, 39.25, 8],
].map(([text, lon, lat, angle]) => ({ text, lon, lat, angle, cls: "water" }));

// ---- The city level. Today's layer is OSM as fetched; the 1875 layer is put together from:
//   mapdata/stl-city-river-1880.geojson  the river, islands and sand bars as the Mississippi River Commission
//                                    surveyed them in 1880–81 (scripts/lifemap/mrc-river.cjs)
//   mapdata/stl-city-1870.geojson    traced from the Studley 1870 map (scripts/lifemap/trace-city-1870.cjs):
//                                    the built-up town and names (its river is used only without the survey)
//   mapdata/stl-city-rail-1877.geojson  railroads open by 1877 (scripts/lifemap/railroads.cjs)
//   mapdata/stl-city-modern.geojson  the parks, cemeteries and old county roads that were already there,
//                                    under their 1875 names, and the city limits (unchanged since 1876)
const CITY_1875_GREEN = {
  "Forest Park": "Forest Park", // opened June 1876
  "Tower Grove Park": "Tower Grove Park",
  "Lafayette Park": "Lafayette Park",
  "Missouri Botanical Garden": "Shaw's Garden",
  "Fairground Park": "Fair Grounds",
  "Benton Park": "Benton Park",
  "Hyde Park": "Hyde Park",
  "Calvary Cemetery": "Calvary Cemetery",
  "Bellefontaine Cemetery": "Bellefontaine Cemetery",
  "Jefferson Barracks National Cemetery": "Jefferson Barracks",
};
// Today's name -> the 1875 road it follows (all on the Studley 1870 map).
const CITY_1875_ROADS = {
  "Saint Charles Rock Road": "St. Charles Rock Road",
  "Olive Boulevard": "Olive Street Road",
  "Manchester Road": "Manchester Road",
  "Gravois Avenue": "Gravois Road",
  "Gravois Road": "Gravois Road",
  "Telegraph Road": "Telegraph Road",
  "Lemay Ferry Road": "Lemay Ferry Road",
  "Tesson Ferry Road": "Tesson Ferry Road",
  "Natural Bridge Avenue": "Natural Bridge Road",
  "Natural Bridge Road": "Natural Bridge Road",
  "West Florissant Avenue": "Florissant Road",
  "Halls Ferry Road": "Halls Ferry Road",
  "New Halls Ferry Road": "Halls Ferry Road",
  "Clayton Road": "Clayton Road",
  "South Kingshighway Boulevard": "King's Highway",
  "North Kingshighway Boulevard": "King's Highway",
  "South Grand Boulevard": "Grand Avenue",
  "North Grand Boulevard": "Grand Avenue",
  "South Broadway": "Carondelet Avenue",
  "North Broadway": "Broadway",
  "Market Street": "Market Street",
  "Collinsville Road": "Collinsville Road",
  "Saint Clair Avenue": "St. Clair Avenue",
};

// The Missouri bank as a line (running north to south): its longitude at lat.
function bankLonAt(bank, lat) {
  for (let i = 1; i < bank.length; i++) {
    const [ax, ay] = bank[i - 1];
    const [bx, by] = bank[i];
    if ((ay - lat) * (by - lat) <= 0 && ay !== by) return ax + ((lat - ay) / (by - ay)) * (bx - ax);
  }
  return null;
}

// Today's city boundary runs down today's riverfront (and out to the state line). In 1875 the river was
// elsewhere, so keep only the land part, the longest stretch west of the 1870 bank, and run each end
// straight across to that bank.
// bank: the bank as a line, or a function lat -> lon (null where there is none).
function limitsOnBank(coords, bank, margin = 0.0015) {
  const at = typeof bank === "function" ? bank : (lat) => bankLonAt(bank, lat);
  const ring = coords.at(-1)[0] === coords[0][0] && coords.at(-1)[1] === coords[0][1] ? coords.slice(0, -1) : coords;
  const land = ring.map(([lon, lat]) => {
    const b = at(lat);
    return b == null || lon < b - margin;
  });
  // the longest run of land points, going round the ring
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    if (!land[i] || land[(i - 1 + ring.length) % ring.length]) continue;
    let n = 0;
    while (n < ring.length && land[(i + n) % ring.length]) n++;
    if (!best || n > best.n) best = { i, n };
  }
  if (!best) return coords;
  const run = Array.from({ length: best.n }, (_, k) => ring[(best.i + k) % ring.length]);
  const toBank = ([, lat]) => [at(lat), lat];
  return [toBank(run[0]), ...run, toBank(run.at(-1))].filter(([lon]) => lon != null);
}

// The Missouri bank of the surveyed river, as lat -> lon: the westernmost edge of any large body of open water
// in the river's corridor at that latitude (small ones are creek mouths and ponds).
function bankFromWater(water, { minArea = 2e-5, west = -90.3, east = -90.08 } = {}) {
  const area = (r) => Math.abs(r.reduce((s, p, i) => (i ? s + r[i - 1][0] * p[1] - p[0] * r[i - 1][1] : 0), 0)) / 2;
  const rings = water.filter((f) => area(f.geometry.coordinates[0]) >= minArea).map((f) => f.geometry.coordinates[0]);
  return (lat) => {
    let best = null;
    for (const r of rings) {
      for (let i = 1; i < r.length; i++) {
        const [ax, ay] = r[i - 1];
        const [bx, by] = r[i];
        if ((ay - lat) * (by - lat) > 0 || ay === by) continue;
        const x = ax + ((lat - ay) / (by - ay)) * (bx - ax);
        if (x >= west && x <= east && (best == null || x < best)) best = x;
      }
    }
    return best;
  };
}

// river: the surveyed river (mapdata/stl-city-river-1880.geojson), which replaces the river traced from Studley.
function composeCity1875(modern, traced, rail, river = null) {
  const features = [];
  if (river && river.features.length) {
    traced = { ...traced, features: [...traced.features.filter((f) => !["water", "channel", "bank"].includes(f.properties.kind)), ...river.features] };
  }
  const water = traced.features.filter((f) => f.properties.kind === "water");
  const tracedBank = traced.features.find((f) => f.properties.kind === "bank")?.geometry.coordinates;
  const bank = tracedBank || (water.length ? bankFromWater(water) : null);
  const tracedWater = traced.features.some((f) => f.properties.kind === "water");
  for (const f of modern.features) {
    const p = f.properties;
    if (p.kind === "water" && !tracedWater) features.push(f);
    else if ((p.kind === "park" || p.kind === "cemetery") && CITY_1875_GREEN[p.name]) features.push({ ...f, properties: { ...p, name: CITY_1875_GREEN[p.name] } });
    else if (p.kind === "lake" && p.name === "Horseshoe Lake") features.push(f); // an old oxbow, on the 1870 map
    else if (p.kind === "major" && CITY_1875_ROADS[p.name]) features.push({ ...f, properties: { ...p, name: CITY_1875_ROADS[p.name] } });
    else if (p.kind === "limits") features.push(bank ? { ...f, geometry: { type: "LineString", coordinates: limitsOnBank(f.geometry.coordinates, bank) } } : f);
  }
  return { type: "FeatureCollection", features: [...traced.features, ...rail.features, ...features] };
}

const readJson = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const empty = { type: "FeatureCollection", features: [] };
const readIf = (f) => (fs.existsSync(path.join(ROOT, f)) ? readJson(f) : empty);

// Town names on today's city map: [text, lon, lat]
const CITY_TODAY_LABELS = [
  ["ST. LOUIS", -90.245, 38.64, 0, "town"],
  ["EAST ST. LOUIS", -90.13, 38.615, 0, "town"],
  ["Granite City", -90.149, 38.709, 0, "town"],
  ["Belleville", -89.984, 38.52, 0, "town"],
  ["Collinsville", -89.985, 38.67, 0, "town"],
  ["Cahokia Heights", -90.12, 38.575, 0, "town"],
  ["Florissant", -90.322, 38.789, 0, "town"],
  ["Kirkwood", -90.407, 38.583, 0, "town"],
  ["Webster Groves", -90.357, 38.593, 0, "town"],
  ["Clayton", -90.324, 38.648, 0, "town"],
  ["Millstadt", -90.092, 38.461, 0, "town"],
  ["Arnold", -90.377, 38.433, 0, "town"],
  ["Kimmswick", -90.364, 38.366, 0, "town"],
  ["Columbia", -90.201, 38.443, 0, "town"],
  ["Gateway Arch", -90.1847, 38.6247, 0, "landmark"],
  ["Mississippi", -90.188, 38.528, -62, "water"],
  ["Missouri", -90.25, 38.812, -15, "water"],
].map(([text, lon, lat, angle, cls]) => ({ text, lon, lat, angle, cls }));

async function main() {
  const { FRAMES, project } = await import(path.join(ROOT, "src/components/lifemap/projection.mjs"));
  const modern = JSON.parse(fs.readFileSync(path.join(ROOT, "mapdata/stl-modern.geojson"), "utf8"));
  const edits = JSON.parse(fs.readFileSync(path.join(ROOT, "mapdata/stl-1875-edits.json"), "utf8"));
  const out = path.join(ROOT, "src/components/lifemap/geo");
  fs.mkdirSync(out, { recursive: true });
  const layers = {
    "stl-downtown-today": buildLayer(modern, FRAMES.downtown, project, { era: "today" }),
    "stl-downtown-1875": buildLayer(applyEdits(modern, edits), FRAMES.downtown, project, { era: "1875" }),
  };
  const americaFile = path.join(ROOT, "mapdata/america.geojson");
  if (fs.existsSync(americaFile)) {
    const america = JSON.parse(fs.readFileSync(americaFile, "utf8"));
    const railFile = path.join(ROOT, "mapdata/america-rail.geojson"); // scripts/lifemap/railroads.cjs
    if (fs.existsSync(railFile)) america.features.push(...JSON.parse(fs.readFileSync(railFile, "utf8")).features);
    layers.america = buildLayer(america, FRAMES.america, project, { era: "today", tol: 0.6, extraLabels: AMERICA_LABELS });
  }
  const cityModern = readIf("mapdata/stl-city-modern.geojson");
  if (cityModern.features.length) {
    const city = { tol: 0.6, areaLabels: true, minLabelLen: 160, labelSpacing: 500 };
    layers["stl-city-today"] = buildLayer(cityModern, FRAMES.city, project, { ...city, era: "today", extraLabels: CITY_TODAY_LABELS });
    const composed = composeCity1875(cityModern, readIf("mapdata/stl-city-1870.geojson"), readIf("mapdata/stl-city-rail-1877.geojson"), readIf("mapdata/stl-city-river-1880.geojson"));
    layers["stl-city-1875"] = buildLayer(composed, FRAMES.city, project, { ...city, era: "1875" });
  }
  for (const [name, layer] of Object.entries(layers)) {
    const file = path.join(out, `${name}.json`);
    fs.writeFileSync(file, JSON.stringify(layer));
    console.log(`${path.relative(ROOT, file)}: ${(fs.statSync(file).size / 1024).toFixed(0)} KB, ${layer.labels.length} labels`);
  }
}

if (require.main === module) main();
module.exports = { buildLayer, labelText, composeCity1875, roadName, limitsOnBank, bankLonAt, bankFromWater };
