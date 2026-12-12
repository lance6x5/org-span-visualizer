import React, { useEffect, useRef } from 'react';
import Icon from './Icon.jsx';
import { buildIssueUrl } from '../lib/feedback.js';

/**
 * "Feedback" disclosure with links that open a pre-filled GitHub issue form in
 * a new tab. Plain navigations only: no network requests are made by the app.
 * Also closes any other open header menu, so only one is open at a time.
 */
export default function FeedbackMenu() {
  const ref = useRef(null);

  // Close header menus on Escape or when clicking outside.
  useEffect(() => {
    const menus = () => [...document.querySelectorAll('.app-header details.menu')];
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      for (const m of menus()) {
        if (m.open) {
          m.open = false;
          m.querySelector('summary').focus();
        }
      }
    };
    const onDoc = (e) => {
      for (const m of menus()) if (m.open && !m.contains(e.target)) m.open = false;
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onDoc);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onDoc);
    };
  }, []);

  const close = () => {
    if (ref.current) ref.current.open = false;
  };

  return (
    <details className="menu" ref={ref}>
      <summary className="btn" aria-label="Feedback: report a bug or request a feature">
        <Icon name="message" />
        <span>Feedback</span>
        <Icon name="chevron" className="chev" />
      </summary>
      <div className="menu-panel">
        <a href={buildIssueUrl('bug')} target="_blank" rel="noopener noreferrer" onClick={close}>
          Report a bug
        </a>
        <a href={buildIssueUrl('feature')} target="_blank" rel="noopener noreferrer" onClick={close}>
          Request a feature
        </a>
        <p>Opens GitHub in a new tab; a free GitHub account is required. Don't include personal data.</p>
      </div>
    </details>
  );
}
