import { create } from "zustand";

import { apiClient } from "@/lib/apiClient";

export const useCasesStore = create((set, get) => ({
  cases: [],
  loading: false,
  error: "",

  async fetchCases() {
    // Guard against double-calls (e.g. React StrictMode double effects).
    if (get().loading) return;

    set({ loading: true, error: "" });

    try {
      // GET /api/cases -> [{ id, slug, victim, place, time_window, cause }]
      const response = await apiClient.get("/api/cases");
      set({ cases: response.data, loading: false });
    } catch {
      set({ cases: [], loading: false, error: "Could not load cases. Please try again." });
    }
  },
}));
