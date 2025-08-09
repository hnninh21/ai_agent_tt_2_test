import React from 'react';
import './ProgressBar.css'; // Tạo file CSS mới

export default function ProgressBar({ percentage }) {
  return (
    <div className="progress-bar-container">
      <div className="progress-bar-fill" style={{ width: `${percentage}%` }} />
    </div>
  );
}