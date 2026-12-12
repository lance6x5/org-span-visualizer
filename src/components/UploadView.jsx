import React, { useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { SAMPLE_CSV, SAMPLE_FILE_NAME } from '../lib/sample.js';
import { downloadText } from '../lib/download.js';

/** A small, static transit map that shows what Spanscope will draw from a roster. */
function PreviewMap() {
  return (
    <svg viewBox="0 0 440 250" role="img" aria-label="Example: a chief executive's station with three department lines branching to managers and their teams. One manager has too many reports and is ringed in red.">
      <g className="casings">
        <path className="casing" d="M30,32V214" />
        <path className="casing" d="M37,32V64L49,76H158L170,88V214" />
        <path className="casing" d="M44,32V57L56,69H308L320,81V170" />
      </g>
      <g className="lines">
        <path className="ln ln-0" d="M30,32V214" />
        <path className="ln ln-1" d="M37,32V64L49,76H158L170,88V214" />
        <path className="ln ln-2" d="M44,32V57L56,69H308L320,81V170" />
      </g>
      <g className="transit-map">
        <rect className="interchange" x="21" y="23" width="32" height="18" rx="9" />
        <text className="station-name" x="64" y="37">Ava Chen</text>
        <text className="station-title" x="146" y="37">Chief Executive</text>

        {[118, 150, 182, 214].map((y) => <rect key={y} className="tick bf-0" x="31" y={y - 2.5} width="9" height="5" />)}
        {['Liam', 'Sofia', 'Noah', 'Emma'].map((n, i) => <text key={n} className="stop-name" x="47" y={122 + i * 32}>{n}</text>)}

        <rect className="halo wide" x="156" y="96" width="28" height="28" rx="14" />
        <rect className="interchange" x="161" y="101" width="18" height="18" rx="9" />
        <text className="station-name" x="192" y="109">Marcus Webb</text>
        <rect className="chip wide" x="192" y="116" width="38" height="15" rx="3" />
        <text className="chip-text wide" x="211" y="127" textAnchor="middle">WIDE</text>
        <text className="station-meta" x="236" y="127.5">12 direct</text>
        {[150, 182, 214].map((y) => <rect key={y} className="tick bf-1" x="171" y={y - 2.5} width="9" height="5" />)}

        <rect className="halo narrow" x="306" y="87" width="28" height="28" rx="14" />
        <rect className="interchange" x="311" y="92" width="18" height="18" rx="9" />
        <text className="station-name" x="342" y="100">Priya N.</text>
        <rect className="chip narrow" x="342" y="107" width="54" height="15" rx="3" />
        <text className="chip-text narrow" x="369" y="118" textAnchor="middle">NARROW</text>
        <rect className="tick bf-2" x="321" y="167.5" width="9" height="5" />
        <text className="stop-name" x="337" y="174">Grace</text>
      </g>
    </svg>
  );
}

/**
 * Start screen: drag-and-drop or pick a CSV, load the built-in sample,
 * or import a previously exported session JSON.
 */
export default function UploadView({ onCsvText, onImportJson, error }) {
  const [dragging, setDragging] = useState(false);
  const csvInput = useRef(null);
  const jsonInput = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    try {
      const text = await file.text();
      if (/\.json$/i.test(file.name) || file.type === 'application/json') onImportJson(text);
      else onCsvText(text, file.name);
    } catch (err) {
      onCsvText('', file.name, `Could not read “${file.name}”: ${err.message}. Check that it is a CSV file and try again.`);
    }
  };

  return (
    <div className="start">
      <section className="start-intro" aria-labelledby="upload-h">
        <h2 id="upload-h">Draw your org as a transit map</h2>
        <p className="lede">
          Load a roster and every manager becomes a station, every department a line. Spans that are too wide or too narrow are flagged where you can see them.
        </p>
        <div
          className={`dropzone${dragging ? ' dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFile(e.dataTransfer.files && e.dataTransfer.files[0]);
          }}
        >
          <p><strong>{dragging ? 'Drop the file to load it' : 'Drop a roster CSV here, or'}</strong></p>
          <div className="row">
            <button type="button" className="btn-primary" onClick={() => csvInput.current.click()}>
              <Icon name="upload" />
              Choose a CSV file
            </button>
            <button type="button" onClick={() => onCsvText(SAMPLE_CSV, SAMPLE_FILE_NAME)}>
              <Icon name="sample" />
              Try the sample company
            </button>
          </div>
          <input
            ref={csvInput}
            type="file"
            accept=".csv,.tsv,.txt,text/csv"
            className="sr-only"
            aria-label="Choose CSV file"
            tabIndex={-1}
            onChange={(e) => {
              handleFile(e.target.files[0]);
              e.target.value = '';
            }}
          />
          <p className="columns-hint">
            Needs a column each for <code>employee_id</code>, <code>name</code>, <code>title</code> and <code>manager_id</code>; <code>department</code>,{' '}
            <code>location</code> and <code>employment_type</code> are optional. Your own column names are fine: you match them next.
          </p>
        </div>
        {error && (
          <p role="alert" className="alert" style={{ marginTop: '0.9rem' }}>
            <Icon name="alert" />
            <span>{error}</span>
          </p>
        )}

        <div className="start-more">
          <section className="panel" aria-labelledby="sample-h">
            <h3 id="sample-h">About the sample</h3>
            <p>A fictional 40-person company with a too-wide CTO and two too-narrow managers.</p>
            <button type="button" onClick={() => downloadText(SAMPLE_CSV, SAMPLE_FILE_NAME, 'text/csv')}>
              <Icon name="download" />
              Download sample CSV
            </button>
          </section>
          <section className="panel" aria-labelledby="import-h">
            <h3 id="import-h">Pick up where you left off</h3>
            <p>Import a session file you exported from Spanscope.</p>
            <button type="button" onClick={() => jsonInput.current.click()}>
              <Icon name="upload" />
              Import session JSON
            </button>
            <input
              ref={jsonInput}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              aria-label="Import session JSON"
              tabIndex={-1}
              onChange={(e) => {
                handleFile(e.target.files[0]);
                e.target.value = '';
              }}
            />
          </section>
        </div>
      </section>

      <figure className="start-art" style={{ margin: 0 }}>
        <PreviewMap />
        <figcaption>
          <ul>
            <li>
              <svg viewBox="0 0 22 22" aria-hidden="true"><rect className="interchange" x="3" y="5" width="16" height="12" rx="6" /></svg>
              A manager is a station; their team are the stops below.
            </li>
            <li>
              <svg viewBox="0 0 22 22" aria-hidden="true"><path className="ln ln-1" d="M2,11H20" /></svg>
              Each department runs on its own coloured line.
            </li>
            <li>
              <svg viewBox="0 0 22 22" aria-hidden="true"><rect className="halo wide" x="2" y="2" width="18" height="18" rx="9" /><rect className="interchange" x="6" y="6" width="10" height="10" rx="5" /></svg>
              A red ring marks a span that is too wide; a dashed one, too narrow.
            </li>
          </ul>
        </figcaption>
      </figure>
    </div>
  );
}
