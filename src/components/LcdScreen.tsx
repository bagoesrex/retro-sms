import type { ScreenMode, SmsMessage } from '../types.ts';

export interface LcdScreenProps {
  screen: ScreenMode;
  isBacklit: boolean;
  clock: string;
  dateLabel: string;
  sender: string;
  secretPin: string;
  dialNumber: string;
  messages: readonly SmsMessage[];
  selectedIndex: number;
  activeMsgIndex: number;
  pageIndex: number;
  pinInput: string;
  pinError: boolean;
  melodyPlaying: boolean;
  selectedPhotoIndex: number;
  isViewingPhoto: boolean;
  onOk: () => void;
  onBack: () => void;
  onOpenNote: () => void;
  onSelectMessage: (index: number) => void;
  onSelectPhoto: (index: number) => void;
  onAdvancePhoto: () => void;
}

const LCD_STATUS_BAR = (
  <div className="lcd-status">
    <div className="signal-bars" aria-label="Sinyal penuh">
      <span />
      <span />
      <span />
      <span />
    </div>
    <div className="status-carrier">GIFTKUY</div>
    <div className="battery-icon" aria-label="Baterai penuh">
      <div className="battery-body">
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="battery-tip" />
    </div>
  </div>
);

const PIN_SLOTS = [0, 1, 2, 3] as const;

