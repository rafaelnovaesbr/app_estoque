import React, { useEffect, useMemo, useState } from "react";

/** Storage isolado para Materiais */
const LS_KEY = "materials:items";
const lsLoad = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const lsSave = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const toNum = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const rowKey = (m) => `${m.name}|${m.category || ""}|${m.code || ""}`;

/** util simples p/ download */
const download = (filename, content, type) => {
  const blob = new Blob([content], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
};
const csv = (rows) => rows.map(r => r.map(c => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");

export default function MaterialsPage({ hasPerm = () => true }) {
  const [items, setItems] = useState(() => lsLoad(LS_KEY, []));
  useEffect(() => lsSave(LS_KEY, items), [items]);

  // filtros/UI
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Todas");
  const [sortBy, setSortBy] = useState("name"); // name | qty | min

  const cats = useMemo(() => {
    const s = new Set(items.map(i => i.category || "(sem categoria)"));
    return ["Todas", ...Array.from(s).sort((a, b) => a.localeCompare(b))];
  }, [items]);

  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const list = items.filter(i => {
      const okCat = cat === "Todas" ? true : (i.category || "(sem categoria)") === cat;
      const okQ =
        !ql ||
        (i.name || "").toLowerCase().includes(ql) ||
        (i.category || "").toLowerCase().includes(ql) ||
        (i.code || "").toLowerCase().includes(ql);
      return okCat && okQ;
    });
    const sorters = {
      name: (a, b) => String(a.name || "").localeCompare(String(b.name || "")),
      qty: (a, b) => (toNum(b.quantity) - toNum(a.quantity)),
      min: (a, b) => (toNum(b.min) - toNum(a.min)),
    };
    return list.sort(sorters[sortBy] || sorters.name);
  }, [items, q, cat, sortBy]);

  // formulário de inclusão/edição rápida
  const [form, setForm] = useState({ name: "", category: "", code: "", unit: "un", quantity: 1, min: 0 });

  function addOrUpdateMaterial(e) {
    e?.preventDefault?.();
    if (!hasPerm("items:create")) return;
    const name = (form.name || "").trim();
    if (!name) return;

    setItems(prev => {
      const idx = prev.findIndex(m =>
        m.name === name &&
        (m.category || "") === (form.category || "") &&
        (m.code || "") === (form.code || "")
      );
      if (idx >= 0) {
        const clone = [...prev];
        clone[idx] = {
          ...clone[idx],
          unit: form.unit || clone[idx].unit || "un",
          min: Math.max(0, toNum(form.min)),
          quantity: Math.max(0, toNum(clone[idx].quantity) + Math.max(0, toNum(form.quantity))),
        };
        return clone;
      }
      return [
        ...prev,
        {
          name,
          category: (form.category || "").trim(),
          code: (form.code || "").trim(),
          unit: form.unit || "un",
          quantity: Math.max(0, toNum(form.quantity)),
          min: Math.max(0, toNum(form.min)),
        }
      ];
    });
    setForm({ name: "", category: "", code: "", unit: "un", quantity: 1, min: 0 });
  }

  function removeMaterial(m) {
    if (!hasPerm("items:delete")) return;
    if (!window.confirm(`Excluir o material "${m.name}"?`)) return;
    setItems(prev => prev.filter(x => rowKey(x) !== rowKey(m)));
  }

  function setQty(m, delta) {
    if (!hasPerm("items:update")) return;
    setItems(prev => prev.map(x => (rowKey(x) === rowKey(m)
      ? { ...x, quantity: Math.max(0, toNum(x.quantity) + delta) }
      : x
    )));
  }

  // KPIs
  const k_total = useMemo(() => items.length, [items]);
  const k_cats  = useMemo(() => new Set(items.map(i => i.category || "(sem categoria)")).size, [items]);
  const k_qtd   = useMemo(() => items.reduce((a, b) => a + toNum(b.quantity), 0), [items]);

  // export
  const exportCSV = () => {
    const rows = [["Nome", "Categoria", "Código", "Unidade", "Quantidade", "Mínimo"]];
    filtered.forEach(m => rows.push([m.name, m.category || "", m.code || "", m.unit || "un", toNum(m.quantity), toNum(m.min)]));
    download(`materiais-${new Date().toISOString().slice(0,10)}.csv`, csv(rows), "text/csv;charset=utf-8;");
  };

  return (
    <div className="section" style={{ padding: 14 }}>
      {/* Header + KPIs */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 12, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0 }}>Materiais</h2>
        <div style={{ display: "flex", gap: 8 }}>
          <div className="pill"><span className="muted">Registros</span>&nbsp;<strong>{k_total}</strong></div>
          <div className="pill"><span className="muted">Categorias</span>&nbsp;<strong>{k_cats}</strong></div>
          <div className="pill"><span className="muted">Quantidade total</span>&nbsp;<strong>{k_qtd}</strong></div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="toolbar" style={{ marginTop: 10 }}>
        <input
          className="input"
          placeholder="Buscar por nome / categoria / código"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
        <select className="input" value={cat} onChange={e => setCat(e.target.value)}>
          {cats.map(c => <option key={c}>{c}</option>)}
        </select>
        <select className="input" value={sortBy} onChange={e => setSortBy(e.target.value)}>
          <option value="name">Ordenar: Nome</option>
          <option value="qty">Ordenar: Quantidade</option>
          <option value="min">Ordenar: Mínimo</option>
        </select>
        <button className="btn btn-light" onClick={() => { setQ(""); setCat("Todas"); setSortBy("name"); }}>Limpar</button>
        <div style={{ flex: 1 }} />
        <button className="btn btn-success" onClick={exportCSV}>Exportar CSV</button>
      </div>

      {/* Formulário inline (mesmo layout do sistema) */}
      <form onSubmit={addOrUpdateMaterial} className="section" style={{ marginTop: 12, padding: 12 }}>
        <div className="grid-6">
          <input className="input" placeholder="Nome do material" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          <input className="input" placeholder="Categoria" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} />
          <input className="input" placeholder="Código" value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} />
          <input className="input" placeholder="Unidade (ex.: un, pct)" value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} />
          <input className="input" type="number" min={0} placeholder="Quantidade" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} />
          <input className="input" type="number" min={0} placeholder="Mínimo" value={form.min} onChange={e => setForm({ ...form, min: e.target.value })} />
        </div>
        <div style={{ marginTop: 10 }}>
          <button className="btn btn-dark" type="submit" disabled={!hasPerm("items:create")}>Adicionar / Somar</button>
        </div>
      </form>

      {/* Lista */}
      <div className="section" style={{ padding: 12, marginTop: 12 }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <Th>Material</Th>
              <Th>Categoria</Th>
              <Th>Código</Th>
              <Th>Unid.</Th>
              <Th style={{ textAlign: "right" }}>Qtd.</Th>
              <Th style={{ textAlign: "right" }}>Mín.</Th>
              <Th>Status</Th>
              <Th style={{ width: 1 }}>Ações</Th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(m => {
              const qty = toNum(m.quantity);
              const min = toNum(m.min);
              const low = min > 0 && qty <= min;
              return (
                <tr key={rowKey(m)} style={{ borderBottom: "1px solid var(--border)" }}>
                  <Td>{m.name}</Td>
                  <Td>{m.category || "-"}</Td>
                  <Td>{m.code || "-"}</Td>
                  <Td>{m.unit || "un"}</Td>
                  <Td style={{ textAlign: "right" }}>{qty}</Td>
                  <Td style={{ textAlign: "right" }}>{min}</Td>
                  <Td>
                    <span className={`tag ${low ? "low" : "ok"}`}>{low ? "Baixo" : "OK"}</span>
                  </Td>
                  <Td style={{ whiteSpace: "nowrap", display: "flex", gap: 6 }}>
                    <button className="btn btn-light" onClick={() => setQty(m, +1)} disabled={!hasPerm("items:update")}>+1</button>
                    <button className="btn btn-light" onClick={() => setQty(m, -1)} disabled={!hasPerm("items:update")}>-1</button>
                    <button className="btn btn-danger" onClick={() => removeMaterial(m)} disabled={!hasPerm("items:delete")}>Excluir</button>
                  </Td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr><td colSpan={8} style={{ color: "var(--muted)", fontStyle: "italic", padding: 10 }}>Nenhum material encontrado.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Th({ children, ...p }) {
  return <th {...p} style={{ textAlign: "left", fontSize: 12, color: "var(--muted)", borderBottom: "1px solid var(--border)", padding: "6px 4px" }}>{children}</th>;
}
function Td({ children, ...p }) {
  return <td {...p} style={{ padding: "8px 4px" }}>{children}</td>;
}
