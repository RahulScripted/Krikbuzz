/*
From Uiverse.io by aaronross1 - https://uiverse.io/aaronross1/wicked-rat-49
MIT License, Copyright (c) mobinkakei, mobinkakei (Mobeen), aaronross1
*/

import './typing-indicator.css';

/** Three bouncing dots with their shadows. Shows while the assistant writes. */
export function TypingIndicator({ label = 'Typing…' }: { label?: string }) {
  return (
    <span role="status" aria-label={label}>
      <span className="kb-typing" aria-hidden="true">
        <span className="kb-typing__circle" />
        <span className="kb-typing__circle" />
        <span className="kb-typing__circle" />
        <span className="kb-typing__shadow" />
        <span className="kb-typing__shadow" />
        <span className="kb-typing__shadow" />
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
