import { Router } from 'express';
import { withOptionalTransaction } from '../config/db.js';
import { Mastery } from '../models/Mastery.js';
import { Recall } from '../models/Recall.js';
import { Session } from '../models/Session.js';
import { recordStudyActivity, requireAuth } from '../middleware/auth.js';
import { fail, str } from '../middleware/security.js';
import { buildRecall } from '../services/gemini.js';
import { grade, mastery } from '../services/learning.js';
import { retrieveGroundedSources } from '../services/retrieval.js';

export const recallRouter = Router();

recallRouter.post('/recall', requireAuth, async (req, res) => {
  const subject = str(req.body.subject, 120, 1);
  const topic = str(req.body.topic, 120, 1);
  const sessionId = typeof req.body.sessionId === 'string' && req.body.sessionId ? req.body.sessionId : null;

  const { chunks } = await retrieveGroundedSources(req.user._id, subject, topic, topic, 6);
  if (!chunks.length) {
    throw fail(422, 'No relevant source material found for this topic.');
  }

  const questions = await buildRecall(topic, chunks, 4);
  const recall = await Recall.create({
    owner: req.user._id,
    subject,
    topic,
    sessionId,
    questions,
  });

  res.status(201).json({
    id: recall.id,
    subject,
    topic,
    questions: questions.map(({ question, options }) => ({ question, options })),
  });
});

recallRouter.get('/recall/recent', requireAuth, async (req, res) => {
  const items = await Recall.find({ owner: req.user._id, submitted: true })
    .select('subject topic result.accuracy submittedAt createdAt')
    .sort({ submittedAt: -1 })
    .limit(15)
    .lean();
  res.json(items);
});

recallRouter.post('/recall/:id/submit', requireAuth, async (req, res) => {
  const recall = await Recall.findOne({ _id: req.params.id, owner: req.user._id });
  if (!recall) throw fail(404, 'Assessment not found');
  if (recall.submitted && recall.result) {
    return res.json(recall.result);
  }

  let graded;
  try {
    graded = grade(recall.questions, req.body.answers);
  } catch (err) {
    throw fail(400, err.message);
  }

  // Pull recent Socratic study sessions on this topic for independence & hint dependency metrics
  const topicSessions = await Session.find({
    owner: req.user._id,
    subject: recall.subject,
    topic: recall.topic,
  })
    .sort({ updatedAt: -1 })
    .limit(5)
    .lean();

  let independence;
  let hintControl;
  if (topicSessions.length) {
    const avgInd =
      topicSessions.reduce((s, x) => s + (x.independenceScore ?? 70), 0) / topicSessions.length;
    const avgHints =
      topicSessions.reduce((s, x) => s + (x.hintsUsed ?? 1), 0) / topicSessions.length;
    independence = Math.round(avgInd);
    hintControl = Math.max(25, Math.min(100, Math.round(105 - avgHints * 18)));
  } else {
    // Completed recall independently without needing guided hints
    independence = Math.round(0.65 * graded.accuracy + 0.35 * 85);
    hintControl = 95;
  }

  const now = new Date();
  const saved = await withOptionalTransaction(async (dbSession) => {
    const locked = await Recall.findOneAndUpdate(
      { _id: recall._id, owner: req.user._id, submitted: false },
      {
        $set: {
          submitted: true,
          submittedAt: now,
          answers: req.body.answers,
        },
      },
      { new: true, session: dbSession || undefined }
    );

    if (!locked) {
      const existing = await Recall.findById(recall._id).lean();
      if (existing?.submitted && existing?.result) return existing.result;
      throw fail(409, 'Assessment already submitted.');
    }

    const key = { owner: req.user._id, subject: recall.subject, topic: recall.topic };
    const old = await Mastery.findOne(key, null, { session: dbSession || undefined });

    // Measure delayed recall if previously studied >= 18 hours ago or on/after dueAt
    let delayedRecall = null;
    if (old) {
      const hoursSinceLast = (+now - +new Date(old.updatedAt)) / 3600000;
      if (hoursSinceLast >= 18 || (old.intervalDays >= 1 && +now >= +new Date(old.dueAt))) {
        delayedRecall = graded.accuracy;
      }
    }

    const next = mastery(
      old?.score,
      {
        accuracy: graded.accuracy,
        independence,
        hintControl,
        delayedRecall,
      },
      now
    );

    const fullResult = {
      ...graded,
      mastery: next,
    };

    await Recall.updateOne(
      { _id: recall._id },
      { $set: { result: fullResult } },
      { session: dbSession || undefined }
    );

    await Mastery.findOneAndUpdate(
      key,
      {
        $set: {
          score: next.score,
          accuracyAvg: old
            ? Math.round(0.6 * (old.accuracyAvg ?? graded.accuracy) + 0.4 * graded.accuracy)
            : graded.accuracy,
          independenceAvg: independence,
          hintDependencyScore: hintControl,
          delayedRecallScore: delayedRecall ?? old?.delayedRecallScore ?? 0,
          dueAt: next.dueAt,
          intervalDays: next.intervalDays,
        },
        $inc: { reviewCount: 1 },
        $push: {
          history: {
            $each: [
              {
                score: next.score,
                accuracy: graded.accuracy,
                independence,
                hintPenalty: 100 - hintControl,
                delayedRecall: delayedRecall ?? 0,
                at: now,
              },
            ],
            $slice: -100,
          },
        },
      },
      { upsert: true, new: true, session: dbSession || undefined }
    );

    return fullResult;
  });

  await recordStudyActivity(req.user._id, 8);
  res.json(saved);
});
