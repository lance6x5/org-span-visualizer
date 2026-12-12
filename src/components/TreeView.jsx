import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, zoomTransform } from 'd3-zoom';
import { layoutTransit, lineFor, GEO } from '../lib/lines.js';

const trunc = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s || '');
const MIN_READABLE = 0.62; // below this zoom, labels are too small to read; fit pins the top-left instead

/** Meta line shown under each station: direct reports and total org size. */
export function metaLine(d) {
  if (d.virtual) return `${d.directCount} top-level · ${d.totalOrg} people`;
  if (d.directCount === 0) return d.contractor ? 'Contractor · no reports' : 'No direct reports';
  const counted = d.countedSpan !== d.directCount ? ` (${d.countedSpan} counted)` : '';
  return `${d.directCount} direct${counted} · ${d.totalOrg} in org`;
}

function ariaLabel(d, isCollapsed, line) {
  const status = { healthy: 'healthy span', narrow: 'span too narrow', wide: 'span too wide', ic: 'individual contributor', virtual: '' }[d.status];
  const parts = [d.name, d.title, d.virtual ? '' : `${line.name} line`, metaLine(d), status];
  if (d.directCount) parts.push(isCollapsed ? 'collapsed, press Enter to expand' : 'expanded, press Enter to collapse');
  return parts.filter(Boolean).join(', ');
}

function tooltip(d) {
  return `${d.name}${d.title ? ` — ${d.title}` : ''}\n${metaLine(d)}${d.department ? `\n${d.department}` : ''}${d.location ? ` · ${d.location}` : ''}`;
}

const CHIP = { wide: { text: 'WIDE', w: 38 }, narrow: { text: 'NARROW', w: 54 } };

/**
 * The org drawn as a transit map: managers are interchange stations, individual
 * contributors are stops, every department runs on its own coloured line.
 * Layout comes from layoutTransit(); React renders SVG; d3-zoom drives the transform.
 * `apiRef` exposes { zoomBy, fit, centerOn } to the toolbar and keyboard shortcuts.
 */
