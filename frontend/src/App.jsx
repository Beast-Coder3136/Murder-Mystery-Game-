import { BrowserRouter, Route, Routes } from "react-router-dom";

import CasesPage from "@/pages/CasesPage";

// Minimal placeholder until the real GameSetupPage is built (next step).
// useParams will read :caseId once the setup page replaces this.
function SetupPlaceholder() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold text-foreground">Game setup</h1>
      <p className="mt-2 text-muted-foreground">
        This page comes next — difficulty picker + Start Game.
      </p>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/cases" element={<CasesPage />} />
        <Route path="/setup/:caseId" element={<SetupPlaceholder />} />
      </Routes>
    </BrowserRouter>
  );
}
