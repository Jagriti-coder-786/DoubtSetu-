import React from "react";
import { NavLink } from "react-router-dom";
import { Sparkles, BrainCircuit, ShieldCheck, ArrowRight, BookOpen, Flame, Compass } from "lucide-react";
import { Button } from "../../components/common/Button.jsx";

export function LandingPage() {
  return (
    <div className="flex-1 flex flex-col">
      {/* Hero Section */}
      <section className="relative pt-20 pb-24 md:pt-32 md:pb-36 px-4 md:px-8 max-w-7xl mx-auto text-center flex flex-col items-center">
        {/* Glow backdrop */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-brand-indigo/15 rounded-full blur-[120px] pointer-events-none -z-10" />

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-indigo/10 border border-brand-indigo/20 text-brand-glow text-xs font-semibold mb-6 animate-pulse">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Next-Generation Socratic AI Learning</span>
        </div>

        <h1 className="text-4xl sm:text-5xl md:text-7xl font-extrabold text-white tracking-tight leading-[1.1] max-w-4xl">
          Don't Just Find Answers.{" "}
          <span className="bg-gradient-to-r from-brand-indigo via-brand-violet to-brand-glow bg-clip-text text-transparent">
            Understand Them.
          </span>
        </h1>

        <p className="mt-6 text-base sm:text-lg md:text-xl text-slate-400 max-w-2xl leading-relaxed">
          The curriculum-grounded Socratic learning bridge. Upload your syllabus, master concepts through guided hints, and eliminate exam memory decay with real-time active recall heatmaps.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row items-center gap-4">
          <NavLink to="/register">
            <Button size="lg" className="gap-2 shadow-xl shadow-brand-indigo/25 text-base px-8 py-3">
              <span>Start Free Learning</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </NavLink>
          <NavLink to="/login">
            <Button variant="secondary" size="lg" className="text-base px-8 py-3">
              Sign In to Your Workspace
            </Button>
          </NavLink>
        </div>

        {/* Value Prop Highlights */}
        <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-6 w-full text-left">
          <div className="glass-panel rounded-2xl p-6 border-white/5 hover:border-brand-indigo/30 transition-all">
            <div className="h-10 w-10 rounded-xl bg-brand-indigo/10 border border-brand-indigo/20 flex items-center justify-center text-brand-indigo mb-4">
              <Compass className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-2">Socratic Hint Engine</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Never get spoon-fed answers. DoubtSetu guides you through hints and conceptual clues so you genuinely learn to solve exam problems yourself.
            </p>
          </div>

          <div className="glass-panel rounded-2xl p-6 border-white/5 hover:border-brand-violet/30 transition-all">
            <div className="h-10 w-10 rounded-xl bg-brand-violet/10 border border-brand-violet/20 flex items-center justify-center text-brand-violet mb-4">
              <BrainCircuit className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-2">Memory Decay Heatmap</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Based on the Ebbinghaus forgetting curve and SM-2 spaced repetition. Know exactly which topics are decaying before exam day arrives.
            </p>
          </div>

          <div className="glass-panel rounded-2xl p-6 border-white/5 hover:border-brand-indigo/30 transition-all">
            <div className="h-10 w-10 rounded-xl bg-brand-indigo/10 border border-brand-indigo/20 flex items-center justify-center text-brand-indigo mb-4">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-2">100% Grounded Citations</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Zero hallucinations. Every explanation and formula is strictly attributed to the exact page numbers of your uploaded syllabus and textbooks.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
