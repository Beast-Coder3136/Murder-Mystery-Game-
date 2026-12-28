import { useEffect } from "react";

import { useGameStore } from "@/store/gameStore";

export default function NotebookPanel({ gameId, suspects }) {
  const notebook = useGameStore((s) => s.notebook);
  const fetchNotebook = useGameStore((s) => s.fetchNotebook);

  useEffect(() => {
    fetchNotebook(gameId);
  }, [gameId, fetchNotebook]);

  if (!suspects?.length) {
    return <p className="text-sm text-muted-foreground">No suspects in this game.</p>;
  }

  return (
    <div className="space-y-4  " aria-label="Notebook">
      {suspects.map((suspect) => {
        const claims = notebook?.[suspect.key] ?? [];

        return (
          <section key={suspect.key} aria-label={`${suspect.name} claims`}>
            <h3 className="font-semibold">{suspect.name}</h3>
            {claims.length === 0 ? (
              <p className="mt-1 text-xs text-foreground font-extralight">No claims yet.</p>
            ) : (
              <p className="mt-2  space-y-1 pl-5 text-xs font-light">
                {claims.map((claim, index) => (
                  <p key={`${suspect.key}-${index}`}>{claim}</p>
                ))}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
