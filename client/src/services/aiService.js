import { api } from "./api.js";

export const aiService = {
  async askQuestion(payload) {
    const res = await api.post("/ai/ask", payload);
    return res.data;
  },

  async getHint(payload) {
    const res = await api.post("/ai/hint", payload);
    return res.data;
  },

  async getExplanation(payload) {
    const res = await api.post("/ai/explain", payload);
    return res.data;
  },

  async getAnswer(payload) {
    const res = await api.post("/ai/answer", payload);
    return res.data;
  },

  async submitFeedback(messageId, feedback) {
    const res = await api.post("/ai/feedback", { messageId, feedback });
    return res.data;
  },

  async listConversations(params = {}) {
    const res = await api.get("/conversations", { params });
    return res.data;
  },

  async createConversation(payload = {}) {
    const res = await api.post("/conversations", payload);
    return res.data;
  },

  async getConversation(id) {
    const res = await api.get(`/conversations/${id}`);
    return res.data;
  },

  async updateConversation(id, updates) {
    const res = await api.patch(`/conversations/${id}`, updates);
    return res.data;
  },

  async deleteConversation(id) {
    const res = await api.delete(`/conversations/${id}`);
    return res.data;
  },

  async postMessage(conversationId, payload) {
    const res = await api.post(`/conversations/${conversationId}/messages`, payload);
    return res.data;
  }
};
