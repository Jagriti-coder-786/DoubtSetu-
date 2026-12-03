import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, del, patch, post, streamAcademic } from '../api';
import { Btn, Markdown } from './UiPrimitives.jsx';

const TOOLS = [
  ['notes', 'Academic notes', 'Detailed module-wise explanations', '▤'],
  ['flashcards', 'Flashcards', 'Review key concepts from memory', '▱'],
  ['mindmap', 'Mind maps', 'Explore the relationships between topics', '⌘'],
  ['questions', 'Exam preparation', 'Practice questions and step-by-step solutions', '✓'],
  ['revision', 'Revision sheets', 'Concise source-grounded review', '◷'],
];

const labelOf = (k) => TOOLS.find((t) => t[0] === k)?.[1] || 'Saved explanation';

function Citations({ items, supplementary = false }) {
  if (!items?.length) return null;
  return (
    <div className="sources">
      {items.map((c, i) => (
        <Link key={i} className="tag" title={c.excerpt} to={`/reader/${c.documentId}?page=${c.page}`}>
          ▤ {supplementary ? 'Scope reference' : 'Source'} · p. {c.page} ↗
        </Link>
      ))}
    </div>
  );
}

function useData(path) {
  const [data, set] = useState(null);
  const [error, setError] = useState('');
  const load = async () => {
    try {
      setError('');
      set(await api(path));
    } catch (e) {
      setError(e.message);
    }
  };
  useEffect(() => {
    load();
  }, [path]);
  return { data, set, error, load };
}

