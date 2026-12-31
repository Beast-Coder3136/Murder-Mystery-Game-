import { FolderOpen, NotebookPen, Users } from "lucide-react";

import { Card, CardContent } from "@/components/ui/8bit/card";
import SuspectList from "@/components/games/SuspectList";
import { Button } from "@/components/ui/8bit/button";

export default function GameSidebar({
  suspects,
  selectedSuspectKey,
  selectedSuspectKeys,
  onSelectSuspect,
  onOpenEvidence,
  onOpenNotebook,
  discardMode = false,
  hideEndRound = false,
  disableSuspectSelection = false,
  onEndRoundClick,
}) {
  return (
    <Card className="flex h-full flex-col bg-sidebar">
      <CardContent font="normal" className="flex min-h-0 flex-1 flex-col ">
        <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
          <div className="grid w-full grid-cols-3 gap-6" aria-label="Game panels">
            <Button
              type="button"
              aria-label="Suspects"
              size="icon"
              aria-current="true"
              className="flex min-h-13 w-full items-center justify-center border-border bg-primary text-primary-foreground "
            >
              <Users aria-hidden="true" />
            </Button>

            <Button
              type="button"
              onClick={onOpenEvidence}
              aria-label="Evidence"
              size="icon"
              className="flex min-h-13 w-full items-center justify-center border-border bg-card text-card-foreground hover:bg-foreground hover:text-background"
            >
              <FolderOpen aria-hidden="true" />
            </Button>

            <Button
              type="button"
              size="icon"
              onClick={onOpenNotebook}
              aria-label="Notebook"
              className=" flex min-h-13 w-full items-center justify-center border-border bg-card text-card-foreground hover:bg-foreground hover:text-background"
            >
              <NotebookPen aria-hidden="true" />
            </Button>
          </div>
          <div className="flex flex-col h-full justify-between py-4">
            <SuspectList
              suspects={suspects}
              selectedKey={selectedSuspectKey}
              selectedKeys={selectedSuspectKeys}
              onSelect={onSelectSuspect}
              disabled={disableSuspectSelection}
            />

            {!discardMode && !hideEndRound && (
              <Button
                type="button"
                onClick={onEndRoundClick}
                variant={"destructive"}
                className=" w-full cursor-pointer"
                aria-label="End round"
              >
                End Round
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
