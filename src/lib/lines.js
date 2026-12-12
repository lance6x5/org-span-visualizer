/**
 * Transit-map helpers: every department becomes a "line" with its own colour
 * slot and a short bullet code, and reporting links are routed like subway
 * lines (vertical runs joined by 45-degree chamfers). Pure functions only, so
 * everything here is unit-tested.
 */
import { walk, pathTo } from './org.js';

/** Number of distinct line colours in the palette (see --line-0 … --line-7 in styles.css). */
export const LINE_SLOTS = 8;
export const NO_DEPT_KEY = '';
export const NO_DEPT_NAME = 'No department';

const deptKey = (d) => String(d || '').trim();

/** Upper-case letters and digits of each word, e.g. "Sales & Ops" -> ["SALES", "OPS"]. */
function words(name) {
  return name
    .toUpperCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);
}

/**
 * A short (1–2 character) bullet code for a department that is not already
 * taken: first letter, then initials, then first two letters, then the first
 * letter plus any later letter, then a number.
 */
export function bulletCode(name, used = new Set()) {
  const w = words(name);
  const candidates = [];
  if (w.length) {
    candidates.push(w[0][0]);
    if (w.length > 1) candidates.push(w[0][0] + w[1][0]);
    if (w[0].length > 1) candidates.push(w[0].slice(0, 2));
    for (const ch of w.join('').slice(1)) candidates.push(w[0][0] + ch);
  }
  for (const c of candidates) if (!used.has(c)) return c;
  for (let n = 1; ; n++) if (!used.has(String(n))) return String(n);
}

/**
 * Assign every department in the tree a line: colour slot, bullet code and
 * per-line span statistics. Busiest departments get the first colours.
 * Returns an array sorted by headcount (largest first) with "No department"
 * (if any) last, plus a Map from department key to line.
 */
export function assignLines(tree) {
  const byKey = new Map();
  if (!tree) return { lines: [], byKey };
  for (const n of walk(tree)) {
    if (n.virtual) continue;
    const key = deptKey(n.department);
    if (!byKey.has(key)) {
      byKey.set(key, { key, name: key || NO_DEPT_NAME, headcount: 0, managers: 0, spanSum: 0, wide: 0, narrow: 0 });
    }
    const line = byKey.get(key);
    line.headcount++;
    if (n.directCount > 0) {
      line.managers++;
      line.spanSum += n.countedSpan;
      if (n.status === 'wide') line.wide++;
      if (n.status === 'narrow') line.narrow++;
    }
  }
  const lines = [...byKey.values()].sort((a, b) => {
    if (!a.key !== !b.key) return a.key ? -1 : 1; // "No department" goes last
    return b.headcount - a.headcount || a.name.localeCompare(b.name);
  });
  const used = new Set();
  let slot = 0;
  for (const line of lines) {
    if (line.key === NO_DEPT_KEY) {
      line.code = '–';
      line.slot = 'none';
    } else {
      line.code = bulletCode(line.name, used);
      used.add(line.code);
      line.slot = slot % LINE_SLOTS;
      slot++;
    }
    line.avgSpan = line.managers ? line.spanSum / line.managers : 0;
  }
  return { lines, byKey };
}

/** Look up the line for a person (falls back to the "No department" style). */
export function lineFor(byKey, department) {
  return byKey.get(deptKey(department)) || { key: NO_DEPT_KEY, name: NO_DEPT_NAME, code: '–', slot: 'none' };
}

/**
 * Horizontal lane offsets for the lines leaving one station. Children are
 * grouped by department and the groups are ordered by their average x, so
 * lines leave the station side by side without crossing.
 * @param {{key: string, x: number}[]} kids
 * @param {number} gap distance between parallel lines
 * @returns {Map<string, number>} department key -> x offset from the station centre
 */
