import { QuizSet } from "../models/QuizSet.js";
import { QuizAttempt } from "../models/QuizAttempt.js";
import { Topic } from "../models/Topic.js";
import { Subject } from "../models/Subject.js";
import { generateQuizQuestions } from "./questionGeneratorService.js";
import { updateTopicMastery } from "./bayesianMasteryService.js";
import { scheduleSM2Review, mapAccuracyToQuality } from "./sm2Service.js";
import { logger } from "../utils/logger.js";

/**
 * Creates and saves a new QuizSet with AI-generated or custom questions.
 * 
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} [params.subjectId]
 * @param {string} [params.topicId]
 * @param {string} [params.documentId]
 * @param {string} [params.title]
 * @param {number} [params.count=5]
 * @param {string} [params.difficulty="MEDIUM"]
 * @param {string} [params.mode="PRACTICE"]
 * @param {number} [params.timeLimitMinutes=15]
 * @returns {Promise<Object>} Created QuizSet document
 */
export async function createQuiz({
  userId,
  subjectId,
  topicId,
  documentId,
  title,
  count = 5,
  difficulty = "MEDIUM",
  mode = "PRACTICE",
  timeLimitMinutes = 15
}) {
  if (!userId) {
    throw new Error("userId is required to create a quiz.");
  }

  // Resolve subjectId and topicId if missing
  let resolvedSubjectId = subjectId;
  let resolvedTopicId = topicId;

  if (topicId && !subjectId) {
    const topicDoc = await Topic.findOne({ _id: topicId, userId }).lean();
    if (topicDoc) {
      resolvedSubjectId = topicDoc.subjectId;
    }
  }

  if (!resolvedSubjectId) {
    let defaultSubject = await Subject.findOne({ userId }).lean();
    if (!defaultSubject) {
      defaultSubject = await Subject.create({
        userId,
        name: "General Curriculum",
        description: "Auto-created curriculum subject for uploaded study materials"
      });
    }
    resolvedSubjectId = defaultSubject._id;
  }

  if (!resolvedTopicId && resolvedSubjectId) {
    let defaultTopic = await Topic.findOne({ userId, subjectId: resolvedSubjectId }).lean();
    if (!defaultTopic) {
      defaultTopic = await Topic.create({
        userId,
        subjectId: resolvedSubjectId,
        title: title ? title.slice(0, 80) : "Core Concepts",
        description: "Curriculum topic for active recall quizzes"
      });
    }
    resolvedTopicId = defaultTopic._id;
  }

  // Generate verified questions grounded in student's chunks
  const questions = await generateQuizQuestions({
    userId,
    subjectId: resolvedSubjectId,
    topicId: resolvedTopicId,
    documentId,
    count,
    difficulty
  });

  const quizTitle = title || `Active Recall Quiz: ${difficulty} (${questions.length} Questions)`;

  const quizSet = await QuizSet.create({
    userId,
    subjectId: resolvedSubjectId,
    topicId: resolvedTopicId,
    title: quizTitle,
    quizType: "MCQ",
    difficulty: difficulty.toUpperCase(),
    mode: mode.toUpperCase(),
    timeLimitMinutes,
    totalQuestions: questions.length,
    questions
  });

  logger.info(`[Quiz Service] Created QuizSet ${quizSet._id} for user ${userId} with ${questions.length} questions.`);

  return quizSet;
}

/**
 * Retrieves a QuizSet by ID, sanitizing confidential answer fields when in EXAM mode.
 * 
 * @param {Object} params
 * @param {string} params.quizId
 * @param {string} params.userId
 * @param {boolean} [params.forTaking=false]
 * @returns {Promise<Object>}
 */
export async function getQuizById({ quizId, userId, forTaking = false }) {
  const quiz = await QuizSet.findOne({ _id: quizId, userId }).lean();

  if (!quiz) {
    const error = new Error("Quiz not found or unauthorized.");
    error.statusCode = 404;
    throw error;
  }

  // Sanitize in examination mode to prevent pre-submission answer leakage
  if (forTaking && quiz.mode === "EXAM") {
    const sanitizedQuestions = quiz.questions.map((q) => {
      const sanitized = { ...q };
      delete sanitized.correctIndex;
      delete sanitized.correctText;
      delete sanitized.correctAnswer;
      delete sanitized.explanation;
      return sanitized;
    });

    return {
      ...quiz,
      questions: sanitizedQuestions
    };
  }

  return quiz;
}

/**
 * Submits and grades a student's quiz attempt, updating Bayesian mastery and SM-2 schedules.
 * 
 * @param {Object} params
 * @param {string} params.quizId
 * @param {string} params.userId
 * @param {Array<{ questionId: string, selectedOption: number, timeSpentSeconds: number, flaggedForReview: boolean }>} params.responses
 * @param {number} [params.durationSeconds=0]
 * @returns {Promise<Object>} Graded attempt outcome
 */
