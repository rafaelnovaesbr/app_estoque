import React from "react";
import { useAuth } from "./auth/AuthContext";

export default function Sidebar({ view, onNavigate }) {
  const { user } = useAuth();
  const role = user?.role || "viewer";
  const restricted = ["operator", "viewer"];

  const menu = [
    { id: "scanner",   label: "Scanner (Entrada/Saída)", icon: "🧾" },
    { id: "viewer",    label: "Visualizador",            icon: "📊" },
    { id: "materials", label: "Materiais",               icon: "📦", adminOnly: true },
    { id: "reports",   label: "Relatórios",              icon: "📑", adminOnly: true },
  ];

  return (
    <nav style={{ display: "grid", gap: 8 }}>
      {menu.map((item) => {
        if (item.adminOnly && restricted.includes(role)) return null;
        const active = view === item.id;
        return (
          <button
            key={item.id}
            className={`nav-item ${active ? "active" : ""}`}
            onClick={() => onNavigate(item.id)}
            style={{ width: "100%" }}
          >
            <span style={{ marginRight: 8 }}>{item.icon}</span>
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