export function laneOffsets(kids, gap) {
  const groups = new Map();
  for (const k of kids) {
    if (!groups.has(k.key)) groups.set(k.key, { key: k.key, sum: 0, n: 0, first: groups.size });
    const g = groups.get(k.key);
    g.sum += k.x;
    g.n++;
  }
  const ordered = [...groups.values()].sort((a, b) => a.sum / a.n - b.sum / b.n || a.first - b.first);
  const out = new Map();
  ordered.forEach((g, i) => out.set(g.key, (i - (ordered.length - 1) / 2) * gap));
  return out;
}

const r1 = (v) => Math.round(v * 10) / 10;

/**
 * SVG path for one reporting link drawn as a transit line: straight down from
 * (sx, sy), a 45-degree turn onto a horizontal run at `yh`, then a 45-degree
 * turn straight down into the station at (tx, ty).
 * @param {number} chamfer the length of each 45-degree segment (shrinks to fit)
 */
export function transitPath(sx, sy, tx, ty, yh, chamfer = 14) {
  const dx = tx - sx;
  if (Math.abs(dx) < 0.5) return `M${r1(sx)},${r1(sy)}V${r1(ty)}`;
  const s = Math.sign(dx);
  const d = Math.max(0, Math.min(chamfer, Math.abs(dx) / 2, yh - sy, ty - yh));
  return `M${r1(sx)},${r1(sy)}V${r1(yh - d)}L${r1(sx + s * d)},${r1(yh)}H${r1(tx - s * d)}L${r1(tx)},${r1(yh + d)}V${r1(ty)}`;
}

/**
 * The y of the horizontal run for a lane. Lanes further out in the direction
 * of travel turn first (higher up), so parallel lines never cross each other
 * at the turn.
 */
export function runY(midY, offset, direction) {
  return midY - Math.sign(direction) * offset;
}

/** Geometry of the transit map, in SVG user units. */
export const GEO = Object.freeze({
  NODE_W: 206, // label block of a station (manager)
  NODE_H: 62,
  LEAF_W: 196, // width of a column of stops (individual contributors)
  STOP_H: 42, // vertical distance between two stops
  GAP: 26, // horizontal gap between neighbouring branches
  V_GAP: 46, // vertical gap between a station's label and the next row
  LANE: 7, // distance between parallel lines leaving one station
  R: 9, // station radius
  CHAMFER: 12,
  STUB: 30 // dashed "line continues" stub under a collapsed station
});

const keyOf = (n) => deptKey(n.department);

/** Most common department key among nodes (first one wins ties). */
function majorityKey(nodes) {
  const counts = new Map();
  let best = null;
  for (const n of nodes) {
    const k = keyOf(n);
    counts.set(k, (counts.get(k) || 0) + 1);
    if (best === null || counts.get(k) > counts.get(best)) best = k;
  }
  return best;
}

/**
 * Lay the visible part of the org out as a transit map.
 *
 * A manager is a station. Its individual contributors hang below it as stops
 * on one straight line; its sub-managers branch off to the right, each on the
 * line of its department, and each starts its own part of the map. Collapsed
 * managers show a dashed stub instead of their branch.
 *
 * @param {object} tree   nested tree from buildTree()
 * @param {Set<string>} collapsed ids of collapsed managers
 * @param {Map} byKey     department key -> line, from assignLines()
 * @returns {{ stations, stops, links, bounds }}
 *   stations: { node, x, y, halfW, labelX, collapsed }   (x, y = station centre)
 *   stops:    { node, x, y, line }                       (x, y = stop on the line)
 *   links:    { id, d, key, slot, dashed? }
 */
