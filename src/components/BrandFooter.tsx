import { memo } from 'react';

export interface BrandFooterProps {
  onOpenEditor: () => void;
}

export const BrandFooter = memo(function BrandFooter({ onOpenEditor }: BrandFooterProps) {
  return (
    <aside className="brand-footer-float" aria-label="Demo GiftKuy.id">
      <p className="brand-tag">MADE WITH GIFTKUY.ID</p>
      <h2 className="brand-headline">Kustomisasi hadiah HP jadul</h2>
      <p className="brand-sub">
        Ubah nama, PIN rahasia, sticky note, dan isi pesan secara langsung.
      </p>
      <button type="button" className="brand-cta" onClick={onOpenEditor}>
        Coba Kustomisasi Demo
      </button>
    </aside>
  );
});
