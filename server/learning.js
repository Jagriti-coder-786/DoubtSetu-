// Deterministic learning evidence, hybrid retrieval, and planning engine.
const DAY = 86400000;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function mastery(attempts, now = Date.now()) {
  const a = attempts.filter(
    (x) => Number.isFinite(x.score) && x.score >= 0 && x.score <= 1 && +new Date(x.at) <= now
  );
  if (!a.length) {
    return {
      score: null,
      accuracy: null,
      count: 0,
      last: null,
      due: null,
      confidence: 'none',
      retention: null,
      hintRate: null,
    };
  }

  let weighted = 0;
  let total = 0;
  let hintsTotal = 0;
  for (const x of a) {
    const age = (now - +new Date(x.at)) / DAY;
    const w = Math.exp(-age / 30);
    const h = clamp(x.hints || 0, 0, 2);
    hintsTotal += h;
    const quality = x.score * (1 - 0.15 * h);
    const difficulty = clamp(x.difficulty || 2, 1, 3);
    weighted += w * quality * (0.8 + 0.1 * difficulty);
    total += w;
  }

  const last = Math.max(...a.map((x) => +new Date(x.at)));
  const age = (now - last) / DAY;
  const retentionFactor = Math.pow(0.985, age);
  const score = clamp(Math.round((100 * weighted) / total * retentionFactor), 0, 100);
  const interval =
    score < 40
      ? 1
      : score < 75
        ? 3
        : Math.min(30, 7 + Math.max(0, a.filter((x) => x.score === 1).length - 3) * 2);

  return {
    score,
    accuracy: Math.round((100 * a.reduce((s, x) => s + x.score, 0)) / a.length),
    count: a.length,
    last: new Date(last),
    due: new Date(last + interval * DAY),
    confidence: a.length >= 5 ? 'more evidence' : a.length >= 3 ? 'moderate' : 'limited',
    retention: clamp(Math.round(100 * retentionFactor), 0, 100),
    hintRate: Number((hintsTotal / a.length).toFixed(2)),
  };
}

export function nextDifficulty(level, score) {
  return clamp(level + (score >= 0.8 ? 1 : score < 0.5 ? -1 : 0), 1, 3);
}

export function makePlan(
  topics,
  { minutes = 45, goal = 'balanced', days = 7, examDate = null } = {},
  now = Date.now(),
  completed = []
) {
  const horizon = clamp(Number(days) || 7, 1, 30);
  const budget = clamp(Number(minutes) || 45, 15, 180);
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);

  const dates = Array.from({ length: horizon }, (_, i) =>
    new Date(+start + i * DAY).toISOString().slice(0, 10)
  ).filter((d) => !examDate || d <= examDate);

  const tasks = completed.map((t) => ({ ...t }));
  const used = new Set(tasks.map((t) => `${t.topicId}:${t.kind}:${t.date}`));

  // Map topic scores by lowercase name to evaluate prerequisite readiness
  const scoreByName = new Map(
    topics.map((t) => [String(t.name || '').trim().toLowerCase(), t.score])
  );

  const prereqPenalty = (t) => {
    const reqs = Array.isArray(t.prerequisites) ? t.prerequisites : [];
    if (!reqs.length) return 0;
    const unmet = reqs.filter((r) => {
      const s = scoreByName.get(String(r).trim().toLowerCase());
      return s === undefined || s === null || s < 40;
    });
    return unmet.length * 12;
  };

  const rank = (t) =>
    (100 - (t.score ?? 50)) * (goal === 'weak' ? 1.5 : 1) +
    (t.due && +new Date(t.due) <= now ? 30 : 0) +
    (goal === 'exam' ? (t.score === null ? 20 : 10) : 0) -
    prereqPenalty(t);

  const add = (t, kind, min, from) => {
    for (let i = from; i < dates.length; i++) {
      const date = dates[i];
      const key = `${t.id}:${kind}:${date}`;
      if (used.has(key)) return i;
      if (tasks.filter((x) => x.date === date).reduce((s, x) => s + x.minutes, 0) + min <= budget) {
        const prereqs = Array.isArray(t.prerequisites) && t.prerequisites.length
          ? ` Builds on ${t.prerequisites.slice(0, 2).join(', ')}.`
          : '';
        tasks.push({
          topicId: t.id,
          documentId: t.documentId,
          title: t.name,
          kind,
          minutes: min,
          date,
          done: false,
          reason:
            (t.score === null
              ? 'No assessed evidence yet.'
              : `Estimated mastery ${t.score}%; ${t.due && +new Date(t.due) <= now ? 'review due' : 'reinforce understanding'}.`) +
            prereqs,
        });
        used.add(key);
        return i;
      }
    }
    return -1;
  };

  for (const t of [...topics].sort((a, b) => rank(b) - rank(a))) {
    if (t.score >= 75 && t.due && +new Date(t.due) > now + DAY * horizon) continue;
    const first = add(
      t,
      t.score === null ? 'assessment' : t.score < 40 ? 'review' : 'recall',
      15,
      0
    );
    if (first >= 0 && t.score !== null && t.score < 75) add(t, 'assessment', 15, first + 1);
    if (first >= 0) add(t, 'recall', 10, first + 2);
  }

  return tasks.sort((a, b) => a.date.localeCompare(b.date));
}

export function chunksFromPages(pages, size = 1400, overlap = 180) {
  const out = [];
  for (const p of pages) {
    const text = p.text.trim();
    for (let i = 0; i < text.length; i += size - overlap) {
      const part = text.slice(i, i + size);
      if (part.trim()) out.push({ page: p.page, text: part });
      if (i + size >= text.length) break;
    }
  }
  return out;
}

export function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || !a.length || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

const tokens = (s) => String(s).toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [];

export function retrieve(chunks, query, limit = 12, queryEmbedding = null) {
  const terms = [...new Set(tokens(query))];
  const hasVecs =
    Array.isArray(queryEmbedding) &&
    queryEmbedding.length > 0 &&
    chunks.some((c) => Array.isArray(c.embedding) && c.embedding.length === queryEmbedding.length);

  const scored = chunks.map((c) => {
    const words = tokens(c.text);
    const counts = new Map();
    for (const w of words) counts.set(w, (counts.get(w) || 0) + 1);
    const lexical =
      terms.reduce((n, t) => n + Math.log1p(counts.get(t) || 0), 0) /
      Math.sqrt(Math.max(20, words.length));
    const semantic = hasVecs ? Math.max(0, cosineSimilarity(queryEmbedding, c.embedding)) : 0;
    return { ...c, lexical, semantic };
  });

  const maxLex = Math.max(...scored.map((s) => s.lexical), 0.0001);

  return scored
    .map((s) => ({
      ...s,
      rank: hasVecs ? 0.55 * s.semantic + 0.45 * (s.lexical / maxLex) : s.lexical,
    }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, limit);
}

export function validateCitations(citations, context) {
  const map = new Map(context.map((c) => [String(c.id), c]));
  return [...new Set(citations || [])]
    .map((id) => map.get(String(id)))
    .filter(Boolean)
    .map((c) => ({
      documentId: String(c.documentId),
      page: c.page,
      excerpt: c.text.slice(0, 400),
      chunkId: String(c.id),
    }));
}
