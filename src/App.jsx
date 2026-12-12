import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import UploadView from './components/UploadView.jsx';
import MappingView from './components/MappingView.jsx';
import TreeView from './components/TreeView.jsx';
import ListView from './components/ListView.jsx';
import SearchBox from './components/SearchBox.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import { SettingsPanel, AnalyticsPanel, IssuesPanel, LineKeyPanel } from './components/Panels.jsx';
import RouteStrip from './components/RouteStrip.jsx';
import Icon, { Mark } from './components/Icon.jsx';
import { analyzeRoster, walk, pathTo, DEFAULT_SETTINGS } from './lib/org.js';
import { assignLines, routeTo } from './lib/lines.js';
import { parseCsvText, guessMapping, missingRequired } from './lib/csv.js';
import { makeSession, parseSessionJson, sanitizeSettings } from './lib/session.js';
import { loadPrefs, savePrefs, saveSession, loadSession, clearSession, resetAllStorage } from './lib/storage.js';
import { downloadText, exportPng, exportSvg } from './lib/download.js';
import { useHashRoute, navigate } from './lib/useHashRoute.js';
import { APP_VERSION, REPO_URL } from './lib/feedback.js';
import FeedbackMenu from './components/FeedbackMenu.jsx';
import StudioCredit from './components/StudioCredit.jsx';

const AUTO_COLLAPSE_ABOVE = 150; // headcount above which deep levels start collapsed

/** Initial collapse state: show everything for small orgs, first 2 levels for big ones. */
function defaultCollapsed(tree) {
  const set = new Set();
  if (!tree) return set;
  const people = [...walk(tree)];
  if (people.length <= AUTO_COLLAPSE_ABOVE) return set;
  const minDepth = tree.virtual ? 1 : 0;
  for (const n of people) if (n.children.length && n.depth >= minDepth + 1) set.add(n.id);
  return set;
}

