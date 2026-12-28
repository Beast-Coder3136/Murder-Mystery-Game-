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
                  ? "border-foreground bg-foreground text-background  cursor-pointer"
                  : "hover:bg-accent cursor-pointer bg-black"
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
