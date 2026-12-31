import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Clock, FolderSearch, Users } from "lucide-react";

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

// Default cover for every case until per-case artwork exists in the DB.
const DEFAULT_CASE_IMAGE = "/Neon_Noir_Detective_Office.png";

// "the-last-auction" -> "The Last Auction" for headings.
// The slug stays the canonical public identifier.
function titleFromSlug(slug = "") {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function CaseFileCard({ caseItem }) {
  const caseNumber = String(caseItem.id).padStart(3, "0");
  const title = titleFromSlug(caseItem.slug);
  const setupPath = `/setup/${caseItem.id}`;

  return (
    <Card className="group flex h-full flex-col overflow-hidden rounded-md border-2 border-border bg-card text-card-foreground shadow-[6px_6px_0_0_var(--background)] transition duration-200 hover:-translate-y-1 hover:border-primary">
      <CardContent font="normal" className="flex flex-1 flex-col gap-4 pb-0 ">
        <Link to={setupPath} className="block" aria-label={`Open ${title}`}>
          <span className="relative block aspect-video overflow-hidden bg-muted">
            <img
              src={caseItem.cover_image || DEFAULT_CASE_IMAGE}
              alt={`${title} cover artwork`}
              loading="lazy"
              className="pixelated h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
            />
          </span>
        </Link>
        <div name="card-info" className="flex flex-1 flex-col justify-between gap-4" >

          <div className="space-y-2 text-sm">
            <div className="flex gap-2">
              <dt className="shrink-0 font-semibold text-muted-foreground">Title</dt>
              <dd className="min-w-0">{title}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 font-semibold text-muted-foreground">Victim</dt>
              <dd className="min-w-0">{caseItem.victim}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="shrink-0 font-semibold text-muted-foreground">Cause</dt>
              <dd className="min-w-0">{caseItem.cause}</dd>
            </div>
          </div>
          <Button
            type="button"
            asChild
            className="w-full justify-between border-primary bg-primary text-primary-foreground shadow-[3px_3px_0_0_var(--border)] hover:bg-primary/90"
          >
            <Link to={setupPath} aria-label={`Play case: ${title}`}>
              PLAY CASE <span aria-hidden="true">→</span>
            </Link>
          </Button>
        </div>

        {(caseItem.difficulty || caseItem.suspect_count != null || caseItem.playtime) && (
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            {caseItem.difficulty && (
              <Badge variant="secondary">{caseItem.difficulty}</Badge>
            )}
            {caseItem.suspect_count != null && (
              <span className="inline-flex items-center gap-1">
                <Users className="size-3.5" aria-hidden="true" />
                {caseItem.suspect_count} suspects
              </span>
            )}
            {caseItem.playtime && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" aria-hidden="true" />
                {caseItem.playtime}
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function CasesPage() {
  const cases = useCasesStore((state) => state.cases);
  const loading = useCasesStore((state) => state.loading);
  const error = useCasesStore((state) => state.error);
  const fetchCases = useCasesStore((state) => state.fetchCases);

  useEffect(() => {
    fetchCases();
  }, [fetchCases]);

  return (
    <main className="min-h-screen w-full bg-background text-foreground">
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
        <header className="mb-10">
          <p className="retro text-xs tracking-widest text-foreground">
            CASE ARCHIVE
          </p>
          <h1 className="retro mt-3 font-sans text-3xl font-bold leading-tight text-foreground sm:text-4xl">
            Choose a Case
          </h1>
        </header>

        {loading && (
          <div className="flex items-center gap-3 py-16 text-muted-foreground" role="status">
            <Spinner />
            <span>Loading cases...</span>
          </div>
        )}

        {!loading && error && (
          <Card className="border-2 border-destructive bg-card text-card-foreground" role="alert">
            <CardHeader>
              <CardTitle className="font-sans text-destructive">
                Cases failed to load
              </CardTitle>
              <CardDescription font="normal" className="text-muted-foreground">
                {error}
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Button
                type="button"
                onClick={fetchCases}
                className="border-primary bg-primary text-primary-foreground shadow-[3px_3px_0_0_var(--border)] hover:bg-primary/90"
              >
                TRY AGAIN
              </Button>
            </CardFooter>
          </Card>
        )}

        {!loading && !error && cases.length === 0 && (
          <Card className="border-2 border-dashed border-border bg-card text-card-foreground">
            <CardContent
              font="normal"
              className="flex flex-col items-center gap-3 px-6 py-16 text-center"
            >
              <FolderSearch className="size-10 text-muted-foreground" aria-hidden="true" />
              <p className="retro text-sm text-card-foreground">NO CASE FILES FOUND</p>
              <p className="retro max-w-sm text-sm leading-relaxed text-muted-foreground">
                No case files are available yet. New cases will appear here once
                they are added to the archive.
              </p>
            </CardContent>
          </Card>
        )}

        {!loading && !error && cases.length > 0 && (
          <section
            className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
            aria-label="Case files"
          >
            {cases.map((caseItem) => (
              <CaseFileCard key={caseItem.id} caseItem={caseItem} />
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
