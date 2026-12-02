import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { apiFetch } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { WorkspaceShell } from '../components/WorkspaceShell.jsx';

const heatColor = (v) =>
  v >= 80 ? '#a9bfd0' : v >= 60 ? '#dce5ed' : v >= 40 ? '#f5c58d' : '#f49d85';

const masteryTier = (v) =>
  v < 40
    ? 'Weak · Review today'
    : v < 60
      ? 'Learning'
      : v < 80
        ? 'Developing'
        : 'Strong';

export function MemoryPlannerPage() {
  const {
    demoMode,
    effectiveUser,
    effectiveMastery,
    plannerData,
    subject,
    topic,
    setSubject,
    setTopic,
    setActiveSession,
    demoTasks,
    setDemoTasks,
    refreshWorkspace,
    runAction,
    reduceMotion,
  } = useApp();

  const navigate = useNavigate();
  const [selectedPair, setSelectedPair] = useState([subject, topic]);

  const selectedEntry = useMemo(() => {
    return (
      effectiveMastery.find(
        (x) => x.subject === selectedPair[0] && x.topic === selectedPair[1]
      ) || effectiveMastery[0]
    );
  }, [effectiveMastery, selectedPair]);

  const groups = useMemo(
    () => [...new Set(effectiveMastery.map((x) => x.subject))],
    [effectiveMastery]
  );

  const planQueue = useMemo(() => {
    if (!demoMode && plannerData?.plan?.todayQueue) {
      return plannerData.plan.todayQueue;
    }
    const target = effectiveUser?.target || 45;
    const sorted = [...effectiveMastery]
      .filter((x) => x.score < 70 || demoTasks.has(`${x.subject}::${x.topic}`))
      .sort((a, b) => a.score - b.score);
    let mins = 0;
    const out = [];
    for (const item of sorted) {
      const est = item.score < 50 ? 15 : 10;
      if (mins + est <= target || out.length === 0) {
        out.push({
          subject: item.subject,
          topic: item.topic,
          score: item.score,
          estimatedMinutes: est,
          mode: item.score < 50 ? 'Guided Study + Recall' : 'Active Recall',
          reason:
            item.score < 40
              ? 'Weak mastery — immediate reinforcement needed'
              : 'Developing concept — strengthen recall',
          completed: demoTasks.has(`${item.subject}::${item.topic}`),
        });
        mins += est;
      }
      if (out.length >= 6) break;
    }
    return out;
  }, [demoMode, plannerData, effectiveUser, effectiveMastery, demoTasks]);

  const plannedMinutes = demoMode
    ? planQueue.reduce((s, x) => s + x.estimatedMinutes, 0)
    : plannerData?.plan?.plannedMinutes ?? 0;

  const targetMinutes = effectiveUser?.target || 45;

  const toggleTask = async (item) => {
    const nextVal = !item.completed;
    if (demoMode) {
      setDemoTasks((prev) => {
        const copy = new Set(prev);
        const key = `${item.subject}::${item.topic}`;
        if (nextVal) copy.add(key);
        else copy.delete(key);
        return copy;
      });
      return;
    }
    await runAction(async () => {
      await apiFetch('/planner/toggle', {
        method: 'POST',
        body: { subject: item.subject, topic: item.topic, completed: nextVal },
      });
      await refreshWorkspace();
    });
  };

  return (
    <WorkspaceShell title="Memory & Planner">
      <div className="head">
        <div className="mono accent">Concept atlas</div>
        <h2>Map your memory.</h2>
        <p>
          Track deterministic topic mastery across recall accuracy, independent reasoning, hint
          control, and spaced retention.
        </p>
      </div>

      <h3>Topic mastery matrix</h3>

      {groups.length > 0 ? (
        groups.map((g) => {
          const items = effectiveMastery.filter((x) => x.subject === g);
          return (
            <div key={g} className="matrix">
              <b className="small" style={{ color: 'var(--ink)' }}>
                {g}
              </b>
              {items.slice(0, 8).map((x, idx) => {
                const isSelected = selectedEntry?.subject === x.subject && selectedEntry?.topic === x.topic;
                return (
                  <motion.button
                    key={`${x.subject}-${x.topic}`}
                    type="button"
                    className={`cell ${isSelected ? 'selected' : ''}`}
                    title={`${x.topic} · ${x.score}%`}
                    aria-label={`${x.topic} ${x.score} percent`}
                    style={{ background: heatColor(x.score) }}
                    initial={reduceMotion ? false : { scale: 0.94 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: idx * 0.015, duration: 0.16 }}
                    onClick={() => setSelectedPair([x.subject, x.topic])}
                  >
                    {x.score}
                  </motion.button>
                );
              })}
            </div>
          );
        })
      ) : (
        <p>No assessed topics yet. Complete an Active Recall check to populate your heatmap.</p>
      )}

      <div className="row" style={{ marginTop: 10 }}>
        {[
          [34, 'Weak (<40)'],
          [48, 'Learning (40–59)'],
          [65, 'Developing (60–79)'],
          [85, 'Strong (80+)'],
        ].map(([v, label]) => (
          <span key={label} className="small" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <i
              style={{
                display: 'inline-block',
                width: 12,
                height: 12,
                border: '1px solid #202020',
                background: heatColor(v),
              }}
            />
            {label}
          </span>
        ))}
      </div>

      {selectedEntry && (
        <motion.div
          key={`${selectedEntry.subject}-${selectedEntry.topic}`}
          layout={!reduceMotion}
          className="frame"
          style={{ marginTop: 22 }}
        >
          <div className="between" style={{ flexWrap: 'wrap' }}>
            <div>
              <div className="mono accent">{selectedEntry.subject}</div>
              <h3 style={{ marginTop: 4 }}>{selectedEntry.topic}</h3>
              <p style={{ marginBottom: 0 }}>{masteryTier(selectedEntry.score)}</p>
            </div>
            <div className="number">{selectedEntry.score}%</div>
          </div>

          <div
            className="meter"
            role="meter"
            aria-label="Selected topic mastery"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={selectedEntry.score}
          >
            <i style={{ width: `${selectedEntry.score}%` }} />
          </div>

          <div className="two" style={{ marginTop: 14, gap: 12 }}>
            <div className="frame" style={{ padding: 12 }}>
              <div className="mono">Recall accuracy</div>
              <b>{selectedEntry.accuracyAvg ?? selectedEntry.score}%</b>
            </div>
            <div className="frame" style={{ padding: 12 }}>
              <div className="mono">Independent reasoning</div>
              <b>{selectedEntry.independenceAvg ?? '—'}%</b>
            </div>
            <div className="frame" style={{ padding: 12 }}>
              <div className="mono">Hint control</div>
              <b>{selectedEntry.hintDependencyScore ?? '—'}%</b>
            </div>
            <div className="frame" style={{ padding: 12 }}>
              <div className="mono">Next review interval</div>
              <b>{selectedEntry.intervalDays ?? 0} day(s)</b>
            </div>
          </div>

          <div className="row" style={{ marginTop: 16 }}>
            <button
              type="button"
              className="btn solid"
              onClick={() => {
                setSubject(selectedEntry.subject);
                setTopic(selectedEntry.topic);
                navigate('/recall');
              }}
            >
              Practice recall ↗
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setSubject(selectedEntry.subject);
                setTopic(selectedEntry.topic);
                setActiveSession(null);
                navigate('/study');
              }}
            >
              Guided study ↗
            </button>
          </div>
        </motion.div>
      )}

      <div className="line" />

      <div className="between" style={{ flexWrap: 'wrap' }}>
        <h3>Personalized revision plan</h3>
        <span className="mono">
          {plannedMinutes} / {targetMinutes} min daily budget
        </span>
      </div>

      {planQueue.length > 0 ? (
        planQueue.map((item) => (
          <div key={`${item.subject}-${item.topic}`} className="rowline">
            <button
              type="button"
              className="index"
              aria-label={`Mark ${item.topic} as ${item.completed ? 'incomplete' : 'completed'}`}
              onClick={() => toggleTask(item)}
              style={{
                background: item.completed ? 'var(--ink)' : 'var(--paper)',
                color: item.completed ? 'var(--bg)' : 'var(--ink)',
              }}
            >
              {item.completed ? '✓' : '→'}
            </button>

            <div>
              <b style={{ textDecoration: item.completed ? 'line-through' : 'none' }}>
                {item.topic}
              </b>
              <div className="small">
                {item.subject} · {item.mode} · {item.estimatedMinutes} min
                {item.score !== null && item.score !== undefined ? ` · ${item.score}%` : ' · New'}
              </div>
              <div className="small">{item.reason}</div>
            </div>

            <button
              type="button"
              className="btn ghost"
              onClick={() => setSelectedPair([item.subject, item.topic])}
            >
              Inspect
            </button>
          </div>
        ))
      ) : (
        <p>No revisions currently due within your daily schedule.</p>
      )}
    </WorkspaceShell>
  );
}
