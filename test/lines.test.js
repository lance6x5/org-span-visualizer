import { describe, it, expect } from 'vitest';
import { analyzeRoster, DEFAULT_SETTINGS } from '../src/lib/org.js';
import { parseCsvText, guessMapping } from '../src/lib/csv.js';
import { SAMPLE_CSV } from '../src/lib/sample.js';
import { bulletCode, assignLines, lineFor, laneOffsets, transitPath, runY, layoutTransit, routeTo, GEO, LINE_SLOTS } from '../src/lib/lines.js';

const sample = () => {
  const { headers, rows } = parseCsvText(SAMPLE_CSV);
  return analyzeRoster(rows, guessMapping(headers), DEFAULT_SETTINGS).tree;
};

describe('department lines', () => {
  it('gives each department a unique short bullet code', () => {
    const used = new Set();
    const codes = ['Engineering', 'Executive', 'Finance', 'Facilities', 'Field Ops'].map((n) => {
      const c = bulletCode(n, used);
      used.add(c);
      return c;
    });
    expect(codes).toEqual(['E', 'EX', 'F', 'FA', 'FO']);
    expect(new Set(codes).size).toBe(codes.length);
    expect(bulletCode('', new Set())).toBe('1');
  });

  it('orders lines by headcount and computes per-line span stats', () => {
    const { lines, byKey } = assignLines(sample());
    expect(lines.map((l) => l.name)).toEqual(['Engineering', 'Sales', 'Finance', 'Operations', 'Executive']);
    const eng = byKey.get('Engineering');
    expect(eng).toMatchObject({ code: 'E', slot: 0, headcount: 13, managers: 1, wide: 1, narrow: 0 });
    expect(eng.avgSpan).toBe(12);
    expect(byKey.get('Executive').code).toBe('EX');
    expect(lines.every((l) => l.slot === 'none' || (l.slot >= 0 && l.slot < LINE_SLOTS))).toBe(true);
  });

  it('puts people without a department on a neutral line, last', () => {
    const MAP = { employee_id: 'id', name: 'name', title: 'title', manager_id: 'mgr', department: 'dept' };
    const rows = [
      { id: '1', name: 'A', title: 'T', mgr: '', dept: '' },
      { id: '2', name: 'B', title: 'T', mgr: '1', dept: 'Sales' }
    ];
    const { lines, byKey } = assignLines(analyzeRoster(rows, MAP).tree);
    expect(lines.map((l) => l.name)).toEqual(['Sales', 'No department']);
    expect(lineFor(byKey, '  ').slot).toBe('none');
    expect(lineFor(byKey, 'Unknown').code).toBe('–');
  });
});

describe('transit routing', () => {
  it('orders lanes by where their lines go', () => {
    const lanes = laneOffsets([{ key: 'b', x: 300 }, { key: 'a', x: 0 }, { key: 'b', x: 500 }, { key: 'c', x: 200 }], 8);
    expect([...lanes.entries()]).toEqual([['a', -8], ['c', 0], ['b', 8]]);
  });

  it('draws straight runs and 45-degree turns only', () => {
    expect(transitPath(10, 0, 10, 100, 50)).toBe('M10,0V100');
    const d = transitPath(0, 0, 200, 100, 50, 12);
    expect(d).toBe('M0,0V38L12,50H188L200,62V100');
    // every diagonal segment moves as far across as it moves down
    const pts = [...d.matchAll(/L(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]);
    expect(pts).toEqual([[12, 50], [200, 62]]);
    // a short hop shrinks the chamfer instead of overshooting
    expect(transitPath(0, 0, 6, 100, 50, 12)).toBe('M0,0V47L3,50H3L6,53V100');
  });

  it('turns outer lanes first so parallel lines never cross', () => {
    expect(runY(100, 7, 1)).toBe(93);
    expect(runY(100, -7, 1)).toBe(107);
    expect(runY(100, 7, -1)).toBe(107);
  });
});

describe('transit layout', () => {
  it('places every visible person exactly once', () => {
    const tree = sample();
    const { byKey } = assignLines(tree);
    const { stations, stops, links } = layoutTransit(tree, new Set(), byKey);
    expect(stations.length + stops.length).toBe(40);
    expect(stations.length).toBe(7); // the seven managers
    expect(links.length).toBe(39); // one link into everyone but the CEO
    const ids = [...stations, ...stops].map((s) => s.node.id);
    expect(new Set(ids).size).toBe(40);
  });

  it('stacks individual contributors as stops below their manager', () => {
    const tree = sample();
    const { byKey } = assignLines(tree);
    const { stations, stops } = layoutTransit(tree, new Set(), byKey);
    const cto = stations.find((s) => s.node.id === 'E002');
    const engStops = stops.filter((s) => s.node.managerId === 'E002');
    expect(engStops).toHaveLength(12);
    expect(new Set(engStops.map((s) => s.x)).size).toBe(1);
    expect(engStops[0].x).toBe(cto.x);
    const ys = engStops.map((s) => s.y);
    expect(ys.every((y, i) => i === 0 || y - ys[i - 1] === GEO.STOP_H)).toBe(true);
    expect(ys[0]).toBeGreaterThan(cto.y);
  });

  it('keeps the map compact enough to read', () => {
    const tree = sample();
    const { byKey } = assignLines(tree);
    const { bounds } = layoutTransit(tree, new Set(), byKey);
    expect(bounds.maxX - bounds.minX).toBeLessThan(1400);
    expect(bounds.maxY - bounds.minY).toBeLessThan(900);
  });

  it('shows a collapsed manager as a station with a dashed stub', () => {
    const tree = sample();
    const { byKey } = assignLines(tree);
    const { stations, stops, links } = layoutTransit(tree, new Set(['E002']), byKey);
    expect(stations.find((s) => s.node.id === 'E002').collapsed).toBe(true);
    expect(stops.some((s) => s.node.managerId === 'E002')).toBe(false);
    expect(links.find((l) => l.id === 'E002>stub').dashed).toBe(true);
  });

  it('draws one lane per department leaving a station', () => {
    const tree = sample();
    const { byKey } = assignLines(tree);
    const { stations } = layoutTransit(tree, new Set(), byKey);
    const ceo = stations.find((s) => s.node.id === 'E001');
    expect(ceo.halfW).toBe(GEO.R + 3 * (GEO.LANE / 2)); // four departments below the CEO
  });

  it('handles a very deep chain without overflowing the stack', () => {
    const MAP = { employee_id: 'id', name: 'name', title: 'title', manager_id: 'mgr' };
    const rows = [{ id: '0', name: 'n', title: 't', mgr: '' }, ...Array.from({ length: 1500 }, (_, i) => ({ id: String(i + 1), name: 'n', title: 't', mgr: String(i) }))];
    const tree = analyzeRoster(rows, MAP).tree;
    const { byKey } = assignLines(tree);
    const { stations, stops } = layoutTransit(tree, new Set(), byKey);
    expect(stations.length + stops.length).toBe(1501);
  });
});

describe('route to a person', () => {
  it('lists the chain of stations from the top with each hop’s line', () => {
    const tree = sample();
    const { byKey } = assignLines(tree);
    const route = routeTo(tree, 'E020', byKey);
    expect(route.map((r) => r.node.id)).toEqual(['E001', 'E003', 'E018', 'E020']);
    expect(route[1].line.name).toBe('Finance');
    expect(routeTo(tree, 'nobody', byKey)).toEqual([]);
  });
});
