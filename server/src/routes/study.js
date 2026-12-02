import { Router } from 'express';
import { Session } from '../models/Session.js';
import { recordStudyActivity, requireAuth } from '../middleware/auth.js';
import { fail, str } from '../middleware/security.js';
import { computeAttemptScore, nextStage } from '../services/learning.js';
import { retrieveGroundedSources } from '../services/retrieval.js';
import { stageContent } from '../services/gemini.js';

export const studyRouter = Router();

studyRouter.post('/study', requireAuth, async (req, res) => {
  const subject = str(req.body.subject, 120, 1);
  const topic = str(req.body.topic, 120, 1);
  const question = str(req.body.question, 1000, 5);

  const { chunks } = await retrieveGroundedSources(req.user._id, subject, topic, question, 6);
  if (!chunks.length) {
    throw fail(
      422,
      'Your question is outside the uploaded syllabus notes or lacks sufficient evidence. Try a topic-aligned question or add notes.'
    );
  }

  const content = await stageContent(question, topic, 0, '', chunks, []);
  if (!content || !content.supported) {
    throw fail(
      422,
      content?.refusalReason ||
        'Not enough source evidence in your notes to support this question.'
    );
  }

  const session = await Session.create({
    owner: req.user._id,
    subject,
    topic,
    question,
    stage: 0,
    entries: [content],
    attempts: [],
    hintsUsed: 1,
    independenceScore: 75,
  });

  await recordStudyActivity(req.user._id, 5);
  res.status(201).json(session);
});

studyRouter.get('/study', requireAuth, async (req, res) => {
  const sessions = await Session.find({ owner: req.user._id })
    .sort({ updatedAt: -1 })
    .limit(30)
    .lean();
  res.json(sessions);
});

studyRouter.get('/study/:id', requireAuth, async (req, res) => {
  const session = await Session.findOne({ _id: req.params.id, owner: req.user._id }).lean();
  if (!session) throw fail(404, 'Session not found');
  res.json(session);
});

studyRouter.post('/study/:id/advance', requireAuth, async (req, res) => {
  const session = await Session.findOne({ _id: req.params.id, owner: req.user._id });
  if (!session) throw fail(404, 'Session not found');

  let targetStage;
  try {
    targetStage = nextStage(session.stage, req.body.attempt);
  } catch (err) {
    throw fail(400, err.message);
  }

  const attemptText = String(req.body.attempt).trim();
  const { chunks } = await retrieveGroundedSources(
    req.user._id,
    session.subject,
    session.topic,
    `${session.question} ${attemptText}`,
    6
  );

  if (!chunks.length) {
    throw fail(422, 'Cannot support the next stage with the available material.');
  }

  const content = await stageContent(
    session.question,
    session.topic,
    targetStage,
    attemptText,
    chunks,
    session.entries
  );

  if (!content || !content.supported) {
    throw fail(
      422,
      content?.refusalReason || 'Cannot support the next stage with the available material.'
    );
  }

  const attemptScore = computeAttemptScore(attemptText, content.understandingLevel);
  const newAttemptRecord = {
    stage: session.stage,
    text: attemptText,
    understandingLevel: content.understandingLevel,
    independenceScore: attemptScore,
  };

  const allScores = [...session.attempts.map((a) => a.independenceScore), attemptScore];
  const avgIndependence = Math.round(allScores.reduce((s, v) => s + v, 0) / allScores.length);

  const hintsIncrement = content.understandingLevel === 'needs_direction' ? 1 : 0;

  const updated = await Session.findOneAndUpdate(
    { _id: session._id, owner: req.user._id, revision: session.revision },
    {
      $set: {
        stage: targetStage,
        independenceScore: avgIndependence,
      },
      $push: {
        entries: content,
        attempts: newAttemptRecord,
      },
      $inc: {
        revision: 1,
        hintsUsed: hintsIncrement,
      },
    },
    { new: true }
  );

  if (!updated) {
    throw fail(409, 'Session updated concurrently. Reload and retry.');
  }

  await recordStudyActivity(req.user._id, 5);
  res.json(updated);
});
