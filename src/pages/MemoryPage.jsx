import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { post } from '../api';
import {
  Activity,
  average,
  Btn,
  Empty,
  Feedback,
  fmt,
  Head,
  isDue,
  Load,
  Meter,
  Metrics,
  Orbit,
  statusOf,
  useAction,
  useLoad,
} from '../components/UiPrimitives.jsx';

export function MemoryPage() {
  const r = useLoad('/mastery');
  const a = useAction();
  const [subject, setSubject] = useState('');
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState('');
  const [sort, setSort] = useState('syllabus');
  const [insights, setInsights] = useState(null);

  const all = r.data?.topics || [];
  const topics = all.filter((t) => !subject || t.subject === subject);
  const visible = topics
    .filter((t) => filter === 'all' || statusOf(t.score) === filter)
    .sort((x, y) => (sort === 'weak' ? (x.score ?? 101) - (y.score ?? 101) : 0));
  const t = visible.find((x) => x.id === selected) || visible[0];

  const loadInsights = () =>
    a.run(async () => {
      setInsights(await post('/mastery/insights', {}));
    });

  return (
    <>
      <Head
        eyebrow="Learning intelligence"
        title="See what stays."
        description="Understand your knowledge. Strengthen your memory."
      />

      <Feedback a={a} />

      <Load r={r}>
        <div className="hero">
          <div>
            <h2>Make understanding last.</h2>
            <p>
              Mastery is calculated deterministically from evaluated recall, difficulty, hint usage,
              and retention decay.
            </p>
            <div className="row">
              <Link className="btn primary" to="/planner">
                View revision plan ↗
              </Link>
              {all.length > 0 && (
                <Btn disabled={a.busy} onClick={loadInsights}>
                  AI coach summary
                </Btn>
              )}
            </div>
          </div>
          <Orbit>{fmt(average(topics))}</Orbit>
        </div>

        {insights && (
          <section className="panel">
            <div className="eyebrow accent">Study recommendations</div>
            <p style={{ color: 'var(--ink)' }}>{insights.summary}</p>
            <ul>
              {(insights.priorities || []).map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </section>
        )}

        <Metrics
          items={[
            ['Strong', topics.filter((x) => statusOf(x.score) === 'strong').length, 'Strong topics'],
            ['Weak', topics.filter((x) => statusOf(x.score) === 'weak').length, 'Need attention'],
            ['Due review', topics.filter(isDue).length, 'Topics to revisit'],
          ]}
        />

        {!all.length ? (
          <Empty
            title="Build your first memory map."
            text="Index a study document, then assess your understanding."
            link="/library"
            label="Add material"
          />
        ) : (
          <>
            <section className="panel">
              <div className="between">
                <h2>Knowledge map</h2>
                <select value={subject} onChange={(e) => setSubject(e.target.value)}>
                  <option value="">All subjects</option>
                  {[...new Set(all.map((x) => x.subject))].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="row toolbar">
                {['all', 'weak', 'mid', 'strong', 'unassessed'].map((f) => (
                  <button
                    className={`btn ${filter === f ? 'primary' : ''}`}
                    key={f}
                    onClick={() => setFilter(f)}
                  >
                    {f === 'mid' ? 'Developing' : f}
                  </button>
                ))}
                <select value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="syllabus">Syllabus order</option>
                  <option value="weak">Lowest mastery</option>
                </select>
              </div>

              <p className="small">
                Strong 75–100% · Developing 40–74% · Weak 0–39% · — Insufficient evidence
              </p>

              <div className="heattiles">
                {visible.map((x) => (
                  <button
                    key={x.id}
                    className={`tile ${statusOf(x.score)} ${t?.id === x.id ? 'chosen' : ''}`}
                    onClick={() => setSelected(x.id)}
                  >
                    <b>{x.name}</b>
                    <strong>{fmt(x.score)}</strong>
                    <small>
                      {statusOf(x.score)}
                      {isDue(x) ? ' · Due' : ''}
                    </small>
                  </button>
                ))}
              </div>

              {!visible.length && <p>No matching topics.</p>}
            </section>

            {t && (
              <section className="panel">
                <div className="eyebrow accent">Selected topic / {t.subject}</div>
                <h2>{t.name}</h2>
                <div className="between">
                  <span>Estimated mastery</span>
                  <strong className="number">{fmt(t.score)}</strong>
                </div>
                <Meter value={t.score} />

                <Metrics
                  items={[
                    ['Accuracy', fmt(t.accuracy), 'Practice accuracy'],
                    ['Retention', fmt(t.retention), 'Recency factor'],
                    ['Evidence', t.count, t.confidence],
                  ]}
                />

                <p>
                  Last attempt: {t.last ? new Date(t.last).toLocaleDateString() : 'Not assessed'} ·
                  Next review: {t.due ? new Date(t.due).toLocaleDateString() : 'Not scheduled'}
                  {t.hintRate != null ? ` · Avg hints/question: ${t.hintRate}` : ''}
                </p>

                <h3>Recall performance history</h3>
                {t.history.length ? (
                  <div className="historybars">
                    {t.history.slice(-20).map((item, i) => (
                      <div
                        key={i}
                        title={`${new Date(item.at).toLocaleString()}: ${Math.round(item.score * 100)}%`}
                      >
                        <span style={{ height: `${Math.max(3, item.score * 100)}%` }} />
                        <small>{i + 1}</small>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p>No assessed evidence yet.</p>
                )}

                <div className="row" style={{ marginTop: 10 }}>
                  <Link className="btn primary" to={`/assessments?doc=${t.documentId}&topicId=${t.id}`}>
                    Try active recall ↗
                  </Link>
                  <Link
                    className="btn"
                    to={`/tutor?doc=${t.documentId}&topic=${encodeURIComponent(t.name)}`}
                  >
                    Review concept
                  </Link>
                </div>
              </section>
            )}

            <Activity activity={r.data?.activity || []} />

            <section className="panel">
              <h2>Revision priorities</h2>
              {topics
                .filter(isDue)
                .sort((x, y) => x.score - y.score)
                .map((x) => (
                  <div className="listrow" key={x.id}>
                    <div className="grow">
                      <b>{x.name}</b>
                      <small>{fmt(x.score)} mastery · Review due</small>
                    </div>
                    <Link to={`/assessments?doc=${x.documentId}&topicId=${x.id}`}>Practice ↗</Link>
                  </div>
                ))}
              {!topics.some(isDue) && <p>No assessed topics due for revision.</p>}
            </section>
          </>
        )}
      </Load>
    </>
  );
}
