// Pure, deterministic academic learning engine — zero network or DB dependencies.

export const normalize = (s) =>
  String(s ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const STOP_WORDS = new Set(
  (
    'the a an of to and or in on is are was were be been being what why how when which who ' +
    'does do did can could should would will shall this that these those for from with about ' +
    'by explain describe tell me my it its you your give define please into onto upon between ' +
    'within without under over after before during through'
  ).split(' ')
);

export function terms(s) {
  const tokens = normalize(s).match(/[\p{L}\p{N}]+/gu) || [];
  return [...new Set(tokens.filter((w) => w.length > 1 && !STOP_WORDS.has(w)))];
}

export function tokenizeAll(s) {
  return (normalize(s).match(/[\p{L}\p{N}]+/gu) || []).filter(
    (w) => w.length > 1 && !STOP_WORDS.has(w)
  );
}

export function chunkPages(pages, documentId, { windowWords = 200, strideWords = 160 } = {}) {
  const out = [];
  for (const { page, text } of pages) {
    const clean = String(text ?? '').trim();
    if (!clean) continue;
    const words = clean.split(/\s+/);
    for (let i = 0; i < words.length; i += strideWords) {
      const slice = words.slice(i, i + windowWords);
      if (!slice.length) break;
      out.push({
        id: `${documentId}:${page}:${i}`,
        documentId: String(documentId),
        page,
        text: slice.join(' '),
        wordCount: slice.length,
      });
      if (i + windowWords >= words.length) break;
    }
  }
  return out;
}

export function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || !a.length || a.length !== b.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function retrieve(chunks, query, limit = 6) {
  return hybridRetrieve(chunks, query, null, limit);
}

export function hybridRetrieve(chunks, query, queryEmbedding = null, limit = 6) {
  if (!Array.isArray(chunks) || !chunks.length) return [];
  const qTerms = terms(query);
  if (!qTerms.length) return [];

  const nDocs = chunks.length;
  const avgDocLen =
    chunks.reduce((sum, c) => sum + (c.wordCount || tokenizeAll(c.text).length || 1), 0) / nDocs;

  // Document frequency per query term
  const tokenized = chunks.map((c) => {
    const all = tokenizeAll(c.text);
    const freq = new Map();
    for (const w of all) freq.set(w, (freq.get(w) || 0) + 1);
    return { c, all, freq, len: all.length || 1 };
  });

  const df = new Map();
  for (const w of qTerms) {
    df.set(
      w,
      tokenized.reduce((count, d) => count + (d.freq.has(w) ? 1 : 0), 0)
    );
  }

  const k1 = 1.2;
  const b = 0.75;
  const normQuery = normalize(query);

  const scored = tokenized.map(({ c, freq, len }) => {
    let bm25 = 0;
    let hits = 0;
    for (const w of qTerms) {
      const tf = freq.get(w) || 0;
      if (tf > 0) {
        hits++;
        const idf = Math.log(1 + (nDocs - (df.get(w) || 0) + 0.5) / ((df.get(w) || 0) + 0.5));
        const denom = tf + k1 * (1 - b + b * (len / Math.max(1, avgDocLen)));
        bm25 += idf * ((tf * (k1 + 1)) / denom);
      }
    }
    const coverage = hits / qTerms.length;
    const phraseBoost = normQuery.length >= 6 && normalize(c.text).includes(normQuery) ? 0.8 : 0;
    const lexicalScore = bm25 + phraseBoost;
    const vectorScore =
      queryEmbedding && Array.isArray(c.embedding) && c.embedding.length
        ? Math.max(0, cosineSimilarity(queryEmbedding, c.embedding))
        : 0;

    return {
      ...c,
      lexicalScore,
      vectorScore,
      coverage,
    };
  });

  const maxLexical = Math.max(...scored.map((s) => s.lexicalScore), 0.0001);
  const hasVectors = Boolean(queryEmbedding && scored.some((s) => s.vectorScore > 0));

  // Rank lists for Reciprocal Rank Fusion (RRF)
  const lexRanked = [...scored]
    .sort((a, b) => b.lexicalScore - a.lexicalScore)
    .map((item, idx) => [item.id, idx + 1]);
  const lexRankMap = new Map(lexRanked);

  const vecRanked = hasVectors
    ? [...scored]
        .sort((a, b) => b.vectorScore - a.vectorScore)
        .map((item, idx) => [item.id, idx + 1])
    : [];
  const vecRankMap = new Map(vecRanked);

  const rrfK = 20;

  return scored
    .map((item) => {
      const normLex = item.lexicalScore / maxLexical;
      const rrfLex = 1 / (rrfK + (lexRankMap.get(item.id) || 999));
      const rrfVec = hasVectors ? 1 / (rrfK + (vecRankMap.get(item.id) || 999)) : 0;
      const score = hasVectors
        ? 0.5 * item.vectorScore + 0.35 * normLex + 15 * (rrfLex + rrfVec) * 0.15
        : item.lexicalScore;

      return {
        ...item,
        score: Number(score.toFixed(4)),
      };
    })
    .filter((item) => {
      if (hasVectors) {
        return (
          (item.coverage >= 0.2 && item.lexicalScore > 0) ||
          (item.vectorScore >= 0.64 && item.coverage >= 0.1) ||
          item.vectorScore >= 0.74
        );
      }
      return item.coverage >= 0.25 && item.lexicalScore > 0;
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

const stripLoosePunct = (s) =>
  normalize(s)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function checkedEvidence(citations, chunks) {
  if (!Array.isArray(citations) || !citations.length || citations.length > 6) {
    throw new Error('No valid evidence');
  }
  return citations.map((c) => {
    const source = chunks.find((x) => x.id === c?.id);
    const quote = String(c?.quote ?? '').trim();
    if (!source || quote.length < 15 || quote.length > 900) {
      throw new Error('Unsupported citation');
    }
    const exactMatch = normalize(source.text).includes(normalize(quote));
    const looseMatch = !exactMatch && stripLoosePunct(source.text).includes(stripLoosePunct(quote));
    if (!exactMatch && !looseMatch) {
      throw new Error('Unsupported citation');
    }
    return {
      id: source.id,
      documentId: source.documentId ?? source.id.split(':')[0],
      page: source.page,
      quote,
    };
  });
}

export function assessAttemptSubstance(attempt) {
  if (typeof attempt !== 'string') {
    throw new Error('Write a meaningful attempt (8–2000 characters)');
  }
  const trimmed = attempt.trim();
  if (trimmed.length < 8 || trimmed.length > 2000) {
    throw new Error('Write a meaningful attempt (8–2000 characters)');
  }
  // Reject repeated single-character spam like "aaaaaaaa" or pure symbols
  const uniqueChars = new Set(trimmed.toLowerCase().replace(/\s+/g, '')).size;
  const wordTokens = trimmed.match(/[\p{L}\p{N}]{2,}/gu) || [];
  if (uniqueChars < 4 || wordTokens.length < 2) {
    throw new Error('Write at least two meaningful words explaining your reasoning.');
  }
  return trimmed;
}

export function nextStage(stage, attempt) {
  if (![0, 1].includes(stage)) {
    throw new Error('Session has already reached the final stage.');
  }
  assessAttemptSubstance(attempt);
  return stage + 1;
}

export function computeAttemptScore(attemptText, understandingLevel) {
  const words = (attemptText.match(/[\p{L}\p{N}]+/gu) || []).length;
  const baseByLevel = {
    solid: 92,
    partial: 70,
    needs_direction: 42,
  };
  const base = baseByLevel[understandingLevel] ?? 68;
  const effortBonus = Math.min(8, Math.floor(words / 12) * 2);
  return Math.max(0, Math.min(100, base + effortBonus));
}

export function mastery(
  previous,
  { accuracy, independence = null, hintControl = null, delayedRecall = null },
  now = new Date()
) {
  const weightedFactors = [
    [accuracy, 0.45],
    [independence, 0.25],
    [hintControl, 0.15],
    [delayedRecall, 0.15],
  ].filter(([, w]) => w > 0);

  const activePairs = weightedFactors.filter(([v]) => v !== null && v !== undefined);
  if (!activePairs.length || activePairs.some(([v]) => !Number.isFinite(v) || v < 0 || v > 100)) {
    throw new Error('Invalid performance score');
  }

  const totalWeight = activePairs.reduce((sum, [, w]) => sum + w, 0);
  const observation = activePairs.reduce((sum, [v, w]) => sum + v * w, 0) / totalWeight;

  const hasPrevious = previous !== null && previous !== undefined && Number.isFinite(previous);
  const score = Math.round(hasPrevious ? 0.7 * previous + 0.3 * observation : observation);
  const clamped = Math.max(0, Math.min(100, score));

  const intervalDays =
    clamped < 40 ? 0 : clamped < 60 ? 1 : clamped < 80 ? 3 : clamped < 90 ? 7 : 14;

  return {
    score: clamped,
    observation: Math.round(observation),
    accuracy: Math.round(accuracy),
    independence: independence === null || independence === undefined ? null : Math.round(independence),
    hintControl: hintControl === null || hintControl === undefined ? null : Math.round(hintControl),
    delayedRecall:
      delayedRecall === null || delayedRecall === undefined ? null : Math.round(delayedRecall),
    dueAt: new Date(+now + intervalDays * 86400000),
    intervalDays,
  };
}

export function grade(questions, answers) {
  if (
    !Array.isArray(answers) ||
    answers.length !== questions.length ||
    answers.some((a, i) => !Number.isInteger(a) || a < 0 || a >= questions[i].options.length)
  ) {
    throw new Error('Complete every question');
  }
  const results = questions.map((q, i) => ({
    question: q.question,
    correct: answers[i] === q.correct,
    selected: answers[i],
    answer: q.correct,
    options: q.options,
    explanation: q.explanation || '',
    citations: q.citations || [],
  }));
  return {
    accuracy: Math.round((100 * results.filter((r) => r.correct).length) / results.length),
    results,
  };
}

export function validateQuestions(raw, chunks) {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > 5) {
    throw new Error('Invalid question count');
  }
  return raw.map((q) => {
    if (
      typeof q?.question !== 'string' ||
      q.question.trim().length < 10 ||
      q.question.length > 500 ||
      !Array.isArray(q.options) ||
      q.options.length !== 4 ||
      q.options.some((o) => typeof o !== 'string' || !o.trim() || o.length > 300) ||
      new Set(q.options.map(normalize)).size !== 4 ||
      !Number.isInteger(q.correct) ||
      q.correct < 0 ||
      q.correct > 3
    ) {
      throw new Error('Invalid recall question');
    }
    const explanation =
      typeof q.explanation === 'string' && q.explanation.trim().length >= 8
        ? q.explanation.trim().slice(0, 600)
        : `Supported by page ${q.citations?.[0]?.page ?? 'reference'} of your study notes.`;

    return {
      question: q.question.trim(),
      options: q.options.map((o) => o.trim()),
      correct: q.correct,
      explanation,
      citations: checkedEvidence(q.citations, chunks),
    };
  });
}

export function buildStudyPlan(
  masteryRecords = [],
  syllabusTopics = [],
  targetMinutes = 45,
  now = new Date(),
  completedKeys = new Set()
) {
  const masteryMap = new Map(
    masteryRecords.map((m) => [`${normalize(m.subject)}::${normalize(m.topic)}`, m])
  );

  const candidates = [];

  for (const m of masteryRecords) {
    const dueMs = m.dueAt ? Date.parse(m.dueAt) : 0;
    const isDue = dueMs <= +now || m.score < 40;
    const urgency =
      (isDue ? 100 : 0) + (100 - m.score) + (dueMs < +now ? Math.min(40, Math.floor((+now - dueMs) / 86400000) * 5) : 0);
    const mode = m.score < 50 ? 'Guided Study + Recall' : 'Active Recall';
    const estimatedMinutes = m.score < 50 ? 15 : 10;
    const reason =
      m.score < 40
        ? 'Weak mastery — immediate reinforcement needed'
        : isDue
          ? 'Spaced repetition interval reached today'
          : m.score < 70
            ? 'Developing concept — strengthen recall'
            : 'Scheduled retention check';

    candidates.push({
      subject: m.subject,
      topic: m.topic,
      unit: m.unit || '',
      chapter: m.chapter || '',
      score: m.score,
      dueAt: m.dueAt,
      intervalDays: m.intervalDays,
      isDue,
      urgency,
      mode,
      estimatedMinutes,
      reason,
      completed: completedKeys.has(`${m.subject}::${m.topic}`),
    });
  }

  for (const st of syllabusTopics) {
    const key = `${normalize(st.subject)}::${normalize(st.topic)}`;
    if (!masteryMap.has(key)) {
      candidates.push({
        subject: st.subject,
        topic: st.topic,
        unit: st.unit || '',
        chapter: st.chapter || '',
        score: null,
        dueAt: now,
        intervalDays: 0,
        isDue: true,
        urgency: 72,
        mode: 'First Exploration',
        estimatedMinutes: 15,
        reason: 'New syllabus topic — start with a Socratic question or recall check',
        completed: completedKeys.has(`${st.subject}::${st.topic}`),
      });
    }
  }

  candidates.sort((a, b) => b.urgency - a.urgency);

  const todayQueue = [];
  let usedMinutes = 0;
  for (const item of candidates) {
    if (!item.isDue && todayQueue.length >= 3) continue;
    if (usedMinutes + item.estimatedMinutes <= targetMinutes || todayQueue.length === 0) {
      todayQueue.push(item);
      usedMinutes += item.estimatedMinutes;
    }
    if (todayQueue.length >= 8) break;
  }

  return {
    targetMinutes,
    plannedMinutes: usedMinutes,
    dueCount: candidates.filter((c) => c.isDue).length,
    todayQueue,
    allPriorities: candidates,
  };
}
