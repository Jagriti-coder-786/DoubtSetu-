import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mastery,
  nextDifficulty,
  makePlan,
  chunksFromPages,
  retrieve,
  cosineSimilarity,
  validateCitations,
} from '../server/learning.js';

const now = Date.parse('2026-01-10T12:00:00Z');
const day = 86400000;
const attempt = (score, d = 0, extra = {}) => ({
  score,
  at: new Date(now - d * day),
  difficulty: 2,
  hints: 0,
  ...extra,
});

test('unassessed does not mean zero mastery', () =>
  assert.deepEqual(mastery([], now), {
    score: null,
    accuracy: null,
    count: 0,
    last: null,
    due: null,
    confidence: 'none',
    retention: null,
    hintRate: null,
  }));

test('successful medium recall updates mastery and accuracy', () => {
  const m = mastery([attempt(1)], now);
  assert.equal(m.score, 100);
  assert.equal(m.accuracy, 100);
  assert.equal(m.count, 1);
  assert.equal(m.retention, 100);
  assert.equal(+m.due, now + 7 * day);
});

test('incorrect attempts are real zero evidence', () =>
  assert.equal(mastery([attempt(0)], now).score, 0));

test('partial credit produces a bounded score', () =>
  assert.equal(mastery([attempt(0.5)], now).score, 50));

test('retention estimate declines as time elapses', () =>
  assert.ok(mastery([attempt(1, 14)], now).score < mastery([attempt(1)], now).score));

test('recent recall weighs more than older recall', () =>
  assert.ok(
    mastery([attempt(0, 25), attempt(1)], now).score >
      mastery([attempt(1, 25), attempt(0)], now).score
  ));

test('hint usage reduces independent evidence and tracks hintRate', () => {
  const hinted = mastery([attempt(1, 0, { hints: 2 })], now);
  assert.ok(hinted.score < mastery([attempt(1)], now).score);
  assert.equal(hinted.hintRate, 2);
});

test('invalid and future attempts excluded', () =>
  assert.equal(mastery([attempt(2), attempt(1, -1)], now).count, 0));

test('difficulty adjustment bounded', () => {
  assert.equal(nextDifficulty(1, 0), 1);
  assert.equal(nextDifficulty(3, 1), 3);
  assert.equal(nextDifficulty(2, 1), 3);
  assert.equal(nextDifficulty(2, 0.2), 1);
  assert.equal(nextDifficulty(2, 0.6), 2);
});

const topics = [
  { id: 'a', documentId: 'd', name: 'Weak', score: 18, due: new Date(now - day) },
  { id: 'b', documentId: 'd', name: 'Strong', score: 90, due: new Date(now + day * 40) },
  { id: 'c', documentId: 'd', name: 'Unassessed', score: null, due: null },
];

test('planner puts weak due topic before new topics', () => {
  const p = makePlan(topics, { minutes: 30, days: 7 }, now);
  assert.equal(p[0].topicId, 'a');
  assert.equal(p[0].kind, 'review');
  assert.ok(p.some((t) => t.topicId === 'c' && t.kind === 'assessment'));
  assert.ok(!p.some((t) => t.topicId === 'b'));
});

test('planner obeys every daily budget', () => {
  for (const minutes of [15, 30, 45, 90]) {
    const p = makePlan(topics, { minutes, days: 7 }, now);
    for (const d of new Set(p.map((t) => t.date))) {
      assert.ok(p.filter((t) => t.date === d).reduce((s, t) => s + t.minutes, 0) <= minutes);
    }
  }
});

test('planner respects exam deadline and horizon', () => {
  const p = makePlan(topics, { minutes: 30, days: 7, examDate: '2026-01-11' }, now);
  assert.ok(p.every((t) => t.date <= '2026-01-11'));
});

test('planner preserves completed task records', () => {
  const t = {
    topicId: 'a',
    documentId: 'd',
    title: 'Weak',
    date: '2026-01-10',
    kind: 'review',
    minutes: 15,
    done: true,
  };
  assert.ok(makePlan(topics, { minutes: 30 }, now, [t]).some((x) => x.done && x.topicId === 'a'));
});

test('planner respects prerequisites penalty ordering', () => {
  const prereqTopics = [
    { id: '1', documentId: 'd', name: 'Foundations', score: null, due: null, prerequisites: [] },
    { id: '2', documentId: 'd', name: 'Advanced', score: null, due: null, prerequisites: ['Foundations'] },
  ];
  const p = makePlan(prereqTopics, { minutes: 15, days: 2 }, now);
  assert.equal(p[0].topicId, '1');
});

test('empty syllabus creates empty plan', () => assert.deepEqual(makePlan([], {}, now), []));

test('chunk extraction preserves page and text boundaries', () => {
  const p = chunksFromPages(
    [
      { page: 2, text: 'abcdefghij' },
      { page: 4, text: 'xyz' },
    ],
    6,
    2
  );
  assert.deepEqual(p, [
    { page: 2, text: 'abcdef' },
    { page: 2, text: 'efghij' },
    { page: 4, text: 'xyz' },
  ]);
});

test('empty page is not indexed', () => assert.deepEqual(chunksFromPages([{ page: 1, text: '  ' }]), []));

test('retrieval ranks matching chunks first (lexical and hybrid vector)', () => {
  const c = [
    { id: '1', text: 'operating systems memory paging', embedding: [0.1, 0.9, 0] },
    { id: '2', text: 'database normalization normalization', embedding: [0.9, 0.1, 0] },
  ];
  assert.equal(retrieve(c, 'Explain normalization', 1)[0].id, '2');
  assert.equal(retrieve(c, 'eliminating duplicate rows', 1, [0.95, 0.05, 0])[0].id, '2');
  assert.ok(cosineSimilarity([1, 0], [1, 0]) > 0.99);
});

test('citation references resolve only to retrieved chunks', () => {
  const c = [{ id: 'x', documentId: 'd', page: 7, text: 'Evidence' }];
  assert.deepEqual(validateCitations(['x', 'fake', 'x'], c), [
    { documentId: 'd', page: 7, excerpt: 'Evidence', chunkId: 'x' },
  ]);
});
