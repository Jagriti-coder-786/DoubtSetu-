import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Grid3x3,
  AlertTriangle,
  Sparkles,
  RefreshCw,
  TrendingDown,
  Calendar,
  CheckCircle2,
  Clock,
  ArrowRight,
  Activity,
  Layers
} from "lucide-react";
import { quizService } from "../../services/quizService.js";
import { Card } from "../../components/common/Card.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Button } from "../../components/common/Button.jsx";

export function HeatmapPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [masteryData, setMasteryData] = useState(null);
  const [weakTopics, setWeakTopics] = useState([]);
  const [revisionQueue, setRevisionQueue] = useState([]);
  const [retentionForecast, setRetentionForecast] = useState([]);

  useEffect(() => {
    loadAnalytics();
  }, []);

  async function loadAnalytics() {
    try {
      setLoading(true);
      const [mastery, weak, queue, forecast] = await Promise.all([
        quizService.getMasteryOverview(),
        quizService.getWeakTopics(5),
        quizService.getRevisionQueue(8),
        quizService.getRetentionForecast()
      ]);
      setMasteryData(mastery);
      setWeakTopics(weak || []);
      setRevisionQueue(queue || []);
      setRetentionForecast(forecast || []);
    } catch (err) {
      console.error("Failed to load analytics data:", err);
    } finally {
      setLoading(false);
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case "CRITICAL":
      case "critical":
        return "bg-rose-500/20 text-rose-300 border-rose-500/40";
      case "WEAK":
      case "weak":
        return "bg-amber-500/20 text-amber-300 border-amber-500/40";
      case "DEVELOPING":
      case "developing":
        return "bg-sky-500/20 text-sky-300 border-sky-500/40";
      case "GOOD":
      case "good":
        return "bg-indigo-500/20 text-indigo-300 border-indigo-500/40";
      case "MASTERED":
      case "mastered":
        return "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";
      default:
        return "bg-surface-2 text-slate-400 border-white/5";
    }
  };

  const topics = masteryData?.topics || [];
  const distribution = masteryData?.distribution || {
    CRITICAL: 0,
    WEAK: 0,
    DEVELOPING: 0,
    GOOD: 0,
    MASTERED: 0
  };

  return (
    <div className="space-y-8">
      {/* Header & Legend */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <Activity className="h-6 w-6 text-brand-indigo" />
            Memory Heatmap & Retention Diagnostics
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Bayesian Laplace topic estimation combined with SuperMemo SM-2 spaced repetition decay
          </p>
        </div>

        {/* 5-Tier Color Legend */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-surface-1 border border-white/5 text-[11px]">
          <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 font-mono">
            0–39 Critical
          </span>
          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono">
            40–59 Weak
          </span>
          <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40 font-mono">
            60–74 Developing
          </span>
          <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 font-mono">
            75–89 Good
          </span>
          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono">
            90–100 Mastered
          </span>
        </div>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 space-y-2 border-white/10 bg-surface-1">
          <span className="text-xs text-slate-400 font-medium">Estimated Mastery</span>
          <div className="text-2xl font-bold text-white">
            {masteryData?.averageMasteryScore !== undefined ? `${masteryData.averageMasteryScore}%` : "50.0%"}
          </div>
          <p className="text-[11px] text-slate-400">Beta-Binomial posterior mean</p>
        </Card>

        <Card className="p-4 space-y-2 border-white/10 bg-surface-1">
          <span className="text-xs text-slate-400 font-medium">Empirical Accuracy</span>
          <div className="text-2xl font-bold text-emerald-400">
            {masteryData?.overallAccuracy !== undefined ? `${masteryData.overallAccuracy}%` : "0%"}
          </div>
          <p className="text-[11px] text-slate-400">
            {masteryData?.successfulRecalls || 0} correct of {masteryData?.totalAttempts || 0} attempts
          </p>
        </Card>

        <Card className="p-4 space-y-2 border-white/10 bg-surface-1">
          <span className="text-xs text-slate-400 font-medium">Critical / Weak Topics</span>
          <div className="text-2xl font-bold text-rose-400">
            {(distribution.CRITICAL || 0) + (distribution.WEAK || 0)}
          </div>
          <p className="text-[11px] text-slate-400">Require active recall intervention</p>
        </Card>

        <Card className="p-4 space-y-2 border-white/10 bg-surface-1">
          <span className="text-xs text-slate-400 font-medium">Mastered Topics</span>
          <div className="text-2xl font-bold text-emerald-400">
            {distribution.MASTERED || 0}
          </div>
          <p className="text-[11px] text-slate-400">&ge; 90% persistent recall score</p>
        </Card>
      </div>

      {/* Weak Topics Urgent Alert */}
      {weakTopics.length > 0 && (
        <Card className="p-5 border-l-4 border-l-rose-500 bg-rose-500/5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-400" />
              <h3 className="text-sm font-bold text-white">High Priority Weak Topics (Score &lt; 60%)</h3>
            </div>
            <Button
              variant="primary"
              size="sm"
              className="gap-2 bg-rose-600 hover:bg-rose-500 text-white"
              onClick={() => navigate("/quizzes")}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Launch Targeted Drill</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {weakTopics.map((item) => (
              <div
                key={item._id}
                className="p-3 rounded-xl bg-surface-1 border border-white/5 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">{item.subjectId?.name || "Curriculum"}</span>
                  <Badge variant={item.status?.toLowerCase()} size="sm">{item.status}</Badge>
                </div>
                <h4 className="text-xs font-bold text-white truncate">{item.topicId?.title || "Topic"}</h4>
                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-white/5">
                  <span>Score: {item.masteryScore}%</span>
                  <span>Recalls: {item.successfulRecalls}/{item.totalAttempts}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Main Grid: Spaced Repetition Queue & Retention Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left (2 cols): All Topics Bayesian Mastery Matrix */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="p-5 space-y-4 border-white/10">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Layers className="h-4 w-4 text-brand-indigo" />
                Curriculum Topic Mastery Ledger
              </h3>
              <Button
                variant="secondary"
                size="sm"
                onClick={loadAnalytics}
                className="gap-1.5 text-xs"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Refresh</span>
              </Button>
            </div>

            {loading ? (
              <div className="text-center py-10 text-xs text-slate-400">Loading topic mastery ledger...</div>
            ) : topics.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400 space-y-2">
                <p>No topic mastery records found.</p>
                <Button variant="secondary" size="sm" onClick={() => navigate("/quizzes")}>
                  Take a Quiz to Initialize Mastery
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {topics.map((m) => (
                  <div
                    key={m._id}
                    className="p-3.5 rounded-xl bg-surface-2 border border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-white">{m.topicId?.title || "Topic"}</h4>
                        <span className={`text-[10px] px-2 py-0.5 rounded border font-semibold ${getStatusColor(m.status)}`}>
                          {m.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {m.subjectId?.name || "Subject"} &bull; Unit: {m.topicId?.unitName || "General"} &bull; Next review: {m.repetitionIntervalDays || 1}d
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      {/* Visual Progress Bar */}
                      <div className="w-28 space-y-1">
                        <div className="flex justify-between text-[10px] text-slate-400">
                          <span>Mastery</span>
                          <span className="font-bold text-white">{m.masteryScore}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-surface-1 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              m.masteryScore >= 90
                                ? "bg-emerald-400"
                                : m.masteryScore >= 75
                                ? "bg-brand-indigo"
                                : m.masteryScore >= 60
                                ? "bg-sky-400"
                                : m.masteryScore >= 40
                                ? "bg-amber-400"
                                : "bg-rose-500"
                            }`}
                            style={{ width: `${Math.min(100, Math.max(5, m.masteryScore))}%` }}
                          />
                        </div>
                      </div>

                      <Button
                        variant="secondary"
                        size="sm"
                        className="text-xs"
                        onClick={() => navigate("/quizzes")}
                      >
                        Drill
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right (1 col): Spaced Repetition Due Queue & 14-Day Ebbinghaus Curve */}
        <div className="space-y-6">
          {/* SM-2 Due Queue */}
          <Card className="p-5 space-y-4 border-white/10">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Calendar className="h-4 w-4 text-brand-violet" />
              SM-2 Spaced Repetition Queue
            </h3>

            {revisionQueue.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">
                🎉 No pending revisions due today! Memory retention is stable.
              </p>
            ) : (
              <div className="space-y-2.5">
                {revisionQueue.map((item) => (
                  <div
                    key={item._id}
                    className="p-3 rounded-xl bg-surface-2 border border-white/5 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-white truncate max-w-[150px]">
                        {item.topicId?.title || "Topic"}
                      </h4>
                      {item.isOverdue ? (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                          Overdue
                        </span>
                      ) : (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                          Due Today
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Interval: {item.repetitionIntervalDays || 1}d</span>
                      <span>EF: {item.easinessFactor || 2.5}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* 14-Day Ebbinghaus Retention Decay Projection */}
          <Card className="p-5 space-y-4 border-white/10">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-sky-400" />
              14-Day Retention Decay Curve
            </h3>
            <p className="text-[11px] text-slate-400">
              Predicted memory retention without active retrieval based on Ebbinghaus forgetting model R(t)=e^(-t/S).
            </p>

            {retentionForecast.length > 0 && (
              <div className="space-y-2 pt-2">
                {/* 5 sample checkpoints: Day 0, Day 1, Day 3, Day 7, Day 14 */}
                {[0, 1, 3, 7, 14].map((targetDay) => {
                  const pt = retentionForecast.find((p) => p.day === targetDay) || {
                    day: targetDay,
                    retentionPercentage: Math.round(Math.exp(-targetDay / 3.0) * 100)
                  };
                  return (
                    <div key={targetDay} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-400">Day {pt.day}</span>
                        <span className="font-bold text-white font-mono">{pt.retentionPercentage}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-surface-2 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-sky-400 transition-all duration-500"
                          style={{ width: `${pt.retentionPercentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
