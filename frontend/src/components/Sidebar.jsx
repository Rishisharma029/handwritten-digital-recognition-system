import React from "react";
import { Link, useLocation } from "react-router-dom";

const menuItems = [
  { name: "Home", path: "/" },
  { name: "Upload", path: "/upload" },
  { name: "Results", path: "/results" },
  { name: "History", path: "/history" },
  { name: "Settings", path: "/settings" },
  { name: "About", path: "/about" },
];

export default function Sidebar() {
  const location = useLocation();

  return (
    <aside
      className="hide-mobile"
      style={{
        width: "220px",
        background: "var(--bg-chrome)",
        color: "var(--text-on-chrome)",
        minHeight: "100vh",
        padding: "20px",
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <h2
        style={{
          textAlign: "center",
          marginBottom: "28px",
          fontSize: "20px",
          fontWeight: 700,
        }}
      >
        OCR System
      </h2>

      <nav
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "8px",
          flex: 1,
        }}
      >
        {menuItems.map((item) => {
          const active = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              style={{
                color: active ? "var(--chrome-active)" : "#ffffff",
                padding: "10px 12px",
                borderRadius: "8px",
                fontWeight: active ? 600 : 500,
                fontSize: "15px",
                background: active ? "var(--bg-chrome-alt)" : "transparent",
              }}
            >
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div style={{ fontSize: "12px", color: "#9ca3af", paddingTop: "16px", borderTop: "1px solid #374151" }}>
        HDRS v2.0 · MIT
      </div>
    </aside>
  );
}