export function layoutTransit(tree, collapsed, byKey, g = GEO) {
  const stations = [];
  const stops = [];
  const links = [];
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const grow = (x1, y1, x2, y2) => {
    bounds.minX = Math.min(bounds.minX, x1);
    bounds.minY = Math.min(bounds.minY, y1);
    bounds.maxX = Math.max(bounds.maxX, x2);
    bounds.maxY = Math.max(bounds.maxY, y2);
  };
  const slotOf = (k) => (byKey.get(k) || { slot: 'none' }).slot;
  const isOpen = (n) => n.children.length > 0 && !collapsed.has(n.id);
  const split = (n) => {
    const leaves = [];
    const branches = [];
    for (const c of n.children) (c.children.length ? branches : leaves).push(c);
    return { leaves, branches };
  };

  const widths = new Map();
  const width = (n) => {
    if (widths.has(n.id)) return widths.get(n.id);
    let w = g.NODE_W;
    if (isOpen(n)) {
      const { leaves, branches } = split(n);
      let inner = leaves.length ? g.LEAF_W : 0;
      for (const b of branches) inner += (inner ? g.GAP : 0) + width(b);
      w = Math.max(w, inner);
    }
    widths.set(n.id, w);
    return w;
  };

  // Iterative placement (deep chains of thousands of people must not overflow the stack).
  const queue = [{ n: tree, x: 0, y: 0 }];
  while (queue.length) {
    const { n, x, y } = queue.pop();
    const cy = y + g.R + 3;
    const open = isOpen(n);
    const { leaves, branches } = open ? split(n) : { leaves: [], branches: [] };
    const rowY = y + g.NODE_H + g.V_GAP;
    const midY = y + g.NODE_H + g.V_GAP / 2;

    let bx = x + (leaves.length ? g.LEAF_W + g.GAP : 0);
    const branchX = branches.map((b) => {
      const at = bx;
      bx += width(b) + g.GAP;
      return at;
    });
    const leafKey = leaves.length ? majorityKey(leaves) : null;
    const lanes = laneOffsets(
      [...(leaves.length ? [{ key: leafKey, x }] : []), ...branches.map((b, i) => ({ key: keyOf(b), x: branchX[i] }))],
      g.LANE
    );
    const halfW = g.R + (Math.max(1, lanes.size) - 1) * (g.LANE / 2);
    const station = { node: n, x, y: cy, halfW, labelX: x + halfW + 10, collapsed: n.children.length > 0 && !open };
    stations.push(station);
    grow(x - halfW - 6, cy - g.R - 6, station.labelX + g.NODE_W - 24, y + g.NODE_H);

    if (station.collapsed) {
      links.push({ id: `${n.id}>stub`, d: `M${x},${cy}V${cy + g.R + g.STUB}`, key: majorityKey(n.children), slot: slotOf(majorityKey(n.children)), dashed: true });
      grow(x - 20, cy, x + 40, cy + g.R + g.STUB + 14);
    }

    if (leaves.length) {
      const lx = x + lanes.get(leafKey);
      let prevY = cy;
      leaves.forEach((leaf, i) => {
        const sy = rowY + g.R + 3 + i * g.STOP_H;
        const k = keyOf(leaf);
        links.push({ id: `${n.id}>${leaf.id}`, d: `M${r1(lx)},${r1(prevY)}V${r1(sy)}`, key: k, slot: slotOf(k) });
        stops.push({ node: leaf, x: lx, y: sy, line: lineFor(byKey, leaf.department) });
        grow(lx - 8, sy - 14, lx + g.LEAF_W, sy + 26);
        prevY = sy;
      });
    }

    branches.forEach((b, i) => {
      const k = keyOf(b);
      const o = lanes.get(k);
      const sx = x + o;
      const tx = branchX[i];
      const ty = rowY + g.R + 3;
      links.push({ id: `${n.id}>${b.id}`, d: transitPath(sx, cy, tx, ty, runY(midY, o, tx - sx), g.CHAMFER), key: k, slot: slotOf(k) });
      queue.push({ n: b, x: tx, y: rowY });
    });
  }
  if (!stations.length) Object.assign(bounds, { minX: 0, minY: 0, maxX: 0, maxY: 0 });
  return { stations, stops, links, bounds };
}

/**
 * The reporting chain from the top of the org down to one person, as a list
 * of { node, line } "stations" for the route strip. Empty when not found.
 */
export function routeTo(tree, id, byKey) {
  const ids = pathTo(tree, id);
  const out = [];
  let n = tree;
  for (let i = 0; i < ids.length; i++) {
    if (i > 0) n = n.children.find((c) => c.id === ids[i]);
    if (!n.virtual) out.push({ node: n, line: lineFor(byKey, n.department) });
  }
  return out;
}
