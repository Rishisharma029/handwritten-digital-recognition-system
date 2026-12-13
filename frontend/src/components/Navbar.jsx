import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, Moon, PenTool, Sun, Upload, X } from "lucide-react";
import { loadSettings, saveSettings } from "../utils/settings";

const navLinks = [
  { name: "Home", path: "/" },
  { name: "Upload", path: "/upload" },
  { name: "Results", path: "/results" },
  { name: "History", path: "/history" },
  { name: "Settings", path: "/settings" },
  { name: "About", path: "/about" },
];

export default function Navbar({ theme, onToggleTheme }) {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location]);

  const handleThemeSwitch = () => {
    if (onToggleTheme) {
      onToggleTheme();
      return;
    }
    const curr = loadSettings();
    saveSettings({ ...curr, theme: curr.theme === "light" ? "dark" : "light" });
  };

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 100,
        background: "var(--bg-header)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        borderBottom: `1px solid ${scrolled ? "var(--border)" : "transparent"}`,
        transition: "all 0.25s ease",
        boxShadow: scrolled ? "var(--shadow-md)" : "none",
      }}
    >
      <div
        style={{
          margin: "0 auto",
          padding: "0 24px",
          height: "64px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {/* Mobile Brand Logo (Sidebar handles desktop brand) */}
        <Link
          to="/"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <div
            style={{
              width: "32px",
              height: "32px",
              background: "linear-gradient(135deg, var(--accent), var(--teal))",
              borderRadius: "9px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              boxShadow: "0 0 16px var(--accent-glow)",
            }}
          >
            <PenTool size={16} />
          </div>
          <span className="gradient-text" style={{ fontWeight: 800, fontSize: "16px" }}>
            HandOCR
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hide-mobile" style={{ display: "flex", gap: "4px", alignItems: "center" }}>
          {navLinks.slice(0, 4).map((link) => {
            const active = location.pathname === link.path;
            return (
              <Link
                key={link.path}
                to={link.path}
                style={{
                  padding: "7px 14px",
                  borderRadius: "8px",
                  fontSize: "14px",
                  fontWeight: active ? 600 : 500,
                  color: active ? "var(--text-primary)" : "var(--text-secondary)",
                  background: active ? "rgba(99,102,241,0.16)" : "transparent",
                  border: active
                    ? "1px solid rgba(99,102,241,0.3)"
                    : "1px solid transparent",
                  transition: "all 0.2s",
                }}
              >
                {link.name}
              </Link>
            );
          })}

          <Link
            to="/about"
            style={{
              padding: "7px 14px",
              borderRadius: "8px",
              fontSize: "14px",
              fontWeight: location.pathname === "/about" ? 600 : 500,
              color:
                location.pathname === "/about"
                  ? "var(--text-primary)"
                  : "var(--text-secondary)",
              background:
                location.pathname === "/about" ? "rgba(99,102,241,0.16)" : "transparent",
              transition: "all 0.2s",
            }}
          >
            About
          </Link>

          <button
            onClick={handleThemeSwitch}
            aria-label="Toggle theme"
            title={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
            style={{
              marginLeft: "6px",
              width: "36px",
              height: "36px",
              borderRadius: "9px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              background: "var(--bg-glass)",
              border: "1px solid var(--border)",
              color: "var(--text-secondary)",
              transition: "all 0.2s",
            }}
          >
            {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
          </button>

          <Link
            to="/upload"
            style={{
              marginLeft: "8px",
              padding: "8px 16px",
              background: "linear-gradient(135deg, var(--accent), #4f46e5)",
              color: "#fff",
              borderRadius: "9px",
              fontWeight: 600,
              fontSize: "14px",
              boxShadow: "0 4px 14px var(--accent-glow)",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Upload size={15} />
            Scan Note
          </Link>
        </nav>

        {/* Mobile actions */}
        <div className="show-mobile-only" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button
            onClick={handleThemeSwitch}
            aria-label="Toggle theme"
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "8px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              background: "var(--bg-glass)",
              border: "1px solid var(--border)",
              color: "var(--text-secondary)",
            }}
          >
            {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
          </button>

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle navigation menu"
            style={{
              background: "var(--bg-glass)",
              border: "1px solid var(--border)",
              color: "var(--text-secondary)",
              padding: "8px 10px",
              borderRadius: "8px",
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          style={{
            padding: "12px 20px 20px",
            borderTop: "1px solid var(--border)",
            display: "flex",
            flexDirection: "column",
            gap: "4px",
            animation: "slideDown 0.2s ease both",
            background: "var(--bg-surface)",
          }}
        >
          {navLinks.map((link) => {
            const active = location.pathname === link.path;
            return (
              <Link
                key={link.path}
                to={link.path}
                style={{
                  padding: "11px 16px",
                  borderRadius: "10px",
                  color: active ? "var(--text-primary)" : "var(--text-secondary)",
                  background: active ? "rgba(99,102,241,0.16)" : "transparent",
                  fontWeight: active ? 600 : 500,
                  fontSize: "15px",
                }}
              >
                {link.name}
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
}
