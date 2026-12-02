import { api } from "./api.js";

export const quizService = {
  /**
   * Generates questions and creates a new QuizSet.
   */
  async generateQuiz(payload, options = {}) {
    const res = await api.post("/quizzes/generate", payload, {
      timeout: 60000,
      signal: options.signal
    });
    return res.data.data;
  },

  /**
   * Lists all quizzes for student.
   */
  async listQuizzes(params = {}) {
    const res = await api.get("/quizzes", { params });
    return res.data.data;
  },

  /**
   * Fetches a quiz for viewing or taking.
   */
  async getQuiz(id, options = {}) {
    const res = await api.get(`/quizzes/${id}`, {
      params: { forTaking: options.take ? "true" : undefined }
    });
    return res.data.data;
  },

  /**
   * Submits a completed quiz attempt.
   */
  async submitQuiz(id, payload) {
    const res = await api.post(`/quizzes/${id}/submit`, payload);
    return res.data.data;
  },

  /**
   * Retrieves past attempt details.
   */
  async getAttempt(attemptId) {
    const res = await api.get(`/quizzes/attempts/${attemptId}`);
    return res.data.data;
  },

  // ---------------------------------------------------------------------------
  // Learning Analytics & Mastery Endpoints
  // ---------------------------------------------------------------------------

  async getMasteryOverview() {
    const res = await api.get("/analytics/mastery");
    return res.data.data;
  },

  async getWeakTopics(limit = 10) {
    const res = await api.get("/analytics/weak-topics", { params: { limit } });
    return res.data.data;
  },

  async getRevisionQueue(limit = 10) {
    const res = await api.get("/analytics/revision-queue", { params: { limit } });
    return res.data.data;
  },

  async getRetentionForecast() {
    const res = await api.get("/analytics/retention-forecast");
    return res.data.data;
  },

  async getRecentHistory(limit = 10) {
    const res = await api.get("/analytics/history", { params: { limit } });
    return res.data.data;
  },

  async getAnalyticsSummary() {
    const res = await api.get("/analytics/summary");
    return res.data.data;
  }
};
