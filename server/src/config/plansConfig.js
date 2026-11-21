/**
 * DOUBTSETU SAAS PLAN SPECIFICATIONS & ENTITLEMENT LIMITS
 * 
 * Central backend source of truth for pricing, quotas, and feature flags.
 */

export const PLANS = {
  FREE_TIER: {
    id: "FREE_TIER",
    name: "Explorer (Free)",
    billingCycle: "LIFETIME",
    pricePaise: 0,
    priceInr: 0,
    durationDays: 36500, // Effectively unlimited duration for free
    features: {
      maxDocuments: 2,
      maxFileSizeMb: 15,
      maxPagesPerDoc: 50,
      dailyAiQueries: 15,
      maxQuizzesPerWeek: 2,
      priorityProcessing: false,
      deepExplanations: false,
      continuousDecayAlerts: false
    }
  },
  PRO_MONTHLY: {
    id: "PRO_MONTHLY",
    name: "Scholar Pro (30-Day Pass)",
    billingCycle: "MONTHLY",
    pricePaise: 49900, // ₹499.00
    priceInr: 499,
    durationDays: 30,
    features: {
      maxDocuments: 25,
      maxFileSizeMb: 50,
      maxPagesPerDoc: 300,
      dailyAiQueries: 300,
      maxQuizzesPerWeek: 99999, // Unlimited
      priorityProcessing: true,
      deepExplanations: true,
      continuousDecayAlerts: true
    }
  },
  PRO_ANNUAL: {
    id: "PRO_ANNUAL",
    name: "Scholar Pro (365-Day Pass)",
    billingCycle: "ANNUAL",
    pricePaise: 449900, // ₹4,499.00 (25% discount)
    priceInr: 4499,
    durationDays: 365,
    features: {
      maxDocuments: 25,
      maxFileSizeMb: 50,
      maxPagesPerDoc: 300,
      dailyAiQueries: 300,
      maxQuizzesPerWeek: 99999, // Unlimited
      priorityProcessing: true,
      deepExplanations: true,
      continuousDecayAlerts: true
    }
  }
};

/**
 * Returns configuration object for a specified plan ID.
 * Defaults to FREE_TIER if invalid or missing.
 * 
 * @param {string} planId
 * @returns {Object}
 */
export function getPlanConfig(planId) {
  if (planId && PLANS[planId]) {
    return PLANS[planId];
  }
  return PLANS.FREE_TIER;
}