export async function submitQuizAttempt({ quizId, userId, responses = [], durationSeconds = 0 }) {
  const quiz = await QuizSet.findOne({ _id: quizId, userId }).lean();

  if (!quiz) {
    const error = new Error("Quiz not found or unauthorized.");
    error.statusCode = 404;
    throw error;
  }

  const questionMap = new Map();
  for (const q of quiz.questions) {
    questionMap.set(String(q.questionId), q);
  }

  const gradedResponses = [];
  let correctCount = 0;

  for (const resp of responses) {
    const q = questionMap.get(String(resp.questionId));
    if (!q) continue;

    const isCorrect = Number(resp.selectedOption) === Number(q.correctIndex);
    if (isCorrect) correctCount++;

    gradedResponses.push({
      questionId: resp.questionId,
      selectedOption: resp.selectedOption,
      textAnswer: q.options[resp.selectedOption] || "",
      isCorrect,
      timeSpentSeconds: Number(resp.timeSpentSeconds) || 0,
      flaggedForReview: Boolean(resp.flaggedForReview)
    });
  }

  const totalQuestions = quiz.questions.length;
  const accuracyPercentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const quality = mapAccuracyToQuality(accuracyPercentage);

  // Update Bayesian Topic Mastery
  let updatedMastery = null;
  if (quiz.topicId) {
    try {
      updatedMastery = await updateTopicMastery({
        userId,
        subjectId: quiz.subjectId,
        topicId: quiz.topicId,
        correctInAttempt: correctCount,
        totalInAttempt: totalQuestions
      });
    } catch (err) {
      logger.warn(`[Quiz Service] Could not update topic mastery: ${err.message}`);
    }
  }

  // Update SM-2 Spaced Repetition Schedule
  let updatedSchedule = null;
  if (quiz.topicId) {
    try {
      updatedSchedule = await scheduleSM2Review({
        userId,
        subjectId: quiz.subjectId,
        topicId: quiz.topicId,
        quality
      });
    } catch (err) {
      logger.warn(`[Quiz Service] Could not update SM-2 schedule: ${err.message}`);
    }
  }

  // Create QuizAttempt document
  const attempt = await QuizAttempt.create({
    userId,
    quizSetId: quiz._id,
    subjectId: quiz.subjectId,
    topicId: quiz.topicId,
    mode: quiz.mode,
    responses: gradedResponses,
    totalQuestions,
    correctCount,
    accuracyPercentage,
    durationSeconds: Number(durationSeconds) || 0,
    quality,
    completedAt: new Date()
  });

  // Build complete review payload with explanations and source citations
  const reviewBreakdown = quiz.questions.map((q) => {
    const studentResp = gradedResponses.find((r) => r.questionId === q.questionId);
    return {
      questionId: q.questionId,
      prompt: q.prompt || q.question,
      options: q.options,
      correctIndex: q.correctIndex,
      correctText: q.correctText || q.correctAnswer || q.options[q.correctIndex],
      selectedOption: studentResp ? studentResp.selectedOption : null,
      isCorrect: studentResp ? studentResp.isCorrect : false,
      explanation: q.explanation,
      difficulty: q.difficulty,
      sourceDocumentId: q.sourceDocumentId,
      sourcePage: q.sourcePage || (q.sourcePageNumbers && q.sourcePageNumbers[0]) || 1,
      sourcePageNumbers: q.sourcePageNumbers || [],
      sourceChunkIds: q.sourceChunkIds || []
    };
  });

  return {
    attemptId: attempt._id,
    quizId: quiz._id,
    title: quiz.title,
    mode: quiz.mode,
    totalQuestions,
    correctCount,
    accuracyPercentage,
    durationSeconds: attempt.durationSeconds,
    quality,
    bayesianMastery: updatedMastery
      ? {
          score: updatedMastery.masteryScore,
          status: updatedMastery.status,
          totalAttempts: updatedMastery.totalAttempts,
          successfulRecalls: updatedMastery.successfulRecalls
        }
      : null,
    spacedRepetition: updatedSchedule
      ? {
          nextRevisionDate: updatedSchedule.nextRevisionDate,
          intervalDays: updatedSchedule.repetitionIntervalDays,
          easinessFactor: updatedSchedule.easinessFactor
        }
      : null,
    review: reviewBreakdown
  };
}

/**
 * Lists user's quizzes with past attempt counts.
 * 
 * @param {Object} params
 * @param {string} params.userId
 * @param {number} [params.limit=20]
 * @returns {Promise<Array<Object>>}
 */
export async function listUserQuizzes({ userId, limit = 20 }) {
  const quizzes = await QuizSet.find({ userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate({ path: "subjectId", select: "name code color", options: { bypassTenant: true } })
    .populate({ path: "topicId", select: "title unitName", options: { bypassTenant: true } })
    .lean();

  return quizzes;
}

/**
 * Retrieves full details for a past quiz attempt.
 * 
 * @param {Object} params
 * @param {string} params.attemptId
 * @param {string} params.userId
 * @returns {Promise<Object>}
 */
export async function getAttemptDetails({ attemptId, userId }) {
  const attempt = await QuizAttempt.findOne({ _id: attemptId, userId })
    .populate({ path: "quizSetId", select: "title questions mode difficulty", options: { bypassTenant: true } })
    .lean();

  if (!attempt) {
    const error = new Error("Quiz attempt not found or unauthorized.");
    error.statusCode = 404;
    throw error;
  }

  return attempt;
}
