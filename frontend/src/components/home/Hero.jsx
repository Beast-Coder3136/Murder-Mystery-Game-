import { Button } from "@/components/ui/8bit/button";
import { useNavigate } from "react-router-dom";

export default function Hero() {
  const navigate = useNavigate() 
  function scrollToCases() {
    document.getElementById("case-files")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <section
      className="relative flex min-h-[450px] items-center overflow-hidden lg:min-h-[550px]"
      aria-label="Introduction"
    >
      <img
        src="/Neon_Noir_Detective_Office.png"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover object-[70%_center]"
      />
      <div
        className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-transparent"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-16 sm:px-6">
        <div className="max-w-xl">
          <p className="retro text-xl tracking-widest text-foreground ">
            AN INTERACTIVE AI MURDER MYSTERY
          </p>
          <h1 className="retro mt-4 text-2xl leading-snug  sm:text-3xl ">
            EVERY SUSPECT HAS A SECRET.
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
            Step into a world of deception. Interrogate suspects, uncover hidden
            clues, connect the evidence, and solve the murder.
          </p>

          <Button
            type="button"
            onClick={()=> navigate("/cases")}
            className="mt-8 border-primary bg-primary px-6 py-3 text-primary-foreground shadow-[4px_4px_0_0_var(--border)] hover:bg-primary/90"
          >
            EXPLORE CASE FILES →
          </Button>
        </div>
      </div>
    </section>
  );
}