export function Generator({ document, kind, onResult, onBack }) {
  const [topic, setTopic] = useState(document.topics?.[0]?._id || '');
  const [policy,setPolicy]=useState(document.materialKind==='syllabus'?'academic':'strict');
  const [count, setCount] = useState(5);
  const [format, setFormat] = useState('mixed');
  const [level, setLevel] = useState('medium');
  const [minutes, setMinutes] = useState(30);
  const [advanced, setAdvanced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const abort = useRef(null);

  useEffect(() => () => abort.current?.abort(), []);

  const generate = async () => {
    if (busy) return;
    setError('');
    setBusy(true);
    setProgress('Retrieving indexed sources…');
    const c = new AbortController();
    abort.current = c;
    try {
      const result = await streamAcademic(
        {
          documentId: document._id,
          sourcePolicy: policy,
          ...(topic ? { topicId: topic } : {}),
          kind,
          count,
          format,
          level,
          minutes,
        },
        (p) =>
          setProgress(
            `${p.phase === 'validating' ? 'Checking academic accuracy' : 'Generating'} · ${p.topic} · ${p.section}/${p.sections}${p.batch ? ` · batch ${p.batch}/${p.batches}` : ''}`
          ),
        c.signal
      );
      onResult(result);
    } catch (e) {
      setError(c.signal.aborted ? 'Generation stopped. No incomplete result was saved.' : e.message);
    } finally {
      setBusy(false);
      abort.current = null;
    }
  };

  return (
    <section className="panel academic-panel">
      <div className="between">
        <div>
          <div className="eyebrow accent">Source-grounded generation</div>
          <h2>{kind === 'exam' ? 'Mock examination' : labelOf(kind)}</h2>
        </div>
        <Btn disabled={busy} onClick={onBack}>
          Back
        </Btn>
      </div>
      <p>{document.name}</p>
      <label>Learning source policy<select value={policy} disabled={busy} onChange={e=>setPolicy(e.target.value)}><option value="academic">Academic learning · detailed explanations</option><option value="strict">Strict PDF only</option></select></label>
      {document.materialKind === 'syllabus' && (
        <div className="message">
          This PDF is a syllabus outline. Academic learning teaches the listed concepts using clearly labeled supplementary knowledge; strict mode only uses the text present.
        </div>
      )}

      <label>
        Chapter or topic
        <select value={topic} disabled={busy} onChange={(e) => setTopic(e.target.value)}>
          <option value="">All indexed topics</option>
          {(document.topics || []).map((t) => (
            <option key={t._id} value={t._id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>

      {kind === 'exam' && (
        <label>
          Exam duration (minutes)
          <input
            type="number"
            min="5"
            max="180"
            value={minutes}
            disabled={busy}
            onChange={(e) => setMinutes(+e.target.value)}
          />
        </label>
      )}

      <div style={{ margin: '10px 0' }}>
        <button type="button" className="textbtn" onClick={() => setAdvanced(!advanced)}>
          {advanced ? 'Hide advanced options ▲' : 'Advanced options ▼'}
        </button>
      </div>

      {advanced && (
        <>
          {!['notes', 'revision'].includes(kind) && (
            <label>
              Number of {kind === 'flashcards' ? 'cards' : kind === 'mindmap' ? 'nodes' : 'questions'}
              <input
                type="number"
                min="1"
                max="20"
                value={count}
                disabled={busy}
                onChange={(e) => setCount(+e.target.value)}
              />
            </label>
          )}

          {['exam', 'questions'].includes(kind) && (
            <div className="grid2">
              <label>
                Format
                <select value={format} disabled={busy} onChange={(e) => setFormat(e.target.value)}>
                  {[
                    ['mixed', 'Mixed'],
                    ['mcq', 'Multiple choice'],
                    ['tf', 'True / False'],
                    ['msq', 'Multiple select'],
                    ['short', 'Short answers'],
                    ['descriptive', 'Descriptive'],
                    ['numeric', 'Numerical'],
                    ['fill', 'Fill in the blanks'],
                    ['application', 'Application-based'],
                    ['programming', 'Programming (JS sandbox)'],
                  ].map(([v, t]) => (
                    <option key={v} value={v}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Difficulty
                <select value={level} disabled={busy} onChange={(e) => setLevel(e.target.value)}>
                  {['easy', 'medium', 'hard'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </>
      )}

      <p className="academic-hint">
        Only complete, source-checked results are saved. AI review reduces errors but does not guarantee perfection.
      </p>

      {error && (
        <div className="message error" role="alert">
          {error}
        </div>
      )}

      {busy ? (
        <div className="row">
          <span role="status" className="loading">
            <span className="spinner" />
            {progress}
          </span>
          <Btn onClick={() => abort.current?.abort()}>Stop</Btn>
        </div>
      ) : (
        <Btn
          primary
          disabled={!Number.isInteger(count) || count < 1 || count > 20 || minutes < 5 || minutes > 180}
          onClick={generate}
        >
          Generate {kind === 'exam' ? 'examination' : labelOf(kind).toLowerCase()} ↗
        </Btn>
      )}
    </section>
  );
}

export function StudyTools({ document, onClose, onSaved }) {
  const [kind, setKind] = useState('');
  return (
    <>
      {kind ? (
        <Generator
          document={document}
          kind={kind}
          onBack={() => setKind('')}
          onResult={(x) => onSaved(x.resource)}
        />
      ) : (
        <div className="academic-tools">
          <div className="eyebrow accent">{document.name}</div>
          <h2>What would you like to create?</h2>
          {TOOLS.map(([k, t, d, i]) => (
            <button key={k} className="studytool" onClick={() => setKind(k)}>
              <span className="studyicon">{i}</span>
              <span>
                <b>{t}</b>
                <small>{d}</small>
              </span>
              <span>↗</span>
            </button>
          ))}
          <div className="row" style={{ marginTop: 12 }}>
            <Link className="btn primary" to={`/assessments?doc=${document._id}`}>
              Quizzes &amp; mock exams ↗
            </Link>
            <Btn onClick={onClose}>Close</Btn>
          </div>
        </div>
      )}
    </>
  );
}

function InteractiveMindMap({ resource }) {
  const topics = [...new Set((resource.items || []).map((x) => x.topic || 'Concept'))];
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [activeNode, setActiveNode] = useState(resource.items?.[0] || null);

  const width = 760;
  const height = Math.max(320, resource.items.length * 64 + 80);

  return (
    <div>
      <div className="row toolbar">
        <Btn onClick={() => setZoom((z) => Math.min(2, +(z + 0.2).toFixed(2)))}>Zoom ＋</Btn>
        <Btn onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(2)))}>Zoom −</Btn>
        <Btn
          onClick={() => {
            setZoom(1);
            setPan({ x: 0, y: 0 });
          }}
        >
          Reset view
        </Btn>
        <small>Drag canvas to pan · Click a node to inspect</small>
      </div>

      <div
        className="mindmap-canvas"
        onMouseDown={(e) => {
          setDragging(true);
          setOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
        }}
        onMouseMove={(e) => {
          if (dragging) setPan({ x: e.clientX - origin.x, y: e.clientY - origin.y });
        }}
        onMouseUp={() => setDragging(false)}
        onMouseLeave={() => setDragging(false)}
      >
        <svg
          width="100%"
          height={340}
          viewBox={`0 0 ${width} ${height}`}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            cursor: dragging ? 'grabbing' : 'grab',
          }}
        >
          <rect x="20" y={height / 2 - 26} width="180" height="52" rx="8" fill="var(--accent)" />
          <text x="110" y={height / 2 + 5} textAnchor="middle" fill="var(--on)" fontWeight="800" fontSize="13">
            {(resource.title || 'Topic').slice(0, 22)}
          </text>

          {(resource.items || []).map((node, idx) => {
            const ny = 45 + idx * ((height - 90) / Math.max(1, resource.items.length - 1 || 1));
            const isSel = activeNode?.title === node.title;
            return (
              <g key={idx} onClick={() => setActiveNode(node)} style={{ cursor: 'pointer' }}>
                <path
                  d={`M 200 ${height / 2} C 280 ${height / 2}, 280 ${ny}, 360 ${ny}`}
                  fill="none"
                  stroke={isSel ? 'var(--accent)' : 'var(--line)'}
                  strokeWidth={isSel ? 2.5 : 1.5}
                />
                <rect
                  x="360"
                  y={ny - 20}
                  width="360"
                  height="40"
                  rx="6"
                  fill={isSel ? 'var(--hero)' : 'var(--paper)'}
                  stroke={isSel ? 'var(--accent)' : 'var(--line)'}
                  strokeWidth={isSel ? 2 : 1}
                />
                <text x="374" y={ny + 4} fill="var(--ink)" fontWeight="700" fontSize="12">
                  {node.title.slice(0, 44)}
                  {node.supplementary ? ' (Supp.)' : ''}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {activeNode && (
        <div className="panel" style={{ marginTop: 12 }}>
          <div className="between">
            <h3>{activeNode.title}</h3>
            {activeNode.supplementary && <span className="tag">Supplementary explanation</span>}
          </div>
          <Markdown text={activeNode.body} />
          <Citations items={activeNode.citations} supplementary={activeNode.supplementary} />
          <div style={{ marginTop: 10 }}>
            <Link
              className="btn primary"
              to={`/tutor?doc=${resource.documentId}&topic=${encodeURIComponent(activeNode.title)}`}
            >
              Ask AI about this concept ↗
            </Link>
          </div>
        </div>
      )}

      <div className="concept-tree" style={{ marginTop: 14 }}>
        {topics.map((t) => (
          <details open key={t}>
            <summary>{t}</summary>
            {(resource.items || [])
              .filter((x) => (x.topic || 'Concept') === t)
              .map((q, i) => (
                <details key={i}>
                  <summary>{q.title}</summary>
                  <Markdown text={q.body} />
                  <Citations items={q.citations} supplementary={q.supplementary} />
                </details>
              ))}
          </details>
        ))}
      </div>
    </div>
  );
}

function ResourceView({ resource, onBack, onChange }) {
  const [index, setIndex] = useState(0);
  const [flip, setFlip] = useState(false);
  const [filter, setFilter] = useState(false);
  const [title, setTitle] = useState(resource.title);
  const [editingIdx, setEditingIdx] = useState(-1);
  const [editBody, setEditBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const cards = (resource.items || [])
    .map((q, i) => ({ ...q, index: i }))
    .filter(
      (q) =>
        !filter ||
        !resource.reviews?.[q.index] ||
        +new Date(resource.reviews[q.index].due) <= Date.now()
    );
  const card = cards[Math.min(index, Math.max(0, cards.length - 1))];

  async function run(fn) {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const rate = (rating) =>
    run(async () => {
      const review = await post(`/resources/${resource._id}/review`, {
        index: card.index,
        rating,
      });
      onChange({ ...resource, reviews: { ...resource.reviews, [card.index]: review } });
      setFlip(false);
      if (!filter) setIndex((i) => Math.min(i + 1, cards.length - 1));
    });

  const download = () => {
    const text =
      resource.title +
      '\n\n' +
      (resource.items || [])
        .map(
          (x) =>
            x.title +
            '\n' +
            x.body +
            '\n' +
            (x.citations || []).map((c) => `PDF page ${c.page}: ${c.excerpt}`).join('\n')
        )
        .join('\n\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${resource.title.replace(/[^a-z0-9_-]+/gi, '_').slice(0, 40)}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section className="panel academic-panel printable-resource">
      <div className="row no-print">
        <Btn onClick={onBack}>← Saved resources</Btn>
        <Btn onClick={download}>Export text</Btn>
        <Btn
          onClick={() => {
            document.body.classList.add('print-resource');
            const cleanup = () => document.body.classList.remove('print-resource');
            window.addEventListener('afterprint', cleanup, { once: true });
            window.print();
            cleanup();
          }}
        >
          Print / save PDF
        </Btn>
      </div>

      <div className="eyebrow accent" style={{ marginTop: 18 }}>
        {labelOf(resource.kind)}
      </div>
      <h2>{resource.title}</h2>
      {resource.items?.some(i=>i.supplementary) && <p className="message">Supplementary academic material. Source links identify learning scope and do not independently verify every explanation.</p>}
      <div className="row no-print">
        <input aria-label="Resource title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Btn
          disabled={busy || !title.trim()}
          onClick={() => run(async () => onChange(await patch(`/resources/${resource._id}`, { title })))}
        >
          Rename
        </Btn>
      </div>

      {error && <div className="message error">{error}</div>}

      {resource.kind === 'flashcards' ? (
        <>
          <label className="checklabel">
            <input
              type="checkbox"
              checked={filter}
              onChange={(e) => {
                setFilter(e.target.checked);
                setIndex(0);
                setFlip(false);
              }}
            />
            Due cards only
          </label>
          {card ? (
            <>
              <div className="between">
                <small>
                  Card {Math.min(index + 1, cards.length)} of {cards.length}
                </small>
                <small>{resource.reviews?.[card.index]?.rating || 'Unreviewed'}</small>
              </div>
              <button className="flash-study" onClick={() => setFlip(!flip)}>
                <div className="eyebrow accent">{flip ? 'Answer' : 'Recall first'}</div>
                <h2>{flip ? 'Answer' : card.title}</h2>
                {flip && <Markdown text={card.body} />}
                {card.supplementary && <small>Supplementary academic knowledge</small>}
                <small>Tap to {flip ? 'show question' : 'reveal answer'}</small>
              </button>
              {flip && (
                <>
                  <Citations items={card.citations} supplementary={card.supplementary} />
                  <div className="row">
                    {['missed', 'difficult', 'known'].map((r) => (
                      <Btn key={r} disabled={busy} onClick={() => rate(r)}>
                        {r}
                      </Btn>
                    ))}
                  </div>
                </>
              )}
              <div className="between" style={{ marginTop: 12 }}>
                <Btn
                  disabled={index === 0}
                  onClick={() => {
                    setIndex((i) => i - 1);
                    setFlip(false);
                  }}
                >
                  ← Previous
                </Btn>
                <Btn
                  disabled={index >= cards.length - 1}
                  onClick={() => {
                    setIndex((i) => i + 1);
                    setFlip(false);
                  }}
                >
                  Next →
                </Btn>
              </div>
            </>
          ) : (
            <p>All due cards reviewed.</p>
          )}
          <p className="academic-hint">
            Self-reported ratings schedule review intervals; they do not inflate evaluated mastery.
          </p>
        </>
      ) : (
        <>
          {resource.coverage?.length > 0 && (
            <details>
              <summary>Indexed source coverage</summary>
              {resource.coverage.map((c, i) => (
                <p key={i}>
                  {c.topic} · pages {c.pages.join(', ')} · {c.count} item(s)
                </p>
              ))}
            </details>
          )}

          {resource.kind === 'mindmap' ? (
            <InteractiveMindMap resource={resource} />
          ) : (
            (resource.items || []).map((q, i) => (
              <article className="study-section" key={i}>
                <div className="between">
                  <div className="eyebrow">
                    {q.topic || 'Source material'} {q.marks ? `· ${q.marks} marks` : ''}
                  </div>
                  {['notes', 'revision'].includes(resource.kind) && (
                    <Btn
                      onClick={() => {
                        setEditingIdx(editingIdx === i ? -1 : i);
                        setEditBody(q.body);
                      }}
                    >
                      {editingIdx === i ? 'Cancel' : 'Edit'}
                    </Btn>
                  )}
                </div>
                <h3>{q.title}</h3>
                {q.options?.length > 0 && (
                  <ol type="A">
                    {q.options.map((o) => (
                      <li key={o}>{o}</li>
                    ))}
                  </ol>
                )}
                {editingIdx === i ? (
                  <>
                    <textarea value={editBody} onChange={(e) => setEditBody(e.target.value)} />
                    <Btn
                      primary
                      disabled={busy || !editBody.trim()}
                      onClick={() =>
                        run(async () => {
                          const updatedItems = resource.items.map((item, idx) =>
                            idx === i ? { ...item, body: editBody } : item
                          );
                          const updated = await patch(`/resources/${resource._id}`, {
                            items: updatedItems,
                          });
                          onChange(updated);
                          setEditingIdx(-1);
                        })
                      }
                    >
                      Save note
                    </Btn>
                  </>
                ) : resource.kind === 'questions' ? (
                  <details>
                    <summary>Show solution</summary>
                    <Markdown text={q.body} />
                    <p>
                      <b>Expected answer:</b> {q.answer}
                    </p>
                  </details>
                ) : (
                  <Markdown text={q.body} />
                )}
                <Citations items={q.citations} supplementary={q.supplementary} />
              </article>
            ))
          )}
        </>
      )}
    </section>
  );
}

export function SavedResources({ initial, onClear }) {
  const list = useData('/resources');
  const [selected, setSelected] = useState(initial || null);
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (initial) setSelected(initial);
  }, [initial]);

  const open = async (id) => {
    try {
      setSelected(await api('/resources/' + id));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      {selected ? (
        <ResourceView
          key={selected._id}
          resource={selected}
          onChange={setSelected}
          onBack={() => {
            setSelected(null);
            onClear?.();
            list.load();
          }}
        />
      ) : (
        <section className="panel">
          <h2>Saved resources</h2>
          <p>Generated academic notes, flashcards, mind maps, and explanations are saved automatically.</p>
          <div className="row toolbar">
            <input
              placeholder="Search resources"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select aria-label="Resource type" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">All types</option>
              {[...TOOLS, ['explanation', 'Saved explanation']].map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          {list.error && (
            <div className="message error">
              {list.error}
              <Btn onClick={list.load}>Retry</Btn>
            </div>
          )}
          {error && <div className="message error">{error}</div>}
          {list.data === null && !list.error ? (
            <p>Loading resources…</p>
          ) : !(list.data || []).length ? (
            <p>No saved resources yet. Choose Study tools on an indexed PDF.</p>
          ) : (
            (list.data || [])
              .filter(
                (x) =>
                  (!kind || x.kind === kind) &&
                  x.title.toLowerCase().includes(search.toLowerCase())
              )
              .map((x) => (
                <div className="listrow" key={x._id}>
                  <div className="grow">
                    <b>{x.title}</b>
                    <small>{labelOf(x.kind)}</small>
                  </div>
                  <Btn onClick={() => open(x._id)}>Open</Btn>
                  <Btn
                    onClick={async () => {
                      if (confirm('Delete this saved resource?')) {
                        try {
                          await del('/resources/' + x._id);
                          list.load();
                        } catch (e) {
                          setError(e.message);
                        }
                      }
                    }}
                  >
                    Delete
                  </Btn>
                </div>
              ))
          )}
        </section>
      )}
    </>
  );
}

export function ExamWorkspace() {
  const docs = useData('/documents');
  const history = useData('/exams');
  const [params] = useSearchParams();
  const [doc, setDoc] = useState(params.get('doc') || '');
  const [creating, setCreating] = useState(false);
  const [exam, setExam] = useState(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [marks, setMarks] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const queue = useRef(Promise.resolve());

  const d = docs.data?.find((x) => x._id === doc);

  useEffect(() => {
    if (!exam || exam.status === 'complete') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [exam?.id, exam?.status]);

  function open(e, i = 0) {
    setExam(e);
    setIndex(i);
    setAnswer(e.answers?.[i] ?? e.items?.[i]?.starterCode ?? '');
    setMarks(new Set(e.marked || []));
    setCreating(false);
  }

  async function run(fn) {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const persist = (eid, i, value) => {
    const job = queue.current
      .catch(() => {})
      .then(() => patch(`/exams/${eid}/answer`, { index: i, answer: value }));
    queue.current = job;
    return job.then((updated) => {
      setExam((current) =>
        current?.id === eid ? { ...current, answers: { ...current.answers, [i]: updated.answers[i] } } : current
      );
      return updated;
    });
  };

  const save = () => persist(exam.id, index, answer);

  useEffect(() => {
    if (
      !exam ||
      exam.status !== 'active' ||
      busy ||
      now >= +new Date(exam.deadline) ||
      answer === (exam.answers?.[index] || '')
    ) {
      return;
    }
    const timer = setTimeout(
      () => persist(exam.id, index, answer).catch((e) => setError(e.message)),
      700
    );
    return () => clearTimeout(timer);
  }, [exam?.id, exam?.status, exam?.answers, index, answer, busy, !!(exam && now >= +new Date(exam.deadline))]);

  const navigate = (i) =>
    run(async () => {
      let updated = exam;
      if (now < +new Date(exam.deadline) && answer !== (exam.answers?.[index] || '')) {
        updated = await save();
      }
      setIndex(i);
      setAnswer(updated.answers?.[i] ?? updated.items?.[i]?.starterCode ?? '');
    });

  const submit = () =>
    run(async () => {
      if (now < +new Date(exam.deadline) && answer !== (exam.answers?.[index] || '')) await save();
      await queue.current.catch(() => {});
      setExam(await post(`/exams/${exam.id}/submit`, {}));
      history.load();
    });

  const left = exam ? Math.max(0, Math.ceil((+new Date(exam.deadline) - now) / 1000)) : 0;
  const currentQ = exam?.items?.[index];

  const toggleMsq = (opt) => {
    const parts = new Set(String(answer || '').split('|').map((x) => x.trim()).filter(Boolean));
    if (parts.has(opt)) parts.delete(opt);
    else parts.add(opt);
    setAnswer([...parts].join('|'));
  };

  return (
    <div className="academic-panel">
      {error && <div className="message error">{error}</div>}
      {!exam ? (
        <>
          {creating && d ? (
            <Generator
              document={d}
              kind="exam"
              onBack={() => setCreating(false)}
              onResult={(r) => {
                open(r.exam);
                history.load();
              }}
            />
          ) : (
            <section className="panel">
              <h2>Mock examinations</h2>
              <p>Timed, source-grounded papers. Answers and solutions remain hidden until grading.</p>
              <label>
                Study material
                <select value={doc} onChange={(e) => setDoc(e.target.value)}>
                  <option value="">Select a PDF</option>
                  {(docs.data || [])
                    .filter((x) => x.status === 'ready')
                    .map((x) => (
                      <option key={x._id} value={x._id}>
                        {x.name}
                      </option>
                    ))}
                </select>
              </label>
              {docs.error && <p className="error">{docs.error}</p>}
              <Btn primary disabled={!d || d.status !== 'ready'} onClick={() => setCreating(true)}>
                Create mock examination ↗
              </Btn>
            </section>
          )}
          <section className="panel">
            <h2>Examination history</h2>
            {history.error && <p className="error">{history.error}</p>}
            {(history.data || []).map((x) => (
              <div className="listrow" key={x.id}>
                <div className="grow">
                  <b>{x.title}</b>
                  <small>
                    {x.count} questions · {x.status}
                  </small>
                </div>
                <Btn disabled={busy} onClick={() => run(async () => open(await api('/exams/' + x.id)))}>
                  Open
                </Btn>
              </div>
            ))}
            {history.data?.length === 0 && <p>No exams yet.</p>}
          </section>
        </>
      ) : exam.status === 'complete' ? (
        <section className="panel">
          <div className="between">
            <h2>Examination results</h2>
            <Btn onClick={() => setExam(null)}>Back</Btn>
          </div>
          <div className="exam-score">
            {Math.round(exam.earned * 100) / 100} / {exam.total}
          </div>
          {exam.items.map((q, i) => (
            <details key={i}>
              <summary>
                {i + 1}. {q.title} · {Math.round(q.result.score * q.marks * 100) / 100}/{q.marks}
              </summary>
              <p>Your answer: {exam.answers?.[i] || 'Not answered'}</p>
              <p>Expected: {q.answer}</p>
              <Markdown text={q.result.feedback} />
              <Citations items={q.citations} supplementary={q.supplementary} />
            </details>
          ))}
          <Link className="btn primary" to="/memory">
            View learning progress ↗
          </Link>
        </section>
      ) : (
        <section className="panel">
          <div className="between">
            <h2>{exam.title}</h2>
            <strong className="exam-timer">
              {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
            </strong>
          </div>
          <p>
            {Object.values(exam.answers).filter(Boolean).length}/{exam.items.length} saved · {exam.total} marks · Changes autosave
          </p>
          <div className="row" style={{ margin: '15px 0' }}>
            {exam.items.map((_, i) => (
              <Btn key={i} disabled={busy} primary={i === index} onClick={() => navigate(i)}>
                {i + 1}
                {marks.has(i) ? ' ⚑' : exam.answers?.[i] ? ' ✓' : ''}
              </Btn>
            ))}
          </div>
          <div className="study-section">
            <div className="eyebrow">
              Question {index + 1} · {currentQ.marks} marks · {currentQ.format}
            </div>
            <h3>{currentQ.title}</h3>
            {currentQ.supplementary && <small>Supplementary academic practice</small>}
            {currentQ.options?.length ? (
              currentQ.format === 'msq' ? (
                currentQ.options.map((o) => {
                  const chosen = String(answer || '').split('|').map((x) => x.trim()).includes(o);
                  return (
                    <button
                      key={o}
                      className={'choice ' + (chosen ? 'selected' : '')}
                      disabled={busy || !left || exam.status !== 'active'}
                      onClick={() => toggleMsq(o)}
                    >
                      {chosen ? '☑ ' : '☐ '}
                      {o}
                    </button>
                  );
                })
              ) : (
                currentQ.options.map((o) => (
                  <button
                    key={o}
                    className={'choice ' + (answer === o ? 'selected' : '')}
                    disabled={busy || !left || exam.status !== 'active'}
                    onClick={() => setAnswer(o)}
                  >
                    {o}
                  </button>
                ))
              )
            ) : (
              <textarea
                aria-label="Answer"
                className={currentQ.format === 'programming' ? 'code-editor' : ''}
                disabled={busy || !left || exam.status !== 'active'}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
              />
            )}
            <div className="row" style={{ marginTop: 10 }}>
              <Btn disabled={busy || !left || exam.status !== 'active'} onClick={() => run(save)}>
                Save answer
              </Btn>
              <Btn
                disabled={busy || !left || exam.status !== 'active'}
                onClick={() =>
                  run(async () => {
                    const updated = await patch(`/exams/${exam.id}/mark`, {
                      index,
                      marked: !marks.has(index),
                    });
                    setMarks(new Set(updated.marked || []));
                  })
                }
              >
                {marks.has(index) ? 'Unmark' : 'Mark for review'}
              </Btn>
              {index < exam.items.length - 1 && (
                <Btn disabled={busy} onClick={() => navigate(index + 1)}>
                  Next →
                </Btn>
              )}
            </div>
          </div>
          {!left && <p className="message error">Time ended. Submit your saved answers.</p>}
          <div className="row">
            <Btn
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (left && answer !== (exam.answers?.[index] || '')) await save();
                  setExam(null);
                  history.load();
                })
              }
            >
              Save &amp; exit
            </Btn>
            <Btn
              primary
              disabled={busy}
              onClick={() => {
                if (confirm('Submit saved answers for grading?')) submit();
              }}
            >
              Submit examination
            </Btn>
          </div>
          {busy && <p role="status">Working with your saved answers…</p>}
        </section>
      )}
    </div>
  );
}
