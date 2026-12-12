import React from 'react';
import Histogram from './Histogram.jsx';
import Icon from './Icon.jsx';
import { flaggedToDelimited } from '../lib/csv.js';
import { downloadText } from '../lib/download.js';
import { lineFor } from '../lib/lines.js';

const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Span-rule thresholds and contractor toggle. */
export function SettingsPanel({ settings, onChange, saveLocally, onToggleSave }) {
  const setNum = (key) => (e) => {
    const v = parseInt(e.target.value, 10);
    if (Number.isFinite(v) && v >= 0) onChange({ ...settings, [key]: v });
  };
  const invalid = settings.narrowBelow > settings.wideAbove + 1;
  return (
    <section className="panel" aria-labelledby="settings-h">
      <h2 id="settings-h">Span rules</h2>
      <div className="settings-grid">
        <label htmlFor="narrow">Too narrow: fewer than</label>
        <input id="narrow" type="number" inputMode="numeric" min="0" max="1000" value={settings.narrowBelow} onChange={setNum('narrowBelow')} />
        <label htmlFor="wide">Too wide: more than</label>
        <input id="wide" type="number" inputMode="numeric" min="0" max="1000" value={settings.wideAbove} onChange={setNum('wideAbove')} />
      </div>
      <p className="muted small" style={{ margin: '0.45rem 0 0' }}>Counted in direct reports. A manager with {settings.narrowBelow}–{settings.wideAbove} is healthy.</p>
      {invalid && (
        <p className="alert warn small" role="status" style={{ marginTop: '0.6rem' }}>
          <Icon name="alert" />
          <span>The narrow limit is above the wide limit, so no span can be healthy. Lower “too narrow” or raise “too wide”.</span>
        </p>
      )}
      <div className="switch" style={{ marginTop: '0.4rem' }}>
        <input id="contractors" type="checkbox" checked={settings.countContractors} onChange={(e) => onChange({ ...settings, countContractors: e.target.checked })} />
        <label htmlFor="contractors">Count contractors in spans</label>
      </div>
      <div className="switch">
        <input id="save-local" type="checkbox" checked={saveLocally} onChange={(e) => onToggleSave(e.target.checked)} aria-describedby="save-local-desc" />
        <label htmlFor="save-local">Save session locally</label>
      </div>
      <p id="save-local-desc" className="muted small setting-note">
        Off by default. When on, the roster is kept in this browser's IndexedDB (never sent anywhere) so it survives a reload.
      </p>
    </section>
  );
}

/**
 * The line key: one entry per department with its bullet, colour and span
 * health. Selecting a line highlights its stations on the map and the list.
 */
