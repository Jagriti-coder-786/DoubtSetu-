import React from "react";
import { Navigate } from "react-router-dom";
import { useAuthStore } from "../../store/authStore.js";

export function RoleGuard({ allowedRoles = ["ADMIN"], children }) {
  const { user } = useAuthStore();

  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
