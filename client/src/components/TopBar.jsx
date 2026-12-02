import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROUTES, useApp } from '../context/AppContext.jsx';

export function TopBar() {
  const { demoMode, theme, toggleTheme, notice, clearNotice, busy } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const currentIdx = ROUTES.findIndex((r) => r.path === location.pathname);

  return (
    <>
      <div className="bar between">
        <div className="row">
          <span className="mono">{demoMode ? 'Sample workspace' : 'DoubtSetu'}</span>
          {demoMode && (
            <select
              id="page-selector"
              aria-label="Select page"
              value={currentIdx >= 0 ? currentIdx : 0}
              onChange={(e) => {
                const route = ROUTES[Number(e.target.value)];
                if (route) navigate(route.path);
              }}
            >
              {ROUTES.map((r, i) => (
                <option key={r.path} value={i}>
                  {i + 1}. {r.label}
                </option>
              ))}
            </select>
          )}
        </div>

        <button type="button" className="btn" onClick={toggleTheme} aria-label="Toggle color theme">
          {theme === 'dark' ? '☀ Light' : '◐ Dark'}
        </button>
      </div>

      {notice && (
        <div className={`status between ${notice.type === 'error' ? 'error' : ''}`} role="status">
          <span>{notice.text}</span>
          <button
            type="button"
            className="btn ghost"
            style={{ minHeight: 32, padding: '4px 10px' }}
            onClick={clearNotice}
            aria-label="Dismiss notification"
          >
            Dismiss
          </button>
        </div>
      )}

      {busy && (
        <div className="status" role="status" aria-live="polite">
          Processing request…
        </div>
      )}
    </>
  );
}
