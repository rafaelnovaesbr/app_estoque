// src/DataImport.js
import React from "react";

export default function DataImport({ onLoad }) {
  const handleImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const json = JSON.parse(ev.target.result);
        onLoad(json);
      } catch (error) {
        alert("Arquivo inválido!");
      }
    };
    reader.readAsText(file);
  };
  return (
    <label className="btn btn-light" style={{ cursor: "pointer" }}>
      Importar dados
      <input type="file" accept="application/json" style={{ display: "none" }} onChange={handleImport}/>
    </label>
  );
}
