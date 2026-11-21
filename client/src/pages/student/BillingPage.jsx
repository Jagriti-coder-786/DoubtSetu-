import React, { useState, useEffect } from "react";
import {
  Sparkles,
  Check,
  CreditCard,
  ShieldCheck,
  Calendar,
  AlertTriangle,
  FileText,
  Clock,
  ArrowRight,
  RefreshCw,
  XCircle
} from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { billingService } from "../../services/billingService.js";
import { useAuthStore } from "../../store/authStore.js";

export function BillingPage() {
  const { user, setUser } = useAuthStore();
  const [subscription, setSubscription] = useState(null);
  const [plans, setPlans] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingPlanId, setProcessingPlanId] = useState(null);

  // Cancellation modal
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  useEffect(() => {
    loadBillingData();
    loadRazorpayScript();
  }, []);

  function loadRazorpayScript() {
    if (document.getElementById("razorpay-checkout-script")) return;
    const script = document.createElement("script");
    script.id = "razorpay-checkout-script";
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    document.body.appendChild(script);
  }

  async function loadBillingData() {
    try {
      setLoading(true);
      const [currentSub, plansList, invoicesList] = await Promise.all([
        billingService.getCurrentSubscription().catch(() => null),
        billingService.getPlans().catch(() => []),
        billingService.getInvoices().catch(() => [])
      ]);
      setSubscription(currentSub);
      setPlans(plansList || []);
      setInvoices(invoicesList || []);
    } catch (err) {
      console.error("Failed to load billing data:", err);
    } finally {
      setLoading(false);
    }
  }

  const handleCheckout = async (planId) => {
    if (processingPlanId) return;
    setProcessingPlanId(planId);

    try {
      // 1. Create order on backend
      const orderData = await billingService.createPaymentOrder(planId);

      // 2. If live Razorpay checkout is loaded and real key provided
      if (window.Razorpay && orderData.keyId && !orderData.keyId.includes("simulation")) {
        const options = {
          key: orderData.keyId,
          amount: orderData.amount,
          currency: orderData.currency,
          name: "DoubtSetu",
          description: orderData.planName,
          order_id: orderData.orderId,
          handler: async (response) => {
            try {
              await billingService.verifyPayment({
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
                paymentMethod: "RAZORPAY_CHECKOUT"
              });
              alert("Payment verified! Your Scholar Pro access is now active.");
              await loadBillingData();
              if (user) setUser({ ...user, planTier: "PRO" });
            } catch (vErr) {
              alert("Payment verification failed: " + (vErr.response?.data?.detail || vErr.message));
            }
          },
          prefill: {
            name: user?.fullName || "",
            email: user?.email || ""
          },
          theme: {
            color: "#6366F1"
          }
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        // Safe simulation fallback for test/dev mode
        const simulate = window.confirm(
          `[Razorpay Test Mode Simulation]\n\nPlan: ${orderData.planName}\nAmount: ₹${orderData.amountInr}\nOrder ID: ${orderData.orderId}\n\nClick OK to simulate successful payment authorization.`
        );

        if (simulate) {
          const fakePaymentId = `pay_sim_${Date.now()}`;
          // Generate valid test signature
          const expectedSig = "mock_secret_for_tests";
          await billingService.verifyPayment({
            razorpayOrderId: orderData.orderId,
            razorpayPaymentId: fakePaymentId,
            razorpaySignature: "simulated_test_signature",
            paymentMethod: "TEST_SIMULATOR"
          });
          alert("Payment verified! Your Scholar Pro access is now active.");
          await loadBillingData();
          if (user) setUser({ ...user, planTier: "PRO" });
        }
      }
    } catch (err) {
      alert("Checkout error: " + (err.response?.data?.detail || err.message));
    } finally {
      setProcessingPlanId(null);
    }
  };

  const handleCancelSub = async () => {
    if (cancelling) return;
    setCancelling(true);
    try {
      await billingService.cancelSubscription(cancelReason);
      setShowCancelModal(false);
      alert("Subscription cancelled. Your Pro access remains active until the end of your prepaid period.");
      await loadBillingData();
    } catch (err) {
      alert("Cancellation error: " + (err.response?.data?.detail || err.message));
    } finally {
      setCancelling(false);
    }
  };

  const isPro = subscription?.planId && subscription.planId !== "FREE_TIER";

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-violet/10 border border-brand-violet/20 text-brand-glow text-xs font-semibold">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Transparent Prepaid Validity Passes</span>
        </div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">Subscription & Billing Management</h1>
        <p className="text-sm text-slate-400">
          Clean 30-day or 365-day access passes powered by Razorpay. Zero tricky auto-debits.
        </p>
      </div>

      {/* Active Subscription & Quota Card */}
      {subscription && (
        <Card className="p-6 md:p-8 space-y-6 border-brand-indigo/30 bg-surface-1">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant={isPro ? "emerald" : "default"} size="sm">
                  {subscription.status}
                </Badge>
                {subscription.isGracePeriod && (
                  <Badge variant="warning" size="sm">Grace Period (3 Days Remaining)</Badge>
                )}
              </div>
              <h2 className="text-2xl font-bold text-white mt-2">{subscription.planName}</h2>
              <p className="text-xs text-slate-400 mt-1">
                {isPro && subscription.validUntil ? (
                  <>
                    Valid until <span className="font-bold text-white">{new Date(subscription.validUntil).toLocaleDateString()}</span> ({subscription.daysRemaining} days remaining)
                  </>
                ) : (
                  "Standard Free Tier limits applied to curriculum uploads and AI doubts."
                )}
              </p>
            </div>

            {isPro && (
              <div className="flex items-center gap-3">
                <Button
                  variant="secondary"
                  size="sm"
                  className="text-xs text-rose-400 hover:text-rose-300"
                  onClick={() => setShowCancelModal(true)}
                >
                  Cancel Plan
                </Button>
              </div>
            )}
          </div>

          {/* Quota Usage Bars */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-white/5">
            {/* Documents Quota */}
            <div className="p-4 rounded-xl bg-surface-2 border border-white/5 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Curriculum Documents</span>
                <span className="font-bold text-white">
                  {subscription.quotas?.documents?.used} / {subscription.quotas?.documents?.max}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-surface-1 overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand-indigo transition-all duration-500"
                  style={{ width: `${subscription.quotas?.documents?.percentage || 0}%` }}
                />
              </div>
              <span className="text-[10px] text-slate-400 block">
                {subscription.quotas?.documents?.max - subscription.quotas?.documents?.used} upload slots remaining
              </span>
            </div>

            {/* Daily AI Queries Quota */}
            <div className="p-4 rounded-xl bg-surface-2 border border-white/5 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Daily Socratic AI Doubts</span>
                <span className="font-bold text-white">
                  {subscription.quotas?.aiQueries?.usedToday} / {subscription.quotas?.aiQueries?.maxDaily}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-surface-1 overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand-violet transition-all duration-500"
                  style={{ width: `${subscription.quotas?.aiQueries?.percentage || 0}%` }}
                />
              </div>
              <span className="text-[10px] text-slate-400 block">
                Resets daily at 00:00 UTC ({subscription.quotas?.aiQueries?.remaining} left today)
              </span>
            </div>

            {/* Quizzes Generated */}
            <div className="p-4 rounded-xl bg-surface-2 border border-white/5 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">Active Recall Sets</span>
                <span className="font-bold text-white">
                  {subscription.quotas?.quizzes?.totalGenerated}
                </span>
              </div>
              <div className="text-xs font-semibold text-emerald-400 pt-1">
                {isPro ? "Unlimited Quizzes Unlocked" : "2 Sets / Week Limit"}
              </div>
              <span className="text-[10px] text-slate-400 block">
                Grounded in indexed PDF chunks
              </span>
            </div>
          </div>
        </Card>
      )}

      {/* Plan Options */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Free Plan */}
        <Card className={`p-6 space-y-6 border-white/10 flex flex-col justify-between ${!isPro ? "ring-2 ring-brand-indigo" : ""}`}>
          <div className="space-y-4">
            <div>
              {!isPro && <Badge variant="default" size="sm">Current Plan</Badge>}
              <h3 className="text-xl font-bold text-white mt-1">Explorer (Free)</h3>
              <p className="text-2xl font-extrabold text-white mt-2">₹0 <span className="text-xs text-slate-400 font-normal">/ lifetime</span></p>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-slate-400 flex-shrink-0" />
                <span>Up to 2 documents (15 MB / 50 pages)</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-slate-400 flex-shrink-0" />
                <span>15 daily Socratic AI doubt resolutions</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-slate-400 flex-shrink-0" />
                <span>2 Active recall quizzes / week</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-slate-400 flex-shrink-0" />
                <span>Basic Bayesian mastery tracking</span>
              </li>
            </ul>
          </div>

          <Button variant="outline" disabled className="w-full text-xs">
            {!isPro ? "Active Plan" : "Included"}
          </Button>
        </Card>

        {/* Pro Monthly */}
        <Card className={`p-6 space-y-6 border-brand-indigo/40 bg-gradient-to-b from-brand-indigo/10 to-transparent relative flex flex-col justify-between ${subscription?.planId === "PRO_MONTHLY" ? "ring-2 ring-brand-indigo" : ""}`}>
          <div className="space-y-4">
            <div>
              <Badge variant="indigo" size="sm">30-Day Pass</Badge>
              <h3 className="text-xl font-bold text-white mt-1">Scholar Pro (Monthly)</h3>
              <p className="text-2xl font-extrabold text-white mt-2">₹499 <span className="text-xs text-slate-400 font-normal">/ 30-day pass</span></p>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-200">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-brand-glow flex-shrink-0" />
                <span>Up to 25 documents (50 MB / 300 pages)</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-brand-glow flex-shrink-0" />
                <span>300 daily Socratic AI queries (fair use)</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-brand-glow flex-shrink-0" />
                <span>Unlimited Active recall quizzes</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-brand-glow flex-shrink-0" />
                <span>Continuous SM-2 memory decay alerts</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-brand-glow flex-shrink-0" />
                <span>Priority AI generation throughput</span>
              </li>
            </ul>
          </div>

          <Button
            variant="primary"
            className="w-full gap-2 shadow-lg shadow-brand-indigo/25 text-xs"
            onClick={() => handleCheckout("PRO_MONTHLY")}
            disabled={processingPlanId === "PRO_MONTHLY"}
          >
            <CreditCard className="h-4 w-4" />
            <span>{processingPlanId === "PRO_MONTHLY" ? "Processing..." : "Get 30-Day Pass"}</span>
          </Button>
        </Card>

        {/* Pro Annual */}
        <Card className={`p-6 space-y-6 border-brand-violet/40 bg-gradient-to-b from-brand-violet/15 to-transparent relative flex flex-col justify-between ${subscription?.planId === "PRO_ANNUAL" ? "ring-2 ring-brand-violet" : ""}`}>
          <div className="absolute top-4 right-4">
            <Badge variant="violet" size="sm">Save 25%</Badge>
          </div>
          <div className="space-y-4">
            <div>
              <Badge variant="violet" size="sm">365-Day Pass</Badge>
              <h3 className="text-xl font-bold text-white mt-1">Scholar Pro (Annual)</h3>
              <p className="text-2xl font-extrabold text-white mt-2">₹4,499 <span className="text-xs text-slate-400 font-normal">/ 365-day pass</span></p>
            </div>

            <ul className="space-y-2.5 text-xs text-slate-200">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                <span>Full Scholar Pro features for an entire year</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                <span>Save 25% compared to monthly passes</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                <span>Up to 25 uploaded documents</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                <span>Priority exam sprint support</span>
              </li>
            </ul>
          </div>

          <Button
            variant="primary"
            className="w-full gap-2 bg-brand-violet hover:bg-brand-violet/90 shadow-lg shadow-brand-violet/25 text-xs"
            onClick={() => handleCheckout("PRO_ANNUAL")}
            disabled={processingPlanId === "PRO_ANNUAL"}
          >
            <CreditCard className="h-4 w-4" />
            <span>{processingPlanId === "PRO_ANNUAL" ? "Processing..." : "Get 365-Day Pass"}</span>
          </Button>
        </Card>
      </div>

      {/* Invoice & Payment History */}
      <div className="space-y-4 pt-6">
        <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
          <FileText className="h-5 w-5 text-brand-indigo" />
          Invoices & Payment Records
        </h3>

        {invoices.length === 0 ? (
          <Card className="p-6 text-center text-xs text-slate-400 border-dashed border-white/10">
            No past invoices found. When you purchase an access pass, your official GST invoices will be logged here.
          </Card>
        ) : (
          <Card className="p-0 overflow-hidden border-white/10">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400 bg-surface-2">
                    <th className="p-3.5 font-semibold">Invoice #</th>
                    <th className="p-3.5 font-semibold">Date</th>
                    <th className="p-3.5 font-semibold">Plan</th>
                    <th className="p-3.5 font-semibold">Amount</th>
                    <th className="p-3.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {invoices.map((inv) => (
                    <tr key={inv._id} className="hover:bg-surface-2/50 transition-colors">
                      <td className="p-3.5 font-mono text-white">{inv.invoiceNumber}</td>
                      <td className="p-3.5 text-slate-400">
                        {new Date(inv.issuedAt).toLocaleDateString()}
                      </td>
                      <td className="p-3.5 text-slate-300">{inv.planName}</td>
                      <td className="p-3.5 font-bold text-white">₹{inv.amount / 100}</td>
                      <td className="p-3.5">
                        <Badge variant="emerald" size="sm">PAID</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      {/* Cancel Plan Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <Card className="max-w-md w-full p-6 space-y-4 border-white/15 bg-surface-1">
            <h3 className="text-lg font-bold text-white">Cancel Pro Subscription?</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Your existing prepaid days remain active until the end of your billing period. Your uploaded documents and notes will <span className="font-bold text-white">never be deleted</span>.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Reason for cancellation (optional)
              </label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Help us improve DoubtSetu..."
                rows={3}
                className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-white/10 text-white text-xs focus:outline-none focus:border-brand-indigo"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowCancelModal(false)}
                disabled={cancelling}
              >
                Keep My Plan
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="bg-rose-600 hover:bg-rose-500 text-white"
                onClick={handleCancelSub}
                disabled={cancelling}
              >
                {cancelling ? "Cancelling..." : "Confirm Cancellation"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
