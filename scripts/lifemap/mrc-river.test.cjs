const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parseKml } = require("./mrc-river.cjs");

const pm = (name, outer, inner = "") =>
  `<Placemark><name>${name}</name><Polygon><outerBoundaryIs><LinearRing><coordinates>${outer}</coordinates></LinearRing></outerBoundaryIs>${inner}</Polygon></Placemark>`;

test("parseKml keeps the wanted classes, with their holes", () => {
  const hole = "<innerBoundaryIs><LinearRing><coordinates>-90.18,38.61,0 -90.17,38.61,0 -90.17,38.62,0 -90.18,38.61,0</coordinates></LinearRing></innerBoundaryIs>";
  const kml = [pm("Open water", "-90.2,38.6,0 -90.1,38.6,0 -90.1,38.7,0 -90.2,38.6,0", hole), pm("Agriculture", "-90,38,0 -89,38,0 -89,39,0 -90,38,0"), pm("Sand bar", "-90.15,38.65,0 -90.14,38.65,0 -90.14,38.66,0 -90.15,38.65,0")].join("");
  const out = parseKml(`<kml>${kml}</kml>`);
  assert.deepEqual(out.map((f) => [f.kind, f.rings.length]), [["water", 2], ["bar", 1]]);
  assert.deepEqual(out[0].rings[0][1], [-90.1, 38.6]);
});
