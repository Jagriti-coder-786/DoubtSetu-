import React, { useState } from "react";
import { User, Target, Calendar, Save, CheckCircle2 } from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Input } from "../../components/common/Input.jsx";
import { Button } from "../../components/common/Button.jsx";
import { useAuthStore } from "../../store/authStore.js";
import { api } from "../../services/api.js";

export function SettingsPage() {
  const { user, setSession, accessToken } = useAuthStore();
  const [fullName, setFullName] = useState(user?.fullName || "");
  const [targetExam, setTargetExam] = useState(user?.targetExam || "");
  const [targetExamDate, setTargetExamDate] = useState(
    user?.targetExamDate ? new Date(user.targetExamDate).toISOString().split("T")[0] : ""
  );
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saveError, setSaveError] = useState("");

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setSavedSuccess(false);
    setSaveError("");

    try {
      const res = await api.patch("/users/profile", {
        fullName,
        targetExam,
        targetExamDate
      });
      setSession(res.data.data.user, accessToken);
      setSavedSuccess(true);
    } catch (err) {
      setSaveError(err.response?.data?.error?.message || "Failed to save profile settings.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Account & Exam Goals</h1>
        <p className="text-xs text-slate-400 mt-1">
          Update your target examination and personal study parameters
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="Full Name"
            icon={User}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Email Address</label>
            <input
              type="email"
              disabled
              value={user?.email || ""}
              className="block w-full rounded-lg bg-surface-2 border border-white/5 px-3.5 py-2 text-sm text-slate-400 cursor-not-allowed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <Input
              label="Target Exam"
              icon={Target}
              value={targetExam}
              onChange={(e) => setTargetExam(e.target.value)}
            />

            <Input
              label="Target Exam Date"
              type="date"
              icon={Calendar}
              value={targetExamDate}
              onChange={(e) => setTargetExamDate(e.target.value)}
            />
          </div>

          {saveError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-2 text-xs">
              <span>{saveError}</span>
            </div>
          )}

          {savedSuccess && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center gap-2 text-xs">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Profile parameters saved successfully.</span>
            </div>
          )}

          <div className="pt-2">
            <Button type="submit" isLoading={isSaving} className="gap-2">
              <Save className="h-4 w-4" />
              <span>Save Changes</span>
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
