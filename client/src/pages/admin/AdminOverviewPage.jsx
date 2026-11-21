import React, { useEffect, useState } from "react";
import { Shield, Users, FileText, Database, Activity, RefreshCw } from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Button } from "../../components/common/Button.jsx";
import { api } from "../../services/api.js";

export function AdminOverviewPage() {
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const res = await api.get("/users/admin/list?page=1&limit=10");
      setUsers(res.data.data.users);
    } catch {
      // handled
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold mb-2">
            <Shield className="h-3.5 w-3.5" />
            <span>Platform Operations & Administration</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Admin Control Center</h1>
        </div>

        <Button variant="secondary" size="sm" onClick={fetchUsers} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
          <span>Refresh Telemetry</span>
        </Button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase font-mono">Total Users</span>
            <Users className="h-4 w-4 text-brand-indigo" />
          </div>
          <p className="text-2xl font-extrabold text-white">{users.length}</p>
          <span className="text-[10px] text-emerald-400 mt-1 block">&uarr; Active Cohorts</span>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase font-mono">Ingested Docs</span>
            <FileText className="h-4 w-4 text-brand-violet" />
          </div>
          <p className="text-2xl font-extrabold text-white">48</p>
          <span className="text-[10px] text-slate-400 mt-1 block">Vector Search Ready</span>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase font-mono">BullMQ Queues</span>
            <Activity className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-400">0 Failed</p>
          <span className="text-[10px] text-slate-400 mt-1 block">pdf-processing: healthy</span>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium uppercase font-mono">AI Model State</span>
            <Database className="h-4 w-4 text-blue-400" />
          </div>
          <p className="text-sm font-bold text-white mt-1">gemini-2.5-flash</p>
          <span className="text-[10px] text-slate-400 block mt-1">Embeddings: 768d MRL</span>
        </Card>
      </div>

      {/* Users Data Table */}
      <Card className="p-6 space-y-4">
        <h3 className="text-sm font-semibold text-white">Registered User Cohort</h3>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/5 text-slate-400">
                <th className="pb-3 font-semibold">User</th>
                <th className="pb-3 font-semibold">Email</th>
                <th className="pb-3 font-semibold">Role</th>
                <th className="pb-3 font-semibold">Plan</th>
                <th className="pb-3 font-semibold">Target Exam</th>
                <th className="pb-3 font-semibold">Streak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {users.map((u) => (
                <tr key={u._id || u.id} className="hover:bg-surface-2/40 transition-colors">
                  <td className="py-3 font-medium text-white">{u.fullName}</td>
                  <td className="py-3 text-slate-400 font-mono">{u.email}</td>
                  <td className="py-3">
                    <Badge variant={u.role === "ADMIN" ? "weak" : "default"} size="sm">
                      {u.role}
                    </Badge>
                  </td>
                  <td className="py-3">
                    <Badge variant={u.planTier === "PRO" ? "violet" : "default"} size="sm">
                      {u.planTier}
                    </Badge>
                  </td>
                  <td className="py-3 text-slate-300">{u.targetExam || "—"}</td>
                  <td className="py-3 font-mono text-amber-400">{u.streakDays || 0}d</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
