import React from "react";
import { FolderTree, BookOpen, Layers, CheckCircle2 } from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Badge } from "../../components/common/Badge.jsx";

export function SyllabusPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Syllabus Explorer</h1>
        <p className="text-xs text-slate-400 mt-1">
          Hierarchical curriculum tree extracted from your uploaded documents
        </p>
      </div>

      <Card className="p-6 space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-white/5">
          <div className="h-10 w-10 rounded-xl bg-brand-indigo/10 border border-brand-indigo/20 text-brand-indigo flex items-center justify-center">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Class 12 Physics (CBSE / JEE Core)</h3>
            <p className="text-xs text-slate-400">2 Units &bull; 9 Total Topics &bull; 68% Mastered</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Layers className="h-3.5 w-3.5 text-brand-indigo" />
              <span>Unit 1: Electrostatics (5 Topics)</span>
            </h4>
            <div className="pl-4 border-l-2 border-white/5 space-y-2 text-xs">
              <div className="p-2.5 rounded-lg bg-surface-2/60 flex items-center justify-between text-slate-200">
                <span>1.1 Electric Charges, Conservation, and Coulomb's Law</span>
                <Badge variant="mastered" size="sm">Mastered</Badge>
              </div>
              <div className="p-2.5 rounded-lg bg-surface-2/60 flex items-center justify-between text-slate-200">
                <span>1.2 Electric Field, Field Lines, and Electric Dipole</span>
                <Badge variant="good" size="sm">Good</Badge>
              </div>
              <div className="p-2.5 rounded-lg bg-surface-2/60 flex items-center justify-between text-slate-200">
                <span>1.3 Electric Flux and Gauss's Theorem Applications</span>
                <Badge variant="developing" size="sm">Developing</Badge>
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
