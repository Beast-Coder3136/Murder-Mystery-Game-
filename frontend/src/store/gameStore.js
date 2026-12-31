import { create } from "zustand";

import { apiClient } from "@/lib/apiClient";

// One game's state + the API calls that fill it. Pages read from this
// store and never call axios themselves.
//
// Response shapes follow the backend as built (see backend/app/api/games.py):
//   POST /api/games/  -> briefing (see createGame)
//   GET  /api/games/{game_id} -> state (see fetchGame)
// Later steps add ask/discard/end-round/accuse actions to this same store.
export const useGameStore = create((set, get) => ({
  // --- server state (from the API) ---
  game: null, // last briefing / state payload from the backend
  phase: "", // graph phase from the last response ("interrogation", ...)
  status: "", // games.status from the API: in_progress | accusation | finished
  result: null, // /result payload after accusation (won, accused, actual_killer)
  accusing: false, // an /accuse call is in flight
  accuseError: "",
  currentRound: 0,
  questionsLeft: 0,
  questionsPerRound: 0,
  suspects: [], // [{ id, key, name, occupation, relation, status, discarded_in_round }]
  evidence: [], // [{ id, key, description, kind, is_key_clue, unlocked_in_round }]

  // --- chat / notebook state (investigation page) ---
  messagesBySuspect: {}, // key -> [{ role, content, round_no, presented_evidence_id }]
  notebook: null, // { suspectKey: [claim texts oldest-first] }
  asking: false, // an /ask call is in flight (blocks double-submit)
  askError: "",

  // --- request state ---
  loading: false, // create / fetch in flight
  starting: false, // Start Game button in flight (setup page)
  error: "",

  // Normalize a briefing/state payload into the store fields above.
  // Both endpoints nest suspects/evidence the same way, so one mapper
  // keeps the two responses from drifting apart in the UI.
  _applyGamePayload(game) {
    set({
      game,
      // State endpoint sends games.status (in_progress/accusation/finished),
      // not a graph phase — map it onto `phase` for the page's routing.
      phase: game.status ?? game.phase ?? "",
      status: game.status ?? "",
      currentRound: game.current_round ?? 0,
      questionsLeft: game.questions_left ?? game.questions_per_round ?? 0,
      questionsPerRound: game.questions_per_round ?? 0,
      suspects: game.suspects ?? [],
      evidence: game.evidence ?? [],
    });
  },

  // POST /api/games/ { case_id, difficulty } -> briefing (201)
  // Called by the setup page's Start Game button.
  async createGame(caseId, difficulty) {
    if (get().starting) return null;

    set({ starting: true, loading: true, error: "" });

    try {
      const response = await apiClient.post("/api/games/", {
        case_id: Number(caseId),
        difficulty,
      });

      get()._applyGamePayload(response.data);
      set({ starting: false, loading: false });
      return response.data;
    } catch {
      set({
        starting: false,
        loading: false,
        error: "Could not start the game. Please try again.",
      });
      return null;
    }
  },

  // GET /api/games/{game_id} -> current public state.
  // Called by the investigation page on load / after actions.
  async fetchGame(gameId) {
    if (get().loading) return;

    set({ loading: true, error: "" });

    try {
      const response = await apiClient.get(`/api/games/${gameId}`);
      get()._applyGamePayload(response.data);
      set({ loading: false });
    } catch {
      set({ loading: false, error: "Could not load the game. Please try again." });
    }
  },

  // GET /api/games/{game_id}/messages?suspect_id={id}
  // -> [{ role, content, round_no, presented_evidence_id }] oldest first.
  // Keyed by suspect *key* so the chat panel doesn't care about numeric ids.
  async fetchMessages(gameId, suspectId) {
    const suspect = get().suspects.find((s) => s.id === suspectId);
    if (!suspect) return;

    try {
      const response = await apiClient.get(`/api/games/${gameId}/messages`, {
        params: { suspect_id: suspectId },
      });

      set((state) => ({
        messagesBySuspect: {
          ...state.messagesBySuspect,
          [suspect.key]: response.data,
        },
      }));
    } catch {
      // History is best-effort on select; the ask flow surfaces real errors.
      set((state) => ({
        messagesBySuspect: {
          ...state.messagesBySuspect,
          [suspect.key]: state.messagesBySuspect[suspect.key] ?? [],
        },
      }));
    }
  },

  // GET /api/games/{game_id}/messages/all
  // -> { suspectKey: [{ role, content, round_no, presented_evidence_id }] }
  // One grouped payload for the whole game, loaded once on page mount so
  // switching suspects is a local read — no per-switch round-trip.
  async fetchAllMessages(gameId) {
    try {
      const response = await apiClient.get(`/api/games/${gameId}/messages/all`);
      set({ messagesBySuspect: response.data ?? {} });
    } catch {
      // Best-effort preload; per-suspect fetchMessages remains as fallback.
      set({ messagesBySuspect: {} });
    }
  },

  // GET /api/games/{game_id}/notebook -> { notebook: { key: [claims] } }
  async fetchNotebook(gameId) {
    try {
      const response = await apiClient.get(`/api/games/${gameId}/notebook`);
      set({ notebook: response.data.notebook ?? {} });
    } catch {
      set({ notebook: {} });
    }
  },

  // POST /api/games/{game_id}/ask
  //   { suspect_id, question, presented_evidence_id? }
  //   -> { answer, used_fact_keys, claims, newly_granted_evidence,
  //        questions_left, current_round, phase }
  // Returns true on success so the page can clear the evidence chip.
  async askSuspect({ gameId, suspectId, question, presentedEvidenceId }) {
    if (get().asking) return false;

    const suspect = get().suspects.find((s) => s.id === suspectId);
    if (!suspect) return false;

    set({ asking: true, askError: "" });

    try {
      const response = await apiClient.post(`/api/games/${gameId}/ask`, {
        suspect_id: suspectId,
        question,
        presented_evidence_id: presentedEvidenceId ?? null,
      });

      const data = response.data;

      // Append locally so the chat updates instantly without a refetch.
      // Granted evidence now carries numeric ids (backend includes "id"),
      // so the whole hand can be maintained locally — no resync needed.
      const granted = data.newly_granted_evidence ?? [];
      set((state) => ({
        messagesBySuspect: {
          ...state.messagesBySuspect,
          [suspect.key]: [
            ...(state.messagesBySuspect[suspect.key] ?? []),
            {
              role: "detective",
              content: question,
              round_no: data.current_round,
              presented_evidence_id: presentedEvidenceId ?? null,
            },
            {
              role: "suspect",
              content: data.answer,
              round_no: data.current_round,
              presented_evidence_id: null,
            },
          ],
        },
        notebook: {
          ...(state.notebook ?? {}),
          [suspect.key]: [
            ...((state.notebook ?? {})[suspect.key] ?? []),
            ...(data.claims ?? []),
          ],
        },
        evidence: [
          ...state.evidence.filter((e) => !granted.some((g) => g.id === e.id)),
          ...granted,
        ],
        questionsLeft: data.questions_left,
        phase: data.phase ?? state.phase,
        asking: false,
      }));

      return true;
    } catch (err) {
      const status = err.response?.status;
      const message =
        status === 409
          ? "No questions left, or this suspect can't be questioned now."
          : status === 422
            ? "That card can't be played, or the question is invalid."
            : "Could not ask right now. Please try again.";

      set({ asking: false, askError: message });
      return false;
    }
  },

  // POST /api/games/{game_id}/end-round { discard_suspect_ids: [...] }
  // Atomically discards (max 2, rounds 1-2) + ends the round in one call.
  // Returns the response on success, null on failure (error set for UI).
  async endRound(gameId, discardSuspectIds = []) {
    set({ error: "" });

    try {
      const response = await apiClient.post(`/api/games/${gameId}/end-round`, {
        discard_suspect_ids: discardSuspectIds,
      });

      const data = response.data;

      // Apply the enriched response locally — no follow-up fetchGame.
      // Round/phase come straight from the response; released evidence
      // objects merge into the hand (deduped by id); suspects replace
      // wholesale so discarded statuses land immediately.
      set((state) => ({
        phase: data.phase ?? state.phase,
        status: data.phase === "accusation" ? "accusation" : state.status,
        currentRound: data.current_round ?? state.currentRound,
        questionsLeft:
          data.phase === "interrogation"
            ? state.questionsPerRound || state.questionsLeft
            : 0,
        suspects: data.suspects ?? state.suspects,
        evidence: [
          ...state.evidence.filter(
            (e) => !(data.routine_evidence ?? []).some((r) => r.id === e.id),
          ),
          ...(data.routine_evidence ?? []),
        ],
        game: { ...state.game, status: data.phase ?? state.phase },
      }));

      return response.data;
    } catch {
      set({
        error: "Could not end the round. Please try again.",
      });
      return null;
    }
  },

  // POST /api/games/{game_id}/accuse { suspect_id }
  // -> { won, phase: "finished", replay_available }
  // Returns true on success so the page can swap to the result panel.
  async accuse(gameId, suspectId) {
    if (get().accusing) return false;

    set({ accusing: true, accuseError: "" });

    try {
      await apiClient.post(`/api/games/${gameId}/accuse`, {
        suspect_id: suspectId,
      });

      // Resync state (status -> finished) + the /result payload.
      await Promise.all([get().fetchGame(gameId), get().fetchResult(gameId)]);
      set({ accusing: false });
      return true;
    } catch (err) {
      const status = err.response?.status;
      const message =
        status === 409
          ? "This game already has its one accusation."
          : status === 422
            ? "Accusation is only allowed after round 3 ends."
            : "Could not accuse right now. Please try again.";

      set({ accusing: false, accuseError: message });
      return false;
    }
  },

  // GET /api/games/{game_id}/result
  // -> { won, accused: {key, name, avatar_image},
  //      actual_killer: {key, name, avatar_image} }  (409 until finished)
  async fetchResult(gameId) {
    try {
      const response = await apiClient.get(`/api/games/${gameId}/result`);
      set({ result: response.data });
    } catch {
      // Best-effort: result panel stays empty until the game is finished.
      set({ result: null });
    }
  },

  // Clear everything (e.g. leaving a finished game back to /cases).
  resetGame() {
    set({
      game: null,
      phase: "",
      status: "",
      result: null,
      accusing: false,
      accuseError: "",
      currentRound: 0,
      questionsLeft: 0,
      questionsPerRound: 0,
      suspects: [],
      evidence: [],
      messagesBySuspect: {},
      notebook: null,
      asking: false,
      askError: "",
      loading: false,
      starting: false,
      error: "",
    });
  },
}));
