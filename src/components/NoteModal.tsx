import { ModalBackdrop } from './ModalBackdrop.tsx';

export interface NoteModalProps {
  modalText: string;
  secretPin: string;
  onClose: () => void;
}

export function NoteModal({ modalText, secretPin, onClose }: NoteModalProps) {
  return (
    <ModalBackdrop ariaLabel="Catatan PIN" onClose={onClose}>
      <div className="note-card">
        <div>
          &ldquo;{modalText} <strong>{secretPin}</strong> 💛&rdquo;
        </div>
        <button type="button" className="note-close-btn" onClick={onClose}>
          TARUH KEMBALI
        </button>
      </div>
    </ModalBackdrop>
  );
}
