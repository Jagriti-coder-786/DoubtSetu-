import React, { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Library,
  BookOpen,
  Brain,
  ClipboardCheck,
  CalendarDays,
  Settings as SettingsIcon,
  Sun,
  Moon,
  ArrowUpRight,
  Menu,
  X,
  LogOut,
  Bookmark,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { api, post } from '../api';
import { useApp } from '../context/AppContext.jsx';

export const today = () => new Date().toISOString().slice(0, 10);
export const fmt = (v) => (v == null ? '—' : `${v}%`);
export const daylabel = (d) =>
  new Date(d + 'T12:00:00').toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
export const statusOf = (v) =>
  v == null ? 'unassessed' : v >= 75 ? 'strong' : v >= 40 ? 'mid' : 'weak';
export const isDue = (t) => t.due && new Date(t.due) <= new Date();
export const average = (a) => {
  const x = a.filter((t) => t.score != null);
  return x.length ? Math.round(x.reduce((s, t) => s + t.score, 0) / x.length) : null;
};

export function useLoad(path) {
  const [data, set] = useState(null);
  const [error, err] = useState('');
  const [loading, busy] = useState(true);

  const refresh = async () => {
    busy(true);
    err('');
    try {
      const x = await api(path);
      set(x);
      return x;
    } catch (e) {
      err(e.message);
    } finally {
      busy(false);
    }
  };

  useEffect(() => {
    if (!path) {
      busy(false);
      set(null);
      return;
    }
    let active = true;
    busy(true);
    err('');
    api(path)
      .then((x) => active && set(x))
      .catch((e) => active && err(e.message))
      .finally(() => active && busy(false));
    return () => {
      active = false;
    };
  }, [path]);

  return { data, set, error, loading, refresh };
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [progress, setProgress] = useState('');

  const run = async (fn, msg = '') => {
    setBusy(true);
    setError('');
    setNotice('');
    setProgress('');
    try {
      const v = await fn();
      if (msg) setNotice(msg);
      return v;
    } catch (e) {
      setError(e.message);
      return undefined;
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  return { busy, error, notice, progress, run, setError, setNotice, setProgress };
}

export function Feedback({ a }) {
  return (
    <>
      {a.error && (
        <div className="message error" role="alert">
          {a.error}
        </div>
      )}
      {a.notice && (
        <div className="message success" role="status">
          {a.notice}
        </div>
      )}
      {a.busy && (
        <div className="loading" role="status">
          <span className="spinner" /> {a.progress || 'Working with your data…'}
        </div>
      )}
    </>
  );
}

export function Load({ r, children }) {
  if (r.loading && r.data === null) {
    return (
      <div className="panel loading">
        <span className="spinner" /> Loading your workspace…
      </div>
    );
  }
  if (r.error) {
    return (
      <div className="panel">
        <p className="error">{r.error}</p>
        <button onClick={r.refresh}>Retry</button>
      </div>
    );
  }
  return children;
}

export function Brand() {
  return (
    <Link className="brand" to="/">
      <span className="mark">d.</span>DoubtSetu
    </Link>
  );
}

export function Btn({ children, primary = false, red = false, ...props }) {
  return (
    <button className={`btn ${primary ? 'primary' : ''} ${red ? 'red' : ''}`} {...props}>
      {children}
    </button>
  );
}

export function Head({ eyebrow, title, description, children }) {
  return (
    <motion.header
      className="pagehead"
      initial={{ y: 8 }}
      animate={{ y: 0 }}
    >
      <div className="eyebrow">● {eyebrow}</div>
      <h1>{title}</h1>
      <p>{description}</p>
      {children}
    </motion.header>
  );
}

export function Empty({ title, text, link, label }) {
  return (
    <div className="panel empty">
      <span className="mark big">d.</span>
      <h2>{title}</h2>
      <p>{text}</p>
      {link && (
        <Link className="btn primary" to={link}>
          {label} <ArrowUpRight size={15} />
        </Link>
      )}
    </div>
  );
}

export function Orbit({ children }) {
  return (
    <div className="orbitart">
      <div className="orbit" />
      <div className="orbcore">{children || 'd.'}</div>
    </div>
  );
}

export function Meter({ value }) {
  return (
    <div className="meter">
      <motion.span initial={{ width: 0 }} animate={{ width: `${Math.min(100, Math.max(0, value || 0))}%` }} />
    </div>
  );
}

export function Metrics({ items }) {
  return (
    <div className="metrics">
      {items.map(([label, val, desc]) => (
        <div className="panel metric" key={label}>
          <div className="eyebrow">{label}</div>
          <strong>{val}</strong>
          <p>{desc}</p>
        </div>
      ))}
    </div>
  );
}

export function Modal({ title, children, onClose }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    const prev = document.activeElement;
    el?.focus();
    const fn = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') {
        const a = [...el.querySelectorAll('button,input,select,textarea,a[href]')].filter(
          (x) => !x.disabled
        );
        if (!a.length) return;
        if (e.shiftKey && document.activeElement === a[0]) {
          e.preventDefault();
          a.at(-1).focus();
        } else if (!e.shiftKey && document.activeElement === a.at(-1)) {
          e.preventDefault();
          a[0].focus();
        }
      }
    };
    el.addEventListener('keydown', fn);
    return () => {
      el.removeEventListener('keydown', fn);
      prev?.focus();
    };
  }, [onClose]);

  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="between">
          <h2>{title}</h2>
          <Btn onClick={onClose} aria-label="Close">
            <X size={17} />
          </Btn>
        </div>
        {children}
      </section>
    </div>
  );
}

