import { Link } from "react-router-dom";
import { Clock, Users } from "lucide-react";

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

// Default cover for every case until per-case artwork exists in the DB.
const DEFAULT_CASE_IMAGE = "/Neon_Noir_Detective_Office.png";

// Temporary placeholder until cases get a real summary (DB has none yet).
const PLACEHOLDER_SUMMARY =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.";

function titleFromSlug(slug = "") {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function CaseCard({ caseItem }) {
  const caseNumber = String(caseItem.id).padStart(3, "0");
  const title = titleFromSlug(caseItem.slug);
  const setupPath = `/setup/${caseItem.id}`;

  return (
    <Card className="group flex h-full flex-col overflow-hidden rounded-md border-2 border-border bg-card text-card-foreground shadow-[6px_6px_0_0_var(--background)] transition duration-200 hover:-translate-y-1 hover:border-primary">
      {/* Cover: case image from the DB, default placeholder otherwise */}
      <Link to={setupPath} className="block" aria-label={`Open ${title}`}>
        <span className="relative block aspect-video overflow-hidden">
          <img
            src={caseItem.cover_image || DEFAULT_CASE_IMAGE}
            alt={title}
            loading="lazy"
            className="pixelated h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        </span>
      </Link>

      <CardHeader>

        <CardDescription font="normal" className="line-clamp-2 text-muted-foreground">
          {PLACEHOLDER_SUMMARY}
        </CardDescription>
      </CardHeader>

      {/* Optional backend fields: rendered only when present (none exist yet) */}
      {(caseItem.difficulty || caseItem.suspect_count != null || caseItem.playtime) && (
        <CardContent font="normal" className="pb-0">
          <p className="text-primary-foreground">{title}</p>
          <div className="flex flex-col items-center gap-2 text-xs text-muted-foreground">
            {caseItem.difficulty && (
              <Badge variant="secondary">{caseItem.difficulty}</Badge>
            )}
            {caseItem.suspect_count != null && (
              <span className="inline-flex items-center gap-1">
                <Users className="size-3.5" aria-hidden="true" />{" "}
                {caseItem.suspect_count} suspects
              </span>
            )}
            
            {caseItem.playtime && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" aria-hidden="true" /> {caseItem.playtime}
              </span>
            )}
          </div>
        </CardContent>
      )}

      <CardFooter className="mt-auto pt-5">
        <Button
          type="button"
          asChild
          className="w-full justify-between border-primary bg-primary text-primary-foreground shadow-[3px_3px_0_0_var(--border)] hover:bg-primary/90"
        >
          <Link to={setupPath} aria-label={`Start investigation: ${title}`}>
            START INVESTIGATION <span aria-hidden="true">→</span>
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
