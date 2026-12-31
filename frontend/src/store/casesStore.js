import { create } from "zustand";

import { apiClient } from "@/lib/apiClient";

export const useCasesStore = create((set, get) => ({
  cases: [],
  loading: false,
  error: "",
  preview: null, // last GET /api/cases/{id}/preview payload (setup page)
  previewLoading: false,
  previewError: "",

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

  // GET /api/cases/{case_id}/preview
  // -> { ..., suspects: [{key, name, avatar_image}],
  //      initial_evidence: [{key, description}] }  (public preview only)
  // Called by GameSetupPage on mount; cached payload lives in `preview`.
  async fetchCasePreview(caseId) {
    if (get().previewLoading) return;

    set({ previewLoading: true, previewError: "", preview: null });

    try {
      const response = await apiClient.get(`/api/cases/${caseId}/preview`);
      set({ preview: response.data, previewLoading: false });
    } catch {
      set({
        preview: null,
        previewLoading: false,
        previewError: "Could not load this case. Please try again.",
      });
    }
  },
}));
