import test from 'node:test';
import assert from 'node:assert/strict';
import {
  topicSections,
  grounded,
  validateItems,
  publicExam,
  objectiveScore,
  nextReview,
  partialField,
  verifyObjectiveKeys,
} from '../server/academic-core.js';
import { cosine, hybridRank } from '../server/retrieval.js';

const ctx = [
  { id: 'a', documentId: 'd', page: 1, text: 'Normalization reduces redundancy and prevents anomalies.' },
  { id: 'b', documentId: 'd', page: 2, text: 'Atomicity means all operations succeed or none take effect.' },
];
const item = {
  title: 'Which database design technique reduces redundant data?',
  body: 'Normalization reduces redundancy.',
  evidence: [{ chunkId: 'a', quote: 'Normalization reduces redundancy' }],
  format: 'mcq',
  options: ['Normalization', 'Isolation', 'Durability', 'Atomicity'],
  answer: 'Normalization',
  marks: 2,
};

test('topic coverage partitions indexed pages', () => {
  const doc = { topics: [{ _id: '1', page: 1, name: 'Normalization' }, { _id: '2', page: 2, name: 'Transactions' }] };
  assert.deepEqual(
    topicSections(doc, ctx).map((x) => x.context.map((c) => c.id)),
    [['a'], ['b']]
  );
  assert.equal(topicSections(doc, ctx, '2')[0].id, '2');
  assert.throws(() => topicSections(doc, ctx, 'unknown'));
});

test('same-page syllabus topics receive the available evidence', () => {
  assert.equal(
    topicSections({ topics: [{ _id: '1', page: 1, name: 'A' }, { _id: '2', page: 1, name: 'B' }] }, ctx)[1]
      .context.length,
    2
  );
});

test('exact source quote resolves trusted page metadata', () => {
  assert.deepEqual(grounded(item.evidence, ctx), [
    { chunkId: 'a', documentId: 'd', page: 1, excerpt: 'Normalization reduces redundancy' },
  ]);
});

test('invented citations and fabricated passages rejected', () => {
  assert.throws(() => grounded([{ chunkId: 'fake', quote: 'Normalization reduces redundancy' }], ctx));
  assert.throws(() => grounded([{ chunkId: 'a', quote: 'Atomicity means all operations' }], ctx));
  assert.throws(() => grounded([], ctx));
  assert.throws(() => grounded([{ chunkId: 'a', quote: 'reduces' }], ctx));
});

test('exact generated count enforced', () => {
  assert.equal(validateItems('exam', [item], ctx, 1).length, 1);
  assert.throws(() => validateItems('exam', [item], ctx, 2));
});

test('duplicate stems rejected across case and whitespace', () => {
  assert.throws(() =>
    validateItems('questions', [item, { ...item, title: ' WHICH DATABASE DESIGN TECHNIQUE reduces redundant data? ' }], ctx, 2)
  );
});

test('duplicate equivalent choices and invalid answer keys rejected', () => {
  assert.throws(() =>
    validateItems('exam', [{ ...item, options: ['A', ' a ', 'B', 'C'], answer: 'A' }], ctx, 1)
  );
  assert.throws(() => validateItems('exam', [{ ...item, answer: 'unlisted' }], ctx, 1));
  assert.throws(() => validateItems('exam', [{ ...item, marks: 0 }], ctx, 1));
});

test('invalid true false labels and numerical keys rejected', () => {
  assert.throws(() =>
    validateItems('exam', [{ ...item, format: 'tf', options: ['Yes', 'No'], answer: 'Yes' }], ctx, 1)
  );
  assert.throws(() =>
    validateItems('exam', [{ ...item, format: 'numeric', options: [], answer: 'not a number' }], ctx, 1)
  );
});

test('non-question content omits answer keys', () => {
  const x = validateItems('notes', [{...item, body: "## Definition and purpose\nDatabase normalization organizes relational data to reduce needless duplication and prevent anomalies. The design process examines functional dependencies between attributes and chooses relations that express distinct facts. A normalized design helps keep data changes consistent.\n## Functional dependencies\nA functional dependency means one set of attributes determines another. Candidate keys uniquely identify records. Second normal form requires non-prime attributes to depend on the whole candidate key, not only part of a composite key. Third normal form places additional restrictions on dependencies involving non-key determinants.\n## Worked example\nSuppose an enrollment table contains student ID, course ID, course title and grade. The course title depends on course ID alone, so storing it in every enrollment repeats the same fact. Separating course information from enrollments lets a title change once while the enrollment table retains the grade for each student and course pair."}], ctx, 1)[0];
  assert.equal(x.title, item.title);
  assert.ok(!('answer' in x));
});

