import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ClipboardCheck, HelpCircle } from 'lucide-react';
import { api, post } from '../api';
import { useApp } from '../context/AppContext.jsx';
import {
  Btn,
  Empty,
  Feedback,
  fmt,
  Head,
  Load,
  Meter,
  Metrics,
  Orbit,
  useAction,
  useLoad,
} from '../components/UiPrimitives.jsx';
import { ExamWorkspace } from '../components/AcademicTools.jsx';

const FORMAT_OPTIONS = [
  ['mcq', 'Multiple choice'],
  ['tf', 'True / False'],
  ['msq', 'Multiple select'],
  ['fill_blank', 'Fill in the blank'],
  ['numeric', 'Numerical'],
  ['short', 'Short answer'],
  ['descriptive', 'Descriptive'],
  ['application', 'Application-based'],
  ['programming', 'Programming (AI rubric review)'],
  ['mixed', 'Mixed assessment'],
];

export function AssessmentsPage() {
  const [mode, setMode] = useState('practice');
  return (
    <>
      <div className="segments">
        <button className={mode === 'practice' ? 'selected' : ''} onClick={() => setMode('practice')}>
          Practice sessions
        </button>
        <button className={mode === 'exam' ? 'selected' : ''} onClick={() => setMode('exam')}>
          Mock examinations
        </button>
      </div>
      {mode === 'practice' ? <PracticeAssessments /> : <ExamWorkspace />}
    </>
  );
}

