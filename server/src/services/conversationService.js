import { Conversation } from "../models/Conversation.js";
import { Message } from "../models/Message.js";
import { logger } from "../utils/logger.js";

/**
 * Creates a new conversation session for an authenticated student.
 */
export async function createConversation({ userId, title = "New Doubt Session", subjectId = null, topicId = null, documentId = null }) {
  const conversation = await Conversation.create({
    userId,
    title: title.trim(),
    subjectId: subjectId || undefined,
    topicId: topicId || undefined,
    documentId: documentId || undefined,
    currentStage: "HINT",
    totalMessages: 0
  });

  return conversation;
}

/**
 * Lists paginated conversations for a user.
 */
export async function listConversations(userId, { page = 1, limit = 20 } = {}) {
  const skip = (page - 1) * limit;

  const [conversations, total] = await Promise.all([
    Conversation.find({ userId })
      .sort({ isPinned: -1, updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate({ path: "subjectId", select: "name code", options: { bypassTenant: true } })
      .populate({ path: "documentId", select: "title originalFileName", options: { bypassTenant: true } })
      .lean(),
    Conversation.countDocuments({ userId })
  ]);

  return {
    conversations,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  };
}

/**
 * Retrieves a single conversation with its full message history.
 */
export async function getConversationById(conversationId, userId) {
  const conversation = await Conversation.findOne({ _id: conversationId, userId })
    .populate({ path: "subjectId", select: "name code", options: { bypassTenant: true } })
    .populate({ path: "documentId", select: "title originalFileName", options: { bypassTenant: true } });

  if (!conversation) {
    return null;
  }

  const messages = await Message.find({ conversationId, userId })
    .sort({ createdAt: 1 })
    .lean();

  return {
    conversation,
    messages
  };
}

/**
 * Updates a conversation's title, pinned status, or stage.
 */
export async function updateConversation(conversationId, userId, updates) {
  const conversation = await Conversation.findOne({ _id: conversationId, userId });
  if (!conversation) {
    return null;
  }

  if (updates.title !== undefined) conversation.title = updates.title.trim();
  if (updates.isPinned !== undefined) conversation.isPinned = Boolean(updates.isPinned);
  if (updates.currentStage !== undefined) conversation.currentStage = updates.currentStage;
  if (updates.subjectId !== undefined) conversation.subjectId = updates.subjectId;
  if (updates.documentId !== undefined) conversation.documentId = updates.documentId;

  await conversation.save();
  return conversation;
}

/**
 * Cascade deletes a conversation and all its messages.
 */
export async function deleteConversation(conversationId, userId) {
  const conversation = await Conversation.findOne({ _id: conversationId, userId });
  if (!conversation) {
    return false;
  }

  await Message.deleteMany({ conversationId, userId });
  await Conversation.deleteOne({ _id: conversationId, userId });
  return true;
}

/**
 * Appends a message to a conversation and updates conversation metadata.
 */
export async function appendMessage({
  conversationId,
  userId,
  sender,
  content,
  stage = "HINT",
  citations = [],
  promptTokens = 0,
  completionTokens = 0
}) {
  const message = await Message.create({
    conversationId,
    userId,
    sender,
    content,
    stage,
    citations,
    promptTokens,
    completionTokens
  });

  await Conversation.updateOne(
    { _id: conversationId, userId },
    {
      $inc: { totalMessages: 1 },
      $set: { currentStage: stage, updatedAt: new Date() }
    }
  );

  return message;
}

/**
 * Retrieves the rolling context window (last N messages) for RAG conversation continuation.
 */
export async function getRecentHistory(conversationId, userId, limit = 6) {
  const messages = await Message.find({ conversationId, userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return messages.reverse().map((m) => ({
    sender: m.sender,
    content: m.content
  }));
}
