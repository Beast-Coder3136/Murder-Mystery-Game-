import CaseArchive from "@/components/home/CaseArchive";
import Footer from "@/components/home/Footer";
import Hero from "@/components/home/Hero";
import HowToPlay from "@/components/home/HowToPlay";
import { Card } from "@/components/ui/8bit/card";
import "@/components/ui/8bit/styles/retro.css";

// Homepage: hero -> case archive -> how to play -> footer.
// Hardcoded dark-navy palette (#14101d page) is scoped to this page only;
// the rest of the app keeps using the theme tokens in index.css.
// The 8bit Card below is the page frame (pixel border over the navy bg).
export default function HomePage() {
  return (
    <Card className="min-h-screen w-full border-[#3b3550] bg-[#14101d] text-[#f5ede1]">
      <Hero />
      <CaseArchive />
      <HowToPlay />
      <Footer />
    </Card>
  );
}
