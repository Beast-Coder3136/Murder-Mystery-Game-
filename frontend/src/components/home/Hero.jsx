import { Button } from "@/components/ui/8bit/button";

export default function Hero() {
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
        className="absolute inset-0 bg-gradient-to-r from-[#14101d] via-[#14101d]/80 to-transparent"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-16 sm:px-6">
        <div className="max-w-xl">
          <p className="retro text-xs tracking-widest text-[#e8917a]">
            AN INTERACTIVE AI MURDER MYSTERY
          </p>
          <h1 className="retro mt-4 text-3xl leading-snug text-[#f5ede1] sm:text-4xl lg:text-5xl">
            EVERY SUSPECT HAS A SECRET.
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-[#d8cfc0] sm:text-lg">
            Step into a world of deception. Interrogate suspects, uncover hidden
            clues, connect the evidence, and solve the murder.
          </p>

          <Button
            type="button"
            onClick={scrollToCases}
            className="mt-8 border-[#e8917a] bg-[#e8917a] px-6 py-3 text-[#14101d] shadow-[4px_4px_0_0_#3b3550] hover:bg-[#f2a48d]"
          >
            EXPLORE CASE FILES →
          </Button>
        </div>
      </div>
    </section>
  );
}
