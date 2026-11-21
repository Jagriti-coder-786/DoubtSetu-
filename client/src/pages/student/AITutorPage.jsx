import React, { useState } from "react";
import { Sparkles, Send, BookOpen, Compass, Lightbulb, CheckSquare, Info } from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Badge } from "../../components/common/Badge.jsx";

export function AITutorPage() {
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("HINT");

  const sampleMessages = [
    {
      id: "msg_1",
      sender: "USER",
      content: "Why does the electric field inside a conductor vanish in electrostatic equilibrium?"
    },
    {
      id: "msg_2",
      sender: "AI",
      stage: "HINT",
      content: "Think about what happens to the free electrons inside a metallic conductor the instant an external electric field is applied. Do they remain stationary, or do they experience an electrostatic force?",
      citations: [{ pageNumber: 14, title: "Physics Ch 1: Electrostatics" }]
    }
  ];

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col space-y-4">
      {/* Session Header & Socratic Stage Tracker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/5">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-brand-violet/10 border border-brand-violet/20 flex items-center justify-center text-brand-violet">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">Socratic Doubt Resolution</h2>
            <p className="text-xs text-slate-400">Pinned to: Physics &bull; Electrostatics</p>
          </div>
        </div>

        {/* Cognitive Stage Stepper */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface-2 border border-white/5 text-xs">
          <button
            onClick={() => setStage("HINT")}
            className={`px-3 py-1 rounded-lg font-medium transition-colors ${
              stage === "HINT" ? "bg-brand-indigo text-white shadow-sm" : "text-slate-400 hover:text-white"
            }`}
          >
            1. Hint
          </button>
          <button
            onClick={() => setStage("EXPLANATION")}
            className={`px-3 py-1 rounded-lg font-medium transition-colors ${
              stage === "EXPLANATION" ? "bg-brand-indigo text-white shadow-sm" : "text-slate-400 hover:text-white"
            }`}
          >
            2. Explain
          </button>
          <button
            onClick={() => setStage("ANSWER")}
            className={`px-3 py-1 rounded-lg font-medium transition-colors ${
              stage === "ANSWER" ? "bg-brand-indigo text-white shadow-sm" : "text-slate-400 hover:text-white"
            }`}
          >
            3. Exam Answer
          </button>
        </div>
      </div>

      {/* Message Chat Viewport */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1">
        {sampleMessages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.sender === "USER" ? "items-end" : "items-start"}`}
          >
            <div
              className={`max-w-2xl rounded-2xl p-4 text-sm leading-relaxed ${
                msg.sender === "USER"
                  ? "bg-brand-indigo text-white shadow-md shadow-brand-indigo/15"
                  : "glass-panel border-white/10 text-slate-200"
              }`}
            >
              {msg.stage && (
                <div className="flex items-center gap-1.5 text-xs text-brand-glow font-semibold mb-2">
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>Socratic Clue</span>
                </div>
              )}
              <p>{msg.content}</p>

              {msg.citations && msg.citations.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center gap-2">
                  <span className="text-[10px] uppercase font-mono text-slate-400 font-semibold">Grounded in:</span>
                  {msg.citations.map((c, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-brand-violet/10 border border-brand-violet/20 text-brand-glow text-xs cursor-pointer hover:underline"
                    >
                      <BookOpen className="h-3 w-3" />
                      <span>Page {c.pageNumber}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Socratic Prompt Suggestions */}
      <div className="flex flex-wrap items-center gap-2 pt-2">
        <button
          onClick={() => setStage("HINT")}
          className="text-xs px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 text-slate-300 border border-white/5 flex items-center gap-1.5 transition-colors"
        >
          <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
          <span>I'm stuck, give me a clue</span>
        </button>
        <button
          onClick={() => setStage("EXPLANATION")}
          className="text-xs px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 text-slate-300 border border-white/5 flex items-center gap-1.5 transition-colors"
        >
          <Compass className="h-3.5 w-3.5 text-blue-400" />
          <span>Explain the mechanism</span>
        </button>
        <button
          onClick={() => setStage("ANSWER")}
          className="text-xs px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 text-slate-300 border border-white/5 flex items-center gap-1.5 transition-colors"
        >
          <CheckSquare className="h-3.5 w-3.5 text-emerald-400" />
          <span>Reveal exam-grade model answer</span>
        </button>
      </div>

      {/* Input Box */}
      <div className="relative">
        <textarea
          rows={2}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask a conceptual question from your uploaded syllabus..."
          className="w-full rounded-2xl bg-surface-1 border border-white/10 hover:border-white/20 focus:border-brand-indigo focus:ring-2 focus:ring-brand-indigo/20 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 resize-none focus:outline-none transition-colors pr-12"
        />
        <button
          disabled={!query.trim()}
          className="absolute right-3.5 bottom-3.5 p-2 rounded-xl bg-brand-indigo text-white hover:bg-brand-indigo/90 disabled:opacity-30 disabled:pointer-events-none transition-all shadow-md shadow-brand-indigo/30"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
