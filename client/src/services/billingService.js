import { api } from "./api.js";

export const billingService = {
  /**
   * Fetches public list of available SaaS plans and entitlements.
   */
  async getPlans() {
    const res = await api.get("/subscriptions/plans");
    return res.data.data;
  },

  /**
   * Fetches student's active plan, quotas, and remaining days.
   */
  async getCurrentSubscription() {
    const res = await api.get("/subscriptions/current");
    return res.data.data;
  },

  /**
   * Creates a Razorpay checkout order.
   */
  async createPaymentOrder(planId) {
    const res = await api.post("/payments/create-order", { planId });
    return res.data.data;
  },

  /**
   * Verifies Razorpay payment signature and activates subscription.
   */
  async verifyPayment(payload) {
    const res = await api.post("/payments/verify", payload);
    return res.data.data;
  },

  /**
   * Fetches payment history for user.
   */
  async getPaymentHistory() {
    const res = await api.get("/payments/history");
    return res.data.data;
  },

  /**
   * Fetches official invoices for user.
   */
  async getInvoices() {
    const res = await api.get("/payments/invoices");
    return res.data.data;
  },

  /**
   * Cancels subscription while preserving remaining prepaid validity.
   */
  async cancelSubscription(reason) {
    const res = await api.post("/subscriptions/cancel", { reason });
    return res.data.data;
  }
};
