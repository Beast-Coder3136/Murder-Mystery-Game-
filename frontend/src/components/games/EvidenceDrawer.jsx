import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/8bit/drawer";
import EvidenceList from "@/components/games/EvidenceList";
import { ScrollArea } from "@/components/ui/8bit/scroll-area";

export default function EvidenceDrawer({
  open,
  onOpenChange,
  evidence,
  selectedKey,
  onSelect,
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent side="left" className="min-w-md" >
        <DrawerHeader>
          <DrawerTitle>Evidence</DrawerTitle>
          <DrawerDescription font="normal" className="text-xs text-foreground"  >
            Select a card to present it to the selected suspect.
          </DrawerDescription>
        </DrawerHeader>

        <div className="min-h-0 flex-1 px-4 pb-4">
          <ScrollArea className="h-full">
            <EvidenceList evidence={evidence} selectedKey={selectedKey} onSelect={onSelect} />
          </ScrollArea>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
