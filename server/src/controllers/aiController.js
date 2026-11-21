import { executeSocraticDoubtCycle } from "../services/socraticEngine.js";
import { checkDailyAiQuota, recordAiUsage } from "../services/usageTrackingService.js";
import { Message } from "../models/Message.js";

/**
 * Common handler for Socratic resolution across stages.
 */
async function handleSocraticStage(req, res, next, explicitStage = null) {
  try {
    const { question, stage, subjectId, topicId, documentId, history } = req.body;

    if (!question || typeof question !== "string" || !question.trim()) {
      return res.status(400).json({
        type: "https://doubtsetu.com/errors/bad-request",
        title: "Bad Request",
        status: 400,
        detail: "The 'question' string field is required."
      });
    }

    // 1. Quota Check
    const quota = await checkDailyAiQuota(req.user._id, req.user.planTier);
    if (!quota.allowed) {
      return res.status(429).json({
        type: "https://doubtsetu.com/errors/quota-exceeded",
        title: "Daily AI Limit Exceeded",
        status: 429,
        detail: `You have reached your daily quota of ${quota.limit} AI queries on the ${req.user.planTier || "FREE"} plan. Please upgrade to Pro for higher limits.`
      });
    }

    const targetStage = explicitStage || stage || "HINT";

    // 2. Execute Socratic RAG Cycle
    const result = await executeSocraticDoubtCycle({
      userId: req.user._id,
      question: question.trim(),
      stage: targetStage,
      subjectId,
      topicId,
      documentId,
      history: history || []
    });

    // 3. Track Usage Telemetry
    if (result.usage) {
      await recordAiUsage({
        userId: req.user._id,
        action: "ASK_QUESTION",
        modelUsed: result.usage.modelUsed,
        promptTokens: result.usage.promptTokens,
        completionTokens: result.usage.completionTokens,
        durationMs: result.usage.durationMs
      });
    }

    return res.json({
      success: true,
      data: {
        answer: result.content,
        stage: result.stage,
        citations: result.citations,
        isAbstained: result.isAbstained,
        quotaRemaining: quota.remaining - 1
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function askQuestion(req, res, next) {
  return handleSocraticStage(req, res, next, null);
}

export async function getHint(req, res, next) {
  return handleSocraticStage(req, res, next, "HINT");
}

export async function getExplanation(req, res, next) {
  return handleSocraticStage(req, res, next, "EXPLANATION");
}

export async function getAnswer(req, res, next) {
  return handleSocraticStage(req, res, next, "ANSWER");
}

/**
 * Records student feedback on a specific AI response.
 */
export async function submitFeedback(req, res, next) {
  try {
    const { messageId, feedback } = req.body;

    if (!messageId || !feedback) {
      return res.status(400).json({
        type: "https://doubtsetu.com/errors/bad-request",
        title: "Bad Request",
        status: 400,
        detail: "Both 'messageId' and 'feedback' are required."
      });
    }

    const validFeedbacks = ["HELPFUL", "UNHELPFUL", "TOO_EASY", "TOO_HARD", "NONE"];
    if (!validFeedbacks.includes(feedback.toUpperCase())) {
      return res.status(400).json({
        type: "https://doubtsetu.com/errors/bad-request",
        title: "Invalid Feedback Option",
        status: 400,
        detail: `Feedback must be one of: ${validFeedbacks.join(", ")}`
      });
    }

    const message = await Message.findOne({ _id: messageId, userId: req.user._id });
    if (!message) {
      return res.status(404).json({
        type: "https://doubtsetu.com/errors/not-found",
        title: "Message Not Found",
        status: 404,
        detail: "The referenced message was not found or is unauthorized."
      });
    }

    message.userFeedback = feedback.toUpperCase();
    await message.save();

    return res.json({
      success: true,
      message: "Feedback submitted successfully.",
      data: {
        messageId: message._id,
        userFeedback: message.userFeedback
      }
    });
  } catch (err) {
    next(err);
  }
}
