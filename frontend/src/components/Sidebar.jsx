import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  History,
  Home,
  Info,
  PenTool,
  Settings,
  Upload,
} from "lucide-react";

const navItems = [
  { name: "Home", path: "/", Icon: Home },
  { name: "Upload", path: "/upload", Icon: Upload },
  { name: "Results", path: "/results", Icon: FileText },
  { name: "History", path: "/history", Icon: History },
  { name: "Settings", path: "/settings", Icon: Settings },
  { name: "About", path: "/about", Icon: Info },
];

export default function Sidebar() {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [hovered, setHovered] = useState(null);

  return (
    <aside
      className="hide-mobile"
      style={{
        width: collapsed ? "74px" : "232px",
        background: "var(--bg-sidebar)",
        borderRight: "1px solid var(--border)",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        transition: "width 0.3s cubic-bezier(0.4,0,0.2,1)",
        position: "sticky",
        top: 0,
        height: "100vh",
        zIndex: 10,
        flexShrink: 0,
      }}
    >
      {/* Brand header */}
      <div
        style={{
          padding: collapsed ? "20px 0" : "20px 18px",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          justifyContent: collapsed ? "center" : "space-between",
          gap: "10px",
          minHeight: "65px",
        }}
      >
        {!collapsed && (
          <Link to="/" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "34px",
                height: "34px",
                background: "linear-gradient(135deg, var(--accent), var(--teal))",
                borderRadius: "10px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#fff",
                flexShrink: 0,
                boxShadow: "0 0 20px var(--accent-glow)",
              }}
            >
              <PenTool size={17} />
            </div>
            <div>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: "14px",
                  color: "var(--text-primary)",
                  letterSpacing: "-0.3px",
                }}
              >
                HandOCR
              </div>
              <div style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 500 }}>
                AI Recognition v2
              </div>
            </div>
          </Link>
        )}

        <button
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          style={{
            background: "var(--bg-glass)",
            border: "1px solid var(--border)",
            borderRadius: "8px",
            width: "28px",
            height: "28px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--text-secondary)",
            transition: "all 0.2s",
            flexShrink: 0,
          }}
        >
          {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>
      </div>

      {/* Navigation items */}
      <nav
        style={{
          flex: 1,
          padding: "14px 10px",
          display: "flex",
          flexDirection: "column",
          gap: "4px",
        }}
      >
        {navItems.map(({ name, path, Icon }) => {
          const active = location.pathname === path;
          const isHovered = hovered === path;
          return (
            <div key={path} className="tooltip-wrap">
              <Link
                to={path}
                onMouseEnter={() => setHovered(path)}
                onMouseLeave={() => setHovered(null)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  padding: collapsed ? "11px 0" : "11px 14px",
                  justifyContent: collapsed ? "center" : "flex-start",
                  borderRadius: "10px",
                  color: active
                    ? "var(--text-primary)"
                    : isHovered
                    ? "var(--text-primary)"
                    : "var(--text-secondary)",
                  background: active
                    ? "linear-gradient(135deg, rgba(99,102,241,0.22), rgba(20,184,166,0.12))"
                    : isHovered
                    ? "var(--bg-glass-hover)"
                    : "transparent",
                  border: active
                    ? "1px solid rgba(99,102,241,0.3)"
                    : "1px solid transparent",
                  transition: "all 0.2s",
                  position: "relative",
                }}
              >
                {active && (
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      top: "24%",
                      bottom: "24%",
                      width: "3px",
                      borderRadius: "0 3px 3px 0",
                      background: "linear-gradient(180deg, var(--accent), var(--teal))",
                    }}
                  />
                )}
                <Icon size={18} style={{ flexShrink: 0 }} />
                {!collapsed && (
                  <span style={{ fontWeight: active ? 600 : 500, fontSize: "14px" }}>
                    {name}
                  </span>
                )}
              </Link>
              {collapsed && (
                <span
                  className="tooltip"
                  style={{
                    left: "calc(100% + 12px)",
                    bottom: "auto",
                    top: "50%",
                    transform: "translateY(-50%) scale(0.9)",
                  }}
                >
                  {name}
                </span>
              )}
            </div>
          );
        })}
      </nav>

      {!collapsed && (
        <div
          style={{
            padding: "16px 20px",
            borderTop: "1px solid var(--border)",
            fontSize: "11px",
            color: "var(--text-muted)",
          }}
        >
          © 2026 Rishi Sharma · MIT
        </div>
      )}
    </aside>
  );
}
