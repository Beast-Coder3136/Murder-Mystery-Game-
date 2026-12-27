import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/8bit/card";

export default function EvidenceList({ evidence, selectedKey, onSelect }) {
  if (!evidence?.length) {
    return <p className="text-sm text-muted-foreground">Your hand is empty.</p>;
  }

  return (
    <ul className="space-y-3" aria-label="Evidence">
      {evidence.map((item) => {
        const selected = item.key === selectedKey;

        return (
          <li key={item.key}>
            <button
              type="button"
              onClick={() => onSelect(item.key)}
              aria-pressed={selected}
              aria-label={`Present ${item.key}: ${item.description}`}
              className="block w-full text-left"
            >
              <Card
                className={
                  selected
                    ? "border-foreground bg-foreground text-background"
                    : "hover:bg-accent"
                }
              >
                <CardHeader>
                  <CardTitle className={selected ? "text-background" : undefined}>
                    {item.key}
                    {item.is_key_clue ? " · Key clue" : ""}
                  </CardTitle>
                </CardHeader>
                <CardContent
                  font="normal"
                  className={selected ? "text-background/80" : "text-muted-foreground"}
                >
                  {item.description}
                </CardContent>
              </Card>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
