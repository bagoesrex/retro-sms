import { memo } from 'react';

export interface BottomHintProps {
  hintText: string;
}

export const BottomHint = memo(function BottomHint({ hintText }: BottomHintProps) {
  return (
    <footer className="bottom-hint">
      <div className="hint-text">{hintText}</div>
      <div className="brand-footer">GIFTKUY 3310 • RETRO EDITION</div>
    </footer>
  );
});
