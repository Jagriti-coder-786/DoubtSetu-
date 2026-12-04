import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeQuestionPapers,
  prioritizeImportantQuestions,
  evaluateMockExam,
} from '../server/exam-intelligence.js';

test('analyzeQuestionPapers marks empty input as syllabusBasedPrediction without fabricating history', () => {
  const res = analyzeQuestionPapers([]);
  assert.equal(res.hasHistoricalData, false);
  assert.equal(res.syllabusBasedPrediction, true);
  assert.equal(res.paperCount, 0);
});

test('analyzeQuestionPapers detects exact repeats and topic frequency', () => {
  const res = analyzeQuestionPapers([
    {
      year: 2023,
      questions: [
        { question: 'Explain the Waterfall Model.', topic: 'SDLC', module: 'Module 1', marks: 10 },
        { question: 'Define cohesion and coupling.', topic: 'Design', module: 'Module 3', marks: 5 },
      ],
    },
    {
      year: 2024,
      questions: [
        { question: 'Explain the Waterfall Model.', topic: 'SDLC', module: 'Module 1', marks: 10 },
      ],
    },
  ]);
  assert.equal(res.hasHistoricalData, true);
  assert.equal(res.repeatedQuestions.length, 1);
  assert.equal(res.repeatedQuestions[0].frequency, 2);
  assert.equal(res.topicFrequency[0].topic, 'SDLC');
});

test('prioritizeImportantQuestions labels syllabus predictions honestly when no history exists', () => {
  const prioritized = prioritizeImportantQuestions(
    [{ question: 'What is normalization?', topic: 'DBMS', marks: 5 }],
    analyzeQuestionPapers([])
  );
  assert.equal(prioritized[0].priority, 'High Priority');
  assert.equal(prioritized[0].historicalFrequency, null);
  assert.match(prioritized[0].whyImportant, /not guaranteed/i);
});

test('evaluateMockExam applies negative marking and computes topic/difficulty breakdown', () => {
  const result = evaluateMockExam({
    negativeMarking: 0.25,
    questions: [
      { id: 'q1', topic: 'SDLC', difficulty: 'easy', marks: 4, answer: 'Waterfall' },
      { id: 'q2', topic: 'SDLC', difficulty: 'hard', marks: 4, answer: 'Agile' },
      { id: 'q3', topic: 'Testing', difficulty: 'medium', marks: 4, answer: 'Unit' },
    ],
    responses: [
      { questionId: 'q1', answer: 'Waterfall' },
      { questionId: 'q2', answer: 'Spiral' },
    ],
  });
  assert.equal(result.totalScore, 3);
  assert.equal(result.correctCount, 1);
  assert.equal(result.incorrectCount, 1);
  assert.equal(result.unansweredCount, 1);
  assert.equal(result.accuracy, 50);
  assert.equal(result.topicBreakdown.SDLC.correct, 1);
  assert.equal(result.topicBreakdown.SDLC.total, 2);
});