export const navItems = [
  ['/dashboard', 'Overview', LayoutDashboard],
  ['/library', 'My Materials', Library],
  ['/tutor', 'AI Tutor', Brain],
  ['/assessments', 'Assessments', ClipboardCheck],
  ['/memory', 'Memory Heatmap', BookOpen],
  ['/planner', 'Study Planner', CalendarDays],
  ['/settings', 'Settings', SettingsIcon],
];

export function Layout({ children }) {
  const { user, dark, toggleTheme, logout } = useApp();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);

  return (
    <div className="workspace">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <Brand />
        <div className="eyebrow navlabel">Workspace</div>
        {navItems.map(([path, label, Icon], i) => (
          <React.Fragment key={path}>
            {i === 4 && <div className="eyebrow navlabel">Your progress</div>}
            <NavLink
              to={path}
              className={({ isActive }) =>
                `navitem ${isActive || (path === '/library' && loc.pathname.startsWith('/reader')) ? 'active' : ''}`
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          </React.Fragment>
        ))}
        <button className="navitem signout" onClick={logout}>
          <LogOut size={18} /> Sign out
        </button>
      </aside>

      <div className="workmain">
        <header className="topbar">
          <div className="row">
            <button
              className="mobile-menu btn"
              aria-label="Open navigation"
              onClick={() => setOpen(!open)}
            >
              <Menu size={20} />
            </button>
            <span className="eyebrow">
              Workspace / {navItems.find((n) => loc.pathname.startsWith(n[0]))?.[1] || 'Document reader'}
            </span>
          </div>
          <div className="row">
            <Btn onClick={toggleTheme} aria-label="Switch theme">
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </Btn>
            <Link to="/settings" className="avatar" aria-label="Account settings">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} />
              ) : (
                user.name.slice(0, 1).toUpperCase()
              )}
            </Link>
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}

