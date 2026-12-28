import { FolderOpen, NotebookPen, Users } from "lucide-react";

import { Card, CardContent } from "@/components/ui/8bit/card";
import SuspectList from "@/components/games/SuspectList";
import { Button } from "../ui/8bit/button";

export default function GameSidebar({
  suspects,
  selectedSuspectKey,
  onSelectSuspect,
  onOpenEvidence,
  onOpenNotebook,
}) {
  return (
    <Card className="h-full">
      <CardContent font="normal" >
        <div className="flex w-full flex-col gap-4  ">
          <div className="grid w-full grid-cols-3 gap-6" aria-label="Game panels">
            <Button
              type="button"
              aria-label="Suspects"
              size="icon"
              aria-current="true"
              className="flex min-h-13 w-full  items-center justify-center
              border-border bg-card text-card-foreground  hover:bg-foreground hover:text-background"
            >
              <Users aria-hidden="true" />
            </Button>

            <Button
              type="button"
              onClick={onOpenEvidence}
              aria-label="Evidence"
              size="icon"
              className="flex min-h-13 w-full  items-center justify-center border-border bg-card text-card-foreground  hover:bg-foreground hover:text-background"
            >
              <FolderOpen aria-hidden="true" />
            </Button>

            <Button
              type="button"
              size="icon"
              onClick={onOpenNotebook}
              aria-label="Notebook"
              className="flex min-h-13 w-full  items-center justify-center border-border bg-card text-card-foreground  hover:bg-foreground hover:text-background"
            >
              <NotebookPen aria-hidden="true" />
            </Button>
          </div>

          <SuspectList
            suspects={suspects}
            selectedKey={selectedSuspectKey}
            onSelect={onSelectSuspect}
          />
        </div>
      </CardContent>
    </Card>
  );
}
