import React from "react";
import { Grid3x3, AlertTriangle, Sparkles, Filter, RefreshCw } from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Button } from "../../components/common/Button.jsx";

export function HeatmapPage() {
  const units = [
    {
      name: "Unit 1: Electrostatics",
      topics: [
        { title: "Coulomb's Law & Principle of Superposition", score: 88, status: "mastered" },
        { title: "Electric Field Lines & Dipole Moment", score: 76, status: "good" },
        { title: "Electric Flux & Gauss's Theorem", score: 62, status: "developing" },
        { title: "Electrostatic Potential & Equipotential Surfaces", score: 44, status: "weak" },
        { title: "Conductors in Electrostatic Equilibrium", score: 24, status: "critical" }
      ]
    },
    {
      name: "Unit 2: Current Electricity",
      topics: [
        { title: "Drift Velocity & Ohm's Law Derivation", score: 82, status: "good" },
        { title: "Kirchhoff's Rules & Wheatstone Bridge", score: 91, status: "mastered" },
        { title: "Potentiometer Principles & Applications", score: 38, status: "weak" },
        { title: "Temperature Dependence of Resistivity", score: 58, status: "developing" }
      ]
    }
  ];

  const getStatusColor = (status) => {
    switch (status) {
      case "critical":
        return "bg-mastery-critical/20 text-mastery-critical border-mastery-critical/40 hover:bg-mastery-critical/30";
      case "weak":
        return "bg-mastery-weak/20 text-mastery-weak border-mastery-weak/40 hover:bg-mastery-weak/30";
      case "developing":
        return "bg-mastery-developing/20 text-mastery-developing border-mastery-developing/40 hover:bg-mastery-developing/30";
      case "good":
        return "bg-mastery-good/20 text-mastery-good border-mastery-good/40 hover:bg-mastery-good/30";
      case "mastered":
        return "bg-mastery-mastered/20 text-mastery-mastered border-mastery-mastered/40 hover:bg-mastery-mastered/30";
      default:
        return "bg-surface-2 text-slate-400 border-white/5";
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Legend */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Memory Heatmap & Retention Diagnostics</h1>
          <p className="text-xs text-slate-400 mt-1">
            Algorithmic decay modeling based on Ebbinghaus forgetting curves and SuperMemo SM-2 factors
          </p>
        </div>

        {/* 5-Tier Color Legend */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-surface-1 border border-white/5 text-[11px]">
          <Badge variant="critical" size="sm">0–30 Critical</Badge>
          <Badge variant="weak" size="sm">31–50 Weak</Badge>
          <Badge variant="developing" size="sm">51–70 Developing</Badge>
          <Badge variant="good" size="sm">71–85 Good</Badge>
          <Badge variant="mastered" size="sm">86–100 Mastered</Badge>
        </div>
      </div>

      {/* Heatmap Matrix View */}
      <div className="space-y-6">
        {units.map((unit, idx) => (
          <Card key={idx} className="p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-200">{unit.name}</h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {unit.topics.map((topic, tIdx) => (
                <div
                  key={tIdx}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${getStatusColor(
                    topic.status
                  )}`}
                >
                  <p className="text-xs font-semibold leading-snug">{topic.title}</p>
                  
                  <div className="flex items-center justify-between text-[11px] font-mono pt-1.5 border-t border-current/10">
                    <span className="capitalize">{topic.status}</span>
                    <span className="font-bold">{topic.score}% Retention</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
