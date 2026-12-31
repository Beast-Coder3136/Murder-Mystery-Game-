import { useEffect, useRef } from "react";
import { Info } from "lucide-react";

import { Button } from "@/components/ui/8bit/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/8bit/card";
import { ScrollArea } from "@/components/ui/8bit/scroll-area";

// Fallbacks until every suspect has a DB avatar_image.
const DEFAULT_SUSPECT_AVATAR = "/Default_Suspect_avatar.jpg";
const DETECTIVE_AVATAR = "/detective_image.jpg";

export default function ChatPanel({ gameId, suspect, messagesBySuspect }) {
  const bottomRef = useRef(null);

  // History is preloaded for all suspects by GamePage (fetchAllMessages),
  // so switching suspects is a local read — no per-switch fetch here.

  // Keep the newest message in view when the list grows or suspect changes.
  // ScrollArea owns its viewport internally, so scroll an anchor into view
  // instead of setting scrollTop on a ref we don't control.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
  }, [messagesBySuspect, suspect]);

  const messages = suspect ? (messagesBySuspect?.[suspect.key] ?? []) : [];
  const suspectAvatar = suspect?.avatar_image || DEFAULT_SUSPECT_AVATAR;

  return (
    <Card className="flex min-h-0 flex-1 flex-col">

      <CardContent font="normal" className="min-h-0 flex-1 pr-1">
        <ScrollArea
          type="always"
          aria-label="Chat history"
          className="h-[60vh] w-full"
        >
          <div className="space-y-3 py-1 pr-6 pl-3">
            {!suspect ? (
              <p className="text-xs text-muted-foreground">Select a suspect to begin.</p>
            ) : messages.length === 0 ? (
              <p className="text-xs text-muted-foreground">No questions asked yet.</p>
            ) : (
              messages.map((msg, index) => {
                const isDetective = msg.role === "detective";

                return (
                  <div
                    key={`${msg.role}-${index}`}
                    className={
                       
                      (isDetective ? "flex flex-col max-w-[70%] items-end gap-2 ml-auto" : "flex flex-col max-w-[70%] items-start gap-2 mr-auto")
                    }
                  >
                    <img
                      src={isDetective ? DETECTIVE_AVATAR : suspectAvatar}
                      aria-hidden="true"
                      className="size-10 shrink-0 border border-border object-cover"
                    />
                    <div className="min-w-0">
                      <Card className="bg-background text-xs font-normal text-muted-foreground">
                        <CardContent font="normal" className="whitespace-pre-wrap">
                          {msg.content}
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} aria-hidden="true" />
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
