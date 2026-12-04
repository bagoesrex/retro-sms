import { memo } from 'react';

export interface TopBarProps {
  unreadCount: number;
  recipient: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenEditor?: () => void;
}

export const TopBar = memo(function TopBar({
  unreadCount,
  recipient,
  soundEnabled,
  onToggleSound,
  onOpenEditor,
}: TopBarProps) {
  const kickerText =
    unreadCount > 0 ? `${unreadCount} PESAN BELUM DIBACA` : 'SEMUA PESAN SUDAH DIBACA ✓';

  return (
    <header className="top-bar">
      <div className="header-meta">
        <div className="header-kicker">{kickerText}</div>
        <div className="header-dedication">untuk {recipient}</div>
      </div>

      <div className="top-actions">
        {onOpenEditor ? (
          <button type="button" className="sound-btn" onClick={onOpenEditor}>
            <span aria-hidden="true">✎</span>
            <span>EDIT DEMO</span>
          </button>
        ) : null}
        <button
          type="button"
          className={`sound-btn ${soundEnabled ? '' : 'muted'}`}
          aria-pressed={soundEnabled}
          onClick={onToggleSound}
        >
          <span aria-hidden="true">♪</span>
          <span>{soundEnabled ? 'SUARA AKTIF' : 'SUARA MATI'}</span>
        </button>
      </div>
    </header>
  );
});