export default function App() {
  const route = useHashRoute();
  const [initialPrefs] = useState(loadPrefs);
  const [settings, setSettings] = useState(() => sanitizeSettings(initialPrefs.settings));
  const [saveLocally, setSaveLocally] = useState(!!initialPrefs.saveLocally);

  const [source, setSource] = useState(null); // { fileName, headers, rows, parseErrors }
  const [draftMapping, setDraftMapping] = useState(null);
  const [mapping, setMapping] = useState(null); // confirmed mapping
  const [dataKey, setDataKey] = useState(0);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [focus, setFocus] = useState(null); // { id, nonce }
  const [uploadError, setUploadError] = useState('');
  const [toast, setToast] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [activeLine, setActiveLine] = useState(null); // department key highlighted from the line key
  const svgRef = useRef(null);
  const treeApi = useRef(null);
  const jsonInput = useRef(null);
  const sessionMenu = useRef(null);

  const notify = useCallback((msg) => setToast(msg), []);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Derived: validated tree + analytics (recomputed when thresholds change)
  const analysis = useMemo(() => (source && mapping ? analyzeRoster(source.rows, mapping, settings) : null), [source, mapping, settings]);
  const tree = analysis && analysis.tree;
  const people = useMemo(() => (tree ? [...walk(tree)].filter((n) => !n.virtual) : []), [tree]);
  const { lines, byKey } = useMemo(() => assignLines(tree), [tree]);
  const routeStops = useMemo(() => (tree && focus ? routeTo(tree, focus.id, byKey) : []), [tree, focus, byKey]);

  // A highlighted line that no longer exists (new data) is dropped.
  useEffect(() => {
    if (activeLine != null && !byKey.has(activeLine)) setActiveLine(null);
  }, [byKey, activeLine]);

  // Persist non-sensitive preferences
  useEffect(() => savePrefs({ settings, saveLocally }), [settings, saveLocally]);

  /** Load a session object (from IndexedDB or imported JSON) into state. */
  const applySession = useCallback((s, { silent = false } = {}) => {
    setSource({ fileName: s.fileName, headers: s.headers, rows: s.rows, parseErrors: [] });
    setSettings(sanitizeSettings(s.settings));
    setUploadError('');
    if (missingRequired(s.mapping).length === 0) {
      const a = analyzeRoster(s.rows, s.mapping, sanitizeSettings(s.settings));
      setMapping(s.mapping);
      setDraftMapping(s.mapping);
      setCollapsed(defaultCollapsed(a.tree));
      setDataKey((k) => k + 1);
      setFocus(null);
      if (!silent || !['chart', 'list'].includes(window.location.hash.replace(/^#\/?/, ''))) navigate('chart');
    } else {
      setMapping(null);
      setDraftMapping({ ...guessMapping(s.headers), ...Object.fromEntries(Object.entries(s.mapping).filter(([, v]) => v)) });
      navigate('map');
    }
  }, []);

  // Restore an opted-in saved session on startup
  useEffect(() => {
    if (!initialPrefs.saveLocally) return;
    loadSession().then((s) => {
      if (s && Array.isArray(s.rows)) {
        applySession(s, { silent: true });
        notify('Restored your locally saved session.');
      }
    });
  }, [initialPrefs, applySession, notify]);

  // Keep the opt-in local copy up to date
  useEffect(() => {
    if (saveLocally && source && mapping) {
      saveSession(makeSession({ fileName: source.fileName, headers: source.headers, rows: source.rows, mapping, settings }));
    }
  }, [saveLocally, source, mapping, settings]);

  const toggleSave = (on) => {
    setSaveLocally(on);
    if (!on) {
      clearSession();
      notify('Local copy deleted. Data now lives only in this tab.');
    } else notify('Session will be saved in this browser only.');
  };

  // ---- Input handlers ----
  const handleCsvText = (text, fileName, readError) => {
    if (readError) return setUploadError(readError);
    const { headers, rows, errors } = parseCsvText(text);
    if (!headers.length || !rows.length) {
      setUploadError(`Could not find a header row and data rows in "${fileName}". ${errors[0] || ''}`);
      return;
    }
    setUploadError('');
    setSource({ fileName, headers, rows, parseErrors: errors });
    setDraftMapping(guessMapping(headers));
    setMapping(null);
    navigate('map');
  };

  const handleImportJson = (text) => {
    const { session, error } = parseSessionJson(text);
    if (error) {
      setUploadError(error);
      notify(error);
      return;
    }
    applySession(session);
    notify(`Imported session "${session.fileName}".`);
  };

  const confirmMapping = (m) => {
    const a = analyzeRoster(source.rows, m, settings);
    if (!a.tree) {
      setUploadError('No valid employee rows were found with that mapping. Check that the Employee ID column is mapped correctly.');
      navigate('');
      return;
    }
    setMapping(m);
    setDraftMapping(m);
    setCollapsed(defaultCollapsed(a.tree));
    setFocus(null);
    setDataKey((k) => k + 1);
    navigate('chart');
  };

  // ---- Tree interactions ----
  const toggleNode = useCallback((id) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  /** Expand ancestors of `id`, highlight it, and center the view on it. */
  const jumpTo = (id) => {
    if (!tree) return;
    const path = pathTo(tree, id);
    if (!path.length) return notify(`Could not find "${id}" in the chart.`);
    setCollapsed((prev) => {
      const next = new Set(prev);
      path.slice(0, -1).forEach((p) => next.delete(p));
      return next;
    });
    setFocus({ id, nonce: Date.now() });
    if (route !== 'chart' && route !== 'list') navigate('chart');
  };

  const expandAll = () => setCollapsed(new Set());
  const collapseAll = () => {
    const s = new Set();
    for (const n of walk(tree)) if (n.children.length && n !== tree) s.add(n.id);
    setCollapsed(s);
  };

  // ---- Data menu ----
  const exportJson = () => {
    if (!source || !mapping) return notify('Nothing to export yet.');
    const s = makeSession({ fileName: source.fileName, headers: source.headers, rows: source.rows, mapping, settings });
    downloadText(JSON.stringify(s, null, 2), 'spanscope-session.json', 'application/json');
    notify('Session saved as spanscope-session.json. Import it later to pick up where you left off.');
  };

  const doReset = async () => {
    setConfirmReset(false);
    await resetAllStorage();
    setSource(null);
    setMapping(null);
    setDraftMapping(null);
    setCollapsed(new Set());
    setFocus(null);
    setActiveLine(null);
    setSettings({ ...DEFAULT_SETTINGS });
    setSaveLocally(false);
    setUploadError('');
    navigate('');
    notify('All data has been cleared from this browser.');
  };

  const onExportImage = async (kind) => {
    if (!svgRef.current) return;
    try {
      if (kind === 'svg') exportSvg(svgRef.current);
      else await exportPng(svgRef.current);
      notify(`Downloaded the current map view as spanscope-org-chart.${kind}.`);
    } catch (err) {
      notify(`Export failed: ${err.message}`);
    }
  };

  // ---- Routing ----
  const hasChart = !!tree;
  let view = 'upload';
  if (route === 'map' && source && draftMapping) view = 'map';
  else if ((route === 'chart' || route === 'list') && hasChart) view = route;

  // Keyboard shortcuts on the map and list: "/" search, "f" fit, "+"/"-" zoom.
  useEffect(() => {
    if (view !== 'chart' && view !== 'list') return undefined;
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName))) return;
      if (document.querySelector('dialog[open]')) return;
      if (e.key === '/') {
        e.preventDefault();
        document.getElementById('search-input')?.focus();
      } else if (view === 'chart' && treeApi.current) {
        if (e.key === 'f' || e.key === 'F') treeApi.current.fit();
        else if (e.key === '+' || e.key === '=') treeApi.current.zoomBy(1.25);
        else if (e.key === '-' || e.key === '_') treeApi.current.zoomBy(0.8);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view]);

  const steps = [
    { r: '', label: 'Load roster', on: true, views: ['upload'] },
    { r: 'map', label: 'Match columns', on: !!source, views: ['map'] },
    { r: 'chart', label: 'Explore', on: hasChart, views: ['chart', 'list'] }
  ];
  const currentStep = steps.findIndex((s) => s.views.includes(view));

  const closeSessionMenu = () => {
    if (sessionMenu.current) sessionMenu.current.open = false;
  };

  return (
    <>
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('main').focus(); }}>
        Skip to content
      </a>
      <header className="app-header">
        <a className="brand" href="#/" aria-label="Spanscope, start page">
          <Mark />
          <span>
            <h1>Spanscope</h1>
            <p className="tagline">See every span of control at a glance</p>
          </span>
        </a>
        <nav className="steps" aria-label="Steps">
          <ol>
            {steps.map((s, i) => (
              <li key={s.r} className={i < currentStep ? 'done' : undefined}>
                <a href={`#/${s.r}`} aria-current={i === currentStep ? 'page' : undefined} aria-disabled={!s.on || undefined} tabIndex={s.on ? undefined : -1}>
                  <span className="dot" aria-hidden="true" />
                  {s.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="header-actions">
          <details className="menu" ref={sessionMenu}>
            <summary className="btn" aria-label="Session: export, import or reset">
              <Icon name="session" />
              <span>Session</span>
              <Icon name="chevron" className="chev" />
            </summary>
            <div className="menu-panel">
              <button type="button" onClick={() => { closeSessionMenu(); exportJson(); }} disabled={!hasChart}>
                <Icon name="download" /> Export session (JSON)
              </button>
              <button type="button" onClick={() => { closeSessionMenu(); jsonInput.current.click(); }}>
                <Icon name="upload" /> Import session (JSON)
              </button>
              <hr />
              <button type="button" className="danger" onClick={() => { closeSessionMenu(); setConfirmReset(true); }}>
                <Icon name="trash" /> Reset all data…
              </button>
              <p>A session file holds the roster, column matches and span rules, so you can pick up where you left off.</p>
            </div>
          </details>
          <input
            ref={jsonInput}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            tabIndex={-1}
            aria-label="Import session JSON"
            onChange={async (e) => {
              const f = e.target.files[0];
              e.target.value = '';
              if (f) handleImportJson(await f.text());
            }}
          />
          <FeedbackMenu />
        </div>
      </header>
      <div className="privacy" role="note">
        <Icon name="lock" />
        <span>
          <strong>Your file never leaves this browser.</strong> No network calls are made after the page loads.{' '}
          {saveLocally ? <span className="on">Session saving is on (this browser only).</span> : 'Nothing is saved unless you turn on “Save session locally”.'}
        </span>
      </div>

      <main id="main" tabIndex={-1} className={`layout${view === 'chart' || view === 'list' ? ' has-sidebar' : ''}`}>
        {view === 'upload' && <UploadView onCsvText={handleCsvText} onImportJson={handleImportJson} error={uploadError} />}
        {view === 'map' && (
          <MappingView
            key={`${source.fileName}:${dataKey}:${source.headers.join('|')}`}
            source={source}
            initialMapping={draftMapping}
            onConfirm={confirmMapping}
            onCancel={() => navigate('')}
          />
        )}
        {(view === 'chart' || view === 'list') && (
          <>
            <aside className="sidebar" aria-label="Span rules, lines and analytics">
              <SettingsPanel settings={settings} onChange={setSettings} saveLocally={saveLocally} onToggleSave={toggleSave} />
              <LineKeyPanel lines={lines} active={activeLine} onSelect={setActiveLine} />
              <AnalyticsPanel analytics={analysis.analytics} settings={settings} onJump={jumpTo} notify={notify} byKey={byKey} />
              <IssuesPanel issues={analysis.issues} onJump={jumpTo} />
            </aside>
            <section className="main" aria-label={view === 'chart' ? 'Org map' : 'Org list'}>
              <div className="toolbar">
                <SearchBox people={people} onSelect={jumpTo} byKey={byKey} />
                <div className="view-toggle" role="group" aria-label="View">
                  <a href="#/chart" aria-current={view === 'chart' ? 'page' : undefined}><Icon name="tree" />Map</a>
                  <a href="#/list" aria-current={view === 'list' ? 'page' : undefined}><Icon name="list" />List</a>
                </div>
              </div>
              <div className="toolbar">
                {view === 'chart' && (
                  <div className="btn-group" role="group" aria-label="Zoom">
                    <button type="button" className="icon-btn" onClick={() => treeApi.current.zoomBy(0.8)} aria-label="Zoom out" title="Zoom out (−)"><Icon name="minus" /></button>
                    <button type="button" className="icon-btn" onClick={() => treeApi.current.zoomBy(1.25)} aria-label="Zoom in" title="Zoom in (+)"><Icon name="plus" /></button>
                    <button type="button" onClick={() => treeApi.current.fit()} title="Fit the map to the window (F)"><Icon name="fit" />Fit</button>
                  </div>
                )}
                <div className="btn-group" role="group" aria-label="Expand or collapse">
                  <button type="button" onClick={expandAll}><Icon name="expand" />Expand all</button>
                  <button type="button" onClick={collapseAll}><Icon name="collapse" />Collapse all</button>
                </div>
                {view === 'chart' && (
                  <div className="btn-group" role="group" aria-label="Export the map as an image">
                    <button type="button" onClick={() => onExportImage('png')} title="Download the current view as a PNG image"><Icon name="image" />PNG</button>
                    <button type="button" onClick={() => onExportImage('svg')} title="Download the current view as an SVG drawing"><Icon name="file" />SVG</button>
                  </div>
                )}
                <span className="spacer" />
                <span className="file-meta">{source.fileName} · {analysis.analytics.headcount} people</span>
              </div>
              {routeStops.length > 0 && <RouteStrip stops={routeStops} onJump={jumpTo} onClear={() => setFocus(null)} />}
              {view === 'chart' ? (
                <TreeView tree={tree} collapsed={collapsed} onToggle={toggleNode} focus={focus} dataKey={dataKey} svgRef={svgRef} apiRef={treeApi} byKey={byKey} activeLine={activeLine} />
              ) : (
                <ListView tree={tree} collapsed={collapsed} onToggle={toggleNode} focus={focus} byKey={byKey} activeLine={activeLine} />
              )}
              <p className="chart-hint">
                {view === 'chart' ? 'Drag to pan, scroll or pinch to zoom, select a manager to open or close their branch. ' : 'Use the station buttons to open or close a branch. '}
                Keys: <kbd>/</kbd> search{view === 'chart' && <>, <kbd>F</kbd> fit, <kbd>+</kbd> <kbd>−</kbd> zoom</>}.
              </p>
            </section>
          </>
        )}
      </main>

      <footer className="app-footer">
        <span>
          Spanscope <span className="version">v{APP_VERSION}</span> · Runs entirely in your browser · Works offline once loaded
        </span>
        <span className="links">
          <a href={REPO_URL}>Source on GitHub</a>
          <a href={`${REPO_URL}/blob/main/CHANGELOG.md`}>Changelog</a>
        </span>
        <StudioCredit />
      </footer>

      <ConfirmDialog
        open={confirmReset}
        title="Reset all data?"
        message="This clears the loaded roster, your column matches, span rules, and any locally saved session from this browser. It cannot be undone; export a session first if you want to keep a copy."
        confirmLabel="Reset everything"
        onConfirm={doReset}
        onCancel={() => setConfirmReset(false)}
      />
      <div className="sr-only" role="status" aria-live="polite">{toast}</div>
      {toast && <div className="toast" aria-hidden="true">{toast}</div>}
    </>
  );
}
