import {
  createQuiz,
  getQuizById,
  submitQuizAttempt,
  listUserQuizzes,
  getAttemptDetails
} from "../services/quizService.js";
import { logger } from "../utils/logger.js";

/**
 * Generates questions from student's curriculum notes and creates a new QuizSet.
 */
export async function handleGenerateQuiz(req, res, next) {
  try {
    const {
      subjectId,
      topicId,
      documentId,
      title,
      count,
      difficulty,
      mode,
      timeLimitMinutes
    } = req.body;

    const quiz = await createQuiz({
      userId: req.user._id,
      subjectId,
      topicId,
      documentId,
      title,
      count: count ? Number(count) : 5,
      difficulty: difficulty || "MEDIUM",
      mode: mode || "PRACTICE",
      timeLimitMinutes: timeLimitMinutes ? Number(timeLimitMinutes) : 15
    });

    return res.status(201).json({
      success: true,
      message: "Active recall quiz generated successfully.",
      data: quiz
    });
  } catch (err) {
    logger.error(`[Quiz Controller] Generate error: ${err.message}`);
    next(err);
  }
}

/**
 * Retrieves all quizzes belonging to the authenticated student.
 */
export async function handleListQuizzes(req, res, next) {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit, 10) : 20;
    const quizzes = await listUserQuizzes({ userId: req.user._id, limit });

    return res.status(200).json({
      success: true,
      data: quizzes
    });
  } catch (err) {
    logger.error(`[Quiz Controller] List error: ${err.message}`);
    next(err);
  }
}

/**
 * Retrieves a single QuizSet for viewing or taking.
 */
export async function handleGetQuiz(req, res, next) {
  try {
    const { id } = req.params;
    const forTaking = req.query.forTaking === "true" || req.query.take === "true";

    const quiz = await getQuizById({
      quizId: id,
      userId: req.user._id,
      forTaking
    });

    return res.status(200).json({
      success: true,
      data: quiz
    });
  } catch (err) {
    logger.error(`[Quiz Controller] Get quiz error: ${err.message}`);
    next(err);
  }
}

/**
 * Submits and grades a student's quiz attempt.
 */
export async function handleSubmitQuiz(req, res, next) {
  try {
    const { id } = req.params;
    const { responses, durationSeconds } = req.body;

    if (!Array.isArray(responses)) {
      return res.status(400).json({
        type: "https://doubtsetu.com/errors/bad-request",
        title: "Bad Request",
        status: 400,
        detail: "Responses array is required for quiz submission."
      });
    }

    const gradedResult = await submitQuizAttempt({
      quizId: id,
      userId: req.user._id,
      responses,
      durationSeconds: Number(durationSeconds) || 0
    });

    return res.status(200).json({
      success: true,
      message: "Quiz submitted and evaluated successfully.",
      data: gradedResult
    });
  } catch (err) {
    logger.error(`[Quiz Controller] Submit quiz error: ${err.message}`);
    next(err);
  }
}

/**
 * Retrieves a past quiz attempt result.
 */
export async function handleGetAttempt(req, res, next) {
  try {
    const { attemptId } = req.params;
    const attempt = await getAttemptDetails({
      attemptId,
      userId: req.user._id
    });

    return res.status(200).json({
      success: true,
      data: attempt
    });
  } catch (err) {
    logger.error(`[Quiz Controller] Get attempt error: ${err.message}`);
    next(err);
  }
}
