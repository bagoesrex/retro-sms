import { memo } from 'react';

export interface NavClusterProps {
  onClear: () => void;
  onOk: () => void;
  onUp: () => void;
  onDown: () => void;
}

export const NavCluster = memo(function NavCluster({
  onClear,
  onOk,
  onUp,
  onDown,
}: NavClusterProps) {
  return (
    <div className="nav-cluster">
      <button
        type="button"
        className="btn-clear"
        title="Kembali / Hapus (C)"
        onClick={onClear}
      >
        C
      </button>
      <button
        type="button"
        className="btn-navi"
        title="Pilih / OK (Enter)"
        onClick={onOk}
      >
        OK
      </button>
      <div className="arrow-rocker">
        <button type="button" className="btn-arrow" aria-label="Atas" onClick={onUp}>
          ▲
        </button>
        <button type="button" className="btn-arrow" aria-label="Bawah" onClick={onDown}>
          ▼
        </button>
      </div>
    </div>
  );
});
