import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { WorkspaceShell } from '../components/WorkspaceShell.jsx';

export function DashboardPage() {
  const {
    demoMode,
    effectiveUser,
    effectiveMastery,
    sessions,
    plannerData,
    demoStage,
    availableTopics,
    setActiveSession,
    setSubject,
    setTopic,
  } = useApp();
  const navigate = useNavigate();

  const avgMastery = effectiveMastery.length
    ? Math.round(
        effectiveMastery.reduce((sum, item) => sum + item.score, 0) / effectiveMastery.length
      )
    : null;

  const dueTopics = effectiveMastery
    .filter((x) => (demoMode ? x.score < 50 : Date.parse(x.dueAt) <= Date.now() || x.score < 40))
    .sort((a, b) => a.score - b.score);

  const latestSession = demoMode
    ? { subject: 'DBMS', topic: 'Normalization', question: 'Why normalize?', stage: demoStage }
    : sessions[0] || null;

  const progressPct = latestSession ? ((latestSession.stage + 1) / 3) * 100 : 0;
  const analytics = plannerData?.analytics || {
    streakDays: effectiveUser?.streakDays || 0,
    totalStudyMinutes: effectiveUser?.totalStudyMinutes || 0,
    sessionsCount: demoMode ? 3 : sessions.length,
    recallsCount: demoMode ? 6 : 0,
    syllabusTopicsCount: availableTopics.length,
  };

  return (
    <WorkspaceShell title="Dashboard">
      <div className="head">
        <div className="mono accent">Your study agenda</div>
        <h2>Make today count, {effectiveUser?.name || 'Student'}.</h2>
        <p>A focused check-in on the concepts that need your attention.</p>
      </div>

      <div className="split">
        <div>
          <div className="mono accent">
            {latestSession ? `Resume / ${latestSession.subject}` : 'Study session'}
          </div>
          <h3 style={{ fontSize: 'clamp(28px, 3.6vw, 38px)', margin: '14px 0' }}>
            {latestSession ? latestSession.topic : 'Start with a doubt.'}
          </h3>
          <p>
            {latestSession
              ? `${latestSession.question} · Stage ${latestSession.stage + 1} of 3`
              : availableTopics.length
                ? 'Choose any syllabus topic in the Study Room to begin guided reasoning.'
                : 'Upload your syllabus and study notes in the Library to unlock guided study.'}
          </p>

          <div
            className="meter"
            role="meter"
            aria-label="Study session stage progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progressPct)}
          >
            <i style={{ width: `${progressPct}%` }} />
          </div>

          <div className="row" style={{ marginTop: 14 }}>
            <button
              type="button"
              className="btn solid"
              onClick={() => {
                if (!demoMode && latestSession) {
                  setActiveSession(latestSession);
                  setSubject(latestSession.subject);
                  setTopic(latestSession.topic);
                }
                navigate(availableTopics.length || demoMode ? '/study' : '/library');
              }}
            >
              {latestSession
                ? 'Continue session ↗'
                : availableTopics.length
                  ? 'Open study room ↗'
                  : 'Go to library ↗'}
            </button>
            <Link to="/recall" className="btn">
              Active recall
            </Link>
          </div>
        </div>

        <div>
          <div className="mono">Overall mastery</div>
          <svg
            viewBox="0 0 150 140"
            width="100%"
            style={{ maxHeight: 165 }}
            role="img"
            aria-label={`Overall mastery ${avgMastery === null ? 'not yet measured' : avgMastery + ' percent'}`}
          >
            <circle
              cx="75"
              cy="67"
              r="50"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.2"
              strokeWidth="12"
            />
            <circle
              cx="75"
              cy="67"
              r="50"
              fill="none"
              stroke="var(--action)"
              strokeWidth="12"
              strokeDasharray={`${(avgMastery || 0) * 3.14} 314`}
              transform="rotate(-90 75 67)"
            />
            <text
              x="75"
              y="75"
              fill="currentColor"
              fontSize="28"
              fontWeight="900"
              textAnchor="middle"
            >
              {avgMastery === null ? '—' : `${avgMastery}%`}
            </text>
          </svg>

          <div className="three" style={{ marginTop: 8 }}>
            <div>
              <div className="mono">Tracked</div>
              <b>{effectiveMastery.length}</b>
            </div>
            <div>
              <div className="mono">Streak</div>
              <b>{analytics.streakDays}d</b>
            </div>
            <div>
              <div className="mono">Minutes</div>
              <b>{analytics.totalStudyMinutes}m</b>
            </div>
          </div>
        </div>
      </div>

      <div className="line" />

      <div className="between">
        <h3>Today&apos;s revision</h3>
        <Link to="/memory" className="btn ghost">
          Full planner →
        </Link>
      </div>

      {dueTopics.length ? (
        dueTopics.slice(0, 8).map((item, i) => (
          <div key={`${item.subject}-${item.topic}`} className="rowline">
            <span className="index">{i + 1}</span>
            <div>
              <b>{item.topic}</b>
              <div className="small">
                {item.subject} · {item.score}% mastery
              </div>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setSubject(item.subject);
                  setTopic(item.topic);
                  navigate('/recall');
                }}
              >
                Recall
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setSubject(item.subject);
                  setTopic(item.topic);
                  navigate('/memory');
                }}
              >
                Inspect ↗
              </button>
            </div>
          </div>
        ))
      ) : (
        <p>
          No topics currently due. Complete an active recall assessment to populate your spaced
          repetition queue.
        </p>
      )}
    </WorkspaceShell>
  );
}
