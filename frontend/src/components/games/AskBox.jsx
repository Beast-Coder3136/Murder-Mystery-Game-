import { useState } from "react";

import { Button } from "@/components/ui/8bit/button";
import { Card, CardContent } from "@/components/ui/8bit/card";
import { Textarea } from "@/components/ui/8bit/textarea";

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

    const ok = await onAsk(question.trim());
    if (ok) setQuestion("");
  }

  return (
    <Card>
      <CardContent font="normal">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label htmlFor="ask-question" className="sr-only">
            Question
          </label>
          <Textarea
            id="ask-question"
            className="w-full"
            rows={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              suspect ? `Ask ${suspect.name}...` : "Select a suspect first"
            }
            disabled={
              !suspect || suspect.status === "discarded" || questionsLeft <= 0
            }
          />

          {presentedEvidence && (
            <Card className="w-full">
              <CardContent
                font="normal"
                className="flex items-center justify-between gap-3 text-sm"
              >
                <p className="min-w-0">
                  <span className="font-semibold">{presentedEvidence.key}</span>{" "}
                  <span className="text-muted-foreground">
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

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {suspect
                ? questionsLeft > 0
                  ? `${questionsLeft} question(s) left this round.`
                  : "No questions left this round."
                : "Select a suspect to enable asking."}
            </p>
            <Button type="submit" disabled={!canAsk} aria-label="Ask suspect">
              {asking ? "Asking..." : "Ask"}
            </Button>
          </div>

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
