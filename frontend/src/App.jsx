import { BrowserRouter, Route, Routes } from "react-router-dom";

import CasesPage from "@/pages/CasesPage";
import GameSetupPage from "@/pages/GameSetupPage";
import GamePage from "@/pages/GamePage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/cases" element={<CasesPage />} />
        <Route path="/setup/:caseId" element={<GameSetupPage />} />
        <Route path="/play/:gameId" element={<GamePage />} />
      </Routes>
    </BrowserRouter>
  );
}
