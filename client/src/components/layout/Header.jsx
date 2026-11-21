import React from "react";
import { Menu, Flame, Sparkles, LogOut, Shield } from "lucide-react";
import { useAuthStore } from "../../store/authStore.js";
import { useUiStore } from "../../store/uiStore.js";
import { Badge } from "../common/Badge.jsx";
import { Button } from "../common/Button.jsx";
import { NavLink, useNavigate } from "react-router-dom";

export function Header() {
  const { user, logout } = useAuthStore();
  const { toggleMobileMenu } = useUiStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <header className="h-16 bg-surface-1/80 backdrop-blur-md border-b border-white/5 sticky top-0 z-30 px-4 md:px-6 flex items-center justify-between">
      {/* Left: Mobile Toggle & Context */}
      <div className="flex items-center gap-3">
        <button
          onClick={toggleMobileMenu}
          className="md:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-surface-2"
        >
          <Menu className="h-5 w-5" />
        </button>

        {user?.targetExam ? (
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-surface-2 border border-white/5">
            <span className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">Target:</span>
            <span className="text-xs font-semibold text-brand-glow">{user.targetExam}</span>
          </div>
        ) : null}
      </div>

      {/* Right: Telemetry & Actions */}
      <div className="flex items-center gap-3 md:gap-4">
        {/* Streak Counter */}
        <div
          title={`${user?.streakDays || 0} Day Active Recall Streak`}
          className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 font-semibold text-xs shadow-sm"
        >
          <Flame className="h-4 w-4 fill-amber-400 text-amber-500 animate-pulse" />
          <span>{user?.streakDays || 0}d</span>
        </div>

        {/* Plan Tier Badge */}
        {user?.planTier === "PRO" ? (
          <Badge variant="violet" size="md" className="gap-1 shadow-sm font-semibold">
            <Sparkles className="h-3 w-3" />
            <span>PRO</span>
          </Badge>
        ) : (
          <NavLink to="/billing">
            <Button variant="outline" size="sm" className="hidden sm:inline-flex text-xs py-1 border-brand-indigo/30 text-brand-glow hover:bg-brand-indigo/10">
              Upgrade to Pro
            </Button>
          </NavLink>
        )}

        {/* Role Badge if Admin */}
        {user?.role === "ADMIN" && (
          <Badge variant="weak" size="sm" className="gap-1">
            <Shield className="h-3 w-3" />
            <span>Admin</span>
          </Badge>
        )}

        {/* Logout Quick Action */}
        <button
          onClick={handleLogout}
          title="Sign Out"
          className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-surface-2 transition-colors"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
