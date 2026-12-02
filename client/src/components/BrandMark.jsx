import React from 'react';

export function BrandMark({ compact = false }) {
  return (
    <span className="brand">
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <path
          d="M4 4H23C34 4 40 11 40 22C40 33 34 40 23 40H4V27H20C23 27 25 25 25 22C25 19 23 17 20 17H4Z"
          fill="currentColor"
        />
        <circle cx="11" cy="22" r="5" fill="#e94d29" />
      </svg>
      {!compact && (
        <span>
          doubtsetu<span className="accent">.</span>
        </span>
      )}
    </span>
  );
}
