import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, Moon, Sun, X } from "lucide-react";

const navItems = [
  { name: "Home", path: "/" },
  { name: "Upload", path: "/upload" },
  { name: "Results", path: "/results" },
  { name: "History", path: "/history" },
  { name: "Settings", path: "/settings" },
  { name: "About", path: "/about" },
];

export default function Navbar({ theme, onToggleTheme }) {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location]);

  return (
    <>
      <nav
        style={{
          background: "var(--bg-chrome)",
          color: "var(--text-on-chrome)",
          padding: "14px 28px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          position: "sticky",
          top: 0,
          zIndex: 1000,
          boxShadow: "0 2px 10px rgba(0,0,0,0.18)",
        }}
      >
        <Link
          to="/"
          style={{
            color: "#ffffff",
            fontSize: "20px",
            fontWeight: 700,
            letterSpacing: "-0.2px",
          }}
        >
          Handwritten OCR
        </Link>

        <div className="hide-mobile" style={{ display: "flex", gap: "22px", alignItems: "center" }}>
          {navItems.slice(0, 4).map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                style={{
                  color: active ? "var(--chrome-active)" : "#ffffff",
                  fontWeight: active ? 600 : 500,
                  fontSize: "15px",
                }}
              >
                {item.name}
              </Link>
            );
          })}

          <Link
            to="/about"
            style={{
              color: location.pathname === "/about" ? "var(--chrome-active)" : "#ffffff",
              fontWeight: location.pathname === "/about" ? 600 : 500,
              fontSize: "15px",
            }}
          >
            About
          </Link>

          <button
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            style={{
              background: "var(--bg-chrome-alt)",
              border: "none",
              color: "#ffffff",
              borderRadius: "6px",
              padding: "6px 10px",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              fontSize: "13px",
            }}
          >
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>

        <div className="show-mobile-only" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            style={{
              background: "var(--bg-chrome-alt)",
              border: "none",
              color: "#ffffff",
              borderRadius: "6px",
              padding: "7px 9px",
              display: "inline-flex",
            }}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation menu"
            style={{
              background: "none",
              border: "none",
              color: "#ffffff",
              display: "inline-flex",
              padding: "4px",
            }}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div
          style={{
            background: "var(--bg-chrome-alt)",
            display: "flex",
            flexDirection: "column",
            padding: "10px 16px",
          }}
        >
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              style={{
                color: location.pathname === item.path ? "var(--chrome-active)" : "#ffffff",
                padding: "10px 8px",
                fontWeight: 500,
              }}
            >
              {item.name}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
