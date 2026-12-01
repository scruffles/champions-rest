// The 1870 river, islands, back channels and town for the city level, traced by hand from the Studley 1870
// map warped into lon/lat (scripts/lifemap/studley-tile.mjs tiles):
//   node scripts/lifemap/trace-city-1870.cjs  -> mapdata/stl-city-1870.geojson
// Each tile below is [west lon, px per degree lon, north lat, px per degree lat]; readings are tile pixels.
// Banks are read north to south; a point that doubles back north (a seam between tiles) is dropped. The
// outlines are then smoothed (Chaikin), and the river is carried past the frame so its ends stay square.
const fs = require("fs");
const path = require("path");
const { fitPoly2, evalPoly2 } = require("./check-overlay.cjs");
const { studleyWarp } = require("./studley-warp.cjs");
const ROOT = path.join(__dirname, "../..");

// The tiles the readings were taken from were warped with this first 11-point polynomial fit. Each reading is
// carried back to its pixel on the scan with it, then forward to lon/lat with the current rubber-sheet warp
// (scripts/lifemap/studley-warp.cjs), so improving the control points improves the trace without re-reading.
const TILE_POINTS = [
  {"note": "Old Courthouse (red star)", "lon": -90.1892, "lat": 38.6256, "x": 7750, "y": 6040},
  {"note": "Cahokia", "lon": -90.1895, "lat": 38.5706, "x": 7810, "y": 6995},
  {"note": "Brooklyn", "lon": -90.168, "lat": 38.6537, "x": 8140, "y": 5480},
  {"note": "Monks Mound", "lon": -90.0621, "lat": 38.6603, "x": 9630, "y": 5290},
  {"note": "Caseyville", "lon": -90.0257, "lat": 38.6367, "x": 10170, "y": 5690},
  {"note": "Collinsville", "lon": -89.9846, "lat": 38.6703, "x": 10700, "y": 5110},
  {"note": "Belleville square", "lon": -89.984, "lat": 38.5134, "x": 10815, "y": 8000},
  {"note": "Centreville (Millstadt)", "lon": -90.0918, "lat": 38.4614, "x": 9270, "y": 8970},
  {"note": "St. Ferdinand (Florissant)", "lon": -90.3229, "lat": 38.7925, "x": 5800, "y": 2970},
  {"note": "Webster", "lon": -90.3573, "lat": 38.5926, "x": 5420, "y": 6600},
  {"note": "Kirkwood", "lon": -90.4068, "lat": 38.5834, "x": 4890, "y": 6880}
];
const tileFit = fitPoly2(TILE_POINTS, { lon0: -90.19, lat0: 38.63, S: 10 });
const warp = studleyWarp();
const rewarp = ([lon, lat]) => {
  const [x, y] = evalPoly2(tileFit, lon, lat);
  return warp.toLonLat(x, y, lon, lat);
};
const T = {
  t1: [-90.26, 8125, 38.82, 10420], t2: [-90.24, 9286, 38.73, 11900], t3: [-90.25, 10833, 38.645, 13900],
  t4: [-90.33, 8125, 38.56, 10400], tt: [-90.31, 9286, 38.71, 11880],
};
const r5 = (n) => Math.round(n * 1e5) / 1e5;
const ll = (t, pts) => pts.map(([x, y]) => rewarp([T[t][0] + x / T[t][1], T[t][2] - y / T[t][3]]).map(r5));
const westBank = [
  ...ll("t1", [[1060,0],[1000,120],[930,195],[850,225],[790,265],[745,330],[725,430],[712,520],[695,600],[665,690],[635,770],[610,850]]),
  ...ll("t2", [[395,0],[360,100],[345,200],[360,290],[390,340],[430,380],[460,440],[475,500],[480,560],[490,620],[500,700],[510,780],[515,860],[520,960],[530,1071]]),
  ...ll("t3", [[718,100],[705,215],[690,300],[660,380],[600,470],[540,560],[470,650],[420,730],[380,770],[320,830],[260,880],[220,950],[150,1040],[80,1130]]),
  ...ll("t4", [[570,40],[545,100],[500,200],[470,300],[445,400],[425,500],[410,600],[395,700],[375,800],[350,900],[320,1000],[280,1100],[240,1200],[225,1246]]),
];
const eastBank = [
  ...ll("t1", [[1235,0],[1170,140],[1080,230],[1000,290],[940,380],[905,470],[880,560],[850,640],[820,700],[800,745],[800,800]]),
  ...ll("t2", [[740,0],[735,150],[700,300],[660,380],[650,450],[650,560],[645,700],[640,800],[630,880],[625,960],[620,1071]]),
  ...ll("t3", [[762,0],[760,200],[765,330],[772,450],[775,560],[760,650],[720,740],[680,800],[620,910],[560,970],[470,1030]]),
  ...[[-90.215, 38.567], [-90.228, 38.563], [-90.237, 38.558]].map((p) => rewarp(p).map(r5)), // read off a close tile
  ...ll("t4", [[735,120],[715,220],[680,320],[640,380],[600,420],[580,500],[560,600],[545,700],[530,800],[510,900],[480,1000],[440,1100],[400,1200],[390,1246]]),
];
const close = (r) => [...r, r[0]];

