import React from "react";

export function Badge({
  children,
  variant = "default",
  size = "md",
  className = ""
}) {
  const variants = {
    default: "bg-surface-2 text-slate-300 border-white/10",
    indigo: "bg-brand-indigo/10 text-brand-indigo border-brand-indigo/20",
    violet: "bg-brand-violet/10 text-brand-violet border-brand-violet/20",
    critical: "bg-mastery-critical/10 text-mastery-critical border-mastery-critical/20",
    weak: "bg-mastery-weak/10 text-mastery-weak border-mastery-weak/20",
    developing: "bg-mastery-developing/10 text-mastery-developing border-mastery-developing/20",
    good: "bg-mastery-good/10 text-mastery-good border-mastery-good/20",
    mastered: "bg-mastery-mastered/10 text-mastery-mastered border-mastery-mastered/20"
  };

  const sizes = {
    sm: "px-2 py-0.5 text-[10px]",
    md: "px-2.5 py-1 text-xs",
    lg: "px-3 py-1.5 text-sm"
  };

  return (
    <span
      className={`inline-flex items-center font-medium rounded-full border ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </span>
  );
}
