import CaseArchive from "@/components/home/CaseArchive";
import Footer from "@/components/home/Footer";
import Hero from "@/components/home/Hero";
import HowToPlay from "@/components/home/HowToPlay";
import { Card } from "@/components/ui/8bit/card";
import "@/components/ui/8bit/styles/retro.css";

// Homepage: hero -> case archive -> how to play -> footer.
// Colors come from the theme tokens in index.css (bg-background,
// text-foreground, ...) — no hardcoded hex on this page anymore.
export default function HomePage() {
  return (
    <Card className="min-h-screen w-full bg-background text-foreground">
      <Hero />
      <CaseArchive />
      <HowToPlay />
      <Footer />
    </Card>
  );
}
