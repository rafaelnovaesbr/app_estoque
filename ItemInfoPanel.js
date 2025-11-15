// src/ItemInfoPanel.js
import React, { useState } from "react";
export default function ItemInfoPanel({ item, onSave }) {
  const [form, setForm] = useState({
    lote: item.lote || "",
    costureira: item.costureira || "",
    cortador: item.cortador || "",
    dataCostura: item.dataCostura || "",
    dataCorte: item.dataCorte || "",
    observacoes: item.observacoes || "",
  });
  const handle = (f) => (e) => setForm({ ...form, [f]: e.target.value});
  const submit = (e)=>{ e.preventDefault(); onSave && onSave(form); };
  return (
    <form onSubmit={submit} className="section" style={{padding:12, marginTop:8}}>
      <strong>Informações adicionais</strong>
      <input className="input" placeholder="Lote" value={form.lote} onChange={handle('lote')}/>
      <input className="input" placeholder="Costureira" value={form.costureira} onChange={handle('costureira')}/>
      <input className="input" placeholder="Cortador" value={form.cortador} onChange={handle('cortador')}/>
      <input className="input" type="date" value={form.dataCostura} onChange={handle('dataCostura')}/>
      <input className="input" type="date" value={form.dataCorte} onChange={handle('dataCorte')}/>
      <textarea className="input" value={form.observacoes} onChange={handle('observacoes')}/>
      <button className="btn btn-dark">Salvar info</button>
    </form>
  );
}