export function Activity({ activity = [] }) {
  const [sel, setSel] = useState('');
  const days = Array.from({ length: 28 }, (_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - 27 + i);
    return d.toISOString().slice(0, 10);
  });
  const counts = days.map((d) => activity.filter((a) => String(a.at).startsWith(d)).length);

  return (
    <section className="panel">
      <div className="between">
        <h2>Recall activity</h2>
        <span className="tag">28 days</span>
      </div>
      <p>
        {counts.filter((c) => c).length} active days · {counts.reduce((s, x) => s + x, 0)} attempts
      </p>
      <div className="activity">
        {days.map((d, i) => (
          <button
            aria-label={`${d}: ${counts[i]} attempts`}
            key={d}
            onClick={() => setSel(d)}
            className={counts[i] ? 'active' : ''}
          >
            {counts[i] || ''}
          </button>
        ))}
      </div>
      {sel && (
        <p>
          {daylabel(sel)} · {counts[days.indexOf(sel)]} attempts
        </p>
      )}
    </section>
  );
}

export function Markdown({ text }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={{
        a: ({ children }) => <span>{children}</span>,
        img: ({ alt }) => <span>{alt || 'Image omitted'}</span>,
      }}
    >
      {text || ''}
    </ReactMarkdown>
  );
}

export function MermaidDiagram({ code }) {
  const id = useId().replace(/:/g, '');
  const [svg, setSvg] = useState('');
  const [err, setErr] = useState(false);

  useEffect(() => {
    let active = true;
    if (!code) return;
    import('mermaid')
      .then((m) => {
        const engine = m.default;
        engine.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral' });
        return engine.render(`mmd_${id}`, code);
      })
      .then((res) => {
        if (active) {
          setSvg(res.svg);
          setErr(false);
        }
      })
      .catch(() => {
        if (active) setErr(true);
      });
    return () => {
      active = false;
    };
  }, [code, id]);

  if (err || !svg) {
    return <pre>{code}</pre>;
  }
  return <div className="mermaid-wrap" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function RichResponse({ response, mode = 'guided', question = '', chatId = null, sources = [] }) {
  const [stage, setStage] = useState(mode === 'direct' ? 2 : 0);
  const [rich, setRich] = useState('');
  const [saved, setSaved] = useState(false);
  const [practiceChoice, setPracticeChoice] = useState('');
  const [practiceDone, setPracticeDone] = useState(false);
  const [practiceResult,setPracticeResult]=useState(null);
  const [practiceError,setPracticeError]=useState('');
  const [practiceBusy,setPracticeBusy]=useState(false);
  const r = response;
  const plain=r.presentation==='markdown';

  async function saveExplanation() {
    try {
      await post('/saved-explanations', {
        title: (question || r.answer || 'Saved explanation').slice(0, 120),
        question: question || 'Study question',
        mode,
        chatId,
        documentId: r.sourcePolicy==='general'?null:r.citations?.[0]?.documentId || null,
        response: r,
      });
      setSaved(true);
    } catch {
      // ignore if already handled
    }
  }

  async function submitPractice() {
    if (!r.practiceQuestion?.id || !practiceChoice || !chatId || practiceBusy) return;
    setPracticeBusy(true);setPracticeError('');
    try{const result=await post('/tutor/practice',{chatId,practiceId:r.practiceQuestion.id,answer:practiceChoice});setPracticeResult(result);setPracticeDone(true)}
    catch(e){setPracticeError(e.message||'Recall evaluation failed. Try again.')}finally{setPracticeBusy(false)}
  }

  return (
    <article className="panel airesponse">
      <div className="between">
        <div className="row">
          <span className="mark">d.</span>
          <b>DoubtSetu</b>
          <span className="tag">{r.supported ? r.sourcePolicy==='general' ? 'General knowledge' : r.supplementary ? 'Academic explanation · supplementary' : 'Source-grounded' : 'Insufficient evidence'}</span>
        </div>
        {r.supported && (
          <Btn onClick={saveExplanation} disabled={saved} aria-label="Save explanation">
            <Bookmark size={14} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved' : 'Save'}
          </Btn>
        )}
      </div>

      {r.supported && !plain && mode !== 'direct' && (
        <div className="segments">
          {['Hint', 'Explanation', 'Answer'].map((s, i) => (
            <button className={stage === i ? 'selected' : ''} key={s} onClick={() => setStage(i)}>
              {s}
            </button>
          ))}
        </div>
      )}

      <Markdown
        text={
          !r.supported
            ? r.explanation
            : plain ? r.explanation : mode === 'direct'
              ? `${r.explanation}\n\n${r.answer}`
              : [r.hint, r.explanation, r.answer][stage]
        }
      />

      {r.supported && stage > 0 && (
        <>
          <div className="row" style={{ marginTop: 10 }}>
            {['diagram', 'mermaid', 'table', 'code', 'equation']
              .filter((k) => r[k])
              .map((k) => (
                <Btn key={k} onClick={() => setRich(rich === k ? '' : k)}>
                  {k === 'mermaid' ? 'concept map' : k}
                </Btn>
              ))}
          </div>

          {rich === 'diagram' && r.diagram && (
            <div className="diagram">
              {r.diagram.map((x, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <span>↓</span>}
                  <div>{x}</div>
                </React.Fragment>
              ))}
            </div>
          )}

          {rich === 'mermaid' && r.mermaid && <MermaidDiagram code={r.mermaid} />}

          {rich === 'table' && r.table && (
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    {r.table.headers.map((x, i) => (
                      <th key={i}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {r.table.rows.map((row, i) => (
                    <tr key={i}>
                      {row.map((x, j) => (
                        <td key={j}>{x}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {rich === 'code' && r.code && (
            <>
              <pre>{r.code.text}</pre>
              <Btn
                onClick={() =>
                  navigator.clipboard
                    .writeText(r.code.text)
                    .catch(() => alert('Select the code to copy.'))
                }
              >
                Copy code
              </Btn>
            </>
          )}

          {rich === 'equation' && r.equation && <Markdown text={`$$\n${r.equation}\n$$`} />}
        </>
      )}

      {r.supported && !plain && mode !== 'direct' && stage < 2 && (
        <div style={{ marginTop: 10 }}>
          <Btn primary onClick={() => setStage(stage + 1)}>
            Reveal {stage === 0 ? 'explanation' : 'answer'} →
          </Btn>
        </div>
      )}

      {r.supported && stage === 2 && r.practiceQuestion?.id && chatId && (
        <div className="practice-box">
          <div className="eyebrow accent">Quick active recall</div>
          {practiceError && <p role="alert">{practiceError}</p>}
          <p style={{ color: 'var(--ink)', fontWeight: 700 }}>{r.practiceQuestion.question}</p>
          {r.practiceQuestion.options.map((opt, idx) => (
            <button
              key={idx}
              type="button"
              disabled={practiceDone || practiceBusy}
              className={`choice ${practiceChoice === opt ? 'selected' : ''}`}
              onClick={() => setPracticeChoice(opt)}
            >
              {String.fromCharCode(65 + idx)}. {opt}
            </button>
          ))}
          {!practiceDone ? (
            <Btn primary disabled={!practiceChoice || practiceBusy} onClick={submitPractice}>
              Check recall
            </Btn>
          ) : (
            <div className={`message ${practiceResult?.correct ? 'success' : ''}`}>
              <b>
                {practiceResult?.correct ? 'Correct!' : `Answer: ${practiceResult?.answer}`}
              </b>
              <p>{practiceResult?.explanation}</p><small>{practiceResult?.recorded ? 'Verified learning evidence recorded' : 'Practice only · topic not verified'}</small>
            </div>
          )}
        </div>
      )}

      <div className="sources">
        {r.citations?.map((c, i) => (
          <Link
            key={i}
            className="tag"
            title={c.excerpt}
            to={`/reader/${c.documentId}?page=${c.page}`}
          >
            ▤ {c.label?`${c.label} · `:''}{r.supplementary ? 'Academic scope / evidence' : 'Source'} · p. {c.page} ↗
          </Link>
        ))}
      </div>
    </article>
  );
}
