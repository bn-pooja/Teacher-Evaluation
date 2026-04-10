import React from 'react';

export default function ClassesPage({ onSelectClass }) {
  return (
    <div className="classes-page">
      <h1>Select a Class</h1>
      <div className="classes-list">
        {["A", "B", "C"].map((cls) => (
          <button
            key={cls}
            className="class-btn"
            onClick={() => onSelectClass(cls)}
          >
            Class {cls}
          </button>
        ))}
      </div>
    </div>
  );
}