function PracticeAssessments() {
  const { user } = useApp();
  const r = useLoad('/documents');
  const hist = useLoad('/quizzes');
  const [params] = useSearchParams();

  const [doc, setDoc] = useState(params.get('doc') || '');
  const [topic, setTopic] = useState(params.get('topicId') || '');
  const [count, setCount] = useState(5);
  const [level, setLevel] = useState(
    { easy: 1, medium: 2, hard: 3, adaptive: 2 }[user.preferences.difficulty] || 2
  );
  const [adaptive, setAdaptive] = useState(user.preferences.difficulty === 'adaptive');
  const [format, setFormat] = useState('mcq');
  const [quiz, setQuiz] = useState(null);
  const [answer, setAnswer] = useState('');
  const [hintText, setHintText] = useState('');
  const [review, setReview] = useState(false);

  const a = useAction();

  const ready = (r.data || []).filter((d) => d.status === 'ready');
  const selected = ready.find((d) => d._id === doc);

  const start = () =>
    a.run(async () => {
      const q = await post('/quizzes', {
        documentId: doc,
        topicId: topic,
        count,
        level,
        adaptive,
        format,
      });
      setQuiz(q);
      setAnswer(q.question?.starterCode || '');
      setHintText(q.question?.hintRevealed || '');
      setReview(false);
    });

  const revealHint = () =>
    a.run(async () => {
      const res = await post(`/quizzes/${quiz.id}/hint`, {});
      setHintText(res.hint);
    });

  const gradeAnswer = () =>
    a.run(async () => {
      setQuiz(
        await post(`/quizzes/${quiz.id}/answer`, {
          answer,
          index: quiz.attempts.length,
        })
      );
      setReview(true);
      await hist.refresh();
    });

  const next = () =>
    a.run(async () => {
      const q = await post(`/quizzes/${quiz.id}/next`, {});
      setQuiz(q);
      setAnswer(q.question?.starterCode || '');
      setHintText(q.question?.hintRevealed || '');
      setReview(false);
    });

  const last = quiz?.attempts.at(-1);
  const score = quiz?.attempts.length
    ? Math.round((quiz.attempts.reduce((s, x) => s + x.score, 0) / quiz.attempts.length) * 100)
    : null;

  return (
    <>
      <Head
        eyebrow="Active recall / Learning intelligence"
        title={
          quiz
            ? quiz.status === 'complete'
              ? 'A clearer path forward.'
              : 'Think it through.'
            : 'Know what you know.'
        }
        description="Practice with purpose. Turn every mistake into understanding."
      />

      <Feedback a={a} />

      <Load r={r}>
        {!quiz ? (
          <>
            <div className="hero">
              <div>
                <h2>Make every question count.</h2>
                <p>Practice at a difficulty that responds to your performance.</p>
              </div>
              <Orbit>
                <ClipboardCheck size={36} />
              </Orbit>
            </div>

            {!ready.length ? (
              <Empty
                title="No indexed topics yet."
                text="Add a study document to generate assessments."
                link="/library"
                label="Open library"
              />
            ) : (
              <section className="panel">
                <h2>Create assessment</h2>
                <label>
                  Study material
                  <select
                    value={doc}
                    onChange={(e) => {
                      setDoc(e.target.value);
                      setTopic('');
                    }}
                  >
                    <option value="">Select document</option>
                    {ready.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Topic
                  <select value={topic} onChange={(e) => setTopic(e.target.value)}>
                    <option value="">Select topic</option>
                    {selected?.topics.map((t) => (
                      <option key={t._id} value={t._id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Mode
                  <select
                    value={adaptive ? 'adaptive' : 'fixed'}
                    onChange={(e) => setAdaptive(e.target.value === 'adaptive')}
                  >
                    <option value="adaptive">Adaptive learning</option>
                    <option value="fixed">Fixed difficulty</option>
                  </select>
                </label>

                <div className="grid2">
                  <label>
                    Question type
                    <select value={format} onChange={(e) => setFormat(e.target.value)}>
                      {FORMAT_OPTIONS.map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Starting difficulty
                    <select value={level} onChange={(e) => setLevel(+e.target.value)}>
                      {['Easy', 'Medium', 'Hard'].map((x, i) => (
                        <option value={i + 1} key={x}>
                          {x}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label>
                  Number of questions
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={count}
                    onChange={(e) => setCount(+e.target.value)}
                  />
                </label>

                <Btn red disabled={!doc || !topic || a.busy || count < 1 || count > 20} onClick={start}>
                  Generate assessment ↗
                </Btn>
              </section>
            )}

            <section className="panel">
              <h2>Recent assessments</h2>
              <Load r={hist}>
                {(hist.data || []).map((q) => (
                  <div className="listrow" key={q.id}>
                    <div className="grow">
                      <b>{q.topic}</b>
                      <small>
                        {q.format} · {q.attempts.length}/{q.count} · {q.status}
                      </small>
                    </div>
                    <Btn
                      onClick={() =>
                        a.run(async () => {
                          const loaded = await api(`/quizzes/${q.id}`);
                          setQuiz(loaded);
                          setAnswer(loaded.question?.starterCode || '');
                          setHintText(loaded.question?.hintRevealed || '');
                          setReview(false);
                        })
                      }
                    >
                      Open
                    </Btn>
                  </div>
                ))}
                {!hist.data?.length && <p>No assessments yet.</p>}
              </Load>
            </section>
          </>
        ) : (
          <>
            <div className="panel">
              <div className="between">
                <b>
                  {quiz.topic} · {quiz.attempts.length}/{quiz.count} evaluated
                </b>
                <Btn
                  onClick={() => {
                    setQuiz(null);
                    hist.refresh();
                  }}
                >
                  Exit
                </Btn>
              </div>
              <Meter value={(quiz.attempts.length / quiz.count) * 100} />
            </div>

            {quiz.question && !review && (
              <section className="panel">
                <div className="row" style={{ marginBottom: 8 }}>
                  <div className="tag">{['', 'Easy', 'Medium', 'Hard'][quiz.question.level]}</div>
                  <div className="tag">{quiz.question.format}</div>
                </div>
                <h2>{quiz.question.question}</h2>
                {quiz.question.supplementary && <p className="tiny">Supplementary academic practice · syllabus scope</p>}

                {quiz.question.options?.length ? (
                  quiz.question.format === 'msq' ? (
                    quiz.question.options.map((o, i) => {
                      const chosen = String(answer || '').split('|').map((x) => x.trim()).includes(o);
                      return (
                        <button
                          key={i}
                          className={`choice ${chosen ? 'selected' : ''}`}
                          onClick={() => {
                            const parts = new Set(
                              String(answer || '').split('|').map((x) => x.trim()).filter(Boolean)
                            );
                            if (parts.has(o)) parts.delete(o);
                            else parts.add(o);
                            setAnswer([...parts].join('|'));
                          }}
                        >
                          {chosen ? '☑ ' : '☐ '}
                          {String.fromCharCode(65 + i)}. {o}
                        </button>
                      );
                    })
                  ) : (
                    quiz.question.options.map((o, i) => (
                      <button
                        key={i}
                        className={`choice ${answer === o ? 'selected' : ''}`}
                        onClick={() => setAnswer(o)}
                      >
                        {String.fromCharCode(65 + i)}. {o}
                      </button>
                    ))
                  )
                ) : quiz.question.format === 'programming' ? (
                  <textarea
                    className="code-editor"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder="Write your JavaScript solution here…"
                  />
                ) : (
                  <textarea
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder={
                      quiz.question.format === 'fill_blank'
                        ? 'Type the missing term or phrase…'
                        : 'Write your answer…'
                    }
                  />
                )}

                {hintText && (
                  <div className="message" style={{ marginTop: 10 }}>
                    <b>Source hint:</b> {hintText}
                  </div>
                )}

                <div className="row" style={{ marginTop: 12 }}>
                  <Btn primary disabled={!answer.trim() || a.busy} onClick={gradeAnswer}>
                    Check my answer ↗
                  </Btn>
                  {!hintText && (
                    <Btn disabled={a.busy} onClick={revealHint}>
                      <HelpCircle size={15} /> Show hint
                    </Btn>
                  )}
                </div>
              </section>
            )}

            {(review || (!quiz.question && quiz.status === 'active')) && last && (
              <section className="panel">
                <div className="eyebrow accent">Evaluated answer</div>
                <h2>
                  {Math.round(last.score * 100)}% ·{' '}
                  {last.score === 1 ? 'Correct' : 'Review this concept'}
                </h2>
                <p>{last.feedback}</p>
                <p>
                  <b>Expected answer:</b> {last.correctAnswer}
                </p>
                <div className="sources">
                  {last.citations.map((c, i) => (
                    <Link className="tag" key={i} to={`/reader/${c.documentId}?page=${c.page}`}>
                      Source p. {c.page} ↗
                    </Link>
                  ))}
                </div>
                {quiz.status === 'active' && (
                  <>
                    <p>Next target: {['', 'Easy', 'Medium', 'Hard'][quiz.level]}</p>
                    <Btn primary disabled={a.busy} onClick={next}>
                      Next question →
                    </Btn>
                  </>
                )}
              </section>
            )}

            {quiz.status === 'complete' && (
              <>
                <Metrics
                  items={[
                    ['Accuracy', fmt(score), 'Actual evaluated answers'],
                    ['Attempted', quiz.attempts.length, 'Questions'],
                    [
                      'Correct',
                      quiz.attempts.filter((t) => t.score === 1).length,
                      'Full credit',
                    ],
                  ]}
                />
                <section className="panel">
                  <h2>Review your answers</h2>
                  {quiz.attempts.map((q, i) => (
                    <details key={i}>
                      <summary>
                        {i + 1}. {q.question} · {Math.round(q.score * 100)}%
                      </summary>
                      <p>Your answer: {q.answer}</p>
                      <p>Expected: {q.correctAnswer}</p>
                      <p>{q.feedback}</p>
                    </details>
                  ))}
                  <div className="row" style={{ marginTop: 12 }}>
                    <Link className="btn primary" to="/memory">
                      View updated memory map ↗
                    </Link>
                    <Btn onClick={() => setQuiz(null)}>New assessment</Btn>
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </Load>
    </>
  );
}
