import { Button } from "../ui/8bit/button";

export default function SuspectList({
  suspects,
  selectedKey,
  selectedKeys,
  onSelect,
  disabled = false,
}) {
  if (!suspects?.length) {
    return <p className="text-sm text-muted-foreground">No suspects in this game.</p>;
  }

  return (
    <div className="flex flex-col gap-6" aria-label="Suspects">
      {suspects.map((suspect) => {
        const selected = selectedKeys
          ? selectedKeys.includes(suspect.key)
          : suspect.key === selectedKey;
        const discarded = suspect.status === "discarded";

        return (
            <Button
              type="button"
              onClick={() => onSelect(suspect.key)}
              disabled={discarded || disabled}
              className={
                "w-full py-4 text-sm font-normal hover:bg-accent cursor-pointer" +
                (selected
                  ? " bg-primary text-primary-foreground hover:bg-primary"
                  : " bg-secondary  text-secondary-foreground") 
              }
            >
              {suspect.name}
            </Button>
        );
      })}
    </div>
  );
}
