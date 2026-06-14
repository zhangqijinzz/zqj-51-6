import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "@/pages/Home";
import SharePreview from "@/pages/SharePreview";

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={
          window.location.search.includes('stall_share_') ? <SharePreview /> : <Home />
        } />
        <Route path="/share" element={<SharePreview />} />
        <Route path="/other" element={<div className="text-center text-xl">Other Page - Coming Soon</div>} />
      </Routes>
    </Router>
  );
}
