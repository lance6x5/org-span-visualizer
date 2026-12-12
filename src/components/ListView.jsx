import React, { useEffect, useMemo, useRef } from 'react';
import Icon from './Icon.jsx';
import { lineFor } from '../lib/lines.js';

/** Flatten the visible (non-collapsed) part of the tree into indented rows. */
function flatten(tree, collapsed) {
  const out = [];
  const stack = [{ n: tree, level: 0 }];
  while (stack.length) {
    const { n, level } = stack.pop();
    out.push({ n, level });
    if (!collapsed.has(n.id)) for (let i = n.children.length - 1; i >= 0; i--) stack.push({ n: n.children[i], level: level + 1 });
  }
  return out;
}

const STATUS_TEXT = { healthy: 'healthy', narrow: 'narrow', wide: 'wide' };

/** Compact, indented list alternative to the map. Shares collapse state and line highlight with it. */
export default function ListView({ tree, collapsed, onToggle, focus, byKey, activeLine }) {
  const rows = useMemo(() => flatten(tree, collapsed), [tree, collapsed]);
  const listRef = useRef(null);

  useEffect(() => {
    if (!focus || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-id="${CSS.escape(focus.id)}"]`);
    if (el) {
      el.scrollIntoView({ block: 'center' });
      const btn = el.querySelector('button');
      (btn || el).focus({ preventScroll: true });
    }
  }, [focus]);

  return (
    <ul className="org-list" ref={listRef} aria-label="Org list">
      {rows.map(({ n, level }) => {
        const hasKids = n.children.length > 0;
        const isCollapsed = collapsed.has(n.id);
        const line = lineFor(byKey, n.department);
        const dim = activeLine != null && !n.virtual && line.key !== activeLine;
        const cls = [focus && focus.id === n.id ? 'highlight' : '', dim ? 'dim' : ''].filter(Boolean).join(' ');
        return (
          <li key={n.id} data-id={n.id} className={cls || undefined} style={{ paddingLeft: `${0.2 + level * 1.4}rem` }} tabIndex={hasKids ? undefined : -1}>
            {hasKids ? (
              <button type="button" className="toggle" aria-expanded={!isCollapsed} aria-label={`${isCollapsed ? 'Show' : 'Hide'} ${n.name}'s reports`} onClick={() => onToggle(n.id)}>
                <span className="knob"><Icon name="chevron" /></span>
              </button>
            ) : (
              <span className="spacer" aria-hidden="true"><i /></span>
            )}
            {!n.virtual && <span className={`line-bullet sm s-${line.slot}`} title={`${line.name} line`}>{line.code}<span className="sr-only"> {line.name} line</span></span>}
            <span className="name">{n.name}</span>
            <span className="title">{n.title}</span>
            {STATUS_TEXT[n.status] && <span className={`badge ${n.status}`}>{STATUS_TEXT[n.status]}</span>}
            {n.contractor && <span className="badge ctr">contractor</span>}
            {hasKids && (
              <span className="counts">
                {n.directCount} direct{n.countedSpan !== n.directCount ? ` (${n.countedSpan} counted)` : ''} · {n.totalOrg} in org
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
