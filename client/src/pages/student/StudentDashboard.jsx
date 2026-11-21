import React, { useMemo } from "react";
import { NavLink } from "react-router-dom";
import {
  Target,
  Flame,
  UploadCloud,
  Sparkles,
  BrainCircuit,
  Grid3x3,
  BookOpen,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertTriangle
} from "lucide-react";
import { useAuthStore } from "../../store/authStore.js";
import { Card, CardHeader, CardTitle, CardDescription } from "../../components/common/Card.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Badge } from "../../components/common/Badge.jsx";

export function StudentDashboard() {
  const { user } = useAuthStore();

  // Calculate days remaining to target exam
  const daysToExam = useMemo(() => {
    if (!user?.targetExamDate) return null;
    const diff = new Date(user.targetExamDate) - new Date();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return days > 0 ? days : 0;
  }, [user?.targetExamDate]);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Welcome & Exam Mission Bar */}
      <div className="relative overflow-hidden rounded-2xl glass-panel p-6 md:p-8 border border-white/10">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-brand-indigo/10 to-transparent pointer-events-none -z-10" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-indigo/10 border border-brand-indigo/20 text-brand-glow text-xs font-semibold">
              <Target className="h-3.5 w-3.5" />
              <span>{user?.targetExam || "Exam Preparation"} Mission</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
              Good evening, {user?.fullName?.split(" ")[0] || "Scholar"}
            </h1>
            <p className="text-xs md:text-sm text-slate-400 max-w-xl">
              "Don't just find answers. Understand them." Your active recall retention is pacing on schedule today.
            </p>
          </div>

          {/* Exam Countdown & Streak Stats */}
          <div className="flex items-center gap-4 shrink-0">
            {daysToExam !== null && (
              <div className="p-4 rounded-xl bg-surface-2/80 border border-white/5 text-center min-w-[110px]">
                <p className="text-[10px] uppercase font-mono tracking-widest text-slate-400">Countdown</p>
                <p className="text-2xl font-extrabold text-white mt-0.5">{daysToExam}</p>
                <p className="text-[10px] text-brand-glow font-medium">Days to Exam</p>
              </div>
            )}

            <div className="p-4 rounded-xl bg-surface-2/80 border border-white/5 text-center min-w-[110px]">
              <div className="flex items-center justify-center gap-1 text-amber-400">
                <Flame className="h-4 w-4 fill-amber-400 animate-pulse" />
                <span className="text-[10px] uppercase font-mono tracking-widest">Streak</span>
              </div>
              <p className="text-2xl font-extrabold text-amber-400 mt-0.5">{user?.streakDays || 0}</p>
              <p className="text-[10px] text-slate-400 font-medium">Active Days</p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Action Dock */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <NavLink to="/documents">
          <Card className="flex flex-col items-center text-center p-4 hover:border-brand-indigo/40 group">
            <div className="h-10 w-10 rounded-xl bg-brand-indigo/10 text-brand-indigo flex items-center justify-center mb-2.5 group-hover:scale-110 transition-transform">
              <UploadCloud className="h-5 w-5" />
            </div>
            <span className="text-xs font-semibold text-slate-200">Upload Syllabus</span>
            <span className="text-[10px] text-slate-400 mt-0.5">PDF & Notes</span>
          </Card>
        </NavLink>

        <NavLink to="/ai-tutor">
          <Card className="flex flex-col items-center text-center p-4 hover:border-brand-violet/40 group">
            <div className="h-10 w-10 rounded-xl bg-brand-violet/10 text-brand-violet flex items-center justify-center mb-2.5 group-hover:scale-110 transition-transform">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-xs font-semibold text-slate-200">Socratic AI</span>
            <span className="text-[10px] text-slate-400 mt-0.5">Hint-First Doubt Tutor</span>
          </Card>
        </NavLink>

        <NavLink to="/quizzes">
          <Card className="flex flex-col items-center text-center p-4 hover:border-blue-500/40 group">
            <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center mb-2.5 group-hover:scale-110 transition-transform">
              <BrainCircuit className="h-5 w-5" />
            </div>
            <span className="text-xs font-semibold text-slate-200">Active Recall</span>
            <span className="text-[10px] text-slate-400 mt-0.5">Diagnostic Micro-Quiz</span>
          </Card>
        </NavLink>

        <NavLink to="/heatmap">
          <Card className="flex flex-col items-center text-center p-4 hover:border-emerald-500/40 group">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-2.5 group-hover:scale-110 transition-transform">
              <Grid3x3 className="h-5 w-5" />
            </div>
            <span className="text-xs font-semibold text-slate-200">Memory Matrix</span>
            <span className="text-[10px] text-slate-400 mt-0.5">Retention Diagnostics</span>
          </Card>
        </NavLink>
      </div>

      {/* Main Grid: Daily Queue & Subject Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daily Adaptive Revision Queue (2 Cols) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-brand-indigo" />
              <h2 className="text-base font-semibold text-white">Today's Adaptive Revision Queue</h2>
            </div>
            <NavLink to="/planner" className="text-xs text-brand-glow hover:underline flex items-center gap-1 font-medium">
              <span>View Full Plan</span>
              <ArrowRight className="h-3 w-3" />
            </NavLink>
          </div>

          <div className="space-y-3">
            {/* Sample Priority Revision Item */}
            <Card className="flex items-center justify-between p-4 border-l-4 border-l-mastery-critical">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="critical" size="sm">Decayed: Critical (24%)</Badge>
                  <span className="text-xs text-slate-400">Physics &bull; Electrostatics</span>
                </div>
                <h4 className="text-sm font-semibold text-slate-100">Gauss's Law on Spherical Conductors</h4>
                <p className="text-[11px] text-slate-400">Last revised 7 days ago. Algorithm detected memory decay past threshold.</p>
              </div>
              <NavLink to="/quizzes">
                <Button size="sm" variant="primary" className="text-xs py-1.5 shrink-0">
                  Practice 5 MCQs
                </Button>
              </NavLink>
            </Card>

            <Card className="flex items-center justify-between p-4 border-l-4 border-l-mastery-weak">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="weak" size="sm">Review: Weak (42%)</Badge>
                  <span className="text-xs text-slate-400">Chemistry &bull; Organic</span>
                </div>
                <h4 className="text-sm font-semibold text-slate-100">Electrophilic Aromatic Substitution</h4>
                <p className="text-[11px] text-slate-400">Scheduled for spaced recall drill today.</p>
              </div>
              <NavLink to="/ai-tutor">
                <Button size="sm" variant="secondary" className="text-xs py-1.5 shrink-0">
                  Socratic Review
                </Button>
              </NavLink>
            </Card>
          </div>
        </div>

        {/* Right Sidebar: Active Subject Mastery Cards */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-brand-violet" />
              <h2 className="text-base font-semibold text-white">Curriculum Overview</h2>
            </div>
            <NavLink to="/syllabus" className="text-xs text-slate-400 hover:text-white">
              Manage
            </NavLink>
          </div>

          <Card className="p-4 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">Overall Syllabus Retention</span>
                <span className="font-mono text-brand-glow font-bold">68%</span>
              </div>
              <div className="h-2 w-full bg-surface-3 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-brand-indigo to-emerald-400 rounded-full" style={{ width: "68%" }} />
              </div>
            </div>

            <div className="pt-2 border-t border-white/5 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Mastered Topics
                </span>
                <span className="font-mono font-semibold">14</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-blue-400" />
                  Good Topics
                </span>
                <span className="font-mono font-semibold">22</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  Developing Topics
                </span>
                <span className="font-mono font-semibold">18</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-red-400" />
                  Critical Decayed Topics
                </span>
                <span className="font-mono font-semibold text-red-400">4</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
