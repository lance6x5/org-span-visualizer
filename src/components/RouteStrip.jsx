import React from 'react';
import Icon from './Icon.jsx';

/**
 * "Route" strip: the reporting chain from the top of the org to the person in
 * focus, drawn as stations joined by each hop's department line. Any station
 * can be selected to jump to it.
 */
export default function RouteStrip({ stops, onJump, onClear }) {
  return (
    <nav className="route-strip" aria-label="Reporting route">
      <span className="label">Route</span>
      <ol>
        {stops.map(({ node, line }, i) => (
          <li key={node.id}>
            {i > 0 && <span className={`hop s-${line.slot}`} aria-hidden="true" title={`${line.name} line`} />}
            <button type="button" onClick={() => onJump(node.id)} aria-current={i === stops.length - 1 ? 'location' : undefined} title={node.title || undefined}>
              <span className="ring" aria-hidden="true" />
              {node.name}
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn-quiet icon-btn" onClick={onClear} aria-label="Clear the highlighted person">
        <Icon name="close" />
      </button>
    </nav>
  );
}
