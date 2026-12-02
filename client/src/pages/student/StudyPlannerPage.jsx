import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarCheck, Clock, AlertCircle, Sparkles, ArrowRight } from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Spinner } from "../../components/common/Spinner.jsx";
import { quizService } from "../../services/quizService.js";

export function StudyPlannerPage() {
  const navigate = useNavigate();
  const [queue, setQueue] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadQueue() {
      try {
        setIsLoading(true);
        setError(null);
        const data = await quizService.getRevisionQueue(10);
        if (active) {
          setQueue(data?.queue || data?.items || (Array.isArray(data) ? data : []));
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.error?.message || "Unable to load your adaptive study queue.");
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadQueue();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Adaptive Study Planner</h1>
        <p className="text-xs text-slate-400 mt-1">
          Automated daily revision schedules prioritized by memory decay alerts
        </p>
      </div>

      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/5">
          <div className="flex items-center gap-2.5">
            <CalendarCheck className="h-5 w-5 text-brand-indigo" />
            <h3 className="text-base font-semibold text-white">Daily Learning Agenda</h3>
          </div>
          <Badge variant="indigo" size="sm">
            {queue.length} Due {queue.length === 1 ? "Topic" : "Topics"}
          </Badge>
        </div>

        {isLoading ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2">
            <Spinner size="md" />
            <p className="text-xs text-slate-400">Calculating SM-2 revision queue...</p>
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center gap-2.5 text-xs text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : queue.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <Sparkles className="h-8 w-8 text-brand-indigo mx-auto opacity-80" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">You are all caught up!</p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                No topics are currently due for spaced repetition. Upload new notes or generate an active recall quiz to build your queue.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button size="sm" onClick={() => navigate("/quizzes")} className="gap-1.5">
                <span>Generate Practice Quiz</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="secondary" onClick={() => navigate("/ai-tutor")}>
                Ask AI Tutor
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {queue.map((item, idx) => {
              const isHighPriority = (item.retentionScore ?? 1) < 0.5 || item.priority === "HIGH";
              return (
                <div
                  key={item._id || item.topicId || idx}
                  className="p-3.5 rounded-xl bg-surface-2/60 border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <span
                      className={`text-xs font-semibold uppercase tracking-wider ${
                        isHighPriority ? "text-red-400" : "text-amber-400"
                      }`}
                    >
                      {isHighPriority ? "High Priority Decay" : "Spaced Revision"}
                    </span>
                    <p className="text-sm font-semibold text-white">
                      {item.topicName || item.title || "Curriculum Topic Review"}
                    </p>
                    <p className="text-xs text-slate-400 flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      <span>Estimated duration: 20 mins</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="sm" variant="secondary" onClick={() => navigate("/ai-tutor")}>
                      Revise with Tutor
                    </Button>
                    <Button size="sm" variant="primary" onClick={() => navigate("/quizzes")}>
                      Start Quiz
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
