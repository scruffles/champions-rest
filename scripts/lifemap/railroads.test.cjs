const { test } = require("node:test");
const assert = require("node:assert/strict");
const { albers, chain } = require("./railroads.cjs");

test("albers: inverse undoes forward, and the origin maps to (0, 0)", () => {
  const { forward, inverse } = albers();
  assert.deepEqual(forward(-96, 37.5).map((v) => Math.round(v)), [0, 0]);
  for (const [lon, lat] of [[-90.2, 38.63], [-74, 40.7], [-81.3, 29.9]]) {
    const [lo, la] = inverse(...forward(lon, lat));
    assert.ok(Math.abs(lo - lon) < 1e-7 && Math.abs(la - lat) < 1e-7);
  }
  // St. Louis lies east of the central meridian and north of the origin
  const [x, y] = forward(-90.2, 38.63);
  assert.ok(x > 400000 && y > 100000);
});

test("chain joins segments end to end, drops repeats, and walks through junctions", () => {
  const segs = [
    [[0, 0], [1, 0]],
    [[1, 0], [2, 0]],
    [[2, 0], [1, 0]], // the same stretch listed again
    [[1, 0], [1, 1]], // a branch at the junction (1, 0)
  ];
  const lines = chain(segs, 0.01);
  const pts = lines.reduce((n, l) => n + l.length - 1, 0);
  assert.equal(pts, 3); // three distinct segments, none drawn twice
  assert.ok(lines.length <= 2);
});
