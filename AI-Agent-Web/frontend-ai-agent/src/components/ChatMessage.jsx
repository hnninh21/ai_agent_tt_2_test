import React from 'react';
import '../styles/ChatMessage.css'; // Giả sử có file CSS riêng

const ChatMessage = ({ sender, text }) => {
  return (
    <div
      style={{
        textAlign: sender === 'user' ? 'right' : 'left',
        marginBottom: '0.5rem',
      }}
    >
      <span
        style={{
          display: 'inline-block',
          background: sender === 'user' ? '#dcf8c6' : '#f1f0f0',
          padding: '0.5rem',
          borderRadius: '10px',
          maxWidth: '80%',
        }}
      >
        {text}
      </span>
    </div>
  );
};

export default ChatMessage;