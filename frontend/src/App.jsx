import React, { useEffect, useState } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";

import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";

import About from "./pages/About";
import History from "./pages/History";
import Home from "./pages/Home";
import Results from "./pages/Results";
import Settings from "./pages/Settings";
import Upload from "./pages/Upload";
import { applyTheme, loadSettings, saveSettings } from "./utils/settings";

function NotFound() {
  return (
    <div style={{ textAlign: "center", marginTop: "80px", padding: "24px" }}>
      <h1 style={{ fontSize: "56px", fontWeight: 700, color: "var(--accent)" }}>404</h1>
      <h2 style={{ color: "var(--text-primary)", marginBottom: "10px" }}>Page Not Found</h2>
      <p style={{ color: "var(--text-muted)", marginBottom: "24px" }}>
        The page you requested does not exist.
      </p>
      <Link
        to="/"
        style={{
          padding: "10px 22px",
          borderRadius: "8px",
          background: "var(--accent)",
          color: "#fff",
          fontWeight: 600,
          fontSize: "14px",
        }}
      >
        Back to Home
      </Link>
    </div>
  );
}

export default function App() {
  const [theme, setTheme] = useState(() => applyTheme(loadSettings().theme));

  useEffect(() => {
    const syncTheme = () => setTheme(applyTheme(loadSettings().theme));
    window.addEventListener("storage", syncTheme);
    window.addEventListener("hdrs-theme-change", syncTheme);
    return () => {
      window.removeEventListener("storage", syncTheme);
      window.removeEventListener("hdrs-theme-change", syncTheme);
    };
  }, []);

  const toggleTheme = () => {
    const curr = loadSettings();
    const nextTheme = curr.theme === "dark" ? "light" : "dark";
    saveSettings({ ...curr, theme: nextTheme });
    setTheme(nextTheme);
  };

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <div
        style={{
          display: "flex",
          minHeight: "100vh",
          background: "var(--bg-base)",
          color: "var(--text-primary)",
        }}
      >
        <Sidebar />

        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          <Navbar theme={theme} onToggleTheme={toggleTheme} />

          <main style={{ flex: 1, padding: "24px" }}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/upload" element={<Upload />} />
              <Route path="/results" element={<Results />} />
              <Route path="/history" element={<History />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/about" element={<About />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
        </div>
      </div>
    </BrowserRouter>
  );
}
