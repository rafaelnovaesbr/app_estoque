// src/DataExport.js
import React from "react";

export default function DataExport({ data }) {
  const handleExport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "estoque_backup.json";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <button className="btn btn-dark" onClick={handleExport}>
      Exportar dados
    </button>
  );
}
