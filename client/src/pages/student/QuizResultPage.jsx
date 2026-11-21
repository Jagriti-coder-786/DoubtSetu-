import React from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Award,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  ArrowRight,
  RotateCcw,
  BookOpen,
  FileText,
  Activity,
  Sparkles
} from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Badge } from "../../components/common/Badge.jsx";

export function QuizResultPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const result = location.state?.result;

  if (!result) {
    return (
      <Card className="p-8 max-w-lg mx-auto text-center space-y-4">
        <h2 className="text-lg font-bold text-white">No Result Available</h2>
        <p className="text-sm text-slate-400">
          Result data not found. Please navigate through the Quiz Center.
        </p>
        <Button variant="primary" onClick={() => navigate("/quizzes")}>
          Return to Quiz Center
        </Button>
      </Card>
    );
  }

  const {
    title,
    mode,
    totalQuestions,
    correctCount,
    accuracyPercentage,
    durationSeconds,
    quality,
    bayesianMastery,
    spacedRepetition,
    review = []
  } = result;

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const getQualityBadge = (q) => {
    if (q >= 4) return <Badge variant="emerald" size="sm">Quality {q}/5 &bull; Strong Recall</Badge>;
    if (q === 3) return <Badge variant="indigo" size="sm">Quality 3/5 &bull; Passing Recall</Badge>;
    return <Badge variant="critical" size="sm">Quality {q}/5 &bull; Needs Revision</Badge>;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header Outcome Card */}
      <Card className="p-6 md:p-8 space-y-6 border-brand-indigo/30 bg-gradient-to-br from-surface-1 via-surface-2 to-surface-1">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="indigo" size="sm">{mode || "PRACTICE"}</Badge>
              {getQualityBadge(quality)}
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight mt-2">{title}</h1>
            <p className="text-xs text-slate-400 mt-1">
              Assessment evaluated & recorded in your Bayesian learning ledger
            </p>
          </div>

          {/* Big Score Radial/Metric */}
          <div className="flex items-center gap-6 p-4 rounded-2xl bg-surface-1/80 border border-white/5">
            <div>
              <div className="text-3xl font-black text-white">{accuracyPercentage}%</div>
              <div className="text-xs text-slate-400">Final Score</div>
            </div>
            <div className="h-8 w-px bg-white/10" />
            <div>
              <div className="text-xl font-bold text-emerald-400">{correctCount}/{totalQuestions}</div>
              <div className="text-xs text-slate-400">Correct</div>
            </div>
            <div className="h-8 w-px bg-white/10" />
            <div>
              <div className="text-xl font-bold text-slate-300">{formatDuration(durationSeconds)}</div>
              <div className="text-xs text-slate-400">Time Taken</div>
            </div>
          </div>
        </div>

        {/* Adaptive Intelligence Diagnostics Banner */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/5">
          {/* Bayesian Mastery Card */}
          {bayesianMastery && (
            <div className="p-4 rounded-xl bg-surface-1 border border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-brand-indigo" />
                  Bayesian Topic Mastery
                </span>
                <Badge variant={bayesianMastery.status?.toLowerCase()} size="sm">
                  {bayesianMastery.status}
                </Badge>
              </div>
              <div className="text-lg font-bold text-white">
                {bayesianMastery.score}% Estimated Mastery
              </div>
              <p className="text-[11px] text-slate-400">
                Calculated using Beta-Binomial Laplace model ({bayesianMastery.successfulRecalls}/{bayesianMastery.totalAttempts} cumulative recalls).
              </p>
            </div>
          )}

          {/* SM-2 Spaced Repetition Card */}
          {spacedRepetition && (
            <div className="p-4 rounded-xl bg-surface-1 border border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-brand-violet" />
                  SM-2 Revision Scheduled
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  Interval: {spacedRepetition.intervalDays}d
                </span>
              </div>
              <div className="text-lg font-bold text-white">
                {new Date(spacedRepetition.nextRevisionDate).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric"
                })}
              </div>
              <p className="text-[11px] text-slate-400">
                Next active retrieval checkpoint to prevent Ebbinghaus memory decay (EF: {spacedRepetition.easinessFactor}).
              </p>
            </div>
          )}
        </div>
      </Card>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="secondary"
          size="sm"
          className="gap-2"
          onClick={() => navigate("/quizzes")}
        >
          <BookOpen className="h-4 w-4" />
          <span>All Quizzes</span>
        </Button>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            className="gap-2"
            onClick={() => navigate("/heatmap")}
          >
            <Activity className="h-4 w-4" />
            <span>View Memory Heatmap</span>
          </Button>

          <Button
            variant="primary"
            size="sm"
            className="gap-2"
            onClick={() => navigate(`/quizzes/${id}`)}
          >
            <RotateCcw className="h-4 w-4" />
            <span>Retake Quiz</span>
          </Button>
        </div>
      </div>

      {/* Detailed Question Review Breakdown */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-brand-indigo" />
          Detailed Source-Grounded Question Breakdown
        </h2>

        <div className="space-y-4">
          {review.map((item, idx) => {
            const isCorrect = item.isCorrect;
            return (
              <Card
                key={item.questionId || idx}
                className={`p-6 space-y-4 border-l-4 ${
                  isCorrect ? "border-l-emerald-500" : "border-l-rose-500"
                }`}
              >
                {/* Status & Number */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-400">Question {idx + 1}</span>
                    <Badge variant={isCorrect ? "emerald" : "critical"} size="sm">
                      {isCorrect ? "Correct" : "Incorrect"}
                    </Badge>
                  </div>
                  {item.sourcePage && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                      <FileText className="h-3.5 w-3.5" />
                      <span>Syllabus Page {item.sourcePage}</span>
                    </div>
                  )}
                </div>

                {/* Question Prompt */}
                <div className="text-base font-medium text-white">{item.prompt}</div>

                {/* Options List with Highlights */}
                <div className="space-y-2 pt-1">
                  {item.options?.map((opt, optIdx) => {
                    const isStudentPick = item.selectedOption === optIdx;
                    const isTheCorrectOption = item.correctIndex === optIdx;

                    let optStyle = "bg-surface-2 border-white/5 text-slate-300";
                    if (isTheCorrectOption) {
                      optStyle = "bg-emerald-500/15 border-emerald-500/50 text-emerald-200 font-medium";
                    } else if (isStudentPick && !isCorrect) {
                      optStyle = "bg-rose-500/15 border-rose-500/50 text-rose-200";
                    }

                    return (
                      <div
                        key={optIdx}
                        className={`p-3 rounded-xl border text-sm flex items-start justify-between gap-3 ${optStyle}`}
                      >
                        <div className="flex items-start gap-2.5">
                          <span className="font-bold opacity-75">{String.fromCharCode(65 + optIdx)}.</span>
                          <span>{opt}</span>
                        </div>
                        {isTheCorrectOption && (
                          <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 flex-shrink-0">
                            <CheckCircle2 className="h-4 w-4" /> Correct Answer
                          </span>
                        )}
                        {isStudentPick && !isCorrect && (
                          <span className="text-xs font-bold text-rose-400 flex items-center gap-1 flex-shrink-0">
                            <XCircle className="h-4 w-4" /> Your Answer
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Explanation Box */}
                {item.explanation && (
                  <div className="p-3.5 rounded-xl bg-surface-1 border border-white/5 text-xs text-slate-300 space-y-1">
                    <span className="font-bold text-brand-indigo block">Curriculum Explanation:</span>
                    <p className="leading-relaxed">{item.explanation}</p>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
