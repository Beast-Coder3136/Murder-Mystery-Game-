ROLE
You are a senior frontend engineer and UI designer. Build the complete frontend for "AI Murder Mystery Lab",
a card-based detective game where every suspect is an AI agent. The backend (FastAPI) is already built.
I am a student building this as a resume project, so the result must look impressive and the code
must be clean 
Always ask my permission befor doing anythin such as writing code , creating file , installing any packages etc . 

THE GAME IN BRIEF (so the UI makes sense)
- The detective investigates a murder. There are 3 rounds. Each round has a limited number of questions.
- Suspects are CARDS. The detective questions a suspect by interacting with that suspect's card.
  On desktop, hovering a card should invite the player to question the suspect; on touch devices,
  tapping does the same (hover must never be required).
- Evidence is also CARDS. The detective holds a hand of evidence cards and can confront a suspect with one
  (drag it onto the suspect card, with a tap-to-select fallback for mobile). This unlocks hidden facts.
- Answering a question can earn new evidence cards. Show them arriving with a clear "new card" moment.
- After each round the detective ends the round, may discard up to 2 suspects (rounds 1-2 only; discarded
  suspects stop being questionable but can still be accused), then moves to the next round.
- After round 3 the detective accuses ONE suspect. Right killer = win, wrong = lose. There is no score.
- After the game ends there is a Truth Replay (real timeline, motive, key clues).
- Also needed: a notebook of what each suspect has claimed, per-card private notes 
- Screens needed (I decide the layout and navigation): new game with difficulty, briefing, the
  investigation itself, accusation, result, and replay.

THEME: "RETRO NOIR" (early-90s PC detective game)
Think old Sierra/LucasArts mystery games and dark pixel games like Papers, Please. NOT 80s neon
arcade, NOT bright cheerful 8-bit. Must feel dark, mysterious and polished.
- Muted palette only (6-8 colors). No neon, no glows.
- Thick pixel borders with stepped corners. Suspect portraits rendered pixelated (image-rendering: pixelated).
- Fonts: Press Start 2P for headings, buttons and labels ONLY. A typewriter font (Special Elite) for chat
  and body text, because long pixel text is tiring. Install both via @fontsource.
- Motion: stepped animation (CSS steps(), or motion's discrete easing) for card hover, flip and stamps, not smooth
  easing. Respect prefers-reduced-motion by disabling non-essential animation.
- Atmosphere: very faint scanlines and a vignette, applied as a global overlay that never blocks clicks.
- Details: a red "DISCARDED" stamp on discarded cards, card flip to reveal notes, a "new evidence" reveal.

LIGHT AND DARK MODE (required, build it in from the start)
- Dark is the primary design. Light is the same theme as an "aged paper case file". Both must look
  intentional, not like an inverted afterthought.
- Follow shadcn's dark-mode convention (class on <html>). Define ALL colors as CSS variables/tokens mapped
  onto shadcn's tokens. NEVER hardcode a color inside a component.
- Theme toggle in the UI. First visit follows prefers-color-scheme; then remember the user's choice in
  localStorage. Add a tiny inline script in index.html so the wrong theme never flashes on load.
- Starting palette (refine it, but keep the mood):
    dark : bg #0e0d0c, card #1c1814, text #e8dcc4, muted #8a7f6b, accent(blood red) #b3261e, clue(amber) #c9a227
    light: bg #e8dcc4, card #f3ead6, text #1c1814, muted #6b604e, accent #9c1f18, clue #8a6d0f
  Red is only for danger actions (discard, accuse). Amber is only for evidence/clue highlights.
- Text must meet WCAG AA contrast in both modes. Verify it.

TECH STACK
React + Vite (JavaScript/JSX), Tailwind CSS, shadcn/ui, 8bitcn (retro components), motion (animation),
@dnd-kit/core (drag evidence onto suspects), react-router-dom.
- Use 8bitcn components wherever one exists (cards, dialogue box, buttons, tabs, drawer, inputs,
  win/lose screens, loading) and restyle them with the theme tokens. Build custom components only where
  8bitcn has none (card flip, drag-to-confront, stamps, suspicion meter).
- 8bitcn is built for Next.js. When copying a component, check it for Next-only imports
  (for example next/image) and replace them with plain React equivalents.
- Do not add other libraries without asking me first.

BACKEND CONTRACT (FastAPI at VITE_API_URL, default http://localhost:8000, all routes under /api) If anything is unclear, ask me. Do not guess shapes.
- Use keys ("neil", "E4"), never numeric IDs.
- Errors: 404 unknown game/suspect, 409 rule violation (no questions left, game finished, too many discards),
  422 invalid card or suspect, 503 model unavailable (the question was NOT spent: let the player retry).
  Show friendly in-theme messages for each.
- The ask reply arrives whole (no streaming, because the backend checks it before sending). Show an
  in-theme "thinking" state while waiting (it can take several seconds), then a client-side typing
  effect that the player can skip.
- The frontend never re-implements game rules. Trust the API's state (questions_left, hand,
  discarded). Disable controls based on that state, not on your own counting.
- The frontend can only show what the API returns. Never try to display hidden case data.
- Suspect portraits are in public/portraits/<suspect_key>.png. If a file is missing, show a generated
  pixel-style placeholder (initials on a colored block).

REQUIREMENTS FOR EVERYTHING YOU BUILD
- Fully responsive (test at 360px wide up to desktop). Touch-friendly targets.
- Keyboard accessible: visible focus states, logical tab order, aria labels, and a keyboard alternative
  to drag-and-drop.
- Loading, empty and error states for every API call.
- Folder structure: src/api/client.js, src/pages/, src/components/, src/hooks/, src/context/ (GameContext),
  src/styles/ (theme tokens).
- Small components, no giant files. Never put secrets in code.

