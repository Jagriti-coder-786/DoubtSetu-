import { api } from "./api.js";

export const adminService = {
  /**
   * Fetches real platform operational and financial metrics.
   */
  async getMetrics() {
    const res = await api.get("/admin/metrics");
    return res.data.data;
  },

  /**
   * Searches and filters user accounts.
   */
  async listUsers(params = {}) {
    const res = await api.get("/admin/users", { params });
    return res.data.data;
  },

  /**
   * Suspends or reactivates a user account.
   */
  async updateUserSuspension(id, isSuspended, reason = "") {
    const res = await api.patch(`/admin/users/${id}/status`, { isSuspended, reason });
    return res.data.data;
  },

  /**
   * Updates a user's role.
   */
  async updateUserRole(id, role) {
    const res = await api.patch(`/admin/users/${id}/role`, { role });
    return res.data.data;
  },

  /**
   * Lists all platform subscriptions.
   */
  async listSubscriptions(limit = 50) {
    const res = await api.get("/admin/subscriptions", { params: { limit } });
    return res.data.data;
  },

  /**
   * Lists administrative audit logs.
   */
  async listAuditLogs(limit = 50) {
    const res = await api.get("/admin/audit-logs", { params: { limit } });
    return res.data.data;
  }
};
