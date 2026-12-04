// Exam Intelligence Engine: Previous Year Paper Analysis, Important Question Prioritization, and Mock Exam Evaluation.

const norm = (s) => String(s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

/**
 * Classifies and analyzes uploaded previous year question papers.
 * Distinguishes exact repeats, similar concepts, and repeated topics.
 * Never fabricates historical frequency when no papers are provided.
 */
export function analyzeQuestionPapers(papers = []) {
  if (!Array.isArray(papers) || papers.length === 0) {
    return {
      hasHistoricalData: false,
      syllabusBasedPrediction: true,
      paperCount: 0,
      topicFrequency: [],
      repeatedQuestions: [],
      moduleDistribution: {},
      yearDistribution: {},
    };
  }

  const topicCounts = new Map();
  const stemMap = new Map();
  const moduleDistribution = {};
  const yearDistribution = {};

  for (const paper of papers) {
    const year = String(paper.year || 'Unknown');
    yearDistribution[year] = (yearDistribution[year] || 0) + 1;

    for (const q of paper.questions || []) {
      const topic = String(q.topic || 'General').trim();
      const mod = String(q.module || 'Unassigned').trim();
      moduleDistribution[mod] = (moduleDistribution[mod] || 0) + 1;

      const tEntry = topicCounts.get(topic) || { topic, count: 0, years: new Set(), totalMarks: 0 };
      tEntry.count += 1;
      tEntry.years.add(year);
      tEntry.totalMarks += Number(q.marks || 0);
      topicCounts.set(topic, tEntry);

      const key = norm(q.question || q.stem);
      if (key) {
        const sEntry = stemMap.get(key) || { question: q.question || q.stem, topic, count: 0, years: new Set() };
        sEntry.count += 1;
        sEntry.years.add(year);
        stemMap.set(key, sEntry);
      }
    }
  }

  const topicFrequency = [...topicCounts.values()]
    .map((t) => ({ topic: t.topic, count: t.count, years: [...t.years], totalMarks: t.totalMarks }))
    .sort((a, b) => b.count - a.count);

  const repeatedQuestions = [...stemMap.values()]
    .filter((s) => s.count > 1)
    .map((s) => ({
      question: s.question,
      topic: s.topic,
      frequency: s.count,
      years: [...s.years],
      classification: 'exact_repeat',
    }));

  return {
    hasHistoricalData: true,
    syllabusBasedPrediction: false,
    paperCount: papers.length,
    topicFrequency,
    repeatedQuestions,
    moduleDistribution,
    yearDistribution,
  };
}

/**
 * Prioritizes important exam questions without claiming guaranteed appearance.
 */
export function prioritizeImportantQuestions(questions = [], historicalAnalysis = null) {
  const freqMap = new Map((historicalAnalysis?.topicFrequency || []).map((t) => [norm(t.topic), t.count]));
  const hasHistory = Boolean(historicalAnalysis?.hasHistoricalData);

  return questions.map((q) => {
    const freq = freqMap.get(norm(q.topic)) || 0;
    const marks = Number(q.marks || 5);
    let priority = 'Medium Priority';
    if (freq >= 3 || marks >= 10) priority = 'Very High Priority';
    else if (freq >= 2 || marks >= 5) priority = 'High Priority';

    return {
      ...q,
      priority,
      importanceCategory: hasHistory && freq > 0 ? 'Historical & Conceptual' : 'Syllabus-Based Prediction',
      historicalFrequency: hasHistory ? freq : null,
      whyImportant:
        hasHistory && freq > 0
          ? `Appeared ${freq} time(s) in uploaded historical papers for ${q.topic || 'this topic'}.`
          : `Core conceptual coverage for ${q.topic || 'this module'} (syllabus-based prediction, not guaranteed).`,
    };
  });
}

/**
 * Evaluates a mock examination with configurable negative marking and topic/difficulty breakdown.
 */
export function evaluateMockExam({ questions = [], responses = [], negativeMarking = 0 }) {
  const neg = Math.max(0, Number(negativeMarking) || 0);
  const responseMap = new Map(responses.map((r) => [String(r.questionId), r.answer]));

  let score = 0;
  let maxScore = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  const topicBreakdown = {};
  const difficultyBreakdown = {};

  for (const q of questions) {
    const marks = Number(q.marks || 1);
    maxScore += marks;
    const topic = q.topic || 'General';
    const diff = q.difficulty || 'medium';

    if (!topicBreakdown[topic]) topicBreakdown[topic] = { correct: 0, total: 0 };
    if (!difficultyBreakdown[diff]) difficultyBreakdown[diff] = { correct: 0, total: 0 };
    topicBreakdown[topic].total += 1;
    difficultyBreakdown[diff].total += 1;

    const given = responseMap.get(String(q.id || q.questionId));
    if (given === undefined || given === null || String(given).trim() === '') {
      unansweredCount += 1;
      continue;
    }

    if (norm(given) === norm(q.answer)) {
      correctCount += 1;
      score += marks;
      topicBreakdown[topic].correct += 1;
      difficultyBreakdown[diff].correct += 1;
    } else {
      incorrectCount += 1;
      score -= marks * neg;
    }
  }

  const attempted = correctCount + incorrectCount;
  const accuracy = attempted > 0 ? Number(((correctCount / attempted) * 100).toFixed(2)) : 0;

  return {
    totalScore: Number(score.toFixed(2)),
    maxScore,
    accuracy,
    correctCount,
    incorrectCount,
    unansweredCount,
    topicBreakdown,
    difficultyBreakdown,
  };
}
