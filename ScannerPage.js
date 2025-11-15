import React, { useEffect, useMemo, useState } from 'react';

export default function ScannerPage({
  itemsIn = [],
  categoriesIn = [],
  filterIn = '',
  addItemIn,
  updateItemIn,
  handleDarSaida,
  hasPerm = () => true,
}) {
  const [barcode, setBarcode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState(categoriesIn[0] || '');
  const [quantity, setQuantity] = useState(1);

  const norm = (s) => String(s ?? '').trim().toLowerCase();
  const normStr = (s) => String(s ?? '').trim();

  /* ========= 1) Encontrar por CÓDIGO ========= */
  const foundByBarcode = useMemo(() => {
    const b = normStr(barcode);
    if (!b) return null;
    return itemsIn.find((it) => normStr(it.barcode) && normStr(it.barcode) === b) || null;
  }, [itemsIn, barcode]);

  /* ========= 2) Encontrar por NOME (e categoria opcional) ========= */
  const nameMatches = useMemo(() => {
    const n = norm(name);
    if (!n) return [];
    return itemsIn.filter((it) => norm(it.name) === n);
  }, [itemsIn, name]);

  const foundByName = useMemo(() => {
    if (normStr(barcode)) return null; // se já há código, prioridade é ele
    if (!nameMatches.length) return null;
    // Se só tem 1 com esse nome → ok
    if (nameMatches.length === 1) return nameMatches[0];
    // Se o usuário escolheu categoria, tente fechar unicamente por categoria
    const c = norm(category);
    if (c) {
      const filtered = nameMatches.filter((it) => norm(it.category) === c);
      if (filtered.length === 1) return filtered[0];
    }
    // nenhuma decisão unívoca
    return null;
  }, [nameMatches, barcode, category]);

  /* ========= Auto-preenchimentos ========= */
  // Quando digitar código conhecido, preencher nome/categoria (se vazios)
  useEffect(() => {
    if (foundByBarcode) {
      setName((prev) => prev || foundByBarcode.name || '');
      setCategory((prev) => prev || foundByBarcode.category || '');
    }
  }, [foundByBarcode]);

  // Quando digitar nome (e houver match único) preencher categoria/código (se vazios)
  useEffect(() => {
    if (foundByName) {
      setCategory((prev) => prev || foundByName.category || '');
      setBarcode((prev) => prev || foundByName.barcode || '');
    }
  }, [foundByName]);

  // Ao carregar/atualizar categorias, manter default se nada escolhido
  useEffect(() => {
    if (!category && categoriesIn.length) {
      setCategory(categoriesIn[0]);
    }
  }, [categoriesIn]); // eslint-disable-line

  /* ========= Permissões ========= */
  const canIn = hasPerm('items:create') || hasPerm('items:update');
  const canOut = hasPerm('items:dar_saida');

  /* ========= Resolved payload (usa item já existente se achado) ========= */
  const resolvedItem = foundByBarcode || foundByName || null;

  function payload() {
    return {
      barcode: normStr(barcode) || (resolvedItem?.barcode ? normStr(resolvedItem.barcode) : null),
      name: normStr(name) || normStr(resolvedItem?.name || ''),
      category: normStr(category) || normStr(resolvedItem?.category || ''),
      quantity: Number(quantity) || 0,
    };
  }

  function onDarEntrada(e) {
    e.preventDefault();
    if (!canIn) return;
    const p = payload();
    if (!p.name) return alert('Informe o nome do item ou um código existente.');
    if (p.quantity <= 0) return alert('Quantidade deve ser maior que zero.');
    addItemIn && addItemIn(p);
    setQuantity(1); // mantém o código/nome para entradas sequenciais
  }

  function onDarSaida(e) {
    e.preventDefault();
    if (!canOut) return;
    const p = payload();
    if (!p.name) return alert('Informe um código existente ou preencha o nome do item.');
    if (p.quantity <= 0) return alert('Quantidade deve ser maior que zero.');
    handleDarSaida && handleDarSaida(p);
    setQuantity(1);
  }

  /* ========= Sugestões quando há vários itens com o MESMO NOME ========= */
  const showSuggestions =
    !foundByName &&
    !normStr(barcode) &&
    norm(name) &&
    nameMatches.length > 1;

  const uniqueNames = useMemo(
    () => Array.from(new Set(itemsIn.map((i) => i.name).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [itemsIn]
  );

  const rowKey = (it) => `${it.name}|${it.category}|${it.barcode || ''}`;
  const highlightBarcode = resolvedItem?.barcode && normStr(resolvedItem.barcode);

  return (
    <div className="section" style={{ padding: 14 }}>
      <h2 style={{ marginTop: 0 }}>Entrada/Saída por Scanner</h2>

      <form onSubmit={onDarEntrada} style={{ display: 'grid', gap: 10, maxWidth: 820 }}>
        <input
          className="input"
          placeholder="Código de barras (opcional)"
          value={barcode}
          onChange={(e) => setBarcode(e.target.value)}
        />

        {/* datalist para agilizar seleção por nome */}
        <input
          className="input"
          list="item-names"
          placeholder="Nome do item"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <datalist id="item-names">
          {uniqueNames.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            style={{ flex: 1 }}
          >
            <option value="">Categoria</option>
            {categoriesIn.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <input
            className="input"
            type="number"
            min={1}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            style={{ width: 120 }}
          />
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-dark" onClick={onDarEntrada} disabled={!canIn}>
            Dar Entrada
          </button>
          <button className="btn btn-danger" onClick={onDarSaida} disabled={!canOut}>
            Dar Saída
          </button>
        </div>
      </form>

      {/* Painel informativo se localizar por código ou por nome */}
      {(foundByBarcode || foundByName) && (
        <div className="section" style={{ padding: 12, marginTop: 12, borderLeft: '4px solid #1d4ed8' }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>
            {foundByBarcode ? 'Item localizado pelo código' : 'Item localizado pelo nome'}
          </div>
          <div><strong>Nome:</strong> {resolvedItem?.name}</div>
          <div><strong>Categoria:</strong> {resolvedItem?.category}</div>
          <div><strong>Estoque atual:</strong> {Number(resolvedItem?.quantity) || 0}</div>
          {resolvedItem?.barcode && <div><strong>Código:</strong> {resolvedItem.barcode}</div>}
        </div>
      )}

      {/* Sugestões quando há várias opções com o mesmo nome */}
      {showSuggestions && (
        <div className="section" style={{ padding: 12, marginTop: 12, borderLeft: '4px solid #f59e0b' }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>
            Existem vários itens com o nome “{name}”. Escolha um:
          </div>
          <div style={{ display: 'grid', gap: 6 }}>
            {nameMatches.slice(0, 6).map((it) => (
              <div key={rowKey(it)} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <div><strong>Categoria:</strong> {it.category || '(sem categoria)'}</div>
                  <div><strong>Código:</strong> {it.barcode || '-'}</div>
                </div>
                <button
                  className="btn btn-light"
                  onClick={() => {
                    setCategory(it.category || '');
                    setBarcode(it.barcode || '');
                  }}
                >
                  Usar este
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Visualização rápida */}
      <div className="section" style={{ padding: 12, marginTop: 16 }}>
        <div style={{ fontWeight: 700, marginBottom: 8 }}>Itens (visualização rápida)</div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left' }}>Nome</th>
              <th style={{ textAlign: 'left' }}>Categoria</th>
              <th style={{ textAlign: 'right' }}>QTD</th>
            </tr>
          </thead>
          <tbody>
            {itemsIn.map((it) => {
              const isMatch =
                (highlightBarcode && normStr(it.barcode) === highlightBarcode) ||
                (!highlightBarcode && norm(it.name) === norm(name) && (!category || norm(it.category) === norm(category)));
              return (
                <tr
                  key={rowKey(it)}
                  style={{
                    borderBottom: '1px solid var(--border)',
                    background: isMatch ? '#eef2ff' : 'transparent',
                  }}
                >
                  <td>{it.name}</td>
                  <td>{it.category}</td>
                  <td style={{ textAlign: 'right' }}>{Number(it.quantity) || 0}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
