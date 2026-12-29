import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";

import AskBox from "@/components/games/AskBox";
import ChatPanel from "@/components/games/ChatPanel";
import EndRoundPanel from "@/components/games/EndRoundPanel";
import EvidenceDrawer from "@/components/games/EvidenceDrawer";
import GameSidebar from "@/components/games/GameSidebar";
import MobileTabBar from "@/components/games/MobileTabBar";
import NotebookDrawer from "@/components/games/NotebookDrawer";
import { useGameStore } from "@/store/gameStore";
import "@/components/ui/8bit/styles/retro.css";

// Local selection only (toggle on/off): suspect key + evidence key.
function toggle(current, next) {
  return current === next ? null : next;
}

export default function GamePage() {
  const { gameId } = useParams();

  const game = useGameStore((s) => s.game);
  const suspects = useGameStore((s) => s.suspects);
  const evidence = useGameStore((s) => s.evidence);
  const currentRound = useGameStore((s) => s.currentRound);
  const questionsLeft = useGameStore((s) => s.questionsLeft);
  const messagesBySuspect = useGameStore((s) => s.messagesBySuspect);
  const asking = useGameStore((s) => s.asking);
  const askError = useGameStore((s) => s.askError);
  const loading = useGameStore((s) => s.loading);
  const error = useGameStore((s) => s.error);
  const fetchGame = useGameStore((s) => s.fetchGame);
  const fetchMessages = useGameStore((s) => s.fetchMessages);
  const askSuspect = useGameStore((s) => s.askSuspect);
  const endRound = useGameStore((s) => s.endRound);

  const [selectedSuspectKey, setSelectedSuspectKey] = useState(null);
  const [presentedEvidenceKey, setPresentedEvidenceKey] = useState(null);
  const [mobileTab, setMobileTab] = useState("chat"); // chat | suspects (evidence/notebook are drawers)
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [discardMode, setDiscardMode] = useState(false);
  const [discardKeys, setDiscardKeys] = useState([]); // max 2, toggle to deselect
  const [confirmingEndRound, setConfirmingEndRound] = useState(false);

  useEffect(() => {
    fetchGame(gameId);
  }, [gameId, fetchGame]);

  const selectedSuspect = useMemo(
    () => suspects.find((s) => s.key === selectedSuspectKey) ?? null,
    [suspects, selectedSuspectKey],
  );
  const presentedEvidence = useMemo(
    () => evidence.find((e) => e.key === presentedEvidenceKey) ?? null,
    [evidence, presentedEvidenceKey],
  );

  const selectedForDiscard = useMemo(
    () => suspects.filter((s) => discardKeys.includes(s.key)),
    [suspects, discardKeys],
  );

  function handleSelectSuspect(key) {
    if (discardMode) {
      // Multi-toggle for discard: third click is ignored; deselect one
      // of the two first, then another suspect can be selected.
      setDiscardKeys((prev) => {
        if (prev.includes(key)) return prev.filter((k) => k !== key);
        if (prev.length >= 2) return prev;
        return [...prev, key];
      });
      return; // stay on the discard panel (no jump to chat)
    }

    setSelectedSuspectKey((prev) => toggle(prev, key));
    setMobileTab("chat"); // mobile auto-switch to chat; desktop ignores this
  }

  function handleStartDiscardMode() {
    setDiscardKeys([]);
    setDiscardMode(true);
    setMobileTab("suspects");
  }

  function handleCancelDiscardMode() {
    setDiscardKeys([]);
    setDiscardMode(false);
    setMobileTab("chat");
  }

  async function handleConfirmEndRound() {
    setConfirmingEndRound(true);
    try {
      const discardIds = selectedForDiscard.map((s) => s.id);
      const result = await endRound(gameId, discardIds);

      if (result) {
        setDiscardKeys([]);
        setDiscardMode(false);
        setSelectedSuspectKey(null);
        setPresentedEvidenceKey(null);
        setMobileTab("chat");
      }
    } finally {
      setConfirmingEndRound(false);
    }
  }

  function handleSelectEvidence(key) {
    setPresentedEvidenceKey((prev) => toggle(prev, key));
    setEvidenceOpen(false);
    setMobileTab("chat");
  }

  function handleOpenEvidence() {
    setEvidenceOpen(true);
  }

  function handleOpenNotebook() {
    setNotebookOpen(true);
  }

  async function handleAsk(question) {
    if (!selectedSuspect) return false;

    const ok = await askSuspect({
      gameId,
      suspectId: selectedSuspect.id,
      question,
      presentedEvidenceId: presentedEvidence?.id ?? null,
    });

    if (ok) setPresentedEvidenceKey(null); // chip clears after success
    return ok;
  }

  if (loading && !game) {
    return (
      <main
        className="mx-auto min-h-screen w-full max-w-6xl px-4 py-8"
        role="status"
      >
        Loading game...
      </main>
    );
  }

  if (error && !game) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-6xl px-4 py-8">
        <p className="font-semibold text-destructive" role="alert">
          {error}
        </p>
      </main>
    );
  }

  const sidebar = (
    <GameSidebar
      suspects={suspects}
      selectedSuspectKey={discardMode ? null : selectedSuspectKey}
      selectedSuspectKeys={discardMode ? discardKeys : undefined}
      onSelectSuspect={handleSelectSuspect}
      onOpenEvidence={handleOpenEvidence}
      onOpenNotebook={handleOpenNotebook}
      discardMode={discardMode}
      onEndRoundClick={handleStartDiscardMode}
    />
  );

  const chatArea = discardMode ? (
    <EndRoundPanel
      selectedSuspects={selectedForDiscard}
      onCancel={handleCancelDiscardMode}
      onConfirm={handleConfirmEndRound}
      confirming={confirmingEndRound}
    />
  ) : (
    <>
      <ChatPanel
        gameId={gameId}
        suspect={selectedSuspect}
        messagesBySuspect={messagesBySuspect}
        fetchMessages={fetchMessages}
      />
      <AskBox
        suspect={selectedSuspect}
        presentedEvidence={presentedEvidence}
        onClearEvidence={() => setPresentedEvidenceKey(null)}
        onAsk={handleAsk}
        questionsLeft={questionsLeft}
        asking={asking}
        askError={askError}
      />
    </>
  );

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-6 pb-24 lg:pb-6">
      <header className="mb-4 flex items-center justify-between gap-4">
        <h1 className="retro text-xl font-bold text-foreground">Investigation</h1>
        <p className="text-sm text-muted-foreground">
          Round {currentRound || "—"} · Questions left: {questionsLeft}
        </p>
      </header>

      {/* Desktop: chat (wide, left) + sidebar (right) */}
      <div className="hidden flex-1 gap-6 lg:grid lg:grid-cols-[1fr_340px]">
        <section className="flex min-w-0 flex-col gap-4">{chatArea}</section>
        <aside className="min-w-0 ">{sidebar}</aside>
      </div>

      {/* Mobile: chat/suspects panels + bottom tab bar; evidence/notebook are drawers */}
      <div className="flex flex-1 flex-col gap-4 lg:hidden">
        {mobileTab === "chat" ? chatArea : sidebar}
        <MobileTabBar
          activeTab={mobileTab}
          onTabChange={setMobileTab}
          onOpenEvidence={handleOpenEvidence}
          onOpenNotebook={handleOpenNotebook}
        />
      </div>

      <EvidenceDrawer
        open={evidenceOpen}
        onOpenChange={setEvidenceOpen}
        evidence={evidence}
        selectedKey={presentedEvidenceKey}
        onSelect={handleSelectEvidence}
      />

      <NotebookDrawer
        open={notebookOpen}
        onOpenChange={setNotebookOpen}
        gameId={gameId}
        suspects={suspects}
      />
    </main>
  );
}
