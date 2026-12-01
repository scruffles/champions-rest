import React from "react";
import { labelPx } from "./views.mjs";

// Draws one built layer (scripts/lifemap/build.cjs) inside the map's <svg>. k = screen px per map unit,
// so labels keep a steady size on screen while streets scale with the map. labels: the names that have
// room at this zoom (views.mjs fitStreetLabels). level: "downtown" or "city"; the city drawing keeps its
// lines a steady width on screen (see .lm-level-city), since one of its units is ~23 m.
const AREAS = ["water", "lake", "channel", "bar", "levee", "town", "park", "cemetery", "pond"];
// On the city drawing the river, lakes and back channels are one body of water: every outline first, then
// every fill over them, so a channel that runs into the river joins it without a seam.
const WATER = ["water", "lake", "channel"];
const LANDMARKS = ["stadium", "pitch", "landmark", "arch"]; // drawn over the roads, under the names
const ROADS = ["pedestrian", "minor", "major", "motorway", "bridge"];

function MapLayer({ layer, labels, era, level = "downtown", k }) {
  const p = layer.paths;
  return (
    <g className={`lm-layer lm-${era} lm-level-${level}`}>
      {level === "city" && era === "then" && (
        <defs>
          {/* the built-up town, hatched as on the 1870 map */}
          <pattern id="lm-town-hatch" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(-35)">
            <rect width="5" height="5" className="lm-town-ground" />
            <line x1="0" y1="0" x2="0" y2="5" className="lm-town-line" />
          </pattern>
        </defs>
      )}
      <rect className="lm-land" width={layer.width} height={layer.height} />
      {level === "city" && WATER.map((c) => p[c] && <path key={`${c}-edge`} className={`lm-${c} lm-water-edge`} d={p[c]} />)}
      {level === "city" && WATER.map((c) => p[c] && <path key={c} className={`lm-${c} lm-water-fill`} d={p[c]} />)}
      {AREAS.filter((c) => level !== "city" || !WATER.includes(c)).map((c) => p[c] && <path key={c} className={`lm-${c}`} d={p[c]} />)}
      {p.path && <path className="lm-path" d={p.path} />}
      {p.limits && <path className="lm-limits" d={p.limits} />}
      {p.rail && <path className="lm-rail" d={p.rail} />}
      {ROADS.map((c) => p[c] && <path key={`${c}-casing`} className={`lm-casing lm-${c}-casing`} d={p[c]} />)}
      {ROADS.map((c) => p[c] && <path key={c} className={`lm-road lm-${c}`} d={p[c]} />)}
      {LANDMARKS.map((c) => p[c] && <path key={c} className={`lm-${c}`} d={p[c]} />)}
      {labels.map((l) => (
        <text key={`${l.text}-${l.x}-${l.y}`} className={`lm-label lm-label-${l.cls}`} transform={`translate(${l.x} ${l.y}) rotate(${l.angle})`} fontSize={labelPx(l.cls) / k} strokeWidth={3 / k}>
          {l.text}
        </text>
      ))}
    </g>
  );
}

export default React.memo(MapLayer);