export function LineKeyPanel({ lines, active, onSelect }) {
  if (!lines.length) return null;
  const multi = lines.length > 1;
  return (
    <section className="panel" aria-labelledby="lines-h">
      <h2 id="lines-h">
        Lines
        {active != null && (
          <button type="button" className="btn-quiet small" onClick={() => onSelect(null)} style={{ minHeight: 36, padding: '0.2rem 0.6rem' }}>
            Show all
          </button>
        )}
      </h2>
      <p className="muted small">Each department runs on its own line. {multi ? 'Select one to pick it out on the map.' : ''}</p>
      <ul className={`line-key${active != null ? ' dimmed' : ''}`}>
        {lines.map((l) => (
          <li key={l.key || '__none'}>
            <button
              type="button"
              aria-pressed={active === l.key}
              onClick={() => onSelect(active === l.key ? null : l.key)}
              disabled={!multi}
              aria-label={`${l.name} line: ${l.headcount} people, ${l.managers} managers${l.managers ? `, average span ${fmt(l.avgSpan)}` : ''}${l.wide ? `, ${l.wide} too wide` : ''}${l.narrow ? `, ${l.narrow} too narrow` : ''}`}
            >
              <span className={`line-bullet s-${l.slot}`} aria-hidden="true">{l.code}</span>
              <span className={`swatch s-${l.slot}`} aria-hidden="true" />
              <span className="name">
                {l.name}
                <small>
                  {l.headcount} {l.headcount === 1 ? 'person' : 'people'}
                  {l.managers ? ` · avg span ${fmt(l.avgSpan)}` : ''}
                </small>
              </span>
              <span className="alerts" aria-hidden="true">
                {l.wide > 0 && <span className="badge wide">{l.wide} wide</span>}
                {l.narrow > 0 && <span className="badge narrow">{l.narrow} narrow</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Headcount stats, histogram, and flagged managers sorted by severity. */
export function AnalyticsPanel({ analytics, settings, onJump, notify, byKey }) {
  const { flagged } = analytics;
  const exportFlagged = (delimiter, ext) => {
    downloadText(flaggedToDelimited(flagged, delimiter), `spanscope-flagged-managers.${ext}`, ext === 'csv' ? 'text/csv' : 'text/tab-separated-values');
    notify(`Downloaded spanscope-flagged-managers.${ext}.`);
  };
  const copyTsv = async () => {
    try {
      await navigator.clipboard.writeText(flaggedToDelimited(flagged, '\t'));
      notify('Copied the flagged managers. Paste into Excel or Sheets.');
    } catch {
      notify('Clipboard unavailable. Use “Download TSV” instead.');
    }
  };

  return (
    <section className="panel" aria-labelledby="analytics-h">
      <h2 id="analytics-h">Analytics</h2>
      <dl className="stats">
        <div className="stat"><dt>Headcount</dt><dd>{analytics.headcount}</dd></div>
        <div className="stat"><dt>Managers</dt><dd>{analytics.managers}</dd></div>
        <div className="stat"><dt>Layers</dt><dd>{analytics.layers}</dd></div>
        <div className="stat"><dt>Avg span</dt><dd>{fmt(analytics.avgSpan)}</dd></div>
        <div className="stat"><dt>Median span</dt><dd>{fmt(analytics.medianSpan)}</dd></div>
        <div className="stat"><dt>Contractors</dt><dd>{analytics.contractors}</dd></div>
      </dl>
      <h3>Span distribution</h3>
      <Histogram bins={analytics.histogram} settings={settings} />
      <div className="hist-key" aria-label="Colour key">
        <span><i className="healthy" aria-hidden="true" />Healthy ({analytics.counts.healthy})</span>
        <span><i className="narrow" aria-hidden="true" />Narrow, under {settings.narrowBelow} ({analytics.counts.narrow})</span>
        <span><i className="wide" aria-hidden="true" />Wide, over {settings.wideAbove} ({analytics.counts.wide})</span>
      </div>

      <h3>Flagged managers ({flagged.length})</h3>
      {flagged.length === 0 ? (
        <p className="ok-line"><Icon name="check" />Every manager is within the healthy range.</p>
      ) : (
        <>
          <p className="muted small">Worst first. Select one to find them on the map.</p>
          <ul className="flag-list">
            {flagged.map((m) => {
              const line = lineFor(byKey, m.department);
              return (
                <li key={m.id}>
                  <button type="button" onClick={() => onJump(m.id)} aria-label={`${m.name}, ${m.title}, ${m.countedSpan} counted reports, too ${m.status}. Show on the map.`}>
                    <span className={`line-bullet sm s-${line.slot}`} aria-hidden="true">{line.code}</span>
                    <span className="who" style={{ flex: 1 }}>
                      <strong>{m.name}</strong>
                      <span>{m.title || m.id}</span>
                    </span>
                    <span className={`badge ${m.status}`}>
                      {m.countedSpan} · {m.status}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="row">
            <button type="button" onClick={() => exportFlagged(',', 'csv')}><Icon name="download" />CSV</button>
            <button type="button" onClick={() => exportFlagged('\t', 'tsv')}><Icon name="download" />TSV</button>
            <button type="button" onClick={copyTsv}><Icon name="copy" />Copy for Excel</button>
          </div>
        </>
      )}
    </section>
  );
}

const ISSUE_LABEL = {
  missing_id: 'Missing ID',
  duplicate_id: 'Duplicate ID',
  missing_manager: 'Missing manager',
  multiple_roots: 'Several people at the top',
  cycle: 'Circular reporting chain',
  empty: 'No data'
};

/** "Data issues" panel: validation problems found while building the tree. */
export function IssuesPanel({ issues, onJump }) {
  return (
    <section className="panel" aria-labelledby="issues-h">
      <h2 id="issues-h">
        Data issues <span className={`count ${issues.length ? 'bad' : 'ok'}`}>{issues.length}</span>
      </h2>
      {issues.length === 0 ? (
        <p className="ok-line"><Icon name="check" />No data issues found.</p>
      ) : (
        <>
          <p className="muted small">Spanscope repaired these so the map still draws. Fix them in your file for exact numbers.</p>
          <ul className="issues">
            {issues.map((iss, i) => (
              <li key={i} className={`issue ${iss.severity}`}>
                <span className="kind"><Icon name="alert" />{ISSUE_LABEL[iss.type] || iss.type}</span>
                {iss.message}
                {iss.ids.length === 1 && iss.type !== 'duplicate_id' && (
                  <div>
                    <button type="button" onClick={() => onJump(iss.ids[0])}>Show on the map</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
