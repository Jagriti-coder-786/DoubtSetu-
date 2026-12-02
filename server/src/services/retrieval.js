import { Document } from '../models/Document.js';
import { embedQuery } from './gemini.js';
import { hybridRetrieve, normalize } from './learning.js';

export async function assertSyllabusTopic(owner, subject, topic) {
  const syllabi = await Document.find({
    owner,
    subject,
    kind: 'syllabus',
    status: 'ready',
  })
    .select('topics')
    .lean();

  const matchedTopic = syllabi
    .flatMap((d) => d.topics || [])
    .find((t) => normalize(t.name) === normalize(topic));

  if (!matchedTopic) {
    throw Object.assign(
      new Error('Select a topic extracted from a ready syllabus for this subject.'),
      { status: 422 }
    );
  }
  return matchedTopic;
}

export async function retrieveGroundedSources(owner, subject, topic, query, limit = 6) {
  const matchedTopic = await assertSyllabusTopic(owner, subject, topic);

  const notes = await Document.find({
    owner,
    subject,
    kind: 'notes',
    status: 'ready',
  })
    .select('chunks')
    .lean();

  const noteChunks = notes.flatMap((d) => d.chunks || []);
  if (!noteChunks.length) {
    throw Object.assign(
      new Error(`No ready study notes found for "${subject}". Upload study notes / textbook PDFs first.`),
      { status: 422 }
    );
  }

  const combinedQuery = `${topic} ${query}`.trim();
  const queryVec = await embedQuery(combinedQuery).catch(() => []);
  const hits = hybridRetrieve(noteChunks, combinedQuery, queryVec, limit);

  return { matchedTopic, chunks: hits };
}
