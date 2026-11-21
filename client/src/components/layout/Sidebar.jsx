import React from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  FileText,
  FolderTree,
  Sparkles,
  BrainCircuit,
  Grid3x3,
  CalendarCheck,
  CreditCard,
  Settings,
  ShieldAlert,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { useAuthStore } from "../../store/authStore.js";
import { useUiStore } from "../../store/uiStore.js";

export function Sidebar() {
  const { user } = useAuthStore();
  const { isSidebarCollapsed, toggleSidebar, closeMobileMenu } = useUiStore();

  const studentNavItems = [
    { name: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
    { name: "My Documents", to: "/documents", icon: FileText },
    { name: "Syllabus", to: "/syllabus", icon: FolderTree },
    { name: "AI Tutor", to: "/ai-tutor", icon: Sparkles, badge: "AI" },
    { name: "Quiz Center", to: "/quizzes", icon: BrainCircuit },
    { name: "Memory Heatmap", to: "/heatmap", icon: Grid3x3 },
    { name: "Study Planner", to: "/planner", icon: CalendarCheck },
    { name: "Billing & Pro", to: "/billing", icon: CreditCard }
  ];

  const adminNavItems = [
    { name: "Admin Panel", to: "/admin", icon: ShieldAlert, badge: "Staff" }
  ];

  return (
    <aside
      className={`fixed top-0 bottom-0 left-0 z-40 bg-surface-1 border-r border-white/5 flex flex-col transition-all duration-300 ease-in-out ${
        isSidebarCollapsed ? "w-20" : "w-64"
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-white/5">
        <NavLink
          to="/dashboard"
          onClick={closeMobileMenu}
          className="flex items-center gap-3 overflow-hidden group"
        >
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-brand-indigo to-brand-violet flex items-center justify-center shadow-lg shadow-brand-indigo/30 shrink-0">
            <span className="font-bold text-white text-lg tracking-wider">DS</span>
          </div>
          {!isSidebarCollapsed && (
            <div className="flex flex-col">
              <span className="font-bold text-base tracking-tight text-white group-hover:text-brand-glow transition-colors">
                DoubtSetu
              </span>
              <span className="text-[10px] uppercase tracking-widest text-slate-400 font-mono">
                Socratic AI
              </span>
            </div>
          )}
        </NavLink>

        {/* Desktop Collapse Toggle */}
        <button
          onClick={toggleSidebar}
          className="hidden md:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-surface-2 transition-colors"
          title={isSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          {isSidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 py-4 px-3 space-y-6 overflow-y-auto">
        <div className="space-y-1">
          {!isSidebarCollapsed && (
            <p className="px-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Learning Bridge
            </p>
          )}
          {studentNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={closeMobileMenu}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                    isActive
                      ? "bg-brand-indigo text-white shadow-md shadow-brand-indigo/25"
                      : "text-slate-400 hover:text-slate-100 hover:bg-surface-2"
                  }`
                }
              >
                <Icon className="h-5 w-5 shrink-0" />
                {!isSidebarCollapsed && (
                  <span className="flex-1 truncate">{item.name}</span>
                )}
                {!isSidebarCollapsed && item.badge && (
                  <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-brand-violet/20 text-brand-glow border border-brand-violet/30">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>

        {/* Admin Navigation */}
        {user?.role === "ADMIN" && (
          <div className="space-y-1 pt-4 border-t border-white/5">
            {!isSidebarCollapsed && (
              <p className="px-3 text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Operations
              </p>
            )}
            {adminNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={closeMobileMenu}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                      isActive
                        ? "bg-amber-500 text-slate-950 font-semibold shadow-md shadow-amber-500/20"
                        : "text-amber-400/80 hover:text-amber-300 hover:bg-surface-2"
                    }`
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {!isSidebarCollapsed && <span className="flex-1 truncate">{item.name}</span>}
                  {!isSidebarCollapsed && item.badge && (
                    <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        )}
      </div>

      {/* User Footer Summary */}
      <div className="p-3 border-t border-white/5">
        <NavLink
          to="/settings"
          onClick={closeMobileMenu}
          className="flex items-center gap-3 p-2 rounded-xl hover:bg-surface-2 transition-colors group"
        >
          <div className="h-9 w-9 rounded-lg bg-surface-3 flex items-center justify-center text-slate-200 font-semibold text-sm shrink-0 border border-white/10 group-hover:border-brand-indigo/50">
            {user?.fullName?.charAt(0) || "U"}
          </div>
          {!isSidebarCollapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-200 truncate">{user?.fullName}</p>
              <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
            </div>
          )}
          {!isSidebarCollapsed && <Settings className="h-4 w-4 text-slate-400 group-hover:text-white" />}
        </NavLink>
      </div>
    </aside>
  );
}
