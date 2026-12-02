import { Router } from 'express';
import { Document } from '../models/Document.js';
import { Mastery } from '../models/Mastery.js';
import { PlannerTask } from '../models/PlannerTask.js';
import { Recall } from '../models/Recall.js';
import { Session } from '../models/Session.js';
import { requireAuth } from '../middleware/auth.js';
import { str } from '../middleware/security.js';
import { buildStudyPlan } from '../services/learning.js';

export const masteryRouter = Router();

const todayKey = () => new Date().toISOString().slice(0, 10);

masteryRouter.get('/mastery', requireAuth, async (req, res) => {
  const items = await Mastery.find({ owner: req.user._id })
    .sort({ dueAt: 1, score: 1 })
    .lean();
  res.json(items);
});

masteryRouter.get('/planner', requireAuth, async (req, res) => {
  const dateKey = todayKey();

  const [masteryRecords, syllabi, tasks, sessionsCount, recallsCount, docsCount] =
    await Promise.all([
      Mastery.find({ owner: req.user._id }).sort({ dueAt: 1, score: 1 }).lean(),
      Document.find({ owner: req.user._id, kind: 'syllabus', status: 'ready' })
        .select('subject topics')
        .lean(),
      PlannerTask.find({ owner: req.user._id, dateKey, completed: true }).lean(),
      Session.countDocuments({ owner: req.user._id }),
      Recall.countDocuments({ owner: req.user._id, submitted: true }),
      Document.countDocuments({ owner: req.user._id, status: 'ready' }),
    ]);

  const syllabusTopics = syllabi.flatMap((d) =>
    (d.topics || []).map((t) => ({
      subject: d.subject,
      topic: t.name,
      unit: t.unit || '',
      chapter: t.chapter || '',
    }))
  );

  const completedSet = new Set(tasks.map((t) => `${t.subject}::${t.topic}`));
  const plan = buildStudyPlan(
    masteryRecords,
    syllabusTopics,
    req.user.target || 45,
    new Date(),
    completedSet
  );

  res.json({
    dateKey,
    plan,
    analytics: {
      streakDays: req.user.streakDays || 0,
      totalStudyMinutes: req.user.totalStudyMinutes || 0,
      sessionsCount,
      recallsCount,
      docsCount,
      trackedTopics: masteryRecords.length,
      syllabusTopicsCount: syllabusTopics.length,
    },
  });
});

masteryRouter.post('/planner/toggle', requireAuth, async (req, res) => {
  const subject = str(req.body.subject, 120, 1);
  const topic = str(req.body.topic, 120, 1);
  const completed = Boolean(req.body.completed);
  const dateKey = todayKey();

  const task = await PlannerTask.findOneAndUpdate(
    { owner: req.user._id, dateKey, subject, topic },
    {
      $set: {
        completed,
        completedAt: completed ? new Date() : null,
      },
    },
    { upsert: true, new: true }
  ).lean();

  res.json(task);
});
