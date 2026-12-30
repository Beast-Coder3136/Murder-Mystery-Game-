import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/8bit/alert-dialog";
import { Button } from "@/components/ui/8bit/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/8bit/card";

// Placeholder avatar until every suspect has a DB avatar_image.
const DEFAULT_AVATAR = "/Default_Suspect_avatar.jpg";

export default function AccusationPanel({ suspect, onAccuse, accusing, accuseError }) {
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function handleConfirmAccuse() {
    if (!suspect) return;
    await onAccuse(suspect.id);
    // The dialog closes itself via AlertDialogAction; on failure the
    // panel stays (accuseError is shown below) for a retry.
  }

  return (
    <Card className="flex min-h-0 flex-1 flex-col">
      <CardHeader>
        <CardTitle>Find the Killer</CardTitle>
        <p className="mt-1 text-sm text-muted-foreground">
          Select the one suspect you accuse. There is no going back — name
          the wrong person and the case is lost.
        </p>
      </CardHeader>

      <CardContent font="normal" className="flex flex-1 flex-col items-center gap-4">
        {suspect ? (
          <Card className="w-44 border-2 border-destructive bg-card">
            <CardContent font="normal" className="flex flex-col items-center gap-2 p-3">
              <img
                src={suspect.avatar_image || DEFAULT_AVATAR}
                alt=""
                aria-hidden="true"
                className="pixelated aspect-square w-full object-cover"
              />
              <span className="text-center font-semibold">{suspect.name}</span>
              <span className="retro text-[10px] tracking-widest text-destructive">
                ACCUSED
              </span>
            </CardContent>
          </Card>
        ) : (
          <p className="text-sm text-muted-foreground">
            No suspect selected — pick one from the sidebar.
          </p>
        )}

        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <Button
            type="button"
            variant="destructive"
            disabled={!suspect || accusing}
            onClick={() => setConfirmOpen(true)}
            aria-label={suspect ? `Accuse ${suspect.name}` : "Accuse (select a suspect first)"}
          >
            {accusing ? "Accusing..." : "Accuse"}
          </Button>

          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription font="normal">
                {suspect
                  ? `You are accusing ${suspect.name}. This ends the game and cannot be undone.`
                  : "This ends the game and cannot be undone."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleConfirmAccuse}
                className="border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Accuse
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {accuseError && (
          <p className="text-sm font-semibold text-destructive" role="alert">
            {accuseError}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
