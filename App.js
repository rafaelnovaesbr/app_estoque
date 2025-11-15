// src/App.js
import React, { useEffect, useMemo, useState } from "react";
import { FaBox } from "react-icons/fa";
import { useAuth } from "./auth/AuthContext";
import Sidebar from "./Sidebar";
import ScannerPage from "./ScannerPage";
import ViewerPage from "./ViewerPage";
import ReportsPage from "./ReportsPage";
import LoginPage from "./LoginPage";
import MaterialsPage from "./MaterialsPage";
import DataImport from "./DataImport";
import DataExport from "./DataExport";

/* ============================================================
   LocalStorage seguro (chaves únicas)
   ============================================================ */
const LS_KEYS = {
  IN: "itemsIn",
  OUT: "itemsOut",
  CAT: "categoriesIn",
};

const loadLS = (key, fallback = []) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const saveLS = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

/* Utilitários */
const toNum = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const uniq = (arr) => Array.from(new Set(arr.filter(Boolean)));

const sameKey = (a, b) => {
  if (a?.barcode && b?.barcode) return a.barcode === b.barcode;
  return a?.name === b?.name && a?.category === b?.category;
};

/** Normaliza valores antigos salvos no localStorage */
const normalizeView = (v) => {
  const s = String(v || "").toLowerCase();
  if (["materials", "materiais", "materias", "material"].includes(s))
    return "materials";
  if (["scanner", "scan", "leitor"].includes(s)) return "scanner";
  if (["reports", "relatorios", "relatório", "relatorio", "report"].includes(s))
    return "reports";
  if (["viewer", "visualizador", "vizualizador"].includes(s)) return "viewer";
  return "scanner";
};

