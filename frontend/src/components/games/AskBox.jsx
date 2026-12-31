import { useState } from "react";

import { Button } from "@/components/ui/8bit/button";
import { Card, CardContent } from "@/components/ui/8bit/card";
import { Textarea } from "@/components/ui/8bit/textarea";
import { Spinner } from "../ui/8bit/spinner";

export default function AskBox({
  suspect,
  presentedEvidence,
  onClearEvidence,
  onAsk,
  questionsLeft,
  asking,
  askError,
}) {
  const [question, setQuestion] = useState("");

  const canAsk =
    Boolean(suspect) &&
    suspect.status !== "discarded" &&
    questionsLeft > 0 &&
    question.trim().length > 0 &&
    !asking;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!canAsk) return;

    const text = question.trim();
    setQuestion(""); // clear immediately — the chat already shows it
    const ok = await onAsk(text);
    if (!ok) setQuestion(text); // restore on failure so the player can retry
  }

  return (
    <Card>
      <CardContent font="normal">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex justify-end gap-8 items-center" >
            <Textarea
              id="ask-question"
              className="w-full"
              rows={1}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                suspect ? `Ask ${suspect.name}...` : "Select a suspect first"
              }
              disabled={
                !suspect ||
                suspect.status === "discarded" ||
                questionsLeft <= 0 ||
                asking
              }
            />
            <Button disabled={!canAsk} aria-label="Ask suspect" variant={"default"} className="cursor-pointer bg-primary text-primary-foreground hover:bg-accent  hover:text-accent-foreground" >
              {asking ? <Spinner variant="diamond" /> : "Ask" }
            </Button>
          </div>

          {presentedEvidence && (
            <Card className="w-full bg-card py-1.5 px-0">
              <CardContent
                font="normal"
                className="flex items-center justify-between gap-3 text-xs "
              >
                <p className="min-w-0">
                  <span className="font-semibold">{presentedEvidence.key}</span>{" "}
                  <span className="text-muted-foreground ">
                    {presentedEvidence.description}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={onClearEvidence}
                  aria-label={`Remove ${presentedEvidence.key}`}
                  className="shrink-0 px-2 py-1 text-muted-foreground hover:text-foreground"
                >
                  ×
                </button>
              </CardContent>
            </Card>
          )}

          {askError && (
            <p className="text-sm font-semibold text-destructive" role="alert">
              {askError}
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
