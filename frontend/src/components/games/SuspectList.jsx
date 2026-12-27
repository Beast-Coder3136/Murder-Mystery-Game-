import { Button } from "../ui/8bit/button";


export default function SuspectList({ suspects, selectedKey, onSelect }) {
  if (!suspects?.length) {
    return <p className="text-sm text-muted-foreground">No suspects in this game.</p>;
  }

  return (
    <div className="flex flex-col py-4 gap-7 "    
    aria-label="Suspects">
      {suspects.map((suspect) => {
        const selected = suspect.key === selectedKey;
        return (
          <div 
          key={suspect.key}>
            <Button
              type="button"
              onClick={() => onSelect(suspect.key)}
              aria-pressed={selected}
              aria-label={`Select ${suspect.name}`}
              className={
                "w-full border px-3 py-4 text-left  " +
                (selected
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-card-foreground hover:bg-accent")
              }
            >
              {suspect.name}
            </Button>
          </div>
        );
      })}
    </div>
  );
}
