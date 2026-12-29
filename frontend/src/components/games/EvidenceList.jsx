import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/8bit/card";

export default function EvidenceList({ evidence, selectedKey, onSelect }) {
  if (!evidence?.length) {
    return <p className="text-xs ">Your hand is empty.</p>;
  }

  return (
    <div className="flex flex-col gap-4 mt-5 pl-3 pr-6" aria-label="Evidence">
      {evidence.map((item) => {
        const selected = item.key === selectedKey;

        return (
            <Card
            key={item.key}
              onClick={() => onSelect(item.key)}
              aria-pressed={selected}
              aria-label={`Present ${item.key}: ${item.description}`}
              className={
                selected
                  ? "bg-accent text-accent-foreground  cursor-pointer "
                  : "bg-card cursor-pointer text-card-foreground "
              }
            >
              <CardHeader>
                <CardTitle className={selected ? "text-primary-foreground" : undefined}>
                  {item.key}
                  {item.is_key_clue ? " · Key clue" : ""}
                </CardTitle>
              </CardHeader>
              <CardContent
                font="normal"
                className={"text-xs"}
              >
                {item.description}
              </CardContent>
            </Card>

        );
      })}
    </div>
  );
}
