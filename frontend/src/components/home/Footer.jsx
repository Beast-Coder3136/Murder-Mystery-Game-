import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="bg-background">
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-4 px-4 py-10 text-center sm:px-6">
        <p className="retro text-sm text-foreground">AI MURDER MYSTERY LAB</p>
        <p className="max-w-md text-sm text-muted-foreground">
          Every suspect has a secret. Interrogate them all — and name the killer.
        </p>

        <nav className="flex flex-wrap items-center justify-center gap-6" aria-label="Footer">
          <Link to="/" className="retro text-xs text-muted-foreground hover:text-accent">
            HOME
          </Link>
          <a href="#case-files" className="retro text-xs text-muted-foreground hover:text-accent">
            CASE FILES
          </a>
          <a href="#how-to-play" className="retro text-xs text-muted-foreground hover:text-accent">
            HOW TO PLAY
          </a>
        </nav>

        <p className="text-xs text-muted-foreground">
          © {new Date().getFullYear()} AI Murder Mystery Lab. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
