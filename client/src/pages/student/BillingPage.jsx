import React from "react";
import { Sparkles, Check, CreditCard, ShieldCheck } from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { useAuthStore } from "../../store/authStore.js";

export function BillingPage() {
  const { user } = useAuthStore();

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-violet/10 border border-brand-violet/20 text-brand-glow text-xs font-semibold">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Transparent Prepaid Validity Passes</span>
        </div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">Upgrade Your Learning Bridge</h1>
        <p className="text-sm text-slate-400">
          No tricky auto-debits. Clean 30-day or 365-day passes powered by Razorpay.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Free Plan */}
        <Card className="p-6 space-y-6 border-white/10">
          <div>
            <Badge variant="default" size="sm">Current Plan</Badge>
            <h3 className="text-xl font-bold text-white mt-2">Explorer (Free)</h3>
            <p className="text-2xl font-extrabold text-white mt-3">₹0 <span className="text-xs text-slate-400 font-normal">/ lifetime</span></p>
          </div>

          <ul className="space-y-3 text-xs text-slate-300">
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-slate-400" />
              <span>Up to 2 uploaded documents (15 MB max)</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-slate-400" />
              <span>15 daily Socratic AI doubt resolutions</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-slate-400" />
              <span>Weekly memory heatmap snapshot</span>
            </li>
          </ul>

          <Button variant="outline" disabled className="w-full">
            Active Plan
          </Button>
        </Card>

        {/* Pro Plan */}
        <Card className="p-6 space-y-6 border-brand-indigo/40 bg-gradient-to-b from-brand-indigo/10 to-transparent relative shadow-xl shadow-brand-indigo/10">
          <div className="absolute top-4 right-4">
            <Badge variant="violet" size="sm">Recommended</Badge>
          </div>
          <div>
            <h3 className="text-xl font-bold text-white">Scholar Pro Pass</h3>
            <p className="text-2xl font-extrabold text-white mt-3">₹499 <span className="text-xs text-slate-400 font-normal">/ 30-day pass</span></p>
          </div>

          <ul className="space-y-3 text-xs text-slate-200">
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-brand-glow" />
              <span>Up to 25 uploaded documents (50 MB max)</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-brand-glow" />
              <span>Unlimited daily Socratic AI queries (fair use 300/day)</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-brand-glow" />
              <span>Continuous real-time memory decay alerts</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-brand-glow" />
              <span>Full exam-grade model answers with marking rubrics</span>
            </li>
          </ul>

          <Button variant="primary" className="w-full gap-2 shadow-lg shadow-brand-indigo/30">
            <CreditCard className="h-4 w-4" />
            <span>Unlock Pro Access</span>
          </Button>
        </Card>
      </div>
    </div>
  );
}
