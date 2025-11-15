import React, { useState } from 'react';

export default function ItemForm({ onSubmit, categories = [] }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState(categories[0] || '');
  const [barcode, setBarcode] = useState('');
  const [quantity, setQuantity] = useState(1);

  const handle = (e) => {
    e.preventDefault();
    onSubmit && onSubmit({ name, category, barcode: barcode || null, quantity: Number(quantity) || 0 });
    setName(''); setBarcode(''); setQuantity(1);
  };

  return (
    <form onSubmit={handle} className="section" style={{ padding: 12, display: 'grid', gap: 8 }}>
      <input className="input" placeholder="Nome do item" value={name} onChange={e => setName(e.target.value)} />
      <div style={{ display: 'flex', gap: 8 }}>
        <select className="input" value={category} onChange={e => setCategory(e.target.value)} style={{ flex: 1 }}>
          <option value="">Categoria</option>
          {categories.map(c => <option key={c}>{c}</option>)}
        </select>
        <input className="input" placeholder="Código (opcional)" value={barcode} onChange={e => setBarcode(e.target.value)} style={{ flex: 1 }} />
        <input className="input" type="number" min={1} value={quantity} onChange={e => setQuantity(e.target.value)} style={{ width: 120 }} />
      </div>
      <button className="btn btn-dark">Salvar</button>
    </form>
  );
}
