import { useEffect } from "react";
import { FolderSearch } from "lucide-react";

import CaseCard from "@/components/home/CaseCard";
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

export default function CaseArchive() {
  const cases = useCasesStore((state) => state.cases);
  const loading = useCasesStore((state) => state.loading);
  const error = useCasesStore((state) => state.error);
  const fetchCases = useCasesStore((state) => state.fetchCases);

  useEffect(() => {
    fetchCases();
  }, [fetchCases]);

  return (
    <section id="case-files" className="mx-auto w-full max-w-7xl scroll-mt-6 px-4 py-16 sm:px-6" aria-label="Available case files">
      <header className="mb-10 flex flex-col items-start   justify-between gap-4">
        <div>
          <p className="retro text-xs tracking-widest text-accent-foreground">CASE ARCHIVE</p>
          <h2 className="retro mt-3 text-2xl text-foreground ">AVAILABLE CASE FILES</h2>
        </div>
        <p className="text-sm text-muted-foreground">Choose a file to begin the investigation.</p>
      </header>

      {loading && (
        <div className="flex items-center gap-3 py-16 text-muted-foreground" role="status">
          <Spinner />
          <span>Loading cases...</span>
        </div>
      )}

      {!loading && error && (
        <Card className="border-2 border-destructive bg-card text-card-foreground">
          <CardHeader>
            <CardTitle className="text-accent">CASE FILES UNAVAILABLE</CardTitle>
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
          <CardContent font="normal" className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <FolderSearch className="size-10 text-muted-foreground" aria-hidden="true" />
            <p className="retro text-sm text-card-foreground">NO CASE FILES FOUND</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              The archive is empty for now. New case files will appear here once they are added.
            </p>
          </CardContent>
        </Card>
      )}

      {!loading && !error && cases.length > 0 && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {cases.map((caseItem) => (
            <CaseCard key={caseItem.id} caseItem={caseItem} />
          ))}
        </div>
      )}
    </section>
  );
}
