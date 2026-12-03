import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, Moon, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Brand, Btn, Meter, Orbit } from '../components/UiPrimitives.jsx';

export function LandingPage() {
  const { dark, toggleTheme, user } = useApp();
  const [stage, setStage] = useState(0);

  return (
    <div className="landing">
      <header className="landingnav">
        <Brand />
        <div className="row">
          <Btn onClick={toggleTheme} aria-label="Switch theme">
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </Btn>
          <Link className="btn primary" to={user ? '/dashboard' : '/auth'}>
            {user ? 'Workspace' : 'Sign in'} <ArrowUpRight size={15} />
          </Link>
        </div>
      </header>

      <section className="landinghero">
        <motion.div initial={{ y: 12 }} animate={{ y: 0 }}>
          <div className="eyebrow accent">● Learning, rethought.</div>
          <h1>
            Less doubt.
            <br />
            More <span>clarity.</span>
          </h1>
          <p>
            Go beyond memorizing. Understand your syllabus, find your weak spots, and build
            knowledge that stays.
          </p>
          <div className="row">
            <Link className="btn primary" to={user ? '/dashboard' : '/auth'}>
              Start learning <ArrowUpRight size={16} />
            </Link>
            <a className="btn" href="#features">
              Explore ↓
            </a>
          </div>
        </motion.div>

        <div className="landingart">
          <Orbit />
          <div className="float f1">▤ Understand</div>
          <div className="float f2">✳ Practice</div>
          <div className="float f3">◫ Remember</div>
          <span className="eyebrow fig">FIG. 01 — THE LEARNING LOOP</span>
        </div>
      </section>

      <div className="strip">
        <span>01 / Source-grounded</span>
        <span>02 / Socratic learning</span>
        <span>03 / Adaptive recall</span>
      </div>

      <section className="landsection" id="features">
        <div className="eyebrow accent">Built around the way you learn</div>
        <h2>
          Understanding is
          <br />
          the real advantage.
        </h2>
        <div className="grid3">
          {[
            ['01', 'Start with your syllabus.', 'Turn your PDFs and notes into a connected learning experience.'],
            ['02', 'Think beyond the answer.', 'Guided hints, explanations and source-grounded answers.'],
            ['03', 'Know what to revisit.', 'Discover weak concepts and reinforce them with personalized revision.'],
          ].map(([n, t, d]) => (
            <article className="panel feature" key={n}>
              <div className="eyebrow">{n} / Learning</div>
              <span className="featureicon">{n === '01' ? '▤' : n === '02' ? '✳' : '◫'}</span>
              <h3>{t}</h3>
              <p>{d}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landsection mutedbg">
        <div className="eyebrow accent">Illustrative lesson</div>
        <h2>
          Don&apos;t just get answers.
          <br />
          Discover them.
        </h2>
        <div className="panel">
          <h3>Why do databases use primary keys?</h3>
          <div className="segments">
            {['Hint', 'Explanation', 'Answer'].map((s, i) => (
              <button key={s} className={i === stage ? 'selected' : ''} onClick={() => setStage(i)}>
                {s}
              </button>
            ))}
          </div>
          <Meter value={((stage + 1) * 100) / 3} />
          <p>
            {
              [
                'What happens when two students share the same name?',
                'A unique ID lets the database distinguish individual records.',
                'A primary key uniquely identifies a row using non-null, unique values.',
              ][stage]
            }
          </p>
          <Btn primary onClick={() => setStage((stage + 1) % 3)}>
            {stage === 2 ? 'Restart example' : 'Reveal next stage'} →
          </Btn>
        </div>
      </section>

      <footer className="landingfoot">
        <Brand />
        <Link className="btn" to="/auth">
          Begin your journey ↗
        </Link>
      </footer>
    </div>
  );
}
