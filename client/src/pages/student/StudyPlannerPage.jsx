import React from "react";
import { CalendarCheck, Clock, CheckCircle2, AlertCircle } from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Button } from "../../components/common/Button.jsx";

export function StudyPlannerPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Adaptive Study Planner</h1>
        <p className="text-xs text-slate-400 mt-1">
          Automated daily revision schedules prioritized by memory decay alerts
        </p>
      </div>

      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-white/5">
          <div className="flex items-center gap-2.5">
            <CalendarCheck className="h-5 w-5 text-brand-indigo" />
            <h3 className="text-base font-semibold text-white">Daily Learning Agenda</h3>
          </div>
          <Badge variant="indigo" size="sm">Goal: 120 Mins</Badge>
        </div>

        <div className="space-y-3">
          <div className="p-3.5 rounded-xl bg-surface-2/60 border border-white/5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs text-red-400 font-semibold uppercase tracking-wider">High Priority Decay</span>
              <p className="text-sm font-semibold text-white">Gauss's Law Practice Quiz (Physics)</p>
              <p className="text-xs text-slate-400">Estimated duration: 25 mins</p>
            </div>
            <Button size="sm" variant="primary">Start Session</Button>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-2/60 border border-white/5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs text-amber-400 font-semibold uppercase tracking-wider">Spaced Revision</span>
              <p className="text-sm font-semibold text-white">Reaction Mechanisms Review (Chemistry)</p>
              <p className="text-xs text-slate-400">Estimated duration: 30 mins</p>
            </div>
            <Button size="sm" variant="secondary">Start Session</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
