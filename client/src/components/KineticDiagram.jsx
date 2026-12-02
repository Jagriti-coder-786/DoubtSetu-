import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useApp } from '../context/AppContext.jsx';

export function KineticDiagram({ caption = 'FIG. 01 / THE CONNECTION', footer = 'THAT MOMENT IT CLICKS.' }) {
  const wheelRef = useRef(null);
  const tweenRef = useRef(null);
  const { reduceMotion } = useApp();

  useEffect(() => {
    const el = wheelRef.current;
    if (!el || reduceMotion) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      tweenRef.current = gsap.to(el, {
        rotation: 360,
        duration: 28,
        repeat: -1,
        ease: 'none',
        svgOrigin: '150 140',
      });
    }, wheelRef);

    return () => {
      tweenRef.current = null;
      ctx.revert();
    };
  }, [reduceMotion]);

  const handleEnter = () => {
    if (tweenRef.current && !reduceMotion) {
      gsap.to(tweenRef.current, { timeScale: 3.5, duration: 0.4 });
    }
  };

  const handleLeave = () => {
    if (tweenRef.current && !reduceMotion) {
      gsap.to(tweenRef.current, { timeScale: 1, duration: 0.6 });
    }
  };

  return (
    <div
      className="art"
      aria-hidden="true"
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
    >
      <svg viewBox="0 0 300 280">
        <g fill="none" stroke="currentColor" opacity="0.55">
          <circle cx="150" cy="140" r="112" strokeDasharray="3 7" />
          <circle cx="150" cy="140" r="125" strokeDasharray="18 10" />
          <path d="M12 140H288M150 5V275" strokeDasharray="3 7" />
          <circle cx="38" cy="140" r="4" fill="currentColor" />
          <circle cx="262" cy="140" r="4" fill="currentColor" />
          <circle cx="150" cy="28" r="4" fill="currentColor" />
          <circle cx="150" cy="252" r="4" fill="currentColor" />
        </g>

        <g ref={wheelRef} fill="#e94d29">
          {[0, 45, 90, 135].map((angle) => (
            <rect
              key={angle}
              x="135"
              y="40"
              width="30"
              height="200"
              rx="15"
              transform={`rotate(${angle} 150 140)`}
            />
          ))}
          <circle cx="150" cy="140" r="36" fill="#f7f6f2" />
          <circle cx="150" cy="140" r="15" fill="#202020" />
        </g>

        <text x="12" y="17" fill="currentColor" fontFamily="monospace" fontSize="9">
          {caption}
        </text>
        <text x="12" y="268" fill="currentColor" fontFamily="monospace" fontSize="10">
          {footer}
        </text>
      </svg>
    </div>
  );
}
