import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudyPlan,
  checkedEvidence,
  chunkPages,
  computeAttemptScore,
  cosineSimilarity,
  grade,
  hybridRetrieve,
  mastery,
  nextStage,
  retrieve,
  validateQuestions,
} from '../src/services/learning.js';

const chunks = chunkPages(
  [
    {
      page: 24,
      text: 'Database normalization reduces redundancy and prevents update anomalies in relational databases.',
    },
    {
      page: 25,
      text: 'First Normal Form requires atomic attribute values with no repeating groups across rows.',
    },
  ],
  'doc1'
);

test('page-aware chunking and lexical BM25 retrieval', () => {
  const hits = retrieve(chunks, 'database normalization');
  assert.equal(hits[0].page, 24);
  assert.equal(retrieve(chunks, 'quantum mechanics astrophysics').length, 0);
});

test('hybrid vector + lexical retrieval ranks semantically matching chunk', () => {
  const vecChunks = chunks.map((c, idx) => ({
    ...c,
    embedding: idx === 0 ? [0.9, 0.1, 0] : [0.1, 0.9, 0],
  }));
  const hits = hybridRetrieve(vecChunks, 'eliminating duplicate facts', [0.95, 0.05, 0], 2);
  assert.ok(hits.length >= 1);
  assert.equal(hits[0].page, 24);
  assert.ok(cosineSimilarity([1, 0], [1, 0]) > 0.99);
  assert.equal(hybridRetrieve(vecChunks, 'black hole thermodynamics', [0, 0, 1], 2).length, 0);
});

test('citation provenance rejects fabricated quotes and accepts verbatim excerpts', () => {
  assert.throws(() =>
    checkedEvidence([{ id: chunks[0].id, quote: 'invented fact not present in source' }], chunks)
  );
  assert.throws(() =>
    checkedEvidence([{ id: 'missing:1:0', quote: 'Database normalization reduces redundancy' }], chunks)
  );
  const verified = checkedEvidence(
    [{ id: chunks[0].id, quote: 'normalization reduces redundancy and prevents update anomalies' }],
    chunks
  );
  assert.equal(verified[0].page, 24);
  assert.equal(verified[0].documentId, 'doc1');
});

test('socratic stage gate enforces meaningful attempts and blocks skipping', () => {
  assert.throws(() => nextStage(0, 'x'));
  assert.throws(() => nextStage(0, 'aaaaaaaaaa'));
  assert.equal(nextStage(0, 'Repeated values in rows can conflict during updates'), 1);
  assert.equal(nextStage(1, 'Separating department attributes avoids duplicate phone numbers'), 2);
  assert.throws(() => nextStage(2, 'Cannot advance past final answer stage'));
  assert.ok(computeAttemptScore('Detailed reasoning about functional dependencies and lossless join', 'solid') >= 92);
});

test('deterministic 4-factor mastery renormalizes and sets spaced intervals', () => {
  const first = mastery(null, { accuracy: 80, independence: 80, hintControl: 80 });
  assert.equal(first.score, 80);
  assert.equal(first.intervalDays, 7);

  const improved = mastery(40, { accuracy: 90, independence: 90, hintControl: 90, delayedRecall: 90 });
  assert.equal(improved.score, 55); // 0.7*40 + 0.3*90
  assert.equal(improved.intervalDays, 1);

  const weak = mastery(40, { accuracy: 0, independence: 20, hintControl: 40 });
  assert.equal(weak.intervalDays, 0);

  const mastered = mastery(92, { accuracy: 100, independence: 95, hintControl: 100, delayedRecall: 100 });
  assert.ok(mastered.score >= 90);
  assert.equal(mastered.intervalDays, 14);
});

test('recall validation and grading', () => {
  const valid = validateQuestions(
    [
      {
        question: 'Why do we normalize relational tables?',
        options: ['Reduce redundancy', 'Delete all keys', 'Duplicate rows', 'Drop indexes'],
        correct: 0,
        explanation: 'Normalization removes redundant data and update anomalies.',
        citations: [{ id: chunks[0].id, quote: 'normalization reduces redundancy and prevents update anomalies' }],
      },
      {
        question: 'What does First Normal Form enforce?',
        options: ['No primary keys', 'Atomic values', 'Single table only', 'Null values'],
        correct: 1,
        explanation: '1NF requires atomic attribute values.',
        citations: [{ id: chunks[1].id, quote: 'First Normal Form requires atomic attribute values' }],
      },
    ],
    chunks
  );
  assert.equal(valid.length, 2);
  assert.equal(grade(valid, [0, 1]).accuracy, 100);
  assert.equal(grade(valid, [1, 1]).accuracy, 50);
  assert.throws(() => grade(valid, [0, 9]));
});

test('deterministic study planner prioritizes weak/due topics inside daily time budget', () => {
  const now = new Date();
  const plan = buildStudyPlan(
    [
      { subject: 'DBMS', topic: 'Normalization', score: 32, dueAt: now, intervalDays: 0 },
      { subject: 'DBMS', topic: 'SQL', score: 85, dueAt: new Date(+now + 7 * 86400000), intervalDays: 7 },
    ],
    [
      { subject: 'DBMS', topic: 'Normalization' },
      { subject: 'DBMS', topic: 'SQL' },
      { subject: 'DBMS', topic: 'Indexing' },
    ],
    30,
    now
  );
  assert.equal(plan.todayQueue[0].topic, 'Normalization');
  assert.ok(plan.plannedMinutes <= 30);
});
