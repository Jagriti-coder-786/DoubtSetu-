import { create } from "zustand";

export const useUiStore = create((set) => ({
  isSidebarCollapsed: false,
  isMobileMenuOpen: false,
  activeSubjectId: null,

  toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ isSidebarCollapsed: collapsed }),
  toggleMobileMenu: () => set((state) => ({ isMobileMenuOpen: !state.isMobileMenuOpen })),
  closeMobileMenu: () => set({ isMobileMenuOpen: false }),
  setActiveSubjectId: (id) => set({ activeSubjectId: id })
}));
