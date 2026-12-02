import React, { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useApp } from '../context/AppContext.jsx';
import { BrandMark } from '../components/BrandMark.jsx';
import { InteractiveRecords } from '../components/InteractiveRecords.jsx';
import { KineticDiagram } from '../components/KineticDiagram.jsx';
import { LearningLoopDiagram } from '../components/LearningLoopDiagram.jsx';

gsap.registerPlugin(ScrollTrigger);

export function LandingPage() {
  const { user, setDemoMode, reduceMotion } = useApp();
  const navigate = useNavigate();
  const containerRef = useRef(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root || reduceMotion) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.from('.hero-reveal', {
        y: 18,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('.under-line', {
        scaleX: 0,
        duration: 0.65,
        delay: 0.2,
        ease: 'power3.out',
        clearProps: 'transform',
      });

      gsap.utils.toArray('.scroll-reveal').forEach((section) => {
        gsap.from(section, {
          y: 20,
          opacity: 0,
          duration: 0.5,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: section,
            start: 'top 86%',
            once: true,
          },
        });
      });
    }, root);

    return () => ctx.revert();
  }, [reduceMotion]);

  const enterSample = (targetPath) => {
    setDemoMode(true);
    navigate(targetPath);
  };

  return (
    <div ref={containerRef}>
      <nav className="nav between" aria-label="Primary navigation">
        <Link to="/" aria-label="DoubtSetu home" style={{ textDecoration: 'none' }}>
          <BrandMark />
        </Link>

        <div className="row">
          {user ? (
            <Link to="/dashboard" className="btn ghost">
              Dashboard
            </Link>
          ) : (
            <Link to="/auth" className="btn ghost">
              Sign in
            </Link>
          )}
          <button type="button" className="btn solid" onClick={() => enterSample('/dashboard')}>
            Try demo ↗
          </button>
        </div>
      </nav>

      <main>
        <section className="hero">
          <div>
            <div className="mono accent hero-reveal">Learning, not answer copying.</div>
            <h1 className="hero-reveal" style={{ marginTop: 20 }}>
              Make it
              <br />
              <span className="under">
                click.
                <span className="under-line" aria-hidden="true" />
              </span>
            </h1>
            <p className="hero-reveal">
              Work through your toughest concepts. Learn from your own notes, think independently
              and remember what matters.
            </p>
            <div className="row hero-reveal">
              <Link to={user ? '/dashboard' : '/auth'} className="btn action">
                Start learning ↗
              </Link>
              <button
                type="button"
                className="btn"
                onClick={() => enterSample('/study')}
              >
                Preview study room
              </button>
            </div>
          </div>

          <KineticDiagram />
        </section>

        <div className="band" aria-hidden="true">
          ✳ ASK.　✳ THINK.　✳ CONNECT.　✳ RECALL.
        </div>

        <section className="section scroll-reveal">
          <div className="mono accent">01 / A hands-on example</div>
          <h2 style={{ marginTop: 10 }}>Learn it by doing it.</h2>

          <div className="split">
            <div>
              <h3>
                One change.
                <br />
                Three problems?
              </h3>
              <p>
                Change a department phone number in a single row. What happens to the other student
                records?
              </p>
              <button
                type="button"
                className="btn solid"
                onClick={() => enterSample('/study')}
              >
                Explore the reasoning ↗
              </button>
            </div>

            <div>
              <b>Student records</b>
              <InteractiveRecords />
            </div>
          </div>
        </section>

        <section className="section scroll-reveal" style={{ paddingTop: 12 }}>
          <div className="mono accent">02 / Concept architecture</div>
          <h2 style={{ marginTop: 10 }}>From syllabus to lasting recall.</h2>
          <LearningLoopDiagram />
        </section>
      </main>
    </div>
  );
}
