import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../context/AppContext.jsx';

const STAGES = [
  {
    id: 'syllabus',
    index: '01',
    title: 'Syllabus & Notes',
    summary: 'Upload your academic syllabus and study notes. Topics are extracted verbatim with page-level vector & keyword indexing.',
    detail: 'Out-of-syllabus questions are blocked at retrieval time so every concept stays tied to your coursework.',
  },
  {
    id: 'socratic',
    index: '02',
    title: 'Guided Reasoning',
    summary: 'DoubtSetu responds with a source-grounded hint first — never dumping a copy-paste answer before you think.',
    detail: 'Write your reasoning at each stage. Your attempt is evaluated before the explanation and synthesis unlock.',
  },
  {
    id: 'recall',
    index: '03',
    title: 'Active Recall',
    summary: 'Generate retrieval questions directly from verified textbook excerpts with explanations for every option.',
    detail: 'Your accuracy, independent reasoning, hint reliance, and delayed retention all feed into mastery.',
  },
  {
    id: 'atlas',
    index: '04',
    title: 'Memory Atlas',
    summary: 'Inspect your concept heatmap across subjects and follow an adaptive spaced-repetition schedule.',
    detail: 'Topics below threshold queue up automatically inside your daily minute budget.',
  },
];

export function LearningLoopDiagram() {
  const [activeId, setActiveId] = useState('socratic');
  const { reduceMotion } = useApp();
  const current = STAGES.find((s) => s.id === activeId) || STAGES[0];

  return (
    <div className="split" style={{ marginTop: 22 }}>
      <div>
        <div className="mono accent">Interactive Concept Loop</div>
        <h3 style={{ marginTop: 10 }}>Click any stage to trace the workflow.</h3>

        <svg
          viewBox="0 0 420 210"
          width="100%"
          style={{ marginTop: 18, maxHeight: 220, display: 'block' }}
          role="img"
          aria-label="DoubtSetu four-stage learning loop diagram"
        >
          {/* Connecting paths */}
          <path
            d="M 65 70 L 165 70 L 255 70 L 355 70"
            fill="none"
            stroke="var(--edge)"
            strokeWidth="2"
            strokeDasharray="5 5"
          />
          <path
            d="M 355 95 C 355 165, 65 165, 65 95"
            fill="none"
            stroke="var(--art)"
            strokeWidth="2.5"
            strokeDasharray="4 4"
          />

          {STAGES.map((stage, i) => {
            const cx = 65 + i * 96.6;
            const cy = 70;
            const isSelected = stage.id === activeId;
            return (
              <g
                key={stage.id}
                onClick={() => setActiveId(stage.id)}
                style={{ cursor: 'pointer' }}
                role="button"
                tabIndex={0}
                aria-label={`${stage.index} ${stage.title}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveId(stage.id);
                  }
                }}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 30 : 25}
                  fill={isSelected ? 'var(--ink)' : 'var(--paper)'}
                  stroke={isSelected ? 'var(--art)' : 'var(--edge)'}
                  strokeWidth={isSelected ? 3 : 1.5}
                />
                <text
                  x={cx}
                  y={cy + 5}
                  textAnchor="middle"
                  fontFamily="monospace"
                  fontSize="13"
                  fontWeight="700"
                  fill={isSelected ? 'var(--bg)' : 'var(--ink)'}
                >
                  {stage.index}
                </text>
                <text
                  x={cx}
                  y={cy + 48}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="var(--ink)"
                >
                  {stage.title.split(' ')[0]}
                </text>
              </g>
            );
          })}

          <text x="210" y="182" textAnchor="middle" fontFamily="monospace" fontSize="10" fill="var(--muted)">
            CONTINUOUS RETRIEVAL &amp; SPACED REVISION
          </text>
        </svg>

        <div className="row" style={{ marginTop: 12 }}>
          {STAGES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`btn ${s.id === activeId ? 'solid' : ''}`}
              onClick={() => setActiveId(s.id)}
            >
              {s.index}. {s.title}
            </button>
          ))}
        </div>
      </div>

      <motion.div
        key={current.id}
        initial={reduceMotion ? false : { opacity: 0, x: 8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2 }}
      >
        <div className="mono accent">Stage {current.index}</div>
        <h3 style={{ marginTop: 10 }}>{current.title}</h3>
        <p style={{ color: 'var(--ink)', fontWeight: 600, marginTop: 14 }}>{current.summary}</p>
        <div className="note" style={{ background: 'var(--paper)' }}>
          {current.detail}
        </div>
      </motion.div>
    </div>
  );
}
