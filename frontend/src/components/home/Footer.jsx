import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="bg-[#14101d]">
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center gap-4 px-4 py-10 text-center sm:px-6">
        <p className="retro text-sm text-[#f5ede1]">AI MURDER MYSTERY LAB</p>
        <p className="max-w-md text-sm text-[#8a8296]">
          Every suspect has a secret. Interrogate them all — and name the killer.
        </p>

        <nav className="flex flex-wrap items-center justify-center gap-6" aria-label="Footer">
          <Link to="/" className="retro text-xs text-[#b8aec4] hover:text-[#e8917a]">
            HOME
          </Link>
          <a href="#case-files" className="retro text-xs text-[#b8aec4] hover:text-[#e8917a]">
            CASE FILES
          </a>
          <a href="#how-to-play" className="retro text-xs text-[#b8aec4] hover:text-[#e8917a]">
            HOW TO PLAY
          </a>
        </nav>

        <p className="text-xs text-[#8a8296]">
          © {new Date().getFullYear()} AI Murder Mystery Lab. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
