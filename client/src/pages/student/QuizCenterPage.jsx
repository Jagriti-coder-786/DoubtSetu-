import React from "react";
import { BrainCircuit, Play, CheckCircle2, Award, Clock } from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Badge } from "../../components/common/Badge.jsx";

export function QuizCenterPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Active Recall Quiz Center</h1>
        <p className="text-xs text-slate-400 mt-1">
          High-yield micro-assessments directly generated from your curriculum notes
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4 border-l-4 border-l-brand-indigo">
          <div className="flex items-center justify-between">
            <Badge variant="indigo" size="sm">5 MCQs &bull; 5 Minutes</Badge>
            <span className="text-xs text-slate-400">Physics &bull; Electrostatics</span>
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Gauss's Theorem Micro-Quiz</h3>
            <p className="text-xs text-slate-400 mt-1">
              Tests electric flux, cylindrical and planar Gaussian surfaces, and conductor equilibrium.
            </p>
          </div>
          <Button variant="primary" className="w-full gap-2">
            <Play className="h-4 w-4" />
            <span>Launch Active Recall</span>
          </Button>
        </Card>

        <Card className="p-6 space-y-4 border-l-4 border-l-brand-violet">
          <div className="flex items-center justify-between">
            <Badge variant="violet" size="sm">Rapid Drill &bull; 10 Cards</Badge>
            <span className="text-xs text-slate-400">Chemistry &bull; Organic</span>
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Reaction Mechanisms Flashcards</h3>
            <p className="text-xs text-slate-400 mt-1">
              High-speed active memory retrieval drilling electrophilic substitution reaction steps.
            </p>
          </div>
          <Button variant="secondary" className="w-full gap-2">
            <Play className="h-4 w-4" />
            <span>Start Flashcard Drill</span>
          </Button>
        </Card>
      </div>
    </div>
  );
}
