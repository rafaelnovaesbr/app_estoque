// src/ReportsPage.js
import React, { useMemo, useRef, useState } from 'react';
import { FaFileImport } from 'react-icons/fa';

const toNum = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
const sum = (arr, pick = x => x) => arr.reduce((a, b) => a + toNum(pick(b)), 0);
const uniq = arr => Array.from(new Set(arr));

/* --------- datas robustas (aceita YYYY-MM-DD e dd/mm/yyyy) --------- */
function parseDateInput(s) {
  if (!s) return null;
  if (s instanceof Date) return isNaN(s) ? null : s;
  if (typeof s !== 'string') {
    const d = new Date(s);
    return isNaN(d) ? null : d;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  const d = new Date(s);
  return isNaN(d) ? null : d;
}
const startOfDay = (d) => { const x = new Date(d); x.setHours(0,0,0,0); return x; };
const endOfDay   = (d) => { const x = new Date(d); x.setHours(23,59,59,999); return x; };

export default function ReportsPage({
  itemsIn = [],
  itemsOut = [],
  categoriesIn = [],
  lowStockThreshold = 3,
}) {
  /* ---------- filtros básicos ---------- */
  const allCatNames = useMemo(() => {
    const names = (categoriesIn || [])
      .map(c => (typeof c === 'string' ? c : c?.name ?? ''))
      .filter(Boolean);
    if (!names.length) {
      itemsIn.forEach(i => i?.category && names.push(i.category));
      itemsOut.forEach(i => i?.category && names.push(i.category));
    }
    return uniq(names).sort((a, b) => a.localeCompare(b));
  }, [categoriesIn, itemsIn, itemsOut]);

  const [cat, setCat] = useState('Todas');
  const todayISO = new Date().toISOString().slice(0, 10);
  const past30ISO = (() => { const d = new Date(); d.setDate(d.getDate() - 30); return d.toISOString().slice(0, 10); })();

  const [start, setStart] = useState(past30ISO);
  const [end, setEnd] = useState(todayISO);
  const [threshold, setThreshold] = useState(Number(lowStockThreshold) || 3);

  const startDt = start ? startOfDay(parseDateInput(start)) : null;
  const endDt   = end   ? endOfDay(parseDateInput(end))   : null;

  /* ---------- coleções filtradas ---------- */
  const inFiltered = useMemo(
    () => (cat === 'Todas' ? itemsIn : itemsIn.filter(i => i?.category === cat)),
    [itemsIn, cat]
  );
  const outFiltered = useMemo(() => {
    const withDate = (itemsOut || [])
      .filter(Boolean)
      .map(o => ({
        ...o,
        _date: o.exitDate ? new Date(o.exitDate) :
               o.date     ? parseDateInput(o.date) :
               o.updatedAt? new Date(o.updatedAt) :
               o.createdAt? new Date(o.createdAt) : null
      }))
      .filter(o => !!o._date);
    const byDate = withDate.filter(o =>
      (!startDt || o._date >= startDt) && (!endDt || o._date <= endDt)
    );
    return cat === 'Todas' ? byDate : byDate.filter(i => i?.category === cat);
  }, [itemsOut, startDt, endDt, cat]);

  /* ---------- KPIs ---------- */
  const totalEstoque     = useMemo(() => sum(inFiltered, i => i?.quantity), [inFiltered]);
  const categoriasAtivas = useMemo(() => uniq((itemsIn || []).map(i => i?.category).filter(Boolean)).length, [itemsIn]);
  const itensDistintos   = useMemo(() => uniq((itemsIn || []).map(i => `${i?.name ?? ''}|${i?.barcode ?? ''}`)).length, [itemsIn]);
  const totalSaidas      = useMemo(() => sum(outFiltered, i => i?.quantity), [outFiltered]);

  /* ---------- listas ---------- */
  const topSaidas = useMemo(() => {
    const list = [...outFiltered];
    list.sort((a, b) => toNum(b?.quantity) - toNum(a?.quantity));
    return list.slice(0, 10);
  }, [outFiltered]);

  const baixos = useMemo(() => {
    const thr = Math.max(1, Number(threshold) || 3);
    const list = inFiltered.filter(i => toNum(i?.quantity) <= thr);
    list.sort((a, b) => toNum(a?.quantity) - toNum(b?.quantity));
    return list;
  }, [inFiltered, threshold]);

  /* ---------- EXPORTS: CSV / JSON / PDF ---------- */
  const download = (filename, content, type) => {
    const blob = new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const csv = rows => rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');

  const exportResumoCSV = () => {
    const rows = [
      ['KPI', 'Valor'],
      ['Itens em estoque', totalEstoque],
      ['Categorias ativas', categoriasAtivas],
      ['Itens distintos', itensDistintos],
      ['Saídas no período', totalSaidas],
      ['Categoria (filtro)', cat],
      ['Período', `${start || '--'} a ${end || '--'}`],
    ];
    download(`resumo-${new Date().toISOString().slice(0, 10)}.csv`, csv(rows), 'text/csv;charset=utf-8;');
  };

  const exportJSON = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      filters: { category: cat, start, end, lowStockThreshold: threshold },
      kpis: { totalEstoque, categoriasAtivas, itensDistintos, totalSaidas },
      topSaidas: topSaidas.map(({ name, category, quantity, _date }) => ({
        name, category, quantity: toNum(quantity),
        date: _date ? _date.toISOString() : null
      })),
      baixoEstoque: baixos.map(({ name, category, quantity }) => ({
        name, category, quantity: toNum(quantity)
      })),
    };
    download(`relatorio-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2), 'application/json');
  };

  const exportPDF = () => {
    // HTML do relatório
    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Relatório de Estoque</title>
<style>
  body{font-family:system-ui,-apple-system,Segoe UI,Roboto,Ubuntu,Cantarell,'Noto Sans',Arial,sans-serif;margin:24px;color:#0f172a}
  h1{margin:0 0 16px} h2{margin:24px 0 8px}
  table{width:100%;border-collapse:collapse}
  th,td{border-bottom:1px solid #e5e7eb;padding:6px 4px;font-size:13px;text-align:left}
  th:last-child,td:last-child{text-align:right}
  .kpis{display:grid;grid-template-columns:repeat(4,minmax(160px,1fr));gap:12px}
  .kpi{border:1px solid #e5e7eb;border-radius:12px;padding:12px}
  .muted{color:#64748b;font-size:12px}
</style></head>
<body>
  <h1>Relatório de Estoque</h1>
  <div class="muted">Período: ${start || '--'} a ${end || '--'} • Categoria: ${cat}</div>
  <div class="kpis">
    <div class="kpi"><div class="muted">Itens em estoque</div><div style="font-weight:800;font-size:24px">${totalEstoque}</div></div>
    <div class="kpi"><div class="muted">Categorias ativas</div><div style="font-weight:800;font-size:24px">${categoriasAtivas}</div></div>
    <div class="kpi"><div class="muted">Itens distintos</div><div style="font-weight:800;font-size:24px">${itensDistintos}</div></div>
    <div class="kpi"><div class="muted">Saídas no período</div><div style="font-weight:800;font-size:24px">${totalSaidas}</div></div>
  </div>

  <h2>Top saídas</h2>
  <table><thead><tr><th>Item</th><th>Categoria</th><th>Quantidade</th><th>Data</th></tr></thead><tbody>
    ${topSaidas.map(it => `<tr>
      <td>${it?.name || ''}</td>
      <td>${it?.category || ''}</td>
      <td style="text-align:right">${toNum(it?.quantity)}</td>
      <td>${it?._date ? it._date.toISOString().slice(0,10) : ''}</td>
    </tr>`).join('')}
  </tbody></table>

  <h2>Baixo estoque (≤ ${Math.max(1, Number(threshold) || 3)})</h2>
  <table><thead><tr><th>Item</th><th>Categoria</th><th>Em estoque</th></tr></thead><tbody>
    ${baixos.map(it => `<tr>
      <td>${it?.name || ''}</td>
      <td>${it?.category || ''}</td>
      <td style="text-align:right">${toNum(it?.quantity)}</td>
    </tr>`).join('')}
  </tbody></table>

  <script>
    // garante print após renderizar
    window.addEventListener('load', () => setTimeout(() => {
      try { window.focus(); window.print(); } catch(e) {}
    }, 250));
  </script>
</body></html>`;

    // Estratégia 1: abrir em nova aba via Blob URL (pouco bloqueio)
    try {
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const w = window.open(url, '_blank', 'noopener,noreferrer');
      if (w) {
        // libera URL depois que a aba abrir
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        return;
      }
      URL.revokeObjectURL(url);
    } catch {}

    // Estratégia 2 (fallback): iframe oculto e print()
    try {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);
      const doc = iframe.contentWindow?.document;
      if (doc) {
        doc.open(); doc.write(html); doc.close();
        setTimeout(() => {
          try { iframe.contentWindow?.focus(); iframe.contentWindow?.print(); } catch {}
          setTimeout(() => document.body.removeChild(iframe), 2000);
        }, 400);
      }
    } catch {}
  };

  /* ---------- IMPORT (JSON) com ref confiável ---------- */
  const fileRef = useRef(null);
  const handleImportClick = () => fileRef.current?.click();

  const handleImportJSON = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // reset para permitir reimportar o mesmo arquivo
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || '{}'));
        console.log('JSON importado (pré-visualização):', data);
        alert('Importação lida com sucesso (pré-visualização). Esta tela não altera o estoque.');
      } catch {
        alert('Arquivo JSON inválido.');
      }
    };
    reader.onerror = () => alert('Falha ao ler o arquivo.');
    reader.readAsText(file, 'utf-8');
  };

  /* ---------- UI ---------- */
  return (
    <div className="section" style={{ padding: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
        <div>
          <h2 style={{ margin: '0 0 6px' }}>Relatórios</h2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <select className="input" style={{ maxWidth: 220 }} value={cat} onChange={e => setCat(e.target.value)}>
              <option>Todas</option>
              {allCatNames.map(n => <option key={n}>{n}</option>)}
            </select>
            <input className="input" type="date" value={start} onChange={e => setStart(e.target.value)} />
            <input className="input" type="date" value={end} onChange={e => setEnd(e.target.value)} />
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>Baixo estoque ≤</span>
              <input type="number" min={1} className="input" style={{ width: 90 }} value={threshold} onChange={e => setThreshold(e.target.value)} />
            </label>
          </div>
        </div>

        <div className="export-wrap" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="btn btn-success" onClick={exportResumoCSV}>CSV</button>
          <button className="btn btn-danger"  onClick={exportPDF}>PDF</button>
          <button className="btn btn-dark"    onClick={exportJSON}>JSON</button>

          <button className="btn btn-warning" onClick={handleImportClick}>
            <FaFileImport />&nbsp;Importar
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJSON}
            className="hidden"
          />
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(160px,1fr))', gap: 12, marginTop: 12 }}>
        <KPI title="Itens em estoque" value={totalEstoque} />
        <KPI title="Categorias ativas" value={categoriasAtivas} />
        <KPI title="Itens distintos" value={itensDistintos} />
        <KPI title="Saídas no período" value={totalSaidas} />
      </div>

      {/* Top Saídas */}
      <Card title="Top saídas (período filtrado)" style={{ marginTop: 12 }}>
        {topSaidas.length === 0 ? <Empty text="Sem saídas no período" /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr><Th>Item</Th><Th>Categoria</Th><Th style={{ textAlign: 'right' }}>Quantidade</Th><Th>Data</Th></tr>
            </thead>
            <tbody>
              {topSaidas.map((it, idx) => (
                <tr key={idx}>
                  <Td>{it?.name || '(sem nome)'}</Td>
                  <Td>{it?.category || '-'}</Td>
                  <Td style={{ textAlign: 'right' }}>{toNum(it?.quantity)}</Td>
                  <Td>{it?._date ? it._date.toISOString().slice(0, 10) : ''}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {/* Baixo estoque */}
      <Card title={`Baixo estoque (≤ ${Math.max(1, Number(threshold) || 3)})`} style={{ marginTop: 12 }}>
        {baixos.length === 0 ? <Empty text="Nenhum item em nível crítico" /> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr><Th>Item</Th><Th>Categoria</Th><Th style={{ textAlign: 'right' }}>Em estoque</Th></tr>
            </thead>
            <tbody>
              {baixos.map((it, idx) => (
                <tr key={idx}>
                  <Td>{it?.name}</Td>
                  <Td>{it?.category}</Td>
                  <Td style={{ textAlign: 'right' }}>{toNum(it?.quantity)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}

/* ---------- componentes visuais ---------- */
function KPI({ title, value }) {
  return (
    <div className="section" style={{ padding: 14 }}>
      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{title}</div>
      <div style={{ fontWeight: 800, fontSize: 28 }}>{value}</div>
    </div>
  );
}
function Card({ title, children, style }) {
  return (
    <div className="section" style={{ padding: 14, ...(style || {}) }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <div style={{ fontWeight: 700 }}>{title}</div>
      </div>
      {children}
    </div>
  );
}
function Th({ children, ...p }) {
  return (
    <th {...p} style={{ textAlign: 'left', fontSize: 12, color: 'var(--muted)', borderBottom: '1px solid var(--border)', padding: '6px 4px' }}>
      {children}
    </th>
  );
}
function Td({ children, ...p }) {
  return <td {...p} style={{ padding: '8px 4px', borderBottom: '1px solid var(--border)' }}>{children}</td>;
}
function Empty({ text }) {
  return <div style={{ color: 'var(--muted)', fontStyle: 'italic' }}>{text}</div>;
}
