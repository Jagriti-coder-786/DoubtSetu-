import React from "react";
import { Outlet, NavLink } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { Button } from "../common/Button.jsx";

export function PublicLayout() {
  return (
    <div className="min-h-screen bg-canvas-deep flex flex-col">
      {/* Public Navbar */}
      <header className="h-16 border-b border-white/5 bg-surface-1/60 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-full flex items-center justify-between">
          <NavLink to="/" className="flex items-center gap-3 group">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-brand-indigo to-brand-violet flex items-center justify-center shadow-lg shadow-brand-indigo/30">
              <span className="font-bold text-white text-base">DS</span>
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-base tracking-tight text-white group-hover:text-brand-glow transition-colors">
                DoubtSetu
              </span>
              <span className="text-[9px] uppercase tracking-widest text-slate-400 font-mono">
                Socratic AI Learning
              </span>
            </div>
          </NavLink>

          <div className="flex items-center gap-3">
            <NavLink to="/login">
              <Button variant="ghost" size="sm">
                Sign In
              </Button>
            </NavLink>
            <NavLink to="/register">
              <Button variant="primary" size="sm" className="gap-1.5 shadow-md shadow-brand-indigo/30">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Get Started</span>
              </Button>
            </NavLink>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8 text-center text-xs text-slate-500 bg-surface-1/30">
        <p>&copy; {new Date().getFullYear()} DoubtSetu. Don't Just Find Answers. Understand Them.</p>
      </footer>
    </div>
  );
}