export default function TreeView({ tree, collapsed, onToggle, focus, dataKey, svgRef, apiRef, byKey, activeLine }) {
  const gRef = useRef(null);
  const zoomRef = useRef(null);
  const lastNonce = useRef(null);

  const map = useMemo(() => layoutTransit(tree, collapsed, byKey), [tree, collapsed, byKey]);
  const { stations, stops, links, bounds } = map;

  useLayoutEffect(() => {
    const svg = select(svgRef.current);
    const z = zoom()
      .scaleExtent([0.15, 2.5])
      .on('zoom', (e) => {
        if (gRef.current) gRef.current.setAttribute('transform', e.transform.toString());
      });
    svg.call(z).on('dblclick.zoom', null);
    zoomRef.current = z;
    return () => svg.on('.zoom', null);
  }, [svgRef]);

  const findPoint = (id) => stations.find((s) => s.node.id === id) || stops.find((s) => s.node.id === id);

  const api = {
    zoomBy(factor) {
      select(svgRef.current).call(zoomRef.current.scaleBy, factor);
    },
    fit() {
      const svgEl = svgRef.current;
      if (!svgEl || !zoomRef.current) return;
      const { width, height } = svgEl.getBoundingClientRect();
      if (!width || !height) return;
      const pad = 32;
      const bw = bounds.maxX - bounds.minX;
      const bh = bounds.maxY - bounds.minY;
      const raw = Math.min((width - pad * 2) / Math.max(bw, 1), (height - pad * 2) / Math.max(bh, 1));
      const k = Math.min(1.1, Math.max(MIN_READABLE, raw));
      let tx;
      let ty;
      if (raw >= MIN_READABLE) {
        tx = width / 2 - (k * (bounds.minX + bounds.maxX)) / 2;
        ty = height / 2 - (k * (bounds.minY + bounds.maxY)) / 2;
      } else {
        // Too big to fit legibly: start at the top of the map, readable, and let people pan.
        tx = pad - k * bounds.minX;
        ty = pad - k * bounds.minY;
      }
      select(svgEl).call(zoomRef.current.transform, zoomIdentity.translate(tx, ty).scale(k));
    },
    centerOn(id) {
      const svgEl = svgRef.current;
      const p = findPoint(id);
      if (!svgEl || !zoomRef.current || !p) return;
      const { width, height } = svgEl.getBoundingClientRect();
      const k = Math.max(zoomTransform(svgEl).k, 0.9);
      const t = zoomIdentity.translate(width / 2 - k * (p.x + 90), height / 3 - k * p.y).scale(k);
      select(svgEl).call(zoomRef.current.transform, t);
      const el = svgEl.querySelector(`[data-id="${CSS.escape(id)}"]`);
      if (el) el.focus({ preventScroll: true });
    }
  };
  if (apiRef) apiRef.current = api;

  useLayoutEffect(() => {
    api.fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataKey]);

  useEffect(() => {
    if (focus && focus.nonce !== lastNonce.current) {
      lastNonce.current = focus.nonce;
      api.centerOn(focus.id);
    }
  });

  const onKey = (e, d) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (d.children.length) onToggle(d.id);
    }
  };

  const dimmed = (key) => activeLine != null && key !== activeLine;
  const keyOf = (d) => String(d.department || '').trim();

  return (
    <div className={`chart-wrap${activeLine != null ? ' filtering' : ''}`}>
      <svg ref={svgRef} className="transit-map" role="group" aria-label="Org map. Drag to pan, scroll or pinch to zoom. Tab to move between people; Enter expands or collapses a manager.">
        <g ref={gRef}>
          <g className="casings" aria-hidden="true">
            {links.map((l) => (
              <path key={l.id} className={`casing${l.dashed ? ' dashed' : ''}${dimmed(l.key) ? ' dim' : ''}`} d={l.d} />
            ))}
          </g>
          <g className="lines" aria-hidden="true">
            {links.map((l) => (
              <path key={l.id} className={`ln ln-${l.slot}${l.dashed ? ' dashed' : ''}${dimmed(l.key) ? ' dim' : ''}`} d={l.d} />
            ))}
          </g>
          {stops.map(({ node: d, x, y, line }) => {
            const hl = focus && focus.id === d.id ? ' highlight' : '';
            return (
              <g
                key={d.id}
                data-id={d.id}
                className={`stop${hl}${dimmed(keyOf(d)) ? ' dim' : ''}`}
                transform={`translate(${x},${y})`}
                tabIndex={0}
                role="img"
                aria-label={ariaLabel(d, false, line)}
              >
                <title>{tooltip(d)}</title>
                <rect className="hit" x="-10" y="-14" width={GEO.LEAF_W - 4} height="36" rx="6" />
                <rect className={`tick bf-${line.slot}`} x="1" y="-2.5" width="9" height="5" />
                <text className="stop-name" x="17" y="4.5">{trunc(d.name, 24)}</text>
                <text className="stop-title" x="17" y="19.5">{trunc(d.contractor ? `${d.title || 'No title'} · Contractor` : d.title, 30)}</text>
              </g>
            );
          })}
          {stations.map(({ node: d, x, y, halfW, labelX, collapsed: isCollapsed }) => {
            const line = lineFor(byKey, d.department);
            const hasKids = d.children.length > 0;
            const lx = labelX - x;
            const hl = focus && focus.id === d.id ? ' highlight' : '';
            const chip = CHIP[d.status];
            const R = GEO.R;
            return (
              <g
                key={d.id}
                data-id={d.id}
                className={`station ${d.status}${hl}${hasKids ? ' has-kids' : ''}${!d.virtual && dimmed(keyOf(d)) ? ' dim' : ''}`}
                transform={`translate(${x},${y})`}
                tabIndex={0}
                role={hasKids ? 'button' : 'img'}
                aria-label={ariaLabel(d, isCollapsed, line)}
                aria-expanded={hasKids ? !isCollapsed : undefined}
                onClick={() => hasKids && onToggle(d.id)}
                onKeyDown={(e) => onKey(e, d)}
              >
                <title>{tooltip(d)}</title>
                <rect className="hit" x={-halfW - 6} y={-R - 6} width={lx + halfW + GEO.NODE_W - 18} height={GEO.NODE_H - 4} rx="6" />
                {chip && <rect className={`halo ${d.status}`} x={-halfW - 5} y={-R - 5} width={halfW * 2 + 10} height={R * 2 + 10} rx={R + 5} />}
                <rect className={`interchange${d.virtual ? ' virtual' : ''}`} x={-halfW} y={-R} width={halfW * 2} height={R * 2} rx={R} />
                <text className="station-name" x={lx} y="5">{trunc(d.name, 22)}</text>
                {d.virtual ? (
                  <text className="station-title" x={lx} y="23">{trunc(d.title, 30)}</text>
                ) : (
                  <>
                    <circle className={`bullet bf-${line.slot}`} cx={lx + 7} cy="19" r="7" />
                    <text className={`bullet-code bt-${line.slot}`} x={lx + 7} y="22" textAnchor="middle">{line.code}</text>
                    <text className="station-title" x={lx + 19} y="23.5">{trunc(d.title, 27)}</text>
                  </>
                )}
                {chip && (
                  <>
                    <rect className={`chip ${d.status}`} x={lx} y="30" width={chip.w} height="15" rx="3" />
                    <text className={`chip-text ${d.status}`} x={lx + chip.w / 2} y="41" textAnchor="middle">{chip.text}</text>
                  </>
                )}
                <text className="station-meta" x={lx + (chip ? chip.w + 6 : 0)} y="41.5">{trunc(metaLine(d), chip ? 24 : 32)}</text>
                {isCollapsed && (
                  <g className="more" transform={`translate(0,${R + GEO.STUB + 4})`}>
                    <rect x="-17" y="-10" width="34" height="20" rx="10" />
                    <text y="4" textAnchor="middle">+{d.totalOrg}</text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>
      <div className="map-key" aria-hidden="true">
        <svg width="172" height="118" viewBox="0 0 172 118">
          <rect className="interchange" x="6" y="6" width="18" height="18" rx="9" />
          <text x="36" y="19.5">Manager</text>
          <rect className="ln-key" x="12.5" y="32" width="5" height="18" />
          <rect className="tick bf-key" x="16" y="38.5" width="9" height="5" />
          <text x="36" y="45.5">Individual contributor</text>
          <rect className="halo wide" x="3" y="58" width="24" height="24" rx="12" />
          <rect className="interchange" x="8" y="63" width="14" height="14" rx="7" />
          <text x="36" y="74.5">Span too wide</text>
          <rect className="halo narrow" x="3" y="88" width="24" height="24" rx="12" />
          <rect className="interchange" x="8" y="93" width="14" height="14" rx="7" />
          <text x="36" y="104.5">Span too narrow</text>
        </svg>
      </div>
    </div>
  );
}
