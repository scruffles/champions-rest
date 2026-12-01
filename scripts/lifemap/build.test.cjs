const { test } = require("node:test");
const assert = require("node:assert/strict");
const { buildLayer, labelText } = require("./build.cjs");

const frame = { id: "t", width: 1000, height: 1000 };
const project = (f, lon, lat) => [lon * 1000, (1 - lat) * 1000]; // unit square → frame
const fc = {
  features: [
    { properties: { kind: "water" }, geometry: { type: "Polygon", coordinates: [[[0.8, 1], [1, 1], [1, 0], [0.8, 0], [0.8, 1]]] } },
    { properties: { kind: "major", name: "Market Street" }, geometry: { type: "LineString", coordinates: [[0, 0.5], [0.5, 0.5], [0.7, 0.5]] } },
    { properties: { kind: "minor", name: "Pine Street" }, geometry: { type: "LineString", coordinates: [[0, 0.6], [0.02, 0.6]] } },
  ],
};

test("buildLayer projects features into per-kind paths", () => {
  const layer = buildLayer(fc, frame, project, { era: "today" });
  assert.equal(layer.width, 1000);
  assert.match(layer.paths.water, /^M800 0L1000 0.*Z$/);
  assert.equal(layer.paths.major, "M0 500L700 500"); // middle point simplified away
  assert.equal(layer.paths.park, "");
});

test("buildLayer labels streets long enough to carry a name", () => {
  const layer = buildLayer(fc, frame, project, { era: "today" });
  assert.deepEqual(layer.labels.map((l) => [l.text, l.cls]), [["Market Street", "major"]]);
});

test("labelText: 1875 names are upper case and abbreviated, like the period map", () => {
  assert.equal(labelText("Market Street", "1875"), "MARKET ST.");
  assert.equal(labelText("Washington Avenue", "1875"), "WASHINGTON AV.");
  assert.equal(labelText("Fifth St.", "1875"), "FIFTH ST.");
  assert.equal(labelText("Market Street", "today"), "Market Street");
});

test("buildLayer draws land and lakes as areas and adds extra labels", () => {
  const fc2 = {
    features: [
      { properties: { kind: "land" }, geometry: { type: "Polygon", coordinates: [[[0, 0], [0.5, 0], [0.5, 0.5], [0, 0]]] } },
      { properties: { kind: "river", name: "Ohio" }, geometry: { type: "LineString", coordinates: [[0, 0.2], [0.4, 0.2]] } },
    ],
  };
  const layer = buildLayer(fc2, frame, project, { era: "today", extraLabels: [{ text: "GULF", lon: 0.5, lat: 0.1, angle: 0, cls: "water" }] });
  assert.match(layer.paths.land, /Z$/);
  assert.equal(layer.paths.river, "M0 800L400 800");
  assert.deepEqual(layer.labels, [{ text: "GULF", x: 500, y: 900, angle: 0, cls: "water" }]);
});

test("buildLayer turns label points into labels", () => {
  const frame = { id: "t", w: 0, s: 0, e: 1, n: 1, width: 100, height: 100 };
  const project = (_f, lon, lat) => [lon * 100, (1 - lat) * 100];
  const fc = { features: [{ properties: { kind: "label", name: "Busch Stadium", cls: "landmark" }, geometry: { type: "Point", coordinates: [0.5, 0.25] } }] };
  assert.deepEqual(buildLayer(fc, frame, project, { era: "today" }).labels, [{ text: "Busch Stadium", x: 50, y: 75, angle: 0, cls: "landmark" }]);
});

const { composeCity1875, roadName } = require("./build.cjs");

test("roadName: interstates by number, everything else by name", () => {
  assert.equal(roadName({ kind: "motorway", name: "Mark Twain Expressway", ref: "I 70;US 40" }), "I-70");
  assert.equal(roadName({ kind: "major", name: "Gravois Avenue", ref: "MO 30" }), "Gravois Avenue");
  assert.equal(roadName({ kind: "motorway", name: "Some Road" }), "Some Road");
});

test("buildLayer with areaLabels names each park once, at its middle", () => {
  const sq = (x) => [[[x, 0.2], [x + 0.2, 0.2], [x + 0.2, 0.4], [x, 0.4], [x, 0.2]]];
  const parks = { features: [0.1, 0.5].map((x) => ({ properties: { kind: "park", name: "Forest Park" }, geometry: { type: "Polygon", coordinates: sq(x) } })) };
  const layer = buildLayer(parks, frame, project, { era: "1875", areaLabels: true, minAreaLabel: 100 });
  assert.deepEqual(layer.labels, [{ text: "FOREST PARK", x: 200, y: 700, angle: 0, cls: "park" }]);
  assert.equal(buildLayer(parks, frame, project, { era: "1875" }).labels.length, 0);
});

test("composeCity1875 keeps what was there in 1875, under its 1875 name", () => {
  const f = (kind, name) => ({ properties: { kind, name }, geometry: { type: "LineString", coordinates: [[0, 0], [1, 1]] } });
  const modern = { features: [f("water", "Mississippi River"), f("park", "Missouri Botanical Garden"), f("park", "Citygarden"), f("major", "Olive Boulevard"), f("major", "Page Avenue"), f("motorway", "I-70"), f("limits", "City of St. Louis")] };
  const names = (fc) => fc.features.map((x) => `${x.properties.kind}:${x.properties.name}`);
  const traced = { features: [f("town", "St. Louis")] };
  const rail = { features: [f("rail", null)] };
  assert.deepEqual(names(composeCity1875(modern, traced, rail)), ["town:St. Louis", "rail:null", "water:Mississippi River", "park:Shaw's Garden", "major:Olive Street Road", "limits:City of St. Louis"]);
  // a traced river replaces today's
  const withRiver = composeCity1875(modern, { features: [f("water", "Mississippi River")] }, { features: [] });
  assert.equal(withRiver.features.filter((x) => x.properties.kind === "water").length, 1);
});

const { limitsOnBank } = require("./build.cjs");

test("limitsOnBank keeps the land side of the boundary and ends it on the 1870 bank", () => {
  const bank = [[5, 10], [5, 0]]; // a straight bank at lon 5, north to south
  // a square boundary whose east side runs out in the river at lon 6
  const ring = [[0, 8], [3, 8], [6, 8], [6, 2], [3, 2], [0, 2], [0, 8]];
  assert.deepEqual(limitsOnBank(ring, bank), [[5, 2], [3, 2], [0, 2], [0, 8], [3, 8], [5, 8]]);
});

const { bankFromWater } = require("./build.cjs");

test("bankFromWater: the west edge of the big water at each latitude, ignoring small ponds", () => {
  const poly = (ring) => ({ properties: { kind: "water" }, geometry: { type: "Polygon", coordinates: [ring] } });
  const river = poly([[-90.19, 38.5], [-90.17, 38.5], [-90.17, 38.7], [-90.19, 38.7], [-90.19, 38.5]]);
  const pond = poly([[-90.25, 38.6], [-90.249, 38.6], [-90.249, 38.601], [-90.25, 38.6]]);
  const at = bankFromWater([river, pond]);
  assert.ok(Math.abs(at(38.6) - -90.19) < 1e-9);
  assert.equal(at(38.8), null);
});
