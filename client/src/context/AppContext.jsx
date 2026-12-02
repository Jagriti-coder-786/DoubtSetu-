import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../lib/api.js';
import {
  DEMO_MASTERY_INITIAL,
  DEMO_RECALL_QUESTIONS,
  DEMO_SESSION_ENTRIES,
  DEMO_SUBJECTS,
  DEMO_TOPICS,
} from '../lib/demoData.js';

const AppContext = createContext(null);

export const ROUTES = [
  { path: '/', label: 'Landing', num: 0 },
  { path: '/auth', label: 'Login / Signup', num: 1 },
  { path: '/dashboard', label: 'Dashboard', num: 2 },
  { path: '/library', label: 'Study Library', num: 3 },
  { path: '/study', label: 'Socratic Study Room', num: 4 },
  { path: '/recall', label: 'Active Recall', num: 5 },
  { path: '/memory', label: 'Memory & Planner', num: 6 },
  { path: '/settings', label: 'Profile & Settings', num: 7 },
];

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [demoMode, setDemoMode] = useState(false);

  const [theme, setTheme] = useState('light');
  const [reduceMotion, setReduceMotion] = useState(false);
  const [notice, setNotice] = useState(null); // { type: 'info'|'error', text: string }
  const [busyCount, setBusyCount] = useState(0);

  const [subject, setSubject] = useState('DBMS');
  const [topic, setTopic] = useState('Normalization');

  const [docs, setDocs] = useState([]);
  const [masteryList, setMasteryList] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [plannerData, setPlannerData] = useState(null);
  const [activeSession, setActiveSession] = useState(null);

  // Sample workspace mutable state
  const [demoMastery, setDemoMastery] = useState(DEMO_MASTERY_INITIAL);
  const [demoStage, setDemoStage] = useState(0);
  const [demoTasks, setDemoTasks] = useState(() => new Set());
  const [demoTarget, setDemoTarget] = useState(45);
  const [demoName, setDemoName] = useState('Student');

  const busy = busyCount > 0;

  const showNotice = useCallback((text, type = 'info') => {
    setNotice(text ? { text, type } : null);
  }, []);

  const clearNotice = useCallback(() => setNotice(null), []);

  const runAction = useCallback(async (fn) => {
    setBusyCount((c) => c + 1);
    setNotice(null);
    try {
      return await fn();
    } catch (err) {
      setNotice({ text: err.message || 'Something went wrong.', type: 'error' });
      throw err;
    } finally {
      setBusyCount((c) => Math.max(0, c - 1));
    }
  }, []);

  const refreshWorkspace = useCallback(async () => {
    const [d, m, s, p] = await Promise.all([
      apiFetch('/documents'),
      apiFetch('/mastery'),
      apiFetch('/study'),
      apiFetch('/planner'),
    ]);
    setDocs(d);
    setMasteryList(m);
    setSessions(s);
    setPlannerData(p);

    const readyTopics = d
      .filter((doc) => doc.kind === 'syllabus' && doc.status === 'ready')
      .flatMap((doc) => (doc.topics || []).map((t) => ({ subject: doc.subject, topic: t.name })));

    if (readyTopics.length) {
      setSubject((prevSub) => {
        const stillValid = readyTopics.some((x) => x.subject === prevSub);
        return stillValid ? prevSub : readyTopics[0].subject;
      });
      setTopic((prevTopic) => {
        const stillValid = readyTopics.some((x) => x.topic === prevTopic);
        return stillValid ? prevTopic : readyTopics[0].topic;
      });
    } else if (d.length) {
      setSubject((prev) => (d.some((x) => x.subject === prev) ? prev : d[0].subject));
    }
  }, []);

  // Poll documents while any uploaded PDF is queued or processing
  useEffect(() => {
    if (demoMode || !user) return;
    const hasPending = docs.some((d) => d.status === 'queued' || d.status === 'processing');
    if (!hasPending) return;
    const timer = setInterval(() => {
      refreshWorkspace().catch(() => {});
    }, 1500);
    return () => clearInterval(timer);
  }, [docs, demoMode, user, refreshWorkspace]);

  // Initial session hydration (uses /auth/session to avoid unauthenticated 401 console noise)
  useEffect(() => {
    let active = true;
    apiFetch('/auth/session')
      .then(async (res) => {
        if (!active || !res?.authenticated || !res?.user) return;
        const u = res.user;
        setUser(u);
        setTheme(u.theme === 'dark' ? 'dark' : 'light');
        setReduceMotion(Boolean(u.reduceMotion));
        await refreshWorkspace();
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, [refreshWorkspace]);

  const availableTopics = useMemo(() => {
    if (demoMode) {
      return DEMO_SUBJECTS.flatMap((s) => DEMO_TOPICS[s].map((t) => ({ subject: s, topic: t })));
    }
    const list = [];
    const seen = new Set();
    for (const d of docs) {
      if (d.kind === 'syllabus' && d.status === 'ready') {
        for (const t of d.topics || []) {
          const key = `${d.subject}::${t.name}`;
          if (!seen.has(key)) {
            seen.add(key);
            list.push({
              subject: d.subject,
              topic: t.name,
              unit: t.unit || 'General',
              chapter: t.chapter || 'Core Topics',
              summary: t.summary || '',
              evidence: t.evidence || [],
            });
          }
        }
      }
    }
    return list;
  }, [demoMode, docs]);

  const subjectsList = useMemo(() => {
    if (demoMode) return DEMO_SUBJECTS;
    return [...new Set(docs.map((d) => d.subject))];
  }, [demoMode, docs]);

  const effectiveMastery = useMemo(() => {
    return demoMode ? demoMastery : masteryList;
  }, [demoMode, demoMastery, masteryList]);

  const effectiveUser = useMemo(() => {
    if (demoMode) {
      return {
        name: demoName,
        email: 'sample@doubtsetu.local',
        target: demoTarget,
        theme,
        reduceMotion,
        streakDays: 4,
        totalStudyMinutes: 135,
      };
    }
    return user;
  }, [demoMode, demoName, demoTarget, theme, reduceMotion, user]);

  const toggleTheme = useCallback(async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (user && !demoMode) {
      try {
        const updated = await apiFetch('/profile', { method: 'PATCH', body: { theme: next } });
        setUser(updated);
      } catch {
        // Keep local preference even if offline
      }
    }
  }, [theme, user, demoMode]);

  const setThemeExplicit = useCallback(
    async (nextTheme) => {
      setTheme(nextTheme);
      if (user && !demoMode) {
        try {
          const updated = await apiFetch('/profile', {
            method: 'PATCH',
            body: { theme: nextTheme },
          });
          setUser(updated);
        } catch {
          // ignore
        }
      }
    },
    [user, demoMode]
  );

  const toggleReduceMotion = useCallback(async () => {
    const next = !reduceMotion;
    setReduceMotion(next);
    if (user && !demoMode) {
      try {
        const updated = await apiFetch('/profile', {
          method: 'PATCH',
          body: { reduceMotion: next },
        });
        setUser(updated);
      } catch {
        // ignore
      }
    }
  }, [reduceMotion, user, demoMode]);

  const demoSession = useMemo(
    () => ({
      _id: 'demo-session',
      subject: 'DBMS',
      topic: 'Normalization',
      question: 'Why do we need database normalization?',
      stage: demoStage,
      entries: DEMO_SESSION_ENTRIES.slice(0, demoStage + 1),
      attempts: [],
      hintsUsed: 1,
      independenceScore: 82,
    }),
    [demoStage]
  );

  const value = {
    user,
    effectiveUser,
    authChecked,
    demoMode,
    setDemoMode,
    setUser,
    theme,
    setTheme: setThemeExplicit,
    toggleTheme,
    reduceMotion,
    toggleReduceMotion,
    notice,
    showNotice,
    clearNotice,
    busy,
    runAction,
    subject,
    setSubject,
    topic,
    setTopic,
    docs,
    masteryList,
    effectiveMastery,
    sessions,
    plannerData,
    activeSession,
    setActiveSession,
    availableTopics,
    subjectsList,
    refreshWorkspace,
    // Demo helpers
    demoMastery,
    setDemoMastery,
    demoStage,
    setDemoStage,
    demoSession,
    demoRecallQuestions: DEMO_RECALL_QUESTIONS,
    demoTasks,
    setDemoTasks,
    demoTarget,
    setDemoTarget,
    demoName,
    setDemoName,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
