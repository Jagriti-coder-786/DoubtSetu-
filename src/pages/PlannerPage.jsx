import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { patch, post } from '../api';
import { useApp } from '../context/AppContext.jsx';
import {
  Btn,
  daylabel,
  Empty,
  Feedback,
  Head,
  Load,
  Meter,
  Metrics,
  Modal,
  Orbit,
  today,
  useAction,
  useLoad,
} from '../components/UiPrimitives.jsx';

export function PlannerPage() {
  const { user } = useApp();
  const r = useLoad('/plan');
  const k = useLoad('/mastery');
  const a = useAction();

  const [date, setDate] = useState(today());
  const [settings, setSettings] = useState({
    minutes: user.preferences.minutes,
    goal: 'balanced',
    days: 7,
    examDate: null,
    subject: '',
  });
  const [custom, setCustom] = useState(false);
  const [move, setMove] = useState(null);
  const [moveDate, setMoveDate] = useState('');

  useEffect(() => {
    if (r.data?.settings) setSettings(r.data.settings);
  }, [r.data?._id]);

  const tasks = r.data?.tasks || [];
  const current = tasks.filter((t) => t.date === date);
  const missedCount = tasks.filter((t) => !t.done && t.date < today()).length;
  const total = current.reduce((s, t) => s + t.minutes, 0);
  const completed = current.filter((t) => t.done).reduce((s, t) => s + t.minutes, 0);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });

  const generate = () =>
    a.run(async () => {
      r.set(await post('/plan', settings));
      setCustom(false);
    }, 'Plan recalculated from learning evidence.');

  const rescheduleMissed = () =>
    a.run(async () => {
      r.set(await post('/plan/reschedule-missed', {}));
    }, 'Missed activities rescheduled within daily limits.');

  const change = (key, value) => setSettings((s) => ({ ...s, [key]: value }));
  const taskPatch = (t, body) => a.run(async () => r.set(await patch(`/plan/tasks/${t._id}`, body)));

  return (
    <>
      <Head
        eyebrow="Your learning trajectory"
        title="One step at a time."
        description="A clear direction for every study session."
      />

      <Feedback a={a} />

      <Load r={r}>
        <div className="hero">
          <div>
            <h2>Progress with purpose.</h2>
            <p>
              {completed} of {total} planned minutes completed.
            </p>
            <div className="row">
              <Btn primary onClick={() => setCustom(true)}>
                Customize plan ↗
              </Btn>
              {missedCount > 0 && (
                <Btn disabled={a.busy} onClick={rescheduleMissed}>
                  Reschedule {missedCount} missed
                </Btn>
              )}
            </div>
          </div>
          <Orbit>{total ? Math.round((completed / total) * 100) + '%' : '—'}</Orbit>
        </div>

        <Metrics
          items={[
            ['Study time', total + ' min', 'Planned for day'],
            ['Remaining', current.filter((t) => !t.done).length, 'Learning tasks'],
            ['Completed', current.filter((t) => t.done).length + '/' + current.length, 'Study activities'],
          ]}
        />

        {!r.data ? (
          <Empty
            title="Your first personalized plan."
            text="Select a time budget and generate a plan from your indexed topics."
          />
        ) : (
          <>
            <section className="panel">
              <div className="between">
                <h2>Your week</h2>
                <Btn onClick={generate} disabled={a.busy}>
                  Recalculate
                </Btn>
              </div>
              <div className="week">
                {days.map((d) => (
                  <button
                    key={d}
                    className={date === d ? 'selected' : ''}
                    onClick={() => setDate(d)}
                  >
                    <small>{daylabel(d)}</small>
                    <b>{tasks.filter((t) => t.date === d).length}</b>
                  </button>
                ))}
              </div>
              <label>
                Choose day
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
            </section>

            <div className="between">
              <h2>{date === today() ? 'Today' : daylabel(date)}&apos;s plan</h2>
              <span>
                {total}/{settings.minutes} min
              </span>
            </div>
            <Meter value={total ? (completed / total) * 100 : 0} />

            {current.map((t) => (
              <article className="panel task" key={t._id}>
                <div className="between">
                  <div>
                    <div className="eyebrow accent">
                      {t.kind} · {t.minutes} min
                    </div>
                    <h3 className={t.done ? 'done' : ''}>{t.title}</h3>
                  </div>
                  <input
                    type="checkbox"
                    aria-label={`Complete ${t.title}`}
                    checked={t.done}
                    disabled={a.busy}
                    onChange={(e) => taskPatch(t, { done: e.target.checked })}
                  />
                </div>
                <p>{t.reason}</p>
                <div className="row">
                  <Link
                    className="btn primary"
                    to={
                      t.kind === 'flashcards' && t.resourceId ? `/library?resource=${encodeURIComponent(t.resourceId)}&due=1` : t.kind === 'assessment' || t.kind === 'recall'
                        ? `/assessments?doc=${t.documentId}&topicId=${t.topicId}`
                        : `/tutor?doc=${t.documentId}&topic=${encodeURIComponent(t.title)}`
                    }
                  >
                    Start activity ↗
                  </Link>
                  <Btn
                    disabled={t.done}
                    onClick={() => {
                      setMove(t);
                      setMoveDate(t.date);
                    }}
                  >
                    Reschedule
                  </Btn>
                </div>
              </article>
            ))}

            {!current.length && <p>No activities scheduled for this day.</p>}

            <section className="panel">
              <h2>Learning trajectory</h2>
              {[
                ['Understand', 'review'],
                ['Strengthen', 'assessment'],
                ['Retain', 'recall'],
              ].map(([n, kind], i) => (
                <div className="listrow" key={kind}>
                  <span className="mark smallmark">{i + 1}</span>
                  <div className="grow">
                    <b>{n}</b>
                    <small>{tasks.filter((t) => t.kind === kind).length} scheduled activities</small>
                  </div>
                </div>
              ))}
            </section>
          </>
        )}

        <Btn red onClick={() => setCustom(true)}>
          Generate personalized plan ↗
        </Btn>
      </Load>

      {custom && (
        <Modal title="Make the plan yours." onClose={() => setCustom(false)}>
          <Feedback a={a} />
          <label>
            Daily minutes
            <input
              type="number"
              min="15"
              max="180"
              value={settings.minutes}
              onChange={(e) => change('minutes', +e.target.value)}
            />
          </label>
          <label>
            Learning goal
            <select value={settings.goal} onChange={(e) => change('goal', e.target.value)}>
              <option value="balanced">Balanced</option>
              <option value="weak">Weak topic focus</option>
              <option value="exam">Exam preparation</option>
            </select>
          </label>
          <label>
            Subject
            <select value={settings.subject || ''} onChange={(e) => change('subject', e.target.value)}>
              <option value="">All subjects</option>
              {[...new Set((k.data?.topics || []).map((t) => t.subject))].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Planning days
            <input
              type="number"
              min="1"
              max="30"
              value={settings.days}
              onChange={(e) => change('days', +e.target.value)}
            />
          </label>
          <label>
            Optional exam date
            <input
              type="date"
              min={today()}
              value={settings.examDate || ''}
              onChange={(e) => change('examDate', e.target.value || null)}
            />
          </label>
          <Btn red disabled={a.busy} onClick={generate}>
            Apply &amp; rebuild plan
          </Btn>
        </Modal>
      )}

      {move && (
        <Modal title="Reschedule activity" onClose={() => setMove(null)}>
          <Feedback a={a} />
          <p>
            {move.title} · {move.minutes} minutes
          </p>
          <input
            type="date"
            min={today()}
            value={moveDate}
            onChange={(e) => setMoveDate(e.target.value)}
          />
          <Btn
            primary
            disabled={a.busy}
            onClick={() =>
              a.run(async () => {
                r.set(await patch(`/plan/tasks/${move._id}`, { date: moveDate }));
                setMove(null);
              })
            }
          >
            Move activity
          </Btn>
        </Modal>
      )}
    </>
  );
}
