import React from 'react';

export default function ModulesPage({ onSelectModule }) {
  return (
    <div className="modules-page">
      <h1>Select a Module</h1>
      <div className="modules-list">
        {[1, 2, 3, 4, 5].map((num) => (
          <button
            key={num}
            className="module-btn"
            onClick={() => onSelectModule(num)}
          >
            Module {num}
          </button>
        ))}
      </div>
    </div>
  );
}
