import {
  createConversation,
  listConversations,
  getConversationById,
  updateConversation,
  deleteConversation,
  appendMessage,
  getRecentHistory
} from "../services/conversationService.js";
import { executeSocraticDoubtCycle } from "../services/socraticEngine.js";
import { checkDailyAiQuota, recordAiUsage } from "../services/usageTrackingService.js";

export async function createConversationHandler(req, res, next) {
  try {
    const { title, subjectId, topicId, documentId } = req.body;
    const conversation = await createConversation({
      userId: req.user._id,
      title: title || "New Doubt Session",
      subjectId,
      topicId,
      documentId
    });

    return res.status(201).json({
      success: true,
      data: { conversation }
    });
  } catch (err) {
    next(err);
  }
}

export async function listConversationsHandler(req, res, next) {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;

    const result = await listConversations(req.user._id, { page, limit });
    return res.json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
}

export async function getConversationHandler(req, res, next) {
  try {
    const result = await getConversationById(req.params.id, req.user._id);
    if (!result) {
      return res.status(404).json({
        type: "https://doubtsetu.com/errors/not-found",
        title: "Conversation Not Found",
        status: 404,
        detail: "Conversation not found or unauthorized."
      });
    }

    return res.json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
}

export async function updateConversationHandler(req, res, next) {
  try {
    const conversation = await updateConversation(req.params.id, req.user._id, req.body);
    if (!conversation) {
      return res.status(404).json({
        type: "https://doubtsetu.com/errors/not-found",
        title: "Conversation Not Found",
        status: 404,
        detail: "Conversation not found or unauthorized."
      });
    }

    return res.json({
      success: true,
      data: { conversation }
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteConversationHandler(req, res, next) {
  try {
    const deleted = await deleteConversation(req.params.id, req.user._id);
    if (!deleted) {
      return res.status(404).json({
        type: "https://doubtsetu.com/errors/not-found",
        title: "Conversation Not Found",
        status: 404,
        detail: "Conversation not found or unauthorized."
      });
    }

    return res.json({
      success: true,
      message: "Conversation deleted successfully."
    });
  } catch (err) {
    next(err);
  }
}

export async function postMessageHandler(req, res, next) {
  try {
    const conversationId = req.params.id;
    const { content, stage = "HINT", subjectId, topicId, documentId } = req.body;

    if (!content || typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        type: "https://doubtsetu.com/errors/bad-request",
        title: "Bad Request",
        status: 400,
        detail: "Message content string is required."
      });
    }

    // 1. Verify Conversation Exists & Belongs to User
    const existing = await getConversationById(conversationId, req.user._id);
    if (!existing) {
      return res.status(404).json({
        type: "https://doubtsetu.com/errors/not-found",
        title: "Conversation Not Found",
        status: 404,
        detail: "Conversation not found or unauthorized."
      });
    }

    // 2. Check Daily Quota
    const quota = await checkDailyAiQuota(req.user._id, req.user.planTier);
    if (!quota.allowed) {
      return res.status(429).json({
        type: "https://doubtsetu.com/errors/quota-exceeded",
        title: "Daily AI Limit Exceeded",
        status: 429,
        detail: `You have reached your daily limit of ${quota.limit} AI queries on the ${req.user.planTier || "FREE"} plan.`
      });
    }

    // 3. Save Student Message
    const userMessage = await appendMessage({
      conversationId,
      userId: req.user._id,
      sender: "USER",
      content: content.trim(),
      stage
    });

    // 4. Retrieve Rolling Context History
    const history = await getRecentHistory(conversationId, req.user._id, 6);

    // 5. Execute Socratic RAG Doubt Resolution
    const socraticResult = await executeSocraticDoubtCycle({
      userId: req.user._id,
      question: content.trim(),
      stage,
      subjectId: subjectId || existing.conversation.subjectId?._id || existing.conversation.subjectId,
      topicId: topicId || existing.conversation.topicId,
      documentId: documentId || existing.conversation.documentId?._id || existing.conversation.documentId,
      history
    });

    // 6. Save AI Response Message
    const aiMessage = await appendMessage({
      conversationId,
      userId: req.user._id,
      sender: "AI",
      content: socraticResult.content,
      stage: socraticResult.stage,
      citations: socraticResult.citations,
      promptTokens: socraticResult.usage?.promptTokens || 0,
      completionTokens: socraticResult.usage?.completionTokens || 0
    });

    // 7. Record Telemetry
    if (socraticResult.usage) {
      await recordAiUsage({
        userId: req.user._id,
        action: "ASK_QUESTION",
        modelUsed: socraticResult.usage.modelUsed,
        promptTokens: socraticResult.usage.promptTokens,
        completionTokens: socraticResult.usage.completionTokens,
        durationMs: socraticResult.usage.durationMs
      });
    }

    return res.status(201).json({
      success: true,
      data: {
        userMessage,
        aiMessage,
        isAbstained: socraticResult.isAbstained,
        quotaRemaining: quota.remaining - 1
      }
    });
  } catch (err) {
    next(err);
  }
}
