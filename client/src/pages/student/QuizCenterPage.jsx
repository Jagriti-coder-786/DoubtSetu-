import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  BrainCircuit,
  Play,
  CheckCircle2,
  Award,
  Clock,
  Sparkles,
  Plus,
  BookOpen,
  Calendar,
  AlertTriangle,
  RotateCcw
} from "lucide-react";
import { quizService } from "../../services/quizService.js";
import { Card } from "../../components/common/Card.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Badge } from "../../components/common/Badge.jsx";

export function QuizCenterPage() {
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState([]);
  const [dueQueue, setDueQueue] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [genDifficulty, setGenDifficulty] = useState("MEDIUM");
  const [genMode, setGenMode] = useState("PRACTICE");
  const [genCount, setGenCount] = useState(5);
  const [genTitle, setGenTitle] = useState("");
  const [genError, setGenError] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const [quizzesData, queueData, summaryData] = await Promise.all([
        quizService.listQuizzes(),
        quizService.getRevisionQueue(5),
        quizService.getAnalyticsSummary().catch(() => null)
      ]);
      setQuizzes(quizzesData || []);
      setDueQueue(queueData || []);
      setSummary(summaryData);
    } catch (err) {
      console.error("Failed to load quiz center data:", err);
    } finally {
      setLoading(false);
    }
  }

  const handleCreateQuiz = async (e) => {
    e.preventDefault();
    if (generating) return;
    setGenerating(true);
    setGenError("");
    try {
      const created = await quizService.generateQuiz({
        title: genTitle.trim() || undefined,
        difficulty: genDifficulty,
        mode: genMode,
        count: Number(genCount),
        timeLimitMinutes: genCount === 10 ? 20 : 10
      });
      setShowGenerateModal(false);
      navigate(`/quizzes/${created._id}`);
    } catch (err) {
      setGenError(err.response?.data?.error?.message || err.message || "Failed to generate quiz.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <BrainCircuit className="h-6 w-6 text-brand-indigo" />
            Active Recall Quiz Center
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Source-grounded micro-assessments powered by Gemini AI, Bayesian mastery & SM-2 repetition
          </p>
        </div>

        <Button
          variant="primary"
          className="gap-2 shadow-lg shadow-brand-indigo/25"
          onClick={() => {
            setGenError("");
            setShowGenerateModal(true);
          }}
        >
          <Sparkles className="h-4 w-4" />
          <span>Generate New Quiz</span>
        </Button>
      </div>

      {/* Analytics Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 space-y-2 border-white/10 bg-surface-1">
          <span className="text-xs text-slate-400 font-medium">Average Mastery</span>
          <div className="text-2xl font-bold text-white">
            {summary?.averageMastery !== undefined ? `${summary.averageMastery}%` : "50.0%"}
          </div>
          <p className="text-[11px] text-slate-400">Bayesian Laplace smoothed</p>
        </Card>

        <Card className="p-4 space-y-2 border-white/10 bg-surface-1">
          <span className="text-xs text-slate-400 font-medium">Overall Accuracy</span>
          <div className="text-2xl font-bold text-emerald-400">
            {summary?.overallAccuracy !== undefined ? `${summary.overallAccuracy}%` : "0%"}
          </div>
          <p className="text-[11px] text-slate-400">From valid submitted recalls</p>
        </Card>

        <Card className="p-4 space-y-2 border-white/10 bg-surface-1">
          <span className="text-xs text-slate-400 font-medium">Active Recall Drills</span>
          <div className="text-2xl font-bold text-brand-indigo">
            {quizzes.length}
          </div>
          <p className="text-[11px] text-slate-400">Available curriculum sets</p>
        </Card>

        <Card className="p-4 space-y-2 border-white/10 bg-surface-1">
          <span className="text-xs text-slate-400 font-medium">Due for SM-2 Review</span>
          <div className="text-2xl font-bold text-amber-400">
            {dueQueue.length}
          </div>
          <p className="text-[11px] text-slate-400">Prevent Ebbinghaus memory decay</p>
        </Card>
      </div>

      {/* Due for Spaced Repetition Banner */}
      {dueQueue.length > 0 && (
        <Card className="p-5 border-l-4 border-l-amber-500 bg-amber-500/5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-amber-400" />
              <h3 className="text-sm font-bold text-white">SM-2 Spaced Repetition Due Today</h3>
            </div>
            <Badge variant="warning" size="sm">{dueQueue.length} Topics Ready</Badge>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {dueQueue.map((item) => (
              <div
                key={item._id}
                className="p-3 rounded-xl bg-surface-1 border border-white/5 flex items-center justify-between gap-3"
              >
                <div>
                  <h4 className="text-xs font-bold text-white truncate max-w-[180px]">
                    {item.topicId?.title || "Curriculum Unit"}
                  </h4>
                  <span className="text-[11px] text-slate-400">
                    Mastery: {item.masteryScore}% &bull; Interval: {item.repetitionIntervalDays}d
                  </span>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="gap-1.5 text-xs flex-shrink-0"
                  onClick={() => {
            setGenError("");
            setShowGenerateModal(true);
          }}
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Review</span>
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Active Quizzes List */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-brand-indigo" />
          Curriculum Quiz Sets
        </h2>

        {loading ? (
          <div className="text-center py-12 text-slate-400 text-xs">
            Loading active recall quizzes...
          </div>
        ) : quizzes.length === 0 ? (
          <Card className="p-8 text-center space-y-3 border-dashed border-white/10">
            <BrainCircuit className="h-8 w-8 text-slate-500 mx-auto" />
            <h3 className="text-sm font-semibold text-white">No Quizzes Created Yet</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Generate your first active recall micro-assessment directly from your uploaded syllabus notes.
            </p>
            <Button
              variant="primary"
              size="sm"
              className="gap-2 mx-auto"
              onClick={() => {
            setGenError("");
            setShowGenerateModal(true);
          }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Generate Quiz Now</span>
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {quizzes.map((q) => (
              <Card
                key={q._id}
                className="p-5 space-y-4 border-l-4 border-l-brand-indigo flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="indigo" size="sm">
                      {q.questions?.length || q.totalQuestions || 5} Questions &bull; {q.mode || "PRACTICE"}
                    </Badge>
                    <Badge variant="neutral" size="sm">
                      {q.difficulty || "MEDIUM"}
                    </Badge>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">{q.title}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {q.subjectId?.name || "General Coursework"} &bull; Time limit: {q.timeLimitMinutes || 15}m
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full gap-2"
                    onClick={() => navigate(`/quizzes/${q._id}`)}
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Launch Active Recall</span>
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Quiz Generation Modal */}
      {showGenerateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <Card className="max-w-md w-full p-6 space-y-5 border-white/15 bg-surface-1">
            <div>
              <h3 className="text-lg font-bold text-white">Generate Active Recall Quiz</h3>
              <p className="text-xs text-slate-400 mt-1">
                Gemini will extract syllabus concepts and formulate verified single-correct MCQs.
              </p>
            </div>

            <form onSubmit={handleCreateQuiz} className="space-y-4">
              {genError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 flex items-start gap-2.5 text-xs text-red-400">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{genError}</span>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Quiz Title (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Physics Ch 1 Rapid Drill"
                  value={genTitle}
                  onChange={(e) => setGenTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-white/10 text-white text-sm focus:outline-none focus:border-brand-indigo"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Difficulty Level
                  </label>
                  <select
                    value={genDifficulty}
                    onChange={(e) => setGenDifficulty(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-white/10 text-white text-sm focus:outline-none focus:border-brand-indigo"
                  >
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Question Count
                  </label>
                  <select
                    value={genCount}
                    onChange={(e) => setGenCount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-white/10 text-white text-sm focus:outline-none focus:border-brand-indigo"
                  >
                    <option value={3}>3 Questions (Micro)</option>
                    <option value={5}>5 Questions (Standard)</option>
                    <option value={10}>10 Questions (Drill)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Assessment Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setGenMode("PRACTICE")}
                    className={`p-2.5 rounded-xl border text-xs font-medium text-left transition-colors ${
                      genMode === "PRACTICE"
                        ? "bg-brand-indigo/20 border-brand-indigo text-white"
                        : "bg-surface-2 border-white/5 text-slate-400 hover:text-white"
                    }`}
                  >
                    <div className="font-bold">Practice Mode</div>
                    <div className="text-[10px] text-slate-400">Immediate learning feedback</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setGenMode("EXAM")}
                    className={`p-2.5 rounded-xl border text-xs font-medium text-left transition-colors ${
                      genMode === "EXAM"
                        ? "bg-brand-indigo/20 border-brand-indigo text-white"
                        : "bg-surface-2 border-white/5 text-slate-400 hover:text-white"
                    }`}
                  >
                    <div className="font-bold">Exam Mode</div>
                    <div className="text-[10px] text-slate-400">Strict timed test with hidden answers</div>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowGenerateModal(false)}
                  disabled={generating}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="gap-2"
                  disabled={generating}
                >
                  {generating ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Generating MCQs...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Generate with AI</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
