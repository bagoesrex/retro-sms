import { memo } from 'react';

export interface StickyNoteProps {
  label: string;
  secretPin: string;
  onClick: () => void;
}

export const StickyNote = memo(function StickyNote({
  label,
  secretPin,
  onClick,
}: StickyNoteProps) {
  return (
    <button
      type="button"
      className="sticky-note"
      title="Klik untuk memperbesar catatan"
      onClick={onClick}
    >
      PIN rahasia:
      <br />
      {label}
      <br />
      <span className="sticky-pin-code">{secretPin}</span> 💛
    </button>
  );
});
