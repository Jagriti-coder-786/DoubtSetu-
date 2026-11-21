import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Mail, Lock, User, Target, Calendar, AlertCircle, ArrowRight } from "lucide-react";
import { useAuthStore } from "../../store/authStore.js";
import { Input } from "../../components/common/Input.jsx";
import { Button } from "../../components/common/Button.jsx";

export function RegisterPage() {
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    targetExam: "JEE Advanced 2027",
    targetExamDate: "2027-05-20"
  });
  const [validationError, setValidationError] = useState("");

  const { register, isLoading, error: authError } = useAuthStore();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError("");

    if (!formData.fullName || !formData.email || !formData.password) {
      setValidationError("Please fill in all required fields.");
      return;
    }

    if (formData.password.length < 8) {
      setValidationError("Password must be at least 8 characters long.");
      return;
    }

    const result = await register(formData);
    if (result.success) {
      navigate("/dashboard");
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center p-4 py-8">
      <div className="w-full max-w-md glass-panel rounded-2xl p-8 border border-white/10 shadow-2xl">
        <div className="text-center mb-6">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-brand-indigo to-brand-violet flex items-center justify-center mx-auto mb-4 shadow-lg shadow-brand-indigo/30">
            <span className="font-bold text-white text-xl">DS</span>
          </div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Create Your Account</h2>
          <p className="text-xs text-slate-400 mt-1">
            Build your personalized Socratic learning bridge today
          </p>
        </div>

        {(validationError || authError) && (
          <div className="mb-6 p-3 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center gap-2.5 text-xs text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{validationError || authError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input
            label="Full Name *"
            name="fullName"
            icon={User}
            placeholder="Aarav Patel"
            value={formData.fullName}
            onChange={handleChange}
            required
          />

          <Input
            label="Email Address *"
            name="email"
            type="email"
            icon={Mail}
            placeholder="student@example.com"
            value={formData.email}
            onChange={handleChange}
            required
          />

          <Input
            label="Password * (Min 8 chars, 1 uppercase, 1 number)"
            name="password"
            type="password"
            icon={Lock}
            placeholder="••••••••"
            value={formData.password}
            onChange={handleChange}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <Input
              label="Target Exam"
              name="targetExam"
              icon={Target}
              placeholder="e.g. JEE, NEET, CBSE"
              value={formData.targetExam}
              onChange={handleChange}
            />

            <Input
              label="Target Date"
              name="targetExamDate"
              type="date"
              icon={Calendar}
              value={formData.targetExamDate}
              onChange={handleChange}
            />
          </div>

          <Button
            type="submit"
            isLoading={isLoading}
            className="w-full mt-4 gap-2 shadow-lg shadow-brand-indigo/25"
          >
            <span>Create Free Account</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="mt-6 text-center text-xs text-slate-400">
          <span>Already have an account? </span>
          <NavLink to="/login" className="font-semibold text-brand-glow hover:underline">
            Sign in
          </NavLink>
        </div>
      </div>
    </div>
  );
}
