import React from 'react';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import {
  Activity,
  average,
  fmt,
  Head,
  isDue,
  Load,
  Meter,
  Metrics,
  Orbit,
  Empty,
  today,
  useLoad,
} from '../components/UiPrimitives.jsx';

export function DashboardPage() {
  const { user } = useApp();
  const r = useLoad('/dashboard');
  const d = r.data || {};
  const topics = d.topics || [];
  const tasks = (d.plan?.tasks || []).filter((t) => t.date === today() && !t.done);
  const weak = topics.filter((t) => t.score != null && t.score < 40).sort((a, b) => a.score - b.score);

  return (
    <>
      <Head
        eyebrow="Your learning space"
        title="Make today count."
        description={`Welcome back, ${user.name.split(' ')[0]}. A little understanding goes a long way.`}
      />

      <Load r={r}>
        <Metrics
          items={[
            ['Materials', d.docs?.length || 0, 'Study documents'],
            ['Mastery', fmt(average(topics)), 'Assessed topics'],
            ['Due today', topics.filter(isDue).length, 'Revision topics'],
          ]}
        />

        {!d.docs?.length ? (
          <Empty
            title="Your first step starts here."
            text="Upload your syllabus or study notes to begin."
            link="/library"
            label="Upload first PDF"
          />
        ) : (
          <>
            <div className="hero">
              <div>
                <div className="eyebrow accent">01 / Pick up where you left off</div>
                <h2>{d.lastChat?.title || weak[0]?.name || 'Explore your materials.'}</h2>
                <p>Continue your guided learning journey.</p>
                <Link
                  className="btn primary"
                  to={
                    d.lastChat
                      ? `/tutor?chat=${d.lastChat._id}`
                      : weak[0]
                        ? `/tutor?doc=${weak[0].documentId}&topic=${encodeURIComponent(weak[0].name)}`
                        : '/library'
                  }
                >
                  Resume learning ↗
                </Link>
              </div>
              <Orbit>{fmt(average(topics))}</Orbit>
            </div>

            <div className="grid2">
              <section className="panel">
                <div className="between">
                  <h2>Today&apos;s focus</h2>
                  <Link to="/planner">Full plan ↗</Link>
                </div>
                {tasks.length ? (
                  tasks.map((t) => (
                    <div className="listrow" key={t._id}>
                      <div>
                        <b>{t.title}</b>
                        <small>
                          {t.kind} · {t.minutes} min
                        </small>
                      </div>
                      <Link to="/planner">Open ↗</Link>
                    </div>
                  ))
                ) : (
                  <p>No planned tasks due today. Create your study plan.</p>
                )}
              </section>

              <section className="panel">
                <div className="between">
                  <h2>Topic mastery</h2>
                  <Link to="/memory">Map ↗</Link>
                </div>
                {topics
                  .filter((t) => t.score !== null)
                  .slice(0, 5)
                  .map((t) => (
                    <div key={t.id}>
                      <div className="between">
                        <span>{t.name}</span>
                        <b>{fmt(t.score)}</b>
                      </div>
                      <Meter value={t.score} />
                    </div>
                  ))}
                {!topics.some((t) => t.score !== null) && <p>Not assessed yet.</p>}
              </section>
            </div>

            <section className="panel">
              <div className="between">
                <h2>Your materials</h2>
                <Link className="btn" to="/library">
                  ＋ Add PDF
                </Link>
              </div>
              {d.docs.slice(0, 5).map((x) => (
                <div className="listrow" key={x._id}>
                  <FileText />
                  <div className="grow">
                    <b>{x.name}</b>
                    <small>
                      {x.status} · {x.topics.length} topics
                    </small>
                  </div>
                  <Link to={`/reader/${x._id}`}>Open ↗</Link>
                </div>
              ))}
            </section>

            <Activity activity={d.activity || []} />
          </>
        )}
      </Load>
    </>
  );
}
