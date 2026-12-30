import { Eye, MessagesSquare, Search } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/8bit/card";

const STEPS = [
  {
    number: "01",
    title: "INVESTIGATE",
    description: "Explore the crime scene and examine the available evidence.",
    Icon: Search,
  },
  {
    number: "02",
    title: "INTERROGATE",
    description: "Question AI-powered suspects and uncover contradictions.",
    Icon: MessagesSquare,
  },
  {
    number: "03",
    title: "SOLVE THE MYSTERY",
    description: "Connect the clues and identify the murderer.",
    Icon: Eye,
  },
];

export default function HowToPlay() {
  return (
    <section id="how-to-play" className="bg-muted" aria-label="How to play">
      <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6">
        <Card className="border-2 border-border bg-card text-card-foreground">
          <CardHeader>
            <p className="retro text-xs tracking-widest text-accent">HOW TO PLAY</p>
            <CardTitle className="text-2xl text-card-foreground">THREE STEPS TO THE TRUTH</CardTitle>
          </CardHeader>

          <CardContent font="normal">
            <ol className="grid gap-8 sm:grid-cols-3">
              {STEPS.map(({ number, title, description, Icon }) => (
                <li key={number} className="flex gap-4">
                  <span className="flex size-11 shrink-0 items-center justify-center border-2 border-accent bg-card text-accent">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="retro text-xs tracking-widest text-muted-foreground">{number}</p>
                    <h3 className="retro mt-1 text-sm text-card-foreground">{title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