export default function App() {
  const { user, logout, hasPerm } = useAuth();

  // tira qualquer resto de tema escuro antigo
  useEffect(() => {
    document.documentElement.removeAttribute("data-theme");
    try {
      localStorage.removeItem("ui:theme");
    } catch {}
  }, []);

  /* ============================================
     Navegação (salva em localStorage)
     ============================================ */
  const [view, setView] = useState(() => {
    try {
      return normalizeView(localStorage.getItem("ui:view") || "scanner");
    } catch {
      return "scanner";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("ui:view", view);
    } catch {}
  }, [view]);

  /* ============================================
     Estados principais
     ============================================ */
  const [itemsIn, setItemsIn] = useState(() => loadLS(LS_KEYS.IN, []));
  const [itemsOut, setItemsOut] = useState(() => loadLS(LS_KEYS.OUT, []));
  const [categoriesIn, setCategoriesIn] = useState(() =>
    loadLS(LS_KEYS.CAT, [])
  );

  // usado no Scanner
  const [filterIn, setFilterIn] = useState("");

  /* Persistência */
  useEffect(() => saveLS(LS_KEYS.IN, itemsIn), [itemsIn]);
  useEffect(() => saveLS(LS_KEYS.OUT, itemsOut), [itemsOut]);
  useEffect(() => saveLS(LS_KEYS.CAT, categoriesIn), [categoriesIn]);

  // Mescla categorias manuais + detectadas nos itens
  useEffect(() => {
    const catsFromItems = uniq(itemsIn.map((i) => i?.category).filter(Boolean));
    const merged = uniq([...(categoriesIn || []), ...catsFromItems]);
    if (JSON.stringify(merged) !== JSON.stringify(categoriesIn || [])) {
      setCategoriesIn(merged);
    }
  }, [itemsIn, categoriesIn]);

  /* ============================================
     ENTRADA
     ============================================ */
  function addItemIn(newItem) {
    if (!newItem?.name) return;
    const qty = toNum(newItem.quantity);
    if (qty <= 0) return;

    setItemsIn((prev) => {
      const idx = prev.findIndex((i) => sameKey(i, newItem));
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          quantity: toNum(updated[idx].quantity) + qty,
        };
        return updated;
      }
      return [...prev, { ...newItem, quantity: qty }];
    });
  }

  /* ============================================
     UPDATE (usado pelo botão "Salvar info" etc.)
     ============================================ */
  function updateItemIn(updated) {
    setItemsIn((prev) =>
      prev.map((item) => {
        if (!sameKey(item, updated)) return item;
        const patch = { ...updated };
        // se não vier quantity no update, mantém a quantidade atual
        if (updated.quantity == null) delete patch.quantity;
        return { ...item, ...patch };
      })
    );
  }

  /* ============================================
     SAÍDA
     ============================================ */
  function handleDarSaida({ barcode, name, category, quantity }) {
    const q = toNum(quantity);
    if (q <= 0) return;

    const key = { barcode, name, category };

    setItemsIn((prev) =>
      prev.map((i) =>
        sameKey(i, key)
          ? { ...i, quantity: Math.max(0, toNum(i.quantity) - q) }
          : i
      )
    );

    setItemsOut((prev) => [
      ...prev,
      {
        name,
        category,
        barcode: barcode || null,
        quantity: q,
        exitDate: new Date().toISOString(),
      },
    ]);
  }

  /* ============================================
     DELETE item / subitem
     ============================================ */
  const deleteItem = (key) => {
    setItemsIn((prev) => prev.filter((i) => !sameKey(i, key)));
  };

  const deleteSubItem = (parentKey, subKey) => {
    setItemsIn((prev) =>
      prev.map((it) => {
        if (!sameKey(it, parentKey)) return it;
        const subs = Array.isArray(it.subs)
          ? it.subs.filter((s) =>
              subKey.barcode
                ? s.barcode !== subKey.barcode
                : s.name !== subKey.name
            )
          : [];
        return { ...it, subs };
      })
    );
  };

  /* ============================================
     Totais
     ============================================ */
  const totalIn = useMemo(
    () => itemsIn.reduce((acc, it) => acc + toNum(it.quantity), 0),
    [itemsIn]
  );
  const totalOut = useMemo(
    () => itemsOut.reduce((acc, it) => acc + toNum(it.quantity), 0),
    [itemsOut]
  );

  /* ============================================
     Se não estiver logado → tela de login
     ============================================ */
  if (!user || user.role === "guest") {
    return <LoginPage />;
  }

  /* ============================================
     Regras de acesso por papel
     ============================================ */
  const restrictedRoles = ["operator", "viewer"];
  const role = user?.role || "viewer";

  // Garante que operator / viewer nunca caem em materials ou reports
  const safeView =
    restrictedRoles.includes(role) &&
    (view === "materials" || view === "reports")
      ? "scanner"
      : view;

  /* ============================================
     Seleção de página
     ============================================ */
  const renderPage = () => {
    switch (safeView) {
      case "scanner":
        return (
          <ScannerPage
            itemsIn={itemsIn}
            categoriesIn={categoriesIn}
            filterIn={filterIn}
            addItemIn={addItemIn}
            updateItemIn={updateItemIn}
            handleDarSaida={handleDarSaida}
            hasPerm={hasPerm}
          />
        );

      case "materials":
        // apenas admin / manager chegam aqui por causa do safeView
        return <MaterialsPage hasPerm={hasPerm} />;

      case "reports":
        return (
          <ReportsPage
            itemsIn={itemsIn}
            itemsOut={itemsOut}
            categoriesIn={categoriesIn}
          />
        );

      default:
        return (
          <ViewerPage
            itemsIn={itemsIn}
            itemsOut={itemsOut}
            categoriesIn={categoriesIn}
            totalIn={totalIn}
            totalOut={totalOut}
            onDarSaida={handleDarSaida}
            onAddCategory={(name) =>
              setCategoriesIn((prev) =>
                prev.includes(name) ? prev : [...prev, name]
              )
            }
            onAddSubItem={(parent, sub) => {
              const cleanQ = toNum(sub?.quantity);
              if (!sub?.name || cleanQ < 0) return;
              setItemsIn((prev) =>
                prev.map((it) => {
                  const same = sameKey(it, parent);
                  if (!same) return it;
                  const subs = Array.isArray(it.subs) ? [...it.subs] : [];
                  const idx = subs.findIndex((s) =>
                    sub.barcode && s.barcode
                      ? s.barcode === sub.barcode
                      : s.name === sub.name
                  );
                  if (idx >= 0) {
                    subs[idx] = {
                      ...subs[idx],
                      quantity: toNum(subs[idx].quantity) + cleanQ,
                    };
                  } else {
                    subs.push({
                      name: sub.name,
                      barcode: sub.barcode || null,
                      quantity: cleanQ,
                    });
                  }
                  return { ...it, subs };
                })
              );
            }}
            onDeleteItem={deleteItem}
            onDeleteSubItem={deleteSubItem}
            onUpdateItem={updateItemIn}
          />
        );
    }
  };

  /* ============================================
     Layout padronizado (header + container + sidebar)
     ============================================ */
  return (
    <div className="app" style={{ minHeight: "100vh", background: "var(--bg)" }}>
      {/* HEADER usando classes do index.css */}
        <header className="app-header">
        <div className="inner">
          <div className="brand">
            <span className="icon">
              <FaBox />
            </span>
            <span>Gerenciador de Estoque</span>
          </div>

          <div className="actions">
            <DataImport
              onLoad={(json) => {
                setItemsIn(json.itemsIn || []);
                setItemsOut(json.itemsOut || []);
                setCategoriesIn(json.categoriesIn || []);
                alert("Dados importados com sucesso!");
              }}
            />

            <DataExport
              data={{
                itemsIn,
                itemsOut,
                categoriesIn,
              }}
            />

            <div className="user-pill">
              <span>{user?.name || "Usuário"}</span>
              <span className="role">{user?.role || "role"}</span>
            </div>
            <button className="btn btn-light" type="button" onClick={logout}>
              Sair
            </button>
          </div>
        </div>
        </header>


      {/* CONTAINER + GRID (sidebar + conteúdo) */}
      <div className="container" style={{ paddingTop: 16, paddingBottom: 16 }}>
        <div className="layout">
          <aside>
            <Sidebar
              view={safeView}
              onNavigate={(v) => setView(normalizeView(v))}
            />
          </aside>

          <main>{renderPage()}</main>
        </div>
      </div>
    </div>
  );
}
