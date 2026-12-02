import { create } from "zustand";
import axios from "axios";

export const useAuthStore = create((set, get) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,

  setSession: (user, accessToken) => {
    set({
      user,
      accessToken,
      isAuthenticated: !!user,
      isLoading: false,
      error: null
    });
  },

  clearSession: () => {
    set({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null
    });
  },

  clearError: () => set({ error: null }),

  // Initialize Auth from HttpOnly Cookie on page refresh
  initAuth: async () => {
    try {
      set({ isLoading: true });
      const res = await axios.post("/api/auth/refresh", {}, { withCredentials: true, timeout: 10000 });
      const { user, accessToken } = res.data.data;
      set({
        user,
        accessToken,
        isAuthenticated: true,
        isLoading: false,
        error: null
      });
    } catch {
      // Cookie does not exist or expired; user starts logged out
      set({
        user: null,
        accessToken: null,
        isAuthenticated: false,
        isLoading: false
      });
    }
  },

  login: async (email, password) => {
    try {
      set({ isLoading: true, error: null });
      const res = await axios.post("/api/auth/login", { email, password }, { withCredentials: true, timeout: 15000 });
      const { user, accessToken } = res.data.data;
      set({
        user,
        accessToken,
        isAuthenticated: true,
        isLoading: false,
        error: null
      });
      return { success: true };
    } catch (err) {
      const message = err.response?.data?.error?.message || "Login failed. Please check your credentials.";
      set({ isLoading: false, error: message });
      return { success: false, error: message };
    }
  },

  register: async (userData) => {
    try {
      set({ isLoading: true, error: null });
      const res = await axios.post("/api/auth/register", userData, { withCredentials: true });
      const { user, accessToken } = res.data.data;
      set({
        user,
        accessToken,
        isAuthenticated: true,
        isLoading: false,
        error: null
      });
      return { success: true };
    } catch (err) {
      const message = err.response?.data?.error?.message || "Registration failed. Please try again.";
      set({ isLoading: false, error: message });
      return { success: false, error: message };
    }
  },

  logout: async () => {
    try {
      await axios.post("/api/auth/logout", {}, { withCredentials: true });
    } catch {
      // ignore network errors on logout
    } finally {
      get().clearSession();
    }
  }
}));