// Keep a bank running north to south: drop any point at or north of the one before it.
function southward(name, pts) {
  const out = [];
  for (const p of pts) {
    if (out.length && p[1] >= out.at(-1)[1]) {
      console.warn(`${name}: dropped ${p} (north of ${out.at(-1)})`);
      continue;
    }
    out.push(p);
  }
  return out;
}

// Carry a bank on past its first and last points, in the same direction, beyond the frame's edge.
function extend(pts, deg = 0.03) {
  const step = (a, b) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [r5(a[0] + ((a[0] - b[0]) / d) * deg), r5(a[1] + ((a[1] - b[1]) / d) * deg)];
  };
  return [step(pts[0], pts[1]), ...pts, step(pts.at(-1), pts.at(-2))];
}

// Chaikin corner cutting: each pass replaces every corner with two points a quarter of the way along its
// sides. closed: the ring wraps around; open lines keep their two end points.
function chaikin(pts, passes = 2, closed = true) {
  let p = pts;
  for (let n = 0; n < passes; n++) {
    const out = closed ? [] : [p[0]];
    const last = closed ? p.length : p.length - 1;
    for (let i = 0; i < last; i++) {
      const a = p[i];
      const b = p[(i + 1) % p.length];
      out.push([r5(a[0] * 0.75 + b[0] * 0.25), r5(a[1] * 0.75 + b[1] * 0.25)], [r5(a[0] * 0.25 + b[0] * 0.75), r5(a[1] * 0.25 + b[1] * 0.75)]);
    }
    if (!closed) out.push(p.at(-1));
    p = out;
  }
  return p;
}
const smooth = (ring) => chaikin(ring, 2, true);
const islands = {
  "Island No. 5": ll("t1", [[750,330],[790,300],[815,330],[820,420],[805,480],[770,495],[748,460],[745,390]]),
  "Cabaret Island": [...ll("t1", [[690,860],[722,930]]), ...ll("t2", [[625,0],[630,120],[615,230],[585,300],[545,330],[515,310],[500,200],[490,90],[495,0]]), ...ll("t1", [[660,940]])],
  "": ll("t2", [[655,40],[690,30],[700,120],[690,200],[665,210],[655,130]]),
  " ": ll("t2", [[565,590],[605,580],[620,650],[610,740],[585,775],[565,740],[560,660]]),
  "Arsenal Island": ll("t3", [[470,780],[495,775],[510,820],[470,900],[420,950],[350,985],[290,995],[270,975],[290,940],[350,880],[420,820]]),
};
// The banks are smoothed as open lines (so the ends beyond the frame stay put), then joined into one ring.
const west = chaikin(extend(southward("west bank", westBank)), 2, false);
const east = chaikin(extend(southward("east bank", eastBank)), 2, false);
const river = [...west, ...east.slice().reverse()];
const sloughs = {
  // the back channel that makes Chouteau Island
  // both ends run into the main channel: at the top beside Madison, at the bottom by the towhead
  "Chouteau slough": ll("t1", [[770,770],[830,772],[900,768],[960,745],[1000,700],[1030,630],[1060,550],[1080,460],[1090,380],[1100,300],[1085,240],[1060,215],[1095,200],[1125,250],[1120,320],[1110,400],[1100,480],[1080,570],[1050,650],[1015,720],[970,770],[910,797],[840,803],[770,800]]),
  // the slough on the Illinois side below Jefferson Barracks that makes Carroll Island
  // opens into the river at its head (below Henryville) and its foot, so the land between is an island
  "Carroll slough": ll("t4", [[530,600],[590,640],[640,700],[650,740],[625,820],[600,900],[570,980],[540,1050],[505,1120],[455,1150],[440,1125],[495,1100],[525,1045],[555,975],[585,895],[610,815],[640,750],[625,705],[580,665],[530,640]]),
};
const town = {
  "St. Louis": ll("tt", [[835,10],[905,10],[915,150],[960,240],[1100,240],[1130,380],[1160,520],[1170,700],[1160,900],[1150,1000],[1110,1080],[1050,1180],[990,1290],[900,1400],[820,1480],[740,1560],[620,1580],[540,1560],[550,1400],[545,1250],[560,1130],[600,1060],[650,1000],[700,900],[740,760],[780,660],[830,560],[880,470],[900,380],[860,300],[840,150]]),
  "Carondelet": ll("tt", [[330,1650],[470,1600],[600,1640],[640,1700],[560,1800],[420,1900],[300,1900],[280,1780]]),
};
const F = (kind, name, ring, extra = {}) => ({ type: "Feature", properties: { kind, name: name || null, ...extra }, geometry: { type: "Polygon", coordinates: [close(ring)] } });
// All names are at today's coordinates (the islands where the 1880 survey has them), so none go through the warp.
const L = (text, lon, lat, cls, angle = 0) => ({ type: "Feature", properties: { kind: "label", name: text, cls, angle }, geometry: { type: "Point", coordinates: [lon, lat] } });
const features = [
  { type: "Feature", properties: { kind: "water", name: "Mississippi River" }, geometry: { type: "Polygon", coordinates: [close(river), ...Object.values(islands).map((r) => close(smooth(r)))] } },
  // the Missouri bank on its own, not drawn: the build ends the 1876 city limits on it
  { type: "Feature", properties: { kind: "bank", name: "Missouri bank, 1870" }, geometry: { type: "LineString", coordinates: west } },
  // back channels: drawn as one body of water with the river (MapLayer draws all water edges, then all fills)
  ...Object.entries(sloughs).map(([n, r]) => F("channel", n, smooth(r))),
  ...Object.entries(town).map(([n, r]) => F("town", n, smooth(r))),
  L("ST. LOUIS", -90.25, 38.652, "town"), L("CARONDELET", -90.268, 38.566, "town"), L("EAST ST. LOUIS", -90.128, 38.607, "town"),
  L("BROOKLYN", -90.163, 38.655, "town-small"), L("VENICE", -90.168, 38.676, "town-small"), L("CAHOKIA", -90.19, 38.571, "town-small"),
  L("BELLEVILLE", -89.984, 38.515, "town-small"), L("COLLINSVILLE", -89.985, 38.672, "town-small"), L("CASEYVILLE", -90.026, 38.639, "town-small"),
  L("ST. FERDINAND", -90.323, 38.795, "town-small"), L("KIRKWOOD", -90.407, 38.585, "town-small"), L("WEBSTER", -90.357, 38.595, "town-small"),
  L("CENTREVILLE", -90.092, 38.463, "town-small"), L("KIMMSWICK", -90.372, 38.367, "town-small"), L("Monks Mound", -90.062, 38.66, "landmark"),
  L("Mississippi", -90.246, 38.515, "water", -68), L("Cabaret Island", -90.181, 38.712, "water", -72), L("Arsenal Island", -90.212, 38.583, "water", -40),
  L("Chouteau Island", -90.139, 38.772, "water", -70), L("Carroll Island", -90.262, 38.479, "water", -70), L("Foster's Island", -90.35, 38.322, "water", -72), L("Horseshoe Lake", -90.08, 38.70, "water", -30),
];
const out = path.join(ROOT, "mapdata/stl-city-1870.geojson");
const about = "St. Louis and the river in 1870, traced by hand from R. P. Studley & Co.'s Map of St. Louis and Environs (SHSMO Maps:196) lined up with mapdata/reference/studley1870-control.json (about 300 m rms): the river and its islands, the back channels that made Chouteau and Carroll islands, the built-up town, and names. Generated by scripts/lifemap/trace-city-1870.cjs; edit the readings there.";
fs.writeFileSync(out, `{\n"type": "FeatureCollection",\n"about": ${JSON.stringify(about)},\n"features": [\n${features.map((f) => JSON.stringify(f)).join(",\n")}\n]\n}\n`);
console.log(`${path.relative(ROOT, out)}: ${features.length} features`);