test('exam answers, explanations and citations hidden until completion', () => {
  const e = {
    _id: 'e',
    title: 'Exam',
    status: 'active',
    deadline: new Date(5000),
    answers: { 0: 'Isolation' },
    items: [{ ...item, citations: grounded(item.evidence, ctx) }],
  };
  for (const status of ['active', 'grading']) {
    const q = publicExam({ ...e, status }, 6000);
    assert.equal(q.expired, true);
    assert.equal(q.total, 2);
    for (const key of ['answer', 'body', 'citations', 'result', 'evidence']) {
      assert.ok(!(key in q.items[0]));
    }
    assert.ok(!('earned' in q));
  }
});

test('complete exam exposes evaluated result and marks', () => {
  const q = publicExam(
    { _id: 'e', title: 'Exam', status: 'complete', deadline: new Date(5000), items: [item], results: [{ score: 0.5, feedback: 'Partial credit' }] },
    0
  );
  assert.equal(q.earned, 1);
  assert.equal(q.items[0].answer, item.answer);
});

test('objective grading covers blank, choice, fill, msq and numeric', () => {
  assert.equal(objectiveScore(item, ''), 0);
  assert.equal(objectiveScore(item, item.answer), 1);
  assert.equal(objectiveScore(item, 'Isolation'), 0);
  assert.equal(objectiveScore({ ...item, format: 'fill', options: [], answer: 'First Normal Form' }, ' first  normal form '), 1);
  assert.equal(objectiveScore({ ...item, format: 'msq', options: ['A', 'B', 'C', 'D'], answer: 'A|C' }, 'C|A'), 1);
  assert.equal(objectiveScore({ ...item, format: 'msq', options: ['A', 'B', 'C', 'D'], answer: 'A|C' }, 'A'), 0);
  assert.equal(objectiveScore({ ...item, format: 'numeric', options: [], answer: '0' }, ''), 0);
  assert.equal(objectiveScore({ ...item, format: 'numeric', options: [], answer: '0.5' }, '0.50'), 1);
  assert.equal(objectiveScore({ ...item, format: 'short', options: [] }, 'some answer'), null);
});

test('review intervals use actual ratings and do not create mastery', () => {
  assert.equal(nextReview('known', 10, 0).interval, 20);
  assert.equal(nextReview('known', 40, 0).interval, 60);
  assert.equal(nextReview('missed', 40, 0).interval, 1);
  assert.equal(+nextReview('difficult', 10, 0).due, 6 * 86400000);
  assert.throws(() => nextReview('fake'));
});

test('streaming partial text renders actual fragments safely', () => {
  assert.equal(partialField('{"hint":"Start with', 'hint'), 'Start with');
  assert.equal(partialField('{"hint":"Line\\nnext\\u0021","answer":"secret"}', 'hint'), 'Line\nnext!');
  assert.equal(partialField('{"hint":"partial\\u00', 'hint'), 'partial');
  assert.equal(partialField('{"answer":"secret"}', 'hint'), '');
  assert.equal(partialField('{"hint":"A \\"quote\\""}', 'hint'), 'A "quote"');
});

test('blind verifier rejects key disagreement and missing solutions', () => {
  assert.ok(verifyObjectiveKeys([item], [{ index: 0, answer: item.answer }]));
  assert.throws(() => verifyObjectiveKeys([item], [{ index: 0, answer: 'Isolation' }]));
  assert.throws(() => verifyObjectiveKeys([item], []));
  assert.throws(() => verifyObjectiveKeys([item], [{ index: 1, answer: item.answer }]));
});

test('semantic retrieval ranks matching vectors and supports lexical fallback', () => {
  const chunks = [
    { id: 'a', text: 'first topic', embedding: [0, 1] },
    { id: 'b', text: 'second topic', embedding: [1, 0] },
  ];
  assert.equal(hybridRank(chunks, 'unmatched', [1, 0], 1)[0].id, 'b');
  assert.equal(hybridRank(chunks, 'first', null, 1)[0].id, 'a');
  assert.equal(cosine([1, 0], [1, 0]), 1);
  assert.equal(cosine([1], [1, 0]), 0);
});
