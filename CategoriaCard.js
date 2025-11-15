import React from 'react';

export default function CategoriaCard({ title, items = [] }) {
  return (
    <div className="section" style={{ padding: 12 }}>
      <div style={{ fontWeight: 700, marginBottom: 8 }}>{title}</div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr><th style={{ textAlign: 'left' }}>Item</th><th style={{ textAlign: 'right' }}>QTD</th></tr>
        </thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}>
              <td>{it.name}</td>
              <td style={{ textAlign: 'right' }}>{Number(it.quantity) || 0}</td>
            </tr>
          ))}
          {items.length === 0 && (
            <tr><td colSpan={2} style={{ color: 'var(--muted)', fontStyle: 'italic' }}>Sem itens</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
