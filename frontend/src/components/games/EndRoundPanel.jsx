import { Button } from "@/components/ui/8bit/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/8bit/card";
import { Avatar, AvatarImage } from "../ui/8bit/avatar";

// Placeholder avatar until the DB gets per-suspect portraits.
const DEFAULT_AVATAR = "/Default_Suspect_avatar.jpg";

export default function EndRoundPanel({
  selectedSuspects,
  onCancel,
  onConfirm,
  confirming,
  isRound3 = false,
}) {
  return (
    <Card className="flex min-h-0 flex-1 flex-col">
      <CardHeader>
        <CardTitle>End of Round</CardTitle>
        <p className="mt-1 text-sm text-muted-foreground">
          {isRound3
            ? "This is the final round. No suspects can be discarded now — confirm to move to the accusation, or cancel to keep questioning."
            : "Select up to 2 suspects to discard, then confirm — or cancel to keep questioning. Unused questions are lost when the round ends."}
        </p>
      </CardHeader>

      <CardContent font="normal" className="flex flex-1 flex-col gap-4">
        {isRound3 ? (
          <p className="text-sm text-muted-foreground">
            Discarding is unavailable in the final round.
          </p>
        ) : selectedSuspects.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No suspects selected for discard yet.
          </p>
        ) : (
          <div className="flex flex-wrap gap-6  justify-center " aria-label="Selected suspects">
            {selectedSuspects.map((suspect) => (
              <div key={suspect.key} className="w-36">
                <Card className="bg-card">
                  <CardContent font="normal" className="flex flex-col items-center gap-3 pb-0 ">
                    {/* <Avatar className="size-25  " variant="pixel"  >
                      <AvatarImage
                        src={DEFAULT_AVATAR}
                        className="pixelated aspect-square w-full object-cover"
                      
                      />
                    </Avatar> */}
                    <img
                      src={suspect.avatar_image || DEFAULT_AVATAR}
                      className="pixelated aspect-square w-full object-cover"
                    />
                    <span className="retro text-center text-sm font-semibold">
                      {suspect.name}
                    </span>
                    <span className="retro text-[10px] tracking-widest text-destructive">
                      DISCARDED
                    </span>
                  </CardContent>
                </Card>
              </div>
            ))}
          </div>
        )}

        <div className="mt-auto flex flex-wrap gap-8 justify-center ">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={confirming}
            aria-label="Cancel end round"
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={confirming}
            aria-label="Confirm end round"
            className="cursor-pointer"
          >
            {confirming ? "Ending..." : "End Round"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
