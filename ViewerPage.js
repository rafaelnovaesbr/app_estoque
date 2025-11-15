// src/ViewerPage.js
import React, { useMemo, useState } from "react";
import ItemInfoPanel from "./ItemInfoPanel";

const toNum = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const makeKey = (it) =>
  `${it.category || "Sem categoria"}::${it.barcode || ""}::${it.name || ""}`;

export default function ViewerPage({
  itemsIn = [],
  itemsOut = [],
  categoriesIn = [],
  totalIn,
  totalOut,
  onAddCategory,
  onDeleteItem,
  onUpdateItem,
  // os props abaixo continuam podendo ser passados pelo App,
  // mas não são usados aqui (mantém compatibilidade):
  onDarSaida,
  onAddSubItem,
  onDeleteSubItem,
}) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("name");
  const [groupByCategory, setGroupByCategory] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [newCategory, setNewCategory] = useState("");
  const [openKey, setOpenKey] = useState(null); // só um "Info" aberto por vez

  /* ===== Totais gerais ===== */
  const totals = useMemo(() => {
    const estoque =
      typeof totalIn === "number"
        ? totalIn
        : itemsIn.reduce((acc, it) => acc + toNum(it.quantity), 0);
    const saidas =
      typeof totalOut === "number"
        ? totalOut
        : itemsOut.reduce((acc, it) => acc + toNum(it.quantity), 0);
    return { estoque, saidas };
  }, [itemsIn, itemsOut, totalIn, totalOut]);

  /* ===== Categorias e totais por categoria ===== */
  const allCategories = useMemo(() => {
    const set = new Set(
      categoriesIn.filter(Boolean).map((c) => String(c).trim())
    );
    itemsIn.forEach((it) => {
      if (it.category) set.add(String(it.category).trim());
    });
    return Array.from(set);
  }, [categoriesIn, itemsIn]);

  const categoryTotals = useMemo(() => {
    const map = {};
    itemsIn.forEach((it) => {
      const cat = it.category || "Sem categoria";
      map[cat] = (map[cat] || 0) + toNum(it.quantity);
    });
    return map;
  }, [itemsIn]);

  /* ===== Filtro + ordenação ===== */
  const visibleItems = useMemo(() => {
    let list = [...itemsIn];

    if (selectedCategory !== "all") {
      list = list.filter(
        (it) => (it.category || "Sem categoria") === selectedCategory
      );
    }

    const term = search.trim().toLowerCase();
    if (term) {
      list = list.filter((it) => {
        const name = (it.name || "").toLowerCase();
        const cat = (it.category || "").toLowerCase();
        const code = (it.barcode || "").toLowerCase();
        return name.includes(term) || cat.includes(term) || code.includes(term);
      });
    }

    switch (sortKey) {
      case "category":
        list.sort((a, b) =>
          (a.category || "").localeCompare(b.category || "")
        );
        break;
      case "code":
        list.sort((a, b) =>
          (a.barcode || "").localeCompare(b.barcode || "")
        );
        break;
      case "qtyDesc":
        list.sort((a, b) => toNum(b.quantity) - toNum(a.quantity));
        break;
      case "qtyAsc":
        list.sort((a, b) => toNum(a.quantity) - toNum(b.quantity));
        break;
      default:
        list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    }

    return list;
  }, [itemsIn, search, sortKey, selectedCategory]);

  /* ===== Agrupamento ===== */
  const groupedItems = useMemo(() => {
    if (!groupByCategory) {
      return { Itens: visibleItems };
    }
    const groups = {};
    visibleItems.forEach((it) => {
      const cat = it.category || "Sem categoria";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(it);
    });
    return groups;
  }, [visibleItems, groupByCategory]);

  const resetFilters = () => {
    setSearch("");
    setSortKey("name");
    setGroupByCategory(true);
    setSelectedCategory("all");
  };

  const handleAddCategory = () => {
    const trimmed = newCategory.trim();
    if (!trimmed) return;
    onAddCategory && onAddCategory(trimmed);
    setSelectedCategory(trimmed);
    setNewCategory("");
  };

  const handleDeleteItem = (it) => {
    if (
      window.confirm(`Excluir item "${it.name}"? Essa ação é irreversível.`)
    ) {
      onDeleteItem &&
        onDeleteItem({
          name: it.name,
          category: it.category,
          barcode: it.barcode || null,
        });
    }
  };

  const handleToggleInfo = (key) => {
    setOpenKey((prev) => (prev === key ? null : key));
  };

  return (
    <div>
      <h2 style={{ marginTop: 0, marginBottom: 12 }}>Visualizador geral</h2>

      {/* ===== Toolbar / filtros ===== */}
      <div className="section" style={{ padding: 16, marginBottom: 16 }}>
        <div className="toolbar">
          <input
            className="input"
            placeholder="Buscar por nome / categoria / código..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            className="input"
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value)}
          >
            <option value="name">Ordenar: Nome</option>
            <option value="category">Ordenar: Categoria</option>
            <option value="code">Ordenar: Código</option>
            <option value="qtyDesc">Ordenar: Qtd (maior primeiro)</option>
            <option value="qtyAsc">Ordenar: Qtd (menor primeiro)</option>
          </select>

          <label
            className="pill"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              cursor: "pointer",
              justifyContent: "center",
            }}
          >
            <input
              type="checkbox"
              checked={groupByCategory}
              onChange={(e) => setGroupByCategory(e.target.checked)}
              style={{ margin: 0 }}
            />
            <span>Agrupar por categoria</span>
          </label>

          <button
            type="button"
            className="btn btn-light"
            onClick={resetFilters}
          >
            Limpar filtros
          </button>

          <div className="pill" style={{ justifySelf: "flex-end" }}>
            <strong>Estoque:&nbsp;</strong>
            {totals.estoque}
          </div>

          <div className="pill">
            <strong>Saídas:&nbsp;</strong>
            {totals.saidas}
          </div>
        </div>

        {/* ===== Chips de categoria ===== */}
        <div className="grid-6" style={{ marginTop: 12 }}>
          <button
            type="button"
            className={`btn pill ${
              selectedCategory === "all" ? "btn-dark" : "btn-light"
            }`}
            onClick={() => setSelectedCategory("all")}
            style={{ display: "flex", justifyContent: "space-between" }}
          >
            <span>Todas</span>
            <span style={{ fontSize: 12 }}>({itemsIn.length})</span>
          </button>

          {allCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`btn pill ${
                selectedCategory === cat ? "btn-dark" : "btn-light"
              }`}
              onClick={() => setSelectedCategory(cat)}
              style={{ display: "flex", justifyContent: "space-between" }}
            >
              <span>{cat}</span>
              <span style={{ fontSize: 12 }}>
                ({categoryTotals[cat] || 0})
              </span>
            </button>
          ))}
        </div>

        {/* ===== Nova categoria ===== */}
        <div
          style={{
            display: "flex",
            gap: 8,
            marginTop: 12,
            alignItems: "center",
          }}
        >
          <input
            className="input"
            placeholder="Nova categoria"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            style={{ flex: 1 }}
          />
          <button
            type="button"
            className="btn btn-dark"
            onClick={handleAddCategory}
          >
            Adicionar categoria
          </button>
        </div>
      </div>

      {/* ===== Listagem por categoria ===== */}
      {Object.entries(groupedItems).map(([cat, list]) => {
        const totalCategoria = list.reduce(
          (acc, it) => acc + toNum(it.quantity),
          0
        );

        return (
          <div
            key={cat}
            className="section"
            style={{ padding: 12, marginBottom: 16 }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 8,
              }}
            >
              <h3 style={{ margin: 0 }}>{cat}</h3>
              <span style={{ color: "var(--muted)", fontSize: 12 }}>
                Total: {totalCategoria}
              </span>
            </div>

            <table
              style={{ width: "100%", borderCollapse: "collapse" }}
            >
              <thead>
                <tr>
                  <th style={{ textAlign: "left" }}>Item</th>
                  <th style={{ textAlign: "left" }}>Categoria</th>
                  <th style={{ textAlign: "left" }}>Código</th>
                  <th style={{ textAlign: "right" }}>Quantidade</th>
                  <th style={{ textAlign: "right" }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {list.map((it) => {
                  const key = makeKey(it);
                  const isOpen = openKey === key;

                  return (
                    <React.Fragment key={key}>
                      <tr
                        style={{
                          borderBottom: "1px solid var(--border)",
                        }}
                      >
                        <td>{it.name || "-"}</td>
                        <td>{it.category || "-"}</td>
                        <td>{it.barcode || "-"}</td>
                        <td style={{ textAlign: "right" }}>
                          {Number(it.quantity) || 0}
                        </td>
                        <td
                          style={{
                            whiteSpace: "nowrap",
                            textAlign: "right",
                          }}
                        >
                          <button
                            type="button"
                            className="btn btn-light"
                            onClick={() => handleToggleInfo(key)}
                            style={{ marginRight: 6 }}
                          >
                            {isOpen ? "Fechar" : "Info"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger"
                            onClick={() => handleDeleteItem(it)}
                          >
                            Excluir
                          </button>
                        </td>
                      </tr>

                      {isOpen && (
                        <tr>
                          <td colSpan={5}>
                            <ItemInfoPanel
                              item={it}
                              onSave={(patch) => {
                                onUpdateItem &&
                                  onUpdateItem({ ...it, ...patch });
                                setOpenKey(null);
                              }}
                            />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}

                {list.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      style={{
                        paddingTop: 8,
                        paddingBottom: 8,
                        color: "var(--muted)",
                        fontStyle: "italic",
                      }}
                    >
                      Nenhum item encontrado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