export function LcdScreen({
  screen,
  isBacklit,
  clock,
  dateLabel,
  sender,
  secretPin,
  dialNumber,
  messages,
  selectedIndex,
  activeMsgIndex,
  pageIndex,
  pinInput,
  pinError,
  melodyPlaying,
  selectedPhotoIndex,
  isViewingPhoto,
  onOk,
  onBack,
  onOpenNote,
  onSelectMessage,
  onSelectPhoto,
  onAdvancePhoto,
}: LcdScreenProps) {
  const unreadCount = messages.reduce((acc, m) => acc + (m.read ? 0 : 1), 0);
  const activeMsg = messages[activeMsgIndex] ?? messages[0];

  let bodyContent = null;
  let softkeyContent = null;

  if (screen === 'standby') {
    if (dialNumber) {
      bodyContent = (
        <div className="standby-view">
          <div className="standby-date">NOMOR TUJUAN</div>
          <div className="dial-preview">{dialNumber}</div>
        </div>
      );
      softkeyContent = (
        <>
          <button type="button" className="softkey-action" onClick={onBack}>
            Hapus
          </button>
          <button type="button" className="softkey-action primary" onClick={onOk}>
            Panggil
          </button>
        </>
      );
    } else {
      const alertLabel = unreadCount > 0 ? `${unreadCount} Pesan Baru` : 'Kotak Masuk';
      bodyContent = (
        <div className="standby-view">
          <div className="standby-clock">{clock}</div>
          <div className="standby-date">{dateLabel}</div>
          <button
            type="button"
            className={`standby-alert${unreadCount > 0 ? ' pulse' : ''}`}
            onClick={onOk}
          >
            <span aria-hidden="true">✉</span>
            <span>{alertLabel}</span>
          </button>
        </div>
      );
      softkeyContent = (
        <>
          <button type="button" className="softkey-action" onClick={onOpenNote}>
            Catatan
          </button>
          <button type="button" className="softkey-action primary" onClick={onOk}>
            Baca
          </button>
        </>
      );
    }
  } else if (screen === 'inbox') {
    bodyContent = (
      <>
        <div className="inbox-header">
          <span>KOTAK MASUK</span>
          <span>
            {selectedIndex + 1}/{messages.length}
          </span>
        </div>
        <div className="inbox-list">
          {messages.map((msg, i) => {
            const icon = msg.locked ? '🔒' : msg.read ? '○' : '●';
            return (
              <button
                key={msg.id}
                type="button"
                className={`inbox-item${i === selectedIndex ? ' selected' : ''}`}
                onClick={() => onSelectMessage(i)}
              >
                <span className="inbox-icon" aria-hidden="true">
                  {icon}
                </span>
                <span className="inbox-title">{msg.title}</span>
              </button>
            );
          })}
        </div>
      </>
    );
    softkeyContent = (
      <>
        <button type="button" className="softkey-action" onClick={onBack}>
          Kembali
        </button>
        <button type="button" className="softkey-action primary" onClick={onOk}>
          Buka
        </button>
      </>
    );
  } else if (screen === 'message' && activeMsg) {
    const photos = activeMsg.photos ?? [];
    const hasGallery = photos.length > 0;
    const totalPages = activeMsg.pages.length + (hasGallery ? 1 : 0);
    const isGalleryPage = hasGallery && pageIndex === activeMsg.pages.length;

    if (isGalleryPage && isViewingPhoto) {
      const safePhotoIndex = Math.max(0, Math.min(selectedPhotoIndex, photos.length - 1));
      const photo = photos[safePhotoIndex];
      const hasNextPhoto = safePhotoIndex < photos.length - 1;

      bodyContent = (
        <>
          <div className="msg-meta">
            <span>Foto</span>
            <span>
              {safePhotoIndex + 1}/{photos.length}
            </span>
          </div>
          <div className="lcd-photo-stage">
            <button
              type="button"
              className="lcd-photo-frame"
              aria-label={`${photo.alt}. Klik untuk ${hasNextPhoto ? 'foto berikutnya' : 'kembali ke galeri'}`}
              onClick={onAdvancePhoto}
            >
              <img className="lcd-pixel-img" src={photo.src} alt={photo.alt} />
            </button>
            <div className="lcd-photo-caption">{photo.caption}</div>
          </div>
        </>
      );
      softkeyContent = (
        <>
          <button type="button" className="softkey-action" onClick={onBack}>
            Kembali
          </button>
          <button type="button" className="softkey-action primary" onClick={onOk}>
            {hasNextPhoto ? 'Lanjut' : 'Tutup'}
          </button>
        </>
      );
    } else if (isGalleryPage) {
      bodyContent = (
        <>
          <div className="msg-meta">
            <span>Dari: {activeMsg.sender}</span>
            <span>
              {pageIndex + 1}/{totalPages}
            </span>
          </div>
          <div className="lcd-gallery-hint">Pilih kenangan:</div>
          <div className="lcd-thumb-grid">
            {photos.map((photo, idx) => {
              const isSelected = idx === selectedPhotoIndex;
              return (
                <button
                  key={photo.id}
                  type="button"
                  className={`lcd-thumb-item${isSelected ? ' selected' : ''}`}
                  aria-pressed={isSelected}
                  aria-label={`Buka foto ${idx + 1}: ${photo.caption}`}
                  onClick={() => onSelectPhoto(idx)}
                >
                  <span className="lcd-thumb-frame">
                    <img className="lcd-pixel-img" src={photo.src} alt={photo.alt} />
                  </span>
                  <span className="lcd-thumb-badge">#{idx + 1}</span>
                </button>
              );
            })}
          </div>
        </>
      );
      softkeyContent = (
        <>
          <button type="button" className="softkey-action" onClick={onBack}>
            Kembali
          </button>
          <button type="button" className="softkey-action primary" onClick={onOk}>
            Buka
          </button>
        </>
      );
    } else {
      const text = activeMsg.pages[pageIndex] ?? '';
      const isLastPage = pageIndex >= totalPages - 1;
      const rightLabel = activeMsg.hasMelody ? 'Putar' : isLastPage ? 'Selesai' : 'Lanjut';

      bodyContent = (
        <>
          <div className="msg-meta">
            <span>Dari: {activeMsg.sender}</span>
            <span>
              {pageIndex + 1}/{totalPages}
            </span>
          </div>
          <div className="msg-text">{text}</div>
          {activeMsg.hasMelody ? (
            <button type="button" className="msg-music-bar" onClick={onOk}>
              <span>{melodyPlaying ? 'Nada 8-bit diputar...' : 'Putar di Spotify'}</span>
              <span
                className={`music-notes${melodyPlaying ? ' playing' : ''}`}
                aria-hidden="true"
              >
                ♫ ♪
              </span>
            </button>
          ) : null}
        </>
      );
      softkeyContent = (
        <>
          <button type="button" className="softkey-action" onClick={onBack}>
            Kembali
          </button>
          <button type="button" className="softkey-action primary" onClick={onOk}>
            {rightLabel}
          </button>
        </>
      );
    }
  } else if (screen === 'pin') {
    const hintMsg = pinError ? 'PIN salah! Cek sticky note' : 'Ketik 4 angka di keypad';
    bodyContent = (
      <div className="pin-view">
        <div className="pin-title">🔒 PESAN RAHASIA</div>
        <div className="pin-slots" aria-label={`PIN terisi ${pinInput.length} dari 4 digit`}>
          {PIN_SLOTS.map((slotIdx) => {
            const filled = slotIdx < pinInput.length;
            return (
              <div key={slotIdx} className={`pin-slot${filled ? ' filled' : ''}`}>
                {filled ? '*' : ''}
              </div>
            );
          })}
        </div>
        <div className="pin-hint">{hintMsg}</div>
      </div>
    );
    softkeyContent = (
      <>
        <button type="button" className="softkey-action" onClick={onBack}>
          {pinInput.length > 0 ? 'Hapus' : 'Batal'}
        </button>
        <button type="button" className="softkey-action primary" onClick={onOk}>
          Buka
        </button>
      </>
    );
  } else if (screen === 'calling') {
    const isSpecial = dialNumber === secretPin;
    bodyContent = (
      <div className="center-status">
        <div className="pixel-heart" aria-hidden="true">
          {isSpecial ? '♥' : '☎'}
        </div>
        <div>{isSpecial ? `Memanggil ${sender}...` : `Memanggil ${dialNumber}`}</div>
        <div className="calling-sub">
          {isSpecial ? 'Selalu ada buat kamu :)' : 'Nomor sedang kangen'}
        </div>
      </div>
    );
    softkeyContent = (
      <>
        <button type="button" className="softkey-action primary" onClick={onBack}>
          Tutup
        </button>
        <span />
      </>
    );
  }

  return (
    <div className="lcd-bezel">
      <div className={`lcd-screen${isBacklit ? ' backlight' : ''}`}>
        {LCD_STATUS_BAR}
        <div className="lcd-body">{bodyContent}</div>
        <div className="lcd-softkey">{softkeyContent}</div>
      </div>
    </div>
  );
}
