import { FolderOpen, MessageSquare, NotebookPen, Users } from "lucide-react";

export default function MobileTabBar({ activeTab, onTabChange, onOpenEvidence, onOpenNotebook }) {
  function handleClick(value) {
    if (value === "evidence") {
      onOpenEvidence?.();
      return;
    }
    if (value === "notebook") {
      onOpenNotebook?.();
      return;
    }
    onTabChange(value);
  }

  const tabs = [
    { value: "chat", label: "Chat", Icon: MessageSquare },
    { value: "suspects", label: "Suspects", Icon: Users },
    { value: "evidence", label: "Evidence", Icon: FolderOpen },
    { value: "notebook", label: "Notebook", Icon: NotebookPen },
  ];

  return (
    <nav
      aria-label="Game panels"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-border bg-background lg:hidden"
    >
      {tabs.map(({ value, label, Icon }) => {
        const active = value === activeTab;
        return (
          <button
            key={value}
            type="button"
            onClick={() => handleClick(value)}
            aria-pressed={value === "chat" || value === "suspects" ? active : undefined}
            aria-label={label}
            className={
              "flex min-h-12 items-center justify-center px-2 py-3 " +
              (active
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground")
            }
          >
            <Icon aria-hidden="true" />
          </button>
        );
      })}
    </nav>
  );
}
