import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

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
import { useCasesStore } from "@/store/casesStore";
import "@/components/ui/8bit/styles/retro.css";

// Placeholder until the DB gets a real `summary` column (future step).
// Shown verbatim on every case card for now.
const PLACEHOLDER_SUMMARY =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.";

// "the-last-auction" -> "The Last Auction" for the card heading.
// The slug stays the canonical id; this is display-only formatting.
function titleFromSlug(slug = "") {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function CasesPage() {
  const navigate = useNavigate();

  const cases = useCasesStore((state) => state.cases);
  const loading = useCasesStore((state) => state.loading);
  const error = useCasesStore((state) => state.error);
  const fetchCases = useCasesStore((state) => state.fetchCases);

  useEffect(() => {
    fetchCases();
  }, [fetchCases]);

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-4 py-8">
      <header className="mb-8">
        <p className="retro text-sm font-semibold uppercase tracking-widest text-muted-foreground">
          AI Murder Mystery Lab
        </p>
        <h1 className="retro mt-2 text-3xl font-bold text-foreground">Choose a Case</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Select a case file to open its game setup page.
        </p>
      </header>

      {loading && (
        <div className="flex items-center gap-3 text-muted-foreground" role="status">
          <Spinner />
          <span>Loading cases...</span>
        </div>
      )}

      {!loading && error && (
        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="text-destructive">Cases failed to load</CardTitle>
            <CardDescription font="normal">{error}</CardDescription>
          </CardHeader>
        </Card>
      )}

      {!loading && !error && cases.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>No cases found</CardTitle>
            <CardDescription font="normal">
              No case files are available yet.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {!loading && !error && cases.length > 0 && (
        <section
          className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
          aria-label="Cases"
        >
          {cases.map((caseItem) => (
            <Card key={caseItem.id} className="flex h-full flex-col">
              <CardHeader>
                <Badge>{caseItem.slug}</Badge>
                <CardTitle>{titleFromSlug(caseItem.slug)}</CardTitle>
              </CardHeader>

              <CardContent font="normal" className="flex-1">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {PLACEHOLDER_SUMMARY}
                </p>
              </CardContent>

              <CardFooter className="justify-end">
                <Button
                  type="button"
                  onClick={() => navigate(`/setup/${caseItem.id}`)}
                  aria-label={`Play ${titleFromSlug(caseItem.slug)}`}
                >
                  Play
                </Button>
              </CardFooter>
            </Card>
          ))}
        </section>
      )}
    </main>
  );
}
