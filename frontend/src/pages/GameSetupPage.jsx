import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/8bit/card";
import { Spinner } from "@/components/ui/8bit/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/8bit/toggle-group";
import { useCasesStore } from "@/store/casesStore";
import { useGameStore } from "@/store/gameStore";
import "@/components/ui/8bit/styles/retro.css";

// Same placeholder text as CasesPage until the DB gets a summary column.
const PLACEHOLDER_SUMMARY =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.";

// "the-last-auction" -> "The Last Auction" for the heading.
// The slug stays the canonical id; this is display-only formatting.
function titleFromSlug(slug = "") {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function GameSetupPage() {
  const { caseId } = useParams();
  const navigate = useNavigate();

  const cases = useCasesStore((state) => state.cases);
  const loadingCases = useCasesStore((state) => state.loading);
  const casesError = useCasesStore((state) => state.error);
  const fetchCases = useCasesStore((state) => state.fetchCases);

  const starting = useGameStore((state) => state.starting);
  const startError = useGameStore((state) => state.error);
  const createGame = useGameStore((state) => state.createGame);

  const [difficulty, setDifficulty] = useState("easy");

  // Direct URL entry (refresh/bookmark): the cases store is empty, so
  // load it once. Coming from CasesPage, cases are already there.
  useEffect(() => {
    if (cases.length === 0) fetchCases();
  }, [cases.length, fetchCases]);

  const caseItem = cases.find((c) => String(c.id) === String(caseId));

  async function handleStartGame() {
    // Creates the game via the store, then opens the investigation page.
    const created = await createGame(caseId, difficulty);
    if (created?.game_id) {
      navigate(`/play/${created.game_id}`);
    }
  }

  if (loadingCases) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-4xl px-4 py-8">
        <div className="flex items-center gap-3 text-muted-foreground" role="status">
          <Spinner />
          <span>Loading case...</span>
        </div>
      </main>
    );
  }

  if (casesError && !caseItem) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-4xl px-4 py-8">
        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="text-destructive">Case failed to load</CardTitle>
            <CardDescription font="normal">{casesError}</CardDescription>
          </CardHeader>
          <CardFooter>
            <Button type="button" asChild>
              <Link to="/cases">Back to Cases</Link>
            </Button>
          </CardFooter>
        </Card>
      </main>
    );
  }

  if (!caseItem) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-4xl px-4 py-8">
        <Card>
          <CardHeader>
            <CardTitle>Case not found</CardTitle>
            <CardDescription font="normal">
              No case with id "{caseId}" exists.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button type="button" asChild>
              <Link to="/cases">Back to Cases</Link>
            </Button>
          </CardFooter>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl px-4 py-8">
      <header className="mb-8">
        <p className="retro text-sm font-semibold uppercase tracking-widest text-muted-foreground">
          Game Setup
        </p>
        <h1 className="retro mt-2 text-3xl font-bold text-foreground">
          {titleFromSlug(caseItem.slug)}
        </h1>
      </header>

      {/* Cover section: case artwork with slug badge overlaid */}
      <section aria-label="Case cover" className="mb-8 overflow-hidden border-2 border-border">
        <div className="relative aspect-video w-full overflow-hidden sm:aspect-[21/9]">
          <img
            src={caseItem.cover_image || "/Neon_Noir_Detective_Office.png"}
            alt={`${titleFromSlug(caseItem.slug)} cover artwork`}
            className="pixelated h-full w-full object-cover"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent"
            aria-hidden="true"
          />
          <div className="absolute bottom-4 left-4">
            <Badge>{caseItem.slug}</Badge>
          </div>
        </div>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Case Briefing</CardTitle>
          <CardDescription font="normal">{PLACEHOLDER_SUMMARY}</CardDescription>
        </CardHeader>

        <CardContent font="normal">
          <dl className="flex flex-col gap-10 text-sm ">
            <div>
              <dt className="font-semibold text-muted-foreground">Victim</dt>
              <dd>{caseItem.victim}</dd>
            </div>
            <div>
              <dt className="font-semibold text-muted-foreground">Place</dt>
              <dd>{caseItem.place}</dd>
            </div>
            <div>
              <dt className="font-semibold text-muted-foreground">Time window</dt>
              <dd>{caseItem.time_window}</dd>
            </div>
            <div>
              <dt className="font-semibold text-muted-foreground">Cause</dt>
              <dd>{caseItem.cause}</dd>
            </div>
          </dl>
        </CardContent>

        <CardFooter className="flex-col items-stretch gap-6">
          <div>
            <p className="retro mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Difficulty
            </p>
            <ToggleGroup
              type="single"
              value={difficulty}
              onValueChange={(value) => {
                // UI SDK reports "" when the pressed item is tapped again;
                // keep the last choice instead of allowing "no difficulty".
                if (value) setDifficulty(value);
              }}
              aria-label="Difficulty"
              disabled={starting}
            >
              <ToggleGroupItem value="easy">Easy</ToggleGroupItem>
              <ToggleGroupItem value="hard">Hard</ToggleGroupItem>
            </ToggleGroup>
            <p className="mt-2 text-xs text-muted-foreground">
              Easy: 8 questions per round · Hard: 6 questions per round
            </p>
          </div>

          <Button
            type="button"
            className="w-full"
            onClick={handleStartGame}
            disabled={starting}
            aria-label={`Start game: ${titleFromSlug(caseItem.slug)}`}
          >
            {starting ? "Starting..." : "Start Game"}
          </Button>
        </CardFooter>
      </Card>

      {startError && (
        <p className="mt-4 text-sm font-semibold text-destructive" role="alert">
          {startError}
        </p>
      )}

      <p className="mt-6">
        <Link
          to="/cases"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          ← Back to Cases
        </Link>
      </p>
    </main>
  );
}
