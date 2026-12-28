import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/8bit/drawer";
import NotebookPanel from "@/components/games/NotebookPanel";
import { ScrollArea } from "@/components/ui/8bit/scroll-area";

export default function NotebookDrawer({
  open,
  onOpenChange,
  gameId,
  suspects,
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}  >
      <DrawerContent side="right" className="min-w-md" >
        <DrawerHeader>
          <DrawerTitle>Notebook</DrawerTitle>
          <DrawerDescription font="normal">
            Claims each suspect has made, in the order they made them.
          </DrawerDescription>
        </DrawerHeader>

        <div className="min-h-0 flex-1 px-4 pb-4">
          <ScrollArea className="h-full">
            <NotebookPanel gameId={gameId} suspects={suspects} />
          </ScrollArea>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
