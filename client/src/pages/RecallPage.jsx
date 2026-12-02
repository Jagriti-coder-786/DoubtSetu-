import React, { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { WorkspaceShell } from '../components/WorkspaceShell.jsx';

const PdfSourceViewer = lazy(() =>
  import('../components/PdfSourceViewer.jsx').then((m) => ({ default: m.PdfSourceViewer }))
);

export function RecallPage() {
  const {
    demoMode,
    subject,
    setSubject,
    topic,
    setTopic,
    availableTopics,
    demoRecallQuestions,
    setDemoMastery,
    activeSession,
    refreshWorkspace,
    runAction,
    busy,
  } = useApp();

  const [recallSession, setRecallSession] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [sourcePage, setSourcePage] = useState(null);
  const [activeQuote, setActiveQuote] = useState('');

  const questions = demoMode ? demoRecallQuestions : recallSession?.questions || null;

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

  const handleStartRecall = async (e) => {
    e.preventDefault();
    if (demoMode) return;
    await runAction(async () => {
      const data = await apiFetch('/recall', {
        method: 'POST',
        body: {
          subject,
          topic,
          sessionId: activeSession?._id || null,
        },
      });
      setRecallSession(data);
      setAnswers({});
      setResult(null);
      setSourcePage(null);
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!questions) return;
    const answerArray = questions.map((_, i) => answers[i]);
    if (answerArray.some((a) => !Number.isInteger(a))) return;

    if (demoMode) {
      const graded = questions.map((q, i) => ({
        question: q.question,
        options: q.options,
        selected: answerArray[i],
        answer: q.correct,
        correct: answerArray[i] === q.correct,
        explanation: q.explanation,
        citations: q.citations,
      }));
      const accuracy = Math.round(
        (100 * graded.filter((r) => r.correct).length) / graded.length
      );
      let updatedScore = accuracy;
      setDemoMastery((prev) =>
        prev.map((m) => {
          if (m.subject === 'DBMS' && m.topic === 'Normalization') {
            updatedScore = Math.round(0.7 * m.score + 0.3 * (0.45 * accuracy + 0.55 * 80));
            return { ...m, score: updatedScore, accuracyAvg: accuracy };
          }
          return m;
        })
      );
      setResult({
        accuracy,
        results: graded,
        mastery: {
          score: updatedScore,
          accuracy,
          independence: 82,
          hintControl: 85,
          delayedRecall: null,
          intervalDays: updatedScore < 40 ? 0 : updatedScore < 60 ? 1 : 3,
        },
      });
      return;
    }

    await runAction(async () => {
      const res = await apiFetch(`/recall/${recallSession.id}/submit`, {
        method: 'POST',
        body: { answers: answerArray },
      });
      setResult(res);
      await refreshWorkspace();
    });
  };

  const resetAssessment = () => {
    setRecallSession(null);
    setAnswers({});
    setResult(null);
    setSourcePage(null);
  };

  const openCitation = async (citation) => {
    setActiveQuote(citation.quote || '');
    if (demoMode || citation.documentId === 'demo') {
      setSourcePage({
        documentId: 'demo',
        name: 'DBMS_Notes.pdf (Sample)',
        page: citation.page || 14,
        text: citation.quote,
      });
      return;
    }
    await runAction(async () => {
      const data = await apiFetch(`/documents/${citation.documentId}/pages/${citation.page}`);
      setSourcePage(data);
    });
  };

  return (
    <WorkspaceShell title="Active Recall">
      <div className="head">
        <div className="mono accent">Independent practice</div>
        <h2>Recall what matters.</h2>
        <p>
          Retrieve concepts from memory without looking at your notes, then inspect verified
          source explanations.
        </p>
      </div>

      {!questions ? (
        <form onSubmit={handleStartRecall} className="frame">
          <label htmlFor="recall-topic">Topic</label>
          <select
            id="recall-topic"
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

          <div className="row" style={{ marginTop: 14 }}>
            <button
              className="btn action"
              type="submit"
              disabled={busy || !availableTopics.length}
            >
              Generate recall questions
            </button>
            {!availableTopics.length && (
              <Link to="/library" className="btn ghost">
                Go to Study Library →
              </Link>
            )}
          </div>
        </form>
      ) : result ? (
        <div className="frame">
          <div className="between" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div>
              <div className="mono">Assessment complete</div>
              <div className="number accent" style={{ marginTop: 8 }}>
                {result.accuracy}%
              </div>
              <p>
                Updated topic mastery: <strong>{result.mastery.score}%</strong> · Next review in{' '}
                <strong>{result.mastery.intervalDays} day(s)</strong>
              </p>
            </div>

            <div className="row">
              <div className="frame" style={{ padding: '10px 14px' }}>
                <div className="mono">Independence</div>
                <b>{result.mastery.independence ?? '—'}%</b>
              </div>
              <div className="frame" style={{ padding: '10px 14px' }}>
                <div className="mono">Hint control</div>
                <b>{result.mastery.hintControl ?? '—'}%</b>
              </div>
            </div>
          </div>

          <div className="line" />

          {result.results.map((r, idx) => (
            <div key={idx} className="note">
              <div className="between">
                <b>
                  {r.correct ? 'Correct' : 'Review'} · {r.question}
                </b>
              </div>
              <p style={{ marginTop: 6 }}>
                <strong>Answer:</strong> {r.options[r.answer]}
              </p>
              {r.explanation && <p>{r.explanation}</p>}
              {(r.citations || []).map((c, cIdx) => (
                <button
                  key={cIdx}
                  type="button"
                  className="btn ghost"
                  style={{ minHeight: 34, padding: '4px 10px', fontSize: 12 }}
                  onClick={() => openCitation(c)}
                >
                  Verify citation · Page {c.page} ↗
                </button>
              ))}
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

          <div className="row" style={{ marginTop: 18 }}>
            <Link to="/memory" className="btn action">
              View memory map ↗
            </Link>
            <button type="button" className="btn" onClick={resetAssessment}>
              New assessment
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          {questions.map((q, i) => (
            <section key={i} className="frame" style={{ marginBottom: 16 }}>
              <div className="mono accent">
                Question {i + 1} / {questions.length}
              </div>
              <h3 style={{ margin: '12px 0' }}>{q.question}</h3>
              {q.options.map((opt, j) => {
                const checked = answers[i] === j;
                return (
                  <label key={j} className={`opt ${checked ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name={`q${i}`}
                      value={j}
                      required
                      checked={checked}
                      onChange={() => setAnswers((prev) => ({ ...prev, [i]: j }))}
                    />
                    <span>{opt}</span>
                  </label>
                );
              })}
            </section>
          ))}

          <div className="row">
            <button className="btn action" type="submit" disabled={busy}>
              Submit assessment
            </button>
            {!demoMode && (
              <button type="button" className="btn ghost" onClick={resetAssessment}>
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
    </WorkspaceShell>
  );
}
