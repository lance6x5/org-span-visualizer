import React, { useState } from 'react';
import Icon from './Icon.jsx';
import { FIELDS, missingRequired } from '../lib/csv.js';

const HINTS = {
  employee_id: 'A unique ID for each person.',
  name: 'Shown on the map.',
  title: 'Job title, shown under the name.',
  manager_id: 'The employee_id of the person they report to. Blank at the top.',
  department: 'Each department gets its own line colour.',
  location: 'Shown in tooltips.',
  employment_type: 'Values like “Contractor” can be left out of spans.'
};

/** Column-matching step: map the user's CSV headers to the expected fields. */
export default function MappingView({ source, initialMapping, onConfirm, onCancel }) {
  const [mapping, setMapping] = useState(initialMapping);
  const missing = missingRequired(mapping);
  const preview = source.rows.slice(0, 5);
  const guessed = FIELDS.filter((f) => initialMapping[f.key]).length;

  return (
    <div className="map-step">
      <section className="panel stack" aria-labelledby="map-h">
        <h2 id="map-h">Match your columns</h2>
        <p className="muted" style={{ margin: 0 }}>
          <strong style={{ color: 'var(--ink)' }}>{source.fileName}</strong>: {source.rows.length} rows, {source.headers.length} columns.{' '}
          {guessed ? `We matched ${guessed} of ${FIELDS.length} fields from your headers; check them and fix any that are wrong.` : 'Pick the column that holds each field.'}
        </p>
        {source.parseErrors.length > 0 && (
          <details className="alert warn">
            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{source.parseErrors.length} row(s) could not be read cleanly</summary>
            <ul className="small">
              {source.parseErrors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </details>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!missing.length) onConfirm(mapping);
          }}
          className="stack"
        >
          <div className="map-grid">
            {FIELDS.map((f) => (
              <div className={`field${f.required && !mapping[f.key] ? ' unmapped' : ''}`} key={f.key}>
                <label htmlFor={`map-${f.key}`}>
                  {f.label} {f.required ? <span className="req" aria-hidden="true">*</span> : <span className="hint">(optional)</span>}
                  {f.required && <span className="sr-only"> (required)</span>}
                </label>
                <select
                  id={`map-${f.key}`}
                  value={mapping[f.key] || ''}
                  aria-required={f.required}
                  aria-describedby={`hint-${f.key}`}
                  onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value })}
                >
                  <option value="">Not in my file</option>
                  {source.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
                <span className="hint" id={`hint-${f.key}`}>{HINTS[f.key]}</span>
              </div>
            ))}
          </div>
          {missing.length > 0 && (
            <p className="alert" role="status" style={{ margin: 0 }}>
              <Icon name="alert" />
              <span>Choose a column for {missing.join(', ')} to draw the map.</span>
            </p>
          )}
          <div className="row">
            <button type="submit" className="btn-primary" disabled={missing.length > 0}>
              Build the map
            </button>
            <button type="button" onClick={onCancel}>
              Choose a different file
            </button>
          </div>
        </form>
      </section>

      <section className="panel stack" aria-labelledby="preview-h">
        <h2 id="preview-h">Preview: first {preview.length} rows</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {FIELDS.filter((f) => mapping[f.key]).map((f) => (
                  <th key={f.key} scope="col">
                    {f.label}
                    <span className="from">from “{mapping[f.key]}”</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {preview.map((r, i) => (
                <tr key={i}>
                  {FIELDS.filter((f) => mapping[f.key]).map((f) => (
                    <td key={f.key}>{String(r[mapping[f.key]] ?? '')}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
