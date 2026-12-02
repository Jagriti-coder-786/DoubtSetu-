import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext.jsx';
import { BrandMark } from './BrandMark.jsx';

const NAV_ITEMS = [
  { path: '/dashboard', label: 'Dashboard' },
  { path: '/library', label: 'Study Library' },
  { path: '/study', label: 'Socratic Study Room' },
  { path: '/recall', label: 'Active Recall' },
  { path: '/memory', label: 'Memory & Planner' },
  { path: '/settings', label: 'Profile & Settings' },
  { path: '/', label: 'Overview' },
];

export function WorkspaceShell({ title, children }) {
  const { demoMode, effectiveUser, reduceMotion } = useApp();
  const location = useLocation();

  return (
    <div className="shell">
      <aside className="side" aria-label="Workspace navigation">
        <Link to="/" aria-label="DoubtSetu home" style={{ textDecoration: 'none' }}>
          <BrandMark />
        </Link>

        {NAV_ITEMS.map((item) => {
          const active = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`btn ${active ? 'solid' : 'ghost'}`}
              style={{ position: 'relative' }}
              aria-current={active ? 'page' : undefined}
            >
              {active && !reduceMotion && (
                <motion.span
                  layoutId="workspace-nav-indicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 6,
                    bottom: 6,
                    width: 4,
                    background: 'var(--art)',
                    borderRadius: 2,
                  }}
                />
              )}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </aside>

      <main className="workspace">
        <div className="crumb between">
          <b>{title}</b>
          <span className="small">
            {demoMode
              ? 'Sample workspace'
              : effectiveUser?.name || 'Personal workspace'}
          </span>
        </div>

        <motion.div
          key={location.pathname}
          className="body"
          initial={reduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
