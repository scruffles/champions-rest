const { test } = require("node:test");
const assert = require("node:assert/strict");
const { multipolygon, pointInRing, ringArea } = require("./osm-city.cjs");

const way = (role, pts) => ({ type: "way", role, geometry: pts.map(([lon, lat]) => ({ lon, lat })) });

test("multipolygon: outer ways join into rings, inner rings (islands) go with the outer that holds them", () => {
  const el = {
    members: [
      way("outer", [[0, 0], [10, 0], [10, 10]]),
      way("outer", [[10, 10], [0, 10], [0, 0]]),
      way("inner", [[2, 2], [4, 2], [4, 4], [2, 4], [2, 2]]),
      way("outer", [[20, 0], [30, 0], [30, 10], [20, 0]]),
    ],
  };
  const polys = multipolygon(el);
  assert.equal(polys.length, 2);
  assert.equal(polys[0].length, 2); // the river ring and its island
  assert.equal(polys[1].length, 1);
});

test("pointInRing and ringArea", () => {
  const sq = [[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]];
  assert.equal(pointInRing([1, 1], sq), true);
  assert.equal(pointInRing([3, 1], sq), false);
  assert.equal(ringArea(sq), 4);
});
