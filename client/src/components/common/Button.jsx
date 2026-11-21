import React from "react";

export function Button({
  children,
  variant = "primary",
  size = "md",
  disabled = false,
  isLoading = false,
  className = "",
  type = "button",
  onClick,
  ...props
}) {
  const baseStyles = "inline-flex items-center justify-center font-medium transition-all duration-150 rounded-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-canvas-deep active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none";

  const variants = {
    primary: "bg-brand-indigo hover:bg-brand-indigo/90 text-white shadow-lg shadow-brand-indigo/20 focus:ring-brand-indigo border border-brand-indigo/30",
    secondary: "bg-surface-2 hover:bg-surface-3 text-slate-200 border border-white/10 hover:border-white/20 focus:ring-surface-3",
    accent: "bg-brand-violet hover:bg-brand-violet/90 text-white shadow-lg shadow-brand-violet/20 focus:ring-brand-violet",
    outline: "bg-transparent hover:bg-surface-2 text-slate-300 border border-white/10 hover:border-white/20 focus:ring-white/20",
    ghost: "bg-transparent hover:bg-surface-2 text-slate-300 hover:text-white focus:ring-white/10",
    danger: "bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 focus:ring-red-500"
  };

  const sizes = {
    sm: "px-2.5 py-1.5 text-xs gap-1.5",
    md: "px-4 py-2 text-sm gap-2",
    lg: "px-5 py-2.5 text-base gap-2.5"
  };

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      onClick={onClick}
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {isLoading ? (
        <>
          <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span>Loading...</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
