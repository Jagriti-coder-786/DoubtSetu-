import React, { useEffect, useState } from "react";
import {
  Shield,
  Users,
  FileText,
  Database,
  Activity,
  RefreshCw,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  Lock,
  Unlock,
  Layers,
  Sparkles,
  Search,
  CheckCircle2,
  XCircle,
  FileCode
} from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Button } from "../../components/common/Button.jsx";
import { adminService } from "../../services/adminService.js";

export function AdminOverviewPage() {
  const [metrics, setMetrics] = useState(null);
  const [users, setUsers] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Tab State
  const [activeTab, setActiveTab] = useState("users"); // "users" | "subscriptions" | "audit"
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [planFilter, setPlanFilter] = useState("");

  useEffect(() => {
    loadAllData();
  }, []);

  async function loadAllData() {
    setLoading(true);
    try {
      const [m, uData, subs, logs] = await Promise.all([
        adminService.getMetrics().catch(() => null),
        adminService.listUsers({ search: searchTerm, role: roleFilter, planTier: planFilter }).catch(() => ({ users: [] })),
        adminService.listSubscriptions().catch(() => []),
        adminService.listAuditLogs().catch(() => [])
      ]);
      setMetrics(m);
      setUsers(uData?.users || []);
      setSubscriptions(subs || []);
      setAuditLogs(logs || []);
    } catch (err) {
      console.error("Admin data load error:", err);
    } finally {
      setLoading(false);
    }
  }

  const handleSearch = async (e) => {
    e.preventDefault();
    try {
      const res = await adminService.listUsers({
        search: searchTerm,
        role: roleFilter,
        planTier: planFilter
      });
      setUsers(res.users || []);
    } catch (err) {
      console.error("User search failed:", err);
    }
  };

  const handleToggleSuspension = async (user) => {
    const action = user.isSuspended ? "reactivate" : "suspend";
    const confirmed = window.confirm(`Are you sure you want to ${action} user ${user.fullName} (${user.email})?`);
    if (!confirmed) return;

    try {
      await adminService.updateUserSuspension(user._id, !user.isSuspended, `Admin ${action}`);
      await loadAllData();
    } catch (err) {
      alert(`Action failed: ` + (err.response?.data?.detail || err.message));
    }
  };

  const handleToggleRole = async (user) => {
    const newRole = user.role === "ADMIN" ? "STUDENT" : "ADMIN";
    const confirmed = window.confirm(`Change role of ${user.fullName} to ${newRole}?`);
    if (!confirmed) return;

    try {
      await adminService.updateUserRole(user._id, newRole);
      await loadAllData();
    } catch (err) {
      alert(`Role update failed: ` + (err.response?.data?.detail || err.message));
    }
  };

  const cohorts = metrics?.cohorts;
  const financials = metrics?.financials;
  const platform = metrics?.platformOperations;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold mb-2">
            <Shield className="h-3.5 w-3.5" />
            <span>Platform Operations & Administration</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Admin Control Center</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time business telemetry, user access governance, and infrastructure health
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={loadAllData}
          className="gap-2"
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh Telemetry</span>
        </Button>
      </div>

      {/* KPI Cards: Financials & Operations */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* MRR Card */}
        <Card className="p-4 space-y-1 border-white/10 bg-surface-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase font-mono">Monthly Recurring (MRR)</span>
            <DollarSign className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-white">
            ₹{financials?.mrrInr?.toLocaleString() || 0}
          </p>
          <span className="text-[11px] text-emerald-400 block">
            ₹{financials?.arrInr?.toLocaleString() || 0} ARR Run-rate
          </span>
        </Card>

        {/* Collected Revenue */}
        <Card className="p-4 space-y-1 border-white/10 bg-surface-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase font-mono">Collected Revenue</span>
            <TrendingUp className="h-4 w-4 text-brand-indigo" />
          </div>
          <p className="text-2xl font-black text-white">
            ₹{financials?.collectedRevenueInr?.toLocaleString() || 0}
          </p>
          <span className="text-[11px] text-slate-400 block">
            {financials?.activePaidSubscriptions || 0} active paid subscriptions
          </span>
        </Card>

        {/* User Cohorts */}
        <Card className="p-4 space-y-1 border-white/10 bg-surface-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase font-mono">Total Users</span>
            <Users className="h-4 w-4 text-brand-violet" />
          </div>
          <p className="text-2xl font-black text-white">
            {cohorts?.totalUsers || 0}
          </p>
          <span className="text-[11px] text-slate-400 block">
            {cohorts?.freeUsersCount || 0} Free &bull; {cohorts?.proUsersCount || 0} Pro
          </span>
        </Card>

        {/* AI Operations */}
        <Card className="p-4 space-y-1 border-white/10 bg-surface-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium uppercase font-mono">AI Token Usage</span>
            <Database className="h-4 w-4 text-sky-400" />
          </div>
          <p className="text-2xl font-black text-white">
            {platform?.totalTokensConsumed?.toLocaleString() || 0}
          </p>
          <span className="text-[11px] text-slate-400 block truncate">
            {platform?.totalAiQueries || 0} queries &bull; {platform?.aiModel || "gemini-2.5-flash"}
          </span>
        </Card>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-2">
        <button
          onClick={() => setActiveTab("users")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            activeTab === "users"
              ? "bg-brand-indigo text-white"
              : "text-slate-400 hover:text-white hover:bg-surface-2"
          }`}
        >
          User Management ({users.length})
        </button>
        <button
          onClick={() => setActiveTab("subscriptions")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            activeTab === "subscriptions"
              ? "bg-brand-indigo text-white"
              : "text-slate-400 hover:text-white hover:bg-surface-2"
          }`}
        >
          Subscriptions & Payments ({subscriptions.length})
        </button>
        <button
          onClick={() => setActiveTab("audit")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
            activeTab === "audit"
              ? "bg-brand-indigo text-white"
              : "text-slate-400 hover:text-white hover:bg-surface-2"
          }`}
        >
          Administrative Audit Trail ({auditLogs.length})
        </button>
      </div>

      {/* TAB 1: USER MANAGEMENT */}
      {activeTab === "users" && (
        <Card className="p-6 space-y-5 border-white/10">
          {/* Search & Filters */}
          <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search by full name or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-surface-2 border border-white/10 text-white text-xs focus:outline-none focus:border-brand-indigo"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-surface-2 border border-white/10 text-white text-xs focus:outline-none focus:border-brand-indigo"
            >
              <option value="">All Roles</option>
              <option value="STUDENT">Student</option>
              <option value="ADMIN">Admin</option>
            </select>

            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-surface-2 border border-white/10 text-white text-xs focus:outline-none focus:border-brand-indigo"
            >
              <option value="">All Plans</option>
              <option value="FREE">Free</option>
              <option value="PRO">Pro</option>
            </select>

            <Button type="submit" variant="primary" size="sm" className="text-xs">
              Filter Users
            </Button>
          </form>

          {/* User Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400 bg-surface-2">
                  <th className="p-3 font-semibold">User</th>
                  <th className="p-3 font-semibold">Email</th>
                  <th className="p-3 font-semibold">Role</th>
                  <th className="p-3 font-semibold">Plan</th>
                  <th className="p-3 font-semibold">Status</th>
                  <th className="p-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="p-3 font-medium text-white">{u.fullName}</td>
                    <td className="p-3 font-mono text-slate-300">{u.email}</td>
                    <td className="p-3">
                      <Badge variant={u.role === "ADMIN" ? "amber" : "neutral"} size="sm">
                        {u.role}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <Badge variant={u.planTier === "PRO" ? "emerald" : "default"} size="sm">
                        {u.planTier}
                      </Badge>
                    </td>
                    <td className="p-3">
                      {u.isSuspended ? (
                        <Badge variant="critical" size="sm">SUSPENDED</Badge>
                      ) : (
                        <Badge variant="emerald" size="sm">ACTIVE</Badge>
                      )}
                    </td>
                    <td className="p-3 text-right space-x-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        className={`text-[11px] py-1 px-2.5 ${
                          u.isSuspended ? "text-emerald-400" : "text-rose-400 hover:text-rose-300"
                        }`}
                        onClick={() => handleToggleSuspension(u)}
                        disabled={u.role === "ADMIN"}
                      >
                        {u.isSuspended ? <Unlock className="h-3 w-3 inline mr-1" /> : <Lock className="h-3 w-3 inline mr-1" />}
                        <span>{u.isSuspended ? "Reactivate" : "Suspend"}</span>
                      </Button>

                      <Button
                        variant="outline"
                        size="sm"
                        className="text-[11px] py-1 px-2.5"
                        onClick={() => handleToggleRole(u)}
                      >
                        <span>Make {u.role === "ADMIN" ? "Student" : "Admin"}</span>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 2: SUBSCRIPTIONS & PAYMENTS */}
      {activeTab === "subscriptions" && (
        <Card className="p-6 space-y-4 border-white/10">
          <h3 className="text-sm font-bold text-white">Live Subscription Ledger</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400 bg-surface-2">
                  <th className="p-3 font-semibold">User</th>
                  <th className="p-3 font-semibold">Plan ID</th>
                  <th className="p-3 font-semibold">Status</th>
                  <th className="p-3 font-semibold">Started</th>
                  <th className="p-3 font-semibold">Valid Until</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {subscriptions.map((s) => (
                  <tr key={s._id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="p-3 font-medium text-white">{s.userId?.fullName || s.userId?.email || "Unknown User"}</td>
                    <td className="p-3 font-mono text-slate-300">{s.planId}</td>
                    <td className="p-3">
                      <Badge variant={s.status === "ACTIVE" ? "emerald" : "warning"} size="sm">
                        {s.status}
                      </Badge>
                    </td>
                    <td className="p-3 text-slate-400">{new Date(s.startedAt).toLocaleDateString()}</td>
                    <td className="p-3 font-mono text-slate-300">{new Date(s.validUntil).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 3: AUDIT TRAIL */}
      {activeTab === "audit" && (
        <Card className="p-6 space-y-4 border-white/10">
          <h3 className="text-sm font-bold text-white">Administrative Action Audit Logs</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400 bg-surface-2">
                  <th className="p-3 font-semibold">Timestamp</th>
                  <th className="p-3 font-semibold">Admin Actor</th>
                  <th className="p-3 font-semibold">Action</th>
                  <th className="p-3 font-semibold">Resource</th>
                  <th className="p-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {auditLogs.map((log) => (
                  <tr key={log._id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="p-3 font-mono text-slate-400">{new Date(log.createdAt).toLocaleString()}</td>
                    <td className="p-3 font-medium text-white">{log.actorId?.fullName || "Admin"}</td>
                    <td className="p-3">
                      <span className="font-mono text-amber-400 font-bold">{log.action}</span>
                    </td>
                    <td className="p-3 text-slate-300">{log.targetResource} ({log.targetId})</td>
                    <td className="p-3 font-mono text-slate-400 truncate max-w-xs">
                      {JSON.stringify(log.changes || {})}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
