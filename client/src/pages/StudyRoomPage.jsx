import React, { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { apiFetch } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { InteractiveRecords } from '../components/InteractiveRecords.jsx';
import { WorkspaceShell } from '../components/WorkspaceShell.jsx';

const PdfSourceViewer = lazy(() =>
  import('../components/PdfSourceViewer.jsx').then((m) => ({ default: m.PdfSourceViewer }))
);

const STAGE_LABELS = ['Hint', 'Explanation', 'Answer'];

const UNDERSTANDING_LABELS = {
  solid: 'Strong conceptual grasp',
  partial: 'Partial understanding — building bridge',
  needs_direction: 'Needs closer alignment — guided hint',
};

export function StudyRoomPage() {
  const {
    demoMode,
    subject,
    setSubject,
    topic,
    setTopic,
    availableTopics,
    sessions,
    activeSession,
    setActiveSession,
    demoSession,
    demoStage,
    setDemoStage,
    refreshWorkspace,
    runAction,
    reduceMotion,
    busy,
  } = useApp();

  const [question, setQuestion] = useState('');
  const [attempt, setAttempt] = useState('');
  const [sourcePage, setSourcePage] = useState(null);
  const [activeQuote, setActiveQuote] = useState('');

  const currentSession = demoMode ? demoSession : activeSession;
  const stage = currentSession?.stage ?? 0;
  const currentEntry = currentSession?.entries?.[stage];

  const selectedIdx = Math.max(
    0,
    availableTopics.findIndex((t) => t.subject === subject && t.topic === topic)
  );

  const handleTopicChange = (e) => {
    const item = availableTopics[Number(e.target.value)];
    if (item) {
      setSubject(item.subject);
      setTopic(item.topic);
    }
  };

  const handleStartDoubt = async (e) => {
    e.preventDefault();
    if (demoMode) return;
    await runAction(async () => {
      const created = await apiFetch('/study', {
        method: 'POST',
        body: { subject, topic, question },
      });
      setActiveSession(created);
      setQuestion('');
      setAttempt('');
      setSourcePage(null);
      await refreshWorkspace();
    });
  };

  const handleAdvance = async (e) => {
    e.preventDefault();
    if (demoMode) {
      setDemoStage((s) => Math.min(2, s + 1));
      setAttempt('');
      return;
    }
    if (!currentSession?._id) return;
    await runAction(async () => {
      const updated = await apiFetch(`/study/${currentSession._id}/advance`, {
        method: 'POST',
        body: { attempt },
      });
      setActiveSession(updated);
      setAttempt('');
      setSourcePage(null);
      await refreshWorkspace();
    });
  };

  const openCitation = async (citation) => {
    setActiveQuote(citation.quote || '');
    if (demoMode || citation.documentId === 'demo') {
      setSourcePage({
        documentId: 'demo',
        name: 'DBMS_Notes.pdf (Sample)',
        page: citation.page || 14,
        text:
          citation.quote +
          ' Separating repeating attributes into dedicated relations ensures updates occur in a single row.',
      });
      return;
    }
    await runAction(async () => {
      const data = await apiFetch(`/documents/${citation.documentId}/pages/${citation.page}`);
      setSourcePage(data);
    });
  };

  return (
    <WorkspaceShell title="Socratic Study Room">
      <div className="head">
        <div className="mono accent">Guided learning</div>
        <h2>Socratic study room.</h2>
        <p>
          Work through your reasoning stage-by-stage. DoubtSetu verifies every hint and answer
          against your uploaded syllabus notes.
        </p>
      </div>

      {!demoMode && (
        <form onSubmit={handleStartDoubt} className="frame">
          <div className="two">
            <div>
              <label htmlFor="study-topic">Syllabus topic</label>
              <select
                id="study-topic"
                name="topic"
                value={availableTopics.length ? selectedIdx : ''}
                onChange={handleTopicChange}
              >
                {availableTopics.length ? (
                  availableTopics.map((item, idx) => (
                    <option key={`${item.subject}-${item.topic}`} value={idx}>
                      {item.subject} / {item.topic}
                    </option>
                  ))
                ) : (
                  <option value="">Upload a syllabus PDF in Library first</option>
                )}
              </select>
            </div>

            {sessions.length > 0 && (
              <div>
                <label htmlFor="resume-select">Recent sessions</label>
                <select
                  id="resume-select"
                  value={activeSession?._id || ''}
                  onChange={(e) => {
                    const found = sessions.find((s) => s._id === e.target.value);
                    if (found) {
                      setActiveSession(found);
                      setSubject(found.subject);
                      setTopic(found.topic);
                      setSourcePage(null);
                    }
                  }}
                >
                  <option value="">New doubt</option>
                  {sessions.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.subject} · {s.topic} (Stage {s.stage + 1}/3)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <label htmlFor="study-question">Your doubt</label>
          <textarea
            id="study-question"
            name="question"
            required
            minLength={5}
            maxLength={1000}
            placeholder="Ask a conceptual question scoped to the selected syllabus topic..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />

          <div style={{ marginTop: 12 }} className="row">
            <button
              className="btn solid"
              type="submit"
              disabled={busy || !availableTopics.length}
            >
              Start guided session
            </button>
            {!availableTopics.length && (
              <Link to="/library" className="btn ghost">
                Go to Study Library →
              </Link>
            )}
          </div>
        </form>
      )}

      {currentSession ? (
        <>
          <div className="steps" role="list" aria-label="Socratic stages">
            {STAGE_LABELS.map((label, i) => {
              const stateClass = i === stage ? 'current' : i < stage ? 'done' : '';
              return (
                <div key={label} role="listitem" className={`step ${stateClass}`}>
                  {i === stage && !reduceMotion && (
                    <motion.span
                      layoutId="socratic-stage-marker"
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: 0,
                        height: 3,
                        background: 'var(--art)',
                      }}
                    />
                  )}
                  {i + 1}. {label}
                </div>
              );
            })}
          </div>

          <div className="study">
            <section>
              <div className="frame">
                <div className="between" style={{ marginBottom: 8 }}>
                  <span className="mono accent">
                    Step {stage + 1} · {STAGE_LABELS[stage]}
                  </span>
                  <span className="small">
                    {currentSession.subject} / {currentSession.topic}
                  </span>
                </div>

                <h3 style={{ margin: '10px 0 14px' }}>{currentSession.question}</h3>

                {currentEntry?.attemptFeedback && (
                  <div className="note" style={{ marginBottom: 14 }}>
                    <div className="mono accent" style={{ marginBottom: 4 }}>
                      {UNDERSTANDING_LABELS[currentEntry.understandingLevel] || 'Attempt evaluation'}
                    </div>
                    <p style={{ margin: 0 }}>{currentEntry.attemptFeedback}</p>
                    {currentEntry.misconception && (
                      <p style={{ margin: '6px 0 0', fontWeight: 700 }}>
                        Watch out: {currentEntry.misconception}
                      </p>
                    )}
                  </div>
                )}

                <p style={{ whiteSpace: 'pre-wrap', color: 'var(--ink)' }}>
                  {currentEntry?.text}
                </p>

                {demoMode && stage === 0 && (
                  <div style={{ marginTop: 16 }}>
                    <InteractiveRecords buttonLabel="Test phone change" />
                  </div>
                )}

                {stage < 2 ? (
                  <form onSubmit={handleAdvance} style={{ marginTop: 18 }}>
                    <label htmlFor="study-attempt">Your reasoning (unlocks next stage)</label>
                    <textarea
                      id="study-attempt"
                      name="attempt"
                      minLength={8}
                      maxLength={2000}
                      required
                      placeholder="Explain your thinking in at least two words before continuing..."
                      value={attempt}
                      onChange={(e) => setAttempt(e.target.value)}
                    />
                    <div className="row" style={{ marginTop: 12 }}>
                      <button className="btn action" type="submit" disabled={busy}>
                        {stage === 0 ? 'Continue to explanation' : 'Reveal final answer'} →
                      </button>
                      {demoMode && stage > 0 && (
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => setDemoStage(0)}
                        >
                          Restart sample stages
                        </button>
                      )}
                    </div>
                  </form>
                ) : (
                  <div style={{ marginTop: 18 }}>
                    <div className="note">
                      Guided reasoning complete. Test independent retention with Active Recall.
                    </div>
                    <div className="row">
                      <Link
                        to="/recall"
                        className="btn action"
                        onClick={() => {
                          setSubject(currentSession.subject);
                          setTopic(currentSession.topic);
                        }}
                      >
                        Start active recall ↗
                      </Link>
                      {demoMode && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => setDemoStage(0)}
                        >
                          Replay sample session
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {(currentSession.entries || []).length > 1 && (
                <div style={{ marginTop: 16 }}>
                  <div className="mono" style={{ marginBottom: 8 }}>
                    Earlier unlocked stages
                  </div>
                  {currentSession.entries.slice(0, -1).map((entry, idx) => (
                    <div key={idx} className="frame" style={{ marginBottom: 10 }}>
                      <div className="mono accent">
                        Step {idx + 1} · {entry.label || STAGE_LABELS[idx]}
                      </div>
                      <p style={{ marginBottom: 0 }}>{entry.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <aside className="source">
              <h3>Source notebook</h3>
              <p className="small">
                Every stage cites verbatim passages. Open a citation to inspect the original PDF page.
              </p>

              {(currentEntry?.citations || []).map((c, idx) => (
                <div key={`${c.id}-${idx}`} className="frame" style={{ marginTop: 12 }}>
                  <div className="mono">Page {c.page}</div>
                  <p style={{ color: 'var(--ink)' }}>&ldquo;{c.quote}&rdquo;</p>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => openCitation(c)}
                  >
                    Read source · Page {c.page} ↗
                  </button>
                </div>
              ))}

              {sourcePage && (
                <Suspense fallback={<div className="frame" style={{ marginTop: 14 }}>Loading source viewer…</div>}>
                  <PdfSourceViewer
                    sourcePage={sourcePage}
                    activeQuote={activeQuote}
                    onClose={() => setSourcePage(null)}
                  />
                </Suspense>
              )}
            </aside>
          </div>
        </>
      ) : (
        <div className="frame" style={{ marginTop: 20 }}>
          <p style={{ margin: 0 }}>
            Select a syllabus topic above and ask a doubt to start a grounded 3-stage Socratic
            session.
          </p>
        </div>
      )}
    </WorkspaceShell>
  );
}
