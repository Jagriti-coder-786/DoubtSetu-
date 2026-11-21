import React, { useState, useEffect, useRef, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import {
  Clock,
  Flag,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Send,
  HelpCircle,
  FileText
} from "lucide-react";
import { quizService } from "../../services/quizService.js";
import { Card } from "../../components/common/Card.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Badge } from "../../components/common/Badge.jsx";

export function ActiveQuizPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [quiz, setQuiz] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { [questionId]: selectedOptionNumber }
  const [flagged, setFlagged] = useState({}); // { [questionId]: boolean }
  const [timeRemaining, setTimeRemaining] = useState(0); // in seconds
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const startTimeRef = useRef(Date.now());
  const timerRef = useRef(null);

  // Fetch quiz on mount
  useEffect(() => {
    async function loadQuiz() {
      try {
        setLoading(true);
        const data = await quizService.getQuiz(id, { take: true });
        setQuiz(data);

        // Initialize timer (if timed exam mode or timeLimitMinutes provided)
        const limitSeconds = (data.timeLimitMinutes || 15) * 60;
        setTimeRemaining(limitSeconds);

        // Prepopulate answers if state was passed
        if (location.state?.answers) {
          setAnswers(location.state.answers);
        }
      } catch (err) {
        setError(err.response?.data?.detail || err.message || "Failed to load quiz.");
      } finally {
        setLoading(false);
      }
    }
    loadQuiz();
  }, [id, location.state]);

  // Timer countdown
  useEffect(() => {
    if (!quiz || loading || timeRemaining <= 0) return;

    timerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, [quiz, loading]);

  const questions = quiz?.questions || [];
  const currentQuestion = questions[currentIndex];

  const handleSelectOption = (optionIndex) => {
    if (!currentQuestion) return;
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.questionId]: optionIndex
    }));
  };

  const handleToggleFlag = () => {
    if (!currentQuestion) return;
    setFlagged((prev) => ({
      ...prev,
      [currentQuestion.questionId]: !prev[currentQuestion.questionId]
    }));
  };

  const answeredCount = useMemo(() => {
    return Object.keys(answers).length;
  }, [answers]);

  const handleAutoSubmit = () => {
    handleSubmit();
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const durationSeconds = Math.round((Date.now() - startTimeRef.current) / 1000);

      const responses = questions.map((q) => ({
        questionId: q.questionId,
        selectedOption: answers[q.questionId] !== undefined ? answers[q.questionId] : -1,
        timeSpentSeconds: 0,
        flaggedForReview: Boolean(flagged[q.questionId])
      }));

      const result = await quizService.submitQuiz(id, {
        responses,
        durationSeconds
      });

      // Navigate to results page with submission payload
      navigate(`/quizzes/${id}/result`, { state: { result } });
    } catch (err) {
      alert("Submission error: " + (err.response?.data?.detail || err.message));
      setSubmitting(false);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-brand-indigo/30 border-t-brand-indigo rounded-full animate-spin" />
        <p className="text-sm text-slate-400">Loading your active recall assessment...</p>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <Card className="p-8 max-w-lg mx-auto text-center space-y-4">
        <AlertTriangle className="h-10 w-10 text-amber-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">Quiz Unavailable</h2>
        <p className="text-sm text-slate-400">{error || "Could not retrieve quiz questions."}</p>
        <Button variant="secondary" onClick={() => navigate("/quizzes")}>
          Return to Quiz Center
        </Button>
      </Card>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Bar: Title & Timer */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-surface-1 border border-white/5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-white tracking-tight">{quiz.title}</h1>
            <Badge variant="indigo" size="sm">{quiz.mode || "PRACTICE"}</Badge>
            <Badge variant="neutral" size="sm">{quiz.difficulty || "MEDIUM"}</Badge>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Question {currentIndex + 1} of {questions.length} &bull; {answeredCount} answered
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border font-mono text-sm ${
            timeRemaining < 120
              ? "bg-rose-500/10 text-rose-400 border-rose-500/30 animate-pulse"
              : "bg-surface-2 text-slate-300 border-white/5"
          }`}>
            <Clock className="h-4 w-4" />
            <span>{formatTime(timeRemaining)}</span>
          </div>

          <Button
            variant="primary"
            size="sm"
            className="gap-2 bg-emerald-600 hover:bg-emerald-500 text-white"
            onClick={() => setShowConfirmModal(true)}
            disabled={submitting}
          >
            <Send className="h-3.5 w-3.5" />
            <span>Finish & Submit</span>
          </Button>
        </div>
      </div>

      {/* Main Assessment Body: 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Column (3 cols): Question & Options */}
        <div className="lg:col-span-3 space-y-6">
          <Card className="p-6 space-y-6 relative border-white/10">
            {/* Question Header & Flag Toggle */}
            <div className="flex items-start justify-between gap-4">
              <span className="text-xs font-semibold text-brand-indigo uppercase tracking-wider">
                Question {currentIndex + 1}
              </span>
              <button
                onClick={handleToggleFlag}
                className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                  flagged[currentQuestion?.questionId]
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    : "bg-surface-2 text-slate-400 border-white/5 hover:text-slate-200"
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                <span>{flagged[currentQuestion?.questionId] ? "Marked for Review" : "Mark for Review"}</span>
              </button>
            </div>

            {/* Question Prompt */}
            <div className="text-base md:text-lg font-medium text-white leading-relaxed">
              {currentQuestion?.prompt || currentQuestion?.question}
            </div>

            {/* Options List */}
            <div className="space-y-3 pt-2">
              {currentQuestion?.options?.map((optionText, optIdx) => {
                const isSelected = answers[currentQuestion.questionId] === optIdx;
                const optionLetter = String.fromCharCode(65 + optIdx); // A, B, C, D

                return (
                  <button
                    key={optIdx}
                    onClick={() => handleSelectOption(optIdx)}
                    className={`w-full p-4 rounded-xl text-left border flex items-start gap-3.5 transition-all ${
                      isSelected
                        ? "bg-brand-indigo/20 border-brand-indigo text-white ring-1 ring-brand-indigo"
                        : "bg-surface-2 border-white/5 text-slate-300 hover:bg-surface-3 hover:border-white/10"
                    }`}
                  >
                    <span
                      className={`flex-shrink-0 w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center transition-colors ${
                        isSelected
                          ? "bg-brand-indigo text-white"
                          : "bg-surface-1 text-slate-400 border border-white/10"
                      }`}
                    >
                      {optionLetter}
                    </span>
                    <span className="text-sm pt-0.5 leading-snug">{optionText}</span>
                  </button>
                );
              })}
            </div>

            {/* Provenance Footer */}
            {currentQuestion?.sourcePage && (
              <div className="flex items-center gap-1.5 text-xs text-slate-500 pt-2 border-t border-white/5">
                <FileText className="h-3.5 w-3.5" />
                <span>Grounded in syllabus document &bull; Page {currentQuestion.sourcePage}</span>
              </div>
            )}
          </Card>

          {/* Stepper Controls */}
          <div className="flex items-center justify-between">
            <Button
              variant="secondary"
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentIndex === 0}
              className="gap-2"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Previous</span>
            </Button>

            {currentIndex < questions.length - 1 ? (
              <Button
                variant="primary"
                onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
                className="gap-2"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => setShowConfirmModal(true)}
                className="gap-2 bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <span>Submit Quiz</span>
                <Send className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Right Column (1 col): Question Palette */}
        <div className="space-y-4">
          <Card className="p-4 space-y-4 border-white/10">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Question Palette
            </h3>

            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered = answers[q.questionId] !== undefined;
                const isFlagged = Boolean(flagged[q.questionId]);

                let buttonClass = "bg-surface-2 border-white/5 text-slate-400 hover:border-white/20";
                if (isAnswered) {
                  buttonClass = "bg-brand-indigo/30 border-brand-indigo/60 text-white font-medium";
                }
                if (isFlagged) {
                  buttonClass = "bg-amber-500/30 border-amber-500/70 text-amber-200 font-medium";
                }
                if (isCurrent) {
                  buttonClass += " ring-2 ring-white";
                }

                return (
                  <button
                    key={q.questionId}
                    onClick={() => setCurrentIndex(idx)}
                    className={`h-9 rounded-lg border text-xs flex items-center justify-center transition-all ${buttonClass}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="space-y-1.5 pt-3 border-t border-white/5 text-[11px] text-slate-400">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-brand-indigo/40 border border-brand-indigo/60" />
                <span>Answered</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-amber-500/40 border border-amber-500/70" />
                <span>Marked for Review</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded bg-surface-2 border border-white/10" />
                <span>Unattempted</span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <Card className="max-w-md w-full p-6 space-y-4 border-white/15 bg-surface-1">
            <h3 className="text-lg font-bold text-white">Ready to submit your quiz?</h3>
            <p className="text-sm text-slate-300">
              You have answered <span className="font-bold text-white">{answeredCount}</span> of{" "}
              <span className="font-bold text-white">{questions.length}</span> questions.
              {answeredCount < questions.length && (
                <span className="block mt-2 text-amber-400 text-xs">
                  ⚠️ You still have {questions.length - answeredCount} unanswered questions!
                </span>
              )}
            </p>

            <div className="flex items-center justify-end gap-3 pt-4">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowConfirmModal(false)}
                disabled={submitting}
              >
                Back to Questions
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-500 text-white"
                onClick={handleSubmit}
                disabled={submitting}
              >
                {submitting ? "Evaluating..." : "Yes, Submit Now"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
