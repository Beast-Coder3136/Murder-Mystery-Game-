import { useEffect, useRef } from "react";
import { Info } from "lucide-react";

import { Button } from "@/components/ui/8bit/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/8bit/card";

export default function ChatPanel({ gameId, suspect, messagesBySuspect, fetchMessages }) {
  const scrollRef = useRef(null);

  useEffect(() => {
    if (suspect) fetchMessages(gameId, suspect.id);
  }, [gameId, suspect, fetchMessages]);

  // Keep the newest message in view when the list grows or suspect changes.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messagesBySuspect, suspect]);

  const messages = suspect ? (messagesBySuspect?.[suspect.key] ?? []) : [];

  return (
    <Card className="flex min-h-0 flex-1 flex-col">
      <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
        <CardTitle>{suspect ? suspect.name : "No suspect selected"}</CardTitle>
        {/* Placeholder: suspect info view comes later, handler intentionally empty. */}
        <Button
          type="button"
          size="icon"
          variant="outline"
          disabled={!suspect}
          aria-label="Suspect info"
        >
          <Info aria-hidden="true" />
        </Button>
      </CardHeader>

      <CardContent font="normal" className="min-h-0 flex-1">
        <div
          ref={scrollRef}
          className="max-h-[60vh] space-y-3 overflow-y-auto pr-1"
          aria-label="Chat history"
        >
          {!suspect ? (
            <p className="text-sm text-muted-foreground">Select a suspect to begin.</p>
          ) : messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">No questions asked yet.</p>
          ) : (
            messages.map((msg, index) => (
              <div
                key={`${msg.role}-${index}`}
                className={
                  msg.role === "detective"
                    ? "ml-auto w-fit max-w-[85%]"
                    : "mr-auto w-fit max-w-[85%]"
                }
              >
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {msg.role === "detective" ? "You" : suspect.name}
                </span>
                <Card
                  className={
                    msg.role === "detective"
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground"
                  }
                >
                  <CardContent font="normal" className="whitespace-pre-wrap">
                    {msg.content}
                  </CardContent>
                </Card>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
