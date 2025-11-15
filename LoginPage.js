import React, { useMemo, useState } from "react";
import { useAuth } from "./auth/AuthContext";
import { resolveRoleForName } from "./auth/permissions";

export default function LoginPage() {
  const { login } = useAuth();

  const [name, setName] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("auth:user"))?.name || "";
    } catch {
      return "";
    }
  });

  const detectedRole = useMemo(
    () => resolveRoleForName(name),
    [name]
  );

  const onSubmit = (e) => {
    e.preventDefault();
    login(name, detectedRole);
  };

  return (
    <div
      className="section"
      style={{ maxWidth: 520, margin: "48px auto", padding: 24 }}
    >
      <h2 style={{ marginTop: 0 }}>Entrar</h2>
      <form
        onSubmit={onSubmit}
        style={{ display: "grid", gap: 12 }}
      >
        <input
          className="input"
          placeholder="Digite seu nome (ex.: Rafael)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />

        <div
          className="pill"
          style={{
            border: "1px solid var(--border)",
            borderRadius: 999,
            padding: "6px 10px",
          }}
        >
          Perfil detectado:
          <strong style={{ marginLeft: 6 }}>
            {detectedRole}
          </strong>
        </div>

        <button className="btn btn-dark" type="submit">
          Entrar
        </button>
      </form>
    </div>
  );
}
