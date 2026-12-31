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

// Fallbacks until every case/suspect has a DB image (NULL-safe).
const DEFAULT_COVER = "/Neon_Noir_Detective_Office.png";
const DEFAULT_AVATAR = "/Default_Suspect_avatar.jpg";

// Public briefing line shown under the title. The DB has no summary
// column yet, so this stays generic copy — no invented case facts.
const BRIEFING_LINE =
  "Review the public briefing below, choose a difficulty, and start the investigation when you are ready.";

// "the-last-auction" -> "The Last Auction" for headings.
// The slug stays the canonical public identifier.
function titleFromSlug(slug = "") {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

const DIFFICULTIES = [
  { value: "easy", label: "Easy", questions: 8 },
  { value: "normal", label: "Normal", questions: 7 },
  { value: "hard", label: "Hard", questions: 6 },
];

export default function GameSetupPage() {
  const { caseId } = useParams();
  const navigate = useNavigate();

  const preview = useCasesStore((state) => state.preview);
  const previewLoading = useCasesStore((state) => state.previewLoading);
  const previewError = useCasesStore((state) => state.previewError);
  const fetchCasePreview = useCasesStore((state) => state.fetchCasePreview);

  const starting = useGameStore((state) => state.starting);
  const startError = useGameStore((state) => state.error);
  const createGame = useGameStore((state) => state.createGame);

  const [difficulty, setDifficulty] = useState("normal");

  useEffect(() => {
    fetchCasePreview(caseId);
  }, [caseId, fetchCasePreview]);

  async function handleStartGame() {
    if (!preview) return;
    const created = await createGame(preview.id, difficulty);
    if (created?.game_id) {
      navigate(`/play/${created.game_id}`);
    }
  }

  if (previewLoading) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-8">
        <div className="flex items-center gap-3 text-muted-foreground" role="status">
          <Spinner />
          <span>Loading case...</span>
        </div>
      </main>
    );
  }

  if (previewError || !preview) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-8">
        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="text-destructive">Case failed to load</CardTitle>
            <CardDescription font="normal">
              {previewError || `No case with id "${caseId}" exists.`}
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

  const title = titleFromSlug(preview.slug);
  const suspects = preview.suspects ?? [];
  const initialEvidence = preview.initial_evidence ?? [];

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-8 sm:px-6">
      {/* 1. Case header */}
      <header className="mb-6">
        <p className="retro text-sm font-semibold uppercase tracking-widest text-muted-foreground">
          Game Setup
        </p>
        <h1 className="mt-2 font-sans text-3xl font-bold leading-tight text-foreground sm:text-4xl">
          {title}
        </h1>
      </header>

      {/* Cinematic 16:9 cover */}
      <section aria-label="Case cover" className="mb-8 overflow-hidden border-2 border-border">
        <div className="relative aspect-video w-full overflow-hidden bg-muted">
          <img
            src={preview.cover_image || DEFAULT_COVER}
            alt={`${title} cover artwork`}
            className="pixelated h-full w-full object-cover"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent"
            aria-hidden="true"
          />
          <div className="absolute bottom-4 left-4">
            <Badge>{preview.slug}</Badge>
          </div>
        </div>
      </section>

      {/* 2. Case briefing */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Case Briefing</CardTitle>
          <CardDescription font="normal">{BRIEFING_LINE}</CardDescription>
        </CardHeader>

        <CardContent font="normal">
          <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-muted-foreground">Victim</dt>
              <dd>{preview.victim}</dd>
            </div>
            <div>
              <dt className="font-semibold text-muted-foreground">Location</dt>
              <dd>{preview.place}</dd>
            </div>
            <div>
              <dt className="font-semibold text-muted-foreground">Time window</dt>
              <dd>{preview.time_window}</dd>
            </div>
            <div>
              <dt className="font-semibold text-muted-foreground">Cause of death</dt>
              <dd>{preview.cause}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* 3. Suspects — horizontal scroll row of compact cards */}
      <section aria-label="Suspects" className="mb-8">
        <h2 className="retro mb-3 text-sm font-semibold uppercase tracking-widest text-muted-foreground">
          Suspects
        </h2>
        {suspects.length === 0 ? (
          <p className="text-sm text-muted-foreground">No suspects listed for this case.</p>
        ) : (
          <div className="flex gap-8 overflow-x-auto pb-2 w-full justify-center">
            {suspects.map((suspect) => (
              <div key={suspect.key} className="w-28 shrink-0">
                <Card className="h-full">
                  <CardContent font="normal" className="flex flex-col items-center gap-4 p-3 pb-1 ">
                    <img
                      src={suspect.avatar_image || DEFAULT_AVATAR}
                      alt=""
                      aria-hidden="true"
                      className="pixelated aspect-square w-full object-cover"
                    />
                    <span className="text-center text-xs  leading-tight">
                      {suspect.name}
                    </span>
                  </CardContent>
                </Card>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Initial evidence — starting hand only */}
      <section aria-label="Initial evidence" className="mb-8">
        <h2 className="retro mb-3 text-sm font-semibold uppercase tracking-widest text-muted-foreground">
          Initial Evidence
        </h2>
        {initialEvidence.length === 0 ? (
          <p className="text-sm text-muted-foreground">No initial evidence for this case.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2">
            {initialEvidence.map((item) => (
              <div key={item.key}>
                <Card className="h-full bg-card">
                  <CardContent font="normal" className="p-3">
                    <p className="retro text-xs tracking-widest text-card-foreground">{item.key}</p>
                    <p className="mt-1 text-sm leading-relaxed">{item.description}</p>
                  </CardContent>
                </Card>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. Difficulty selection */}
      <section aria-label="Difficulty selection" className="mb-8">
        <p className="retro mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Difficulty
        </p>
        <div className="flex gap-6 justify-center " role="radiogroup" aria-label="Difficulty">
          {DIFFICULTIES.map((option) => {
            const selected = difficulty === option.value;
            return (
              <Button
                key={option.value}
                type="button"
                variant={selected ? "default" : "outline"}
                disabled={starting}
                aria-pressed={selected}
                onClick={() => setDifficulty(option.value)}
                className={
                    `py-3 px-6 cursor-pointer ${(selected
                    ? "text-background hover:bg-foreground hover:text-background"
                    : "text-muted-foreground hover:text-foreground")}
                    `
                }
              >
                <span className="retro text-sm ">{option.label}</span>
              </Button>
            );
          })}
        </div>
      </section>

      {/* 6. Start investigation */}
      <Button
        type="button"
        className="w-full py-4 text-base mt-5 cursor-pointer"
        onClick={handleStartGame}
        disabled={starting}
        aria-label={`Start investigation: ${title}`}
      >
        {starting ? "Starting..." : "START INVESTIGATION →"}
      </Button>

      {startError && (
        <p className="mt-4 text-sm font-semibold text-destructive" role="alert">
          {startError}
        </p>
      )}

      <p className="mt-6">
        <Link
          to="/cases"
          className="retro text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          ← Back to Cases
        </Link>
      </p>
    </main>
  );
}
