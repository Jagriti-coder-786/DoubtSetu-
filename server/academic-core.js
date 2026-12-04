import { chooseTopicChunks, validateDepth } from './academic-quality.js';
// Pure, testable academic validation, scoring, and streaming preview helpers.
export const normalize = (s) =>
  String(s ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export function topicSections(document, chunks, topicId) {
  const topics = [...(document.topics || [])].sort((a, b) => a.page - b.page);
  const wanted = topicId ? topics.filter((t) => String(t._id) === String(topicId)) : topics;
  if (!wanted.length) throw Error('Choose an indexed topic');
  return wanted.map((t) => {
    const end = topics.find((x) => x.page > t.page)?.page ?? Infinity;
    const context = chooseTopicChunks(chunks,t,end);
    return { id: String(t._id), name: t.name, context };
  });
}

export function grounded(refs, context) {
  if (!Array.isArray(refs) || !refs.length) throw Error('Missing evidence');
  const byId = new Map(context.map((c) => [String(c.id), c]));
  return refs.map((r) => {
    const c = byId.get(String(r.chunkId));
    const quote = normalize(r.quote);
    if (!c || quote.length < 12 || !normalize(c.text).includes(quote)) {
      throw Error('Evidence is not an exact source passage');
    }
    return {
      chunkId: String(c.id),
      documentId: String(c.documentId),
      page: c.page,
      excerpt: r.quote,
    };
  });
}

const QUESTION_FORMATS = [
  'mcq',
  'tf',
  'msq',
  'short',
  'descriptive',
  'numeric',
  'fill',
  'fill_blank',
  'application',
  'programming',
];

export function validateItems(kind, items, context, count) {
  if (!Array.isArray(items) || items.length !== count) throw Error('Incomplete generation');
  const seen = new Set();
  return items.map((i) => {
    const title = String(i.title ?? '').trim();
    const body = String(i.body ?? '').trim();
    if (!title || !body || seen.has(normalize(title))) {
      throw Error('Empty or duplicate content');
    }
    seen.add(normalize(title));
    validateDepth(kind, { ...i, title, body }, context);

    const result = {
      title,
      body,
      citations: grounded(i.evidence, context),
      ...(kind==='mindmap'&&i.parent?{parent:String(i.parent).slice(0,1500)}:{}),
      ...(i.supplementary ? { supplementary: true } : {}),
    };

    if (kind === 'questions' || kind === 'exam') {
      const format = i.format;
      const options = i.options ?? [];
      const answer = String(i.answer ?? '').trim();
      if (!QUESTION_FORMATS.includes(format) || !answer) {
        throw Error('Invalid question format or key');
      }
      if (format === 'mcq' || format === 'tf' || format === 'msq') {
        const expectedLen = format === 'tf' ? 2 : 4;
        if (
          options.length !== expectedLen ||
          options.some((x) => !normalize(x)) ||
          new Set(options.map(normalize)).size !== options.length
        ) {
          throw Error('Invalid choices');
        }
        if (format === 'tf' && (!options.includes('True') || !options.includes('False'))) {
          throw Error('Invalid true/false choices');
        }
        if (format === 'msq') {
          const parts = answer
            .split('|')
            .map((x) => x.trim())
            .filter(Boolean);
          if (!parts.length || parts.some((p) => !options.includes(p))) {
            throw Error('Invalid multiple-select answer key');
          }
        } else if (!options.includes(answer)) {
          throw Error('Invalid choices');
        }
      } else if (options.length) {
        throw Error('Open answers cannot have options');
      }

      if (format === 'numeric' && !Number.isFinite(Number(answer))) {
        throw Error('Invalid numeric key');
      }
      if (!Number.isInteger(i.marks) || i.marks < 1 || i.marks > 20) {
        throw Error('Invalid marks');
      }
      Object.assign(result, {
        format,
        options,
        answer,
        marks: i.marks,
        ...(i.entryFunction ? { entryFunction: i.entryFunction } : {}),
        ...(i.starterCode ? { starterCode: i.starterCode } : {}),
        ...(Array.isArray(i.testCases) && i.testCases.length ? { testCases: i.testCases } : {}),
      });
    }

    return result;
  });
}

export function publicExam(e, now = Date.now()) {
  const done = e.status === 'complete';
  return {
    id: String(e._id),
    title: e.title,
    status: e.status,
    deadline: e.deadline,
    expired: now >= +new Date(e.deadline),
    answers: e.answers || {},
    marked: e.marked || [],
    items: (e.items || []).map((q, i) =>
      done
        ? { ...q, result: e.results[i] }
        : {
            title: q.title,
            format: q.format,
            options: q.options,
            marks: q.marks,
            supplementary: Boolean(q.supplementary),
            ...(q.starterCode ? { starterCode: q.starterCode } : {}),
          }
    ),
    total: (e.items || []).reduce((n, q) => n + q.marks, 0),
    ...(done
      ? { earned: (e.results || []).reduce((n, r, i) => n + r.score * e.items[i].marks, 0) }
      : {}),
  };
}

export function objectiveScore(q, answer) {
  if (!String(answer ?? '').trim()) return 0;
  if (q.format === 'numeric') {
    const n = Number(answer);
    return Number.isFinite(n) &&
      Math.abs(n - Number(q.answer)) <= 1e-8 * Math.max(1, Math.abs(Number(q.answer)))
      ? 1
      : 0;
  }
  if (q.format === 'fill' || q.format === 'fill_blank') {
    return Number(normalize(q.answer) === normalize(answer));
  }
  if (q.format === 'msq') {
    const expected = new Set(
      String(q.answer)
        .split('|')
        .map((x) => normalize(x))
        .filter(Boolean)
    );
    const given = new Set(
      String(answer)
        .split('|')
        .map((x) => normalize(x))
        .filter(Boolean)
    );
    if (expected.size !== given.size) return 0;
    for (const item of expected) {
      if (!given.has(item)) return 0;
    }
    return 1;
  }
  if (q.options?.length) return Number(q.answer === answer);
  return null;
}

export function nextReview(rating, previous = 0, now = Date.now()) {
  if (!['missed', 'difficult', 'known'].includes(rating)) {
    throw Error('Invalid recall rating');
  }
  const interval =
    rating === 'missed'
      ? 1
      : rating === 'difficult'
        ? Math.max(1, Math.round(previous * 0.6))
        : Math.min(60, Math.max(2, previous * 2));
  return {
    rating,
    interval,
    due: new Date(now + interval * 86400000),
    at: new Date(now),
  };
}

// Extract a partial JSON string for a visible, explicitly unverified streaming preview.
export function partialField(raw, key) {
  const m = new RegExp('"' + key + '"\\s*:\\s*"').exec(raw);
  if (!m) return '';
  let text = '';
  let escaped = false;
  for (let i = m.index + m[0].length; i < raw.length; i++) {
    const c = raw[i];
    if (escaped) {
      if (c === 'u') {
        const hex = raw.slice(i + 1, i + 5);
        if (!/^[0-9a-f]{4}$/i.test(hex)) break;
        text += String.fromCharCode(parseInt(hex, 16));
        i += 4;
      } else {
        text +=
          ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '"': '"', '\\': '\\', '/': '/' })[c] ??
          '';
      }
      escaped = false;
    } else if (c === '\\') {
      escaped = true;
    } else if (c === '"') {
      break;
    } else {
      text += c;
    }
  }
  return text;
}

// Blind solving must agree with the author for objective questions.
export function verifyObjectiveKeys(items, keys) {
  const objective = items
    .map((q, index) => ({ q, index }))
    .filter(({ q }) => ['mcq', 'tf', 'numeric', 'fill', 'fill_blank', 'msq'].includes(q.format));
  if (
    !Array.isArray(keys) ||
    keys.length !== objective.length ||
    new Set(keys.map((k) => k.index)).size !== keys.length
  ) {
    throw Error('Independent answer verification was incomplete');
  }
  for (const { q, index } of objective) {
    const key = keys.find((k) => k.index === index);
    if (!key || objectiveScore(q, key.answer) !== 1) {
      throw Error('Independent solver disagreed with an answer key');
    }
  }
  return true;
}
