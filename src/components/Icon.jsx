import React from 'react';

/** One consistent icon family: 24px grid, 2px round strokes, drawn inline (no network, no font). */
const PATHS = {
  upload: 'M12 15V3m0 0L7 8m5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  download: 'M12 3v12m0 0-5-5m5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm10 3-5.2-5.2',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  fit: 'M4 9V5a1 1 0 0 1 1-1h4m6 0h4a1 1 0 0 1 1 1v4m0 6v4a1 1 0 0 1-1 1h-4m-6 0H5a1 1 0 0 1-1-1v-4',
  expand: 'M7 10l5 5 5-5M7 4l5 5 5-5',
  collapse: 'M7 14l5-5 5 5M7 20l5-5 5 5',
  image: 'M4 5h16v14H4zM4 15l4.5-4.5 4 4 3-3L20 16M15.5 9.5h.01',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zm0 0v5h5M10 13l-2 2 2 2m4-4 2 2-2 2',
  chevron: 'M6 9l6 6 6-6',
  close: 'M6 6l12 12M18 6 6 18',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
  alert: 'M12 9v4m0 4h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  tree: 'M12 4v6m0 0H6v4m6-4h6v4M6 18v.01M12 14v4m6-4v4',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  table: 'M4 5h16v14H4zM4 10h16M10 10v9',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  trash: 'M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3',
  session: 'M4 6h16M4 12h16M4 18h10',
  message: 'M4 5h16v11H9l-5 4z',
  sample: 'M9 3h6m-5 0v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7 15h10'
};

export default function Icon({ name, className = '' }) {
  return (
    <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The Spanscope mark: three department lines leaving one interchange station (same geometry as the app icon). */
export function Mark({ size = 40 }) {
  const line = { fill: 'none', strokeWidth: 44, strokeLinecap: 'round', strokeLinejoin: 'round' };
  return (
    <svg viewBox="96 86 320 362" width={size} height={size} aria-hidden="true" focusable="false">
      <path d="M206 150V262L136 332V420" stroke="#6b9bff" {...line} />
      <path d="M256 150V420" stroke="#2fb866" {...line} />
      <path d="M306 150V262L376 332V420" stroke="#f0609e" {...line} />
      <path d="M186 150H326" stroke="#ffffff" strokeWidth="112" strokeLinecap="round" />
      <path d="M186 150H326" stroke="#121212" strokeWidth="84" strokeLinecap="round" />
      <path d="M186 150H326" stroke="#ffffff" strokeWidth="52" strokeLinecap="round" />
    </svg>
  );
}
