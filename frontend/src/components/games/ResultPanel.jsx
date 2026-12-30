import { Link } from "react-router-dom";

import { Button } from "@/components/ui/8bit/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/8bit/card";

// Placeholder avatar until every suspect has a DB avatar_image.
const DEFAULT_AVATAR = "/Default_Suspect_avatar.jpg";

function PersonCard({ person, label, highlight }) {
  if (!person) return null;

  return (
    <Card className={highlight ? "border-2 border-primary bg-card" : "bg-card"}>
      <CardContent font="normal" className="flex flex-col items-center gap-2 p-3">
        <img
          src={person.avatar_image || DEFAULT_AVATAR}
          alt=""
          aria-hidden="true"
          className="pixelated aspect-square w-full object-cover"
        />
        <span className="text-center font-semibold">{person.name}</span>
        <span
          className={
            "retro text-[10px] tracking-widest " +
            (highlight ? "text-primary" : "text-muted-foreground")
          }
        >
          {label}
        </span>
      </CardContent>
    </Card>
  );
}

export default function ResultPanel({ gameId, result }) {
  if (!result) {
    return (
      <Card className="flex min-h-0 flex-1 flex-col">
        <CardHeader>
          <CardTitle>Case Closed</CardTitle>
        </CardHeader>
        <CardContent font="normal">
          <p className="text-sm text-muted-foreground">Loading the verdict...</p>
        </CardContent>
      </Card>
    );
  }

  const { won, accused, actual_killer: actualKiller } = result;

  return (
    <Card className="flex min-h-0 flex-1 flex-col">
      <CardHeader>
        <CardTitle className={won ? "text-primary" : "text-destructive"}>
          {won ? "CASE SOLVED" : "WRONG SUSPECT"}
        </CardTitle>
        <p className="mt-1 text-sm text-muted-foreground">
          {won
            ? "You named the killer. The case is closed, detective."
            : "The killer walks free. The truth is below."}
        </p>
      </CardHeader>

      <CardContent font="normal" className="flex flex-1 flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <PersonCard person={accused} label="YOU ACCUSED" highlight={false} />
          <PersonCard person={actualKiller} label="ACTUAL KILLER" highlight />
        </div>

        <div>
          <Button type="button" asChild className="w-full sm:w-auto">
            <Link to={`/replay/${gameId}`} aria-label="View the truth replay">
              VIEW TRUTH REPLAY →
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
