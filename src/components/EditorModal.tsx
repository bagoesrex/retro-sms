import { useState } from 'react';
import type { FormEvent } from 'react';
import type { GiftConfig } from '../types.ts';
import { DEFAULT_CONFIG, sanitizePin, extractSpotifyTrackId } from '../data/messages.ts';
import { ModalBackdrop } from './ModalBackdrop.tsx';

export interface EditorModalProps {
  config: GiftConfig;
  onSave: (newConfig: GiftConfig) => void;
  onClose: () => void;
}

export function EditorModal({ config, onSave, onClose }: EditorModalProps) {
  const [recipient, setRecipient] = useState(config.recipient);
  const [sender, setSender] = useState(config.sender);
  const [secretPin, setSecretPin] = useState(config.secretPin);
  const [stickyNoteLabel, setStickyNoteLabel] = useState(config.stickyNoteLabel);
  const [secretMessageBody, setSecretMessageBody] = useState(config.secretMessageBody);
  const [spotifyTrackUrl, setSpotifyTrackUrl] = useState(config.spotifyTrackUrl);
  const [spotifyError, setSpotifyError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedSpotify = spotifyTrackUrl.trim();
    if (trimmedSpotify && !extractSpotifyTrackId(trimmedSpotify)) {
      setSpotifyError(
        'Masukkan link lagu Spotify (open.spotify.com/track/...) atau 22-karakter Track ID yang valid.'
      );
      return;
    }

    onSave({
      ...config,
      recipient: recipient.trim() || config.recipient,
      sender: sender.trim() || config.sender,
      secretPin: sanitizePin(secretPin, config.secretPin),
      stickyNoteLabel: stickyNoteLabel.trim() || config.stickyNoteLabel,
      secretMessageBody: secretMessageBody.trim() || config.secretMessageBody,
      spotifyTrackUrl: trimmedSpotify || DEFAULT_CONFIG.spotifyTrackUrl,
    });
  };

  return (
    <ModalBackdrop ariaLabel="Kustomisasi demo GiftKuy" onClose={onClose}>
      <form className="editor-card" onSubmit={handleSubmit}>
        <h2 className="editor-title">Kustomisasi Demo GiftKuy.id</h2>
        <p className="editor-sub">
          Ubah penerima, pengirim, PIN rahasia, sticky note, dan pesan terakhir untuk preview
          kustomisasi hadiah ini.
        </p>

        <div className="field-grid">
          <div className="field">
            <label htmlFor="inputRecipient">Nama Penerima</label>
            <input
              id="inputRecipient"
              name="recipient"
              type="text"
              autoComplete="off"
              maxLength={32}
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="inputPin">PIN (4 Digit)</label>
            <input
              id="inputPin"
              name="secretPin"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              pattern="\d{4}"
              maxLength={4}
              value={secretPin}
              onChange={(e) => setSecretPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="inputSender">Nama Pengirim (Pesan &amp; Panggilan PIN)</label>
          <input
            id="inputSender"
            name="sender"
            type="text"
            autoComplete="off"
            maxLength={32}
            value={sender}
            onChange={(e) => setSender(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="inputSticky">Label Sticky Note</label>
          <input
            id="inputSticky"
            name="stickyNoteLabel"
            type="text"
            autoComplete="off"
            maxLength={40}
            value={stickyNoteLabel}
            onChange={(e) => setStickyNoteLabel(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="inputSpotifyTrack">Link / ID Lagu Spotify</label>
          <input
            id="inputSpotifyTrack"
            name="spotifyTrackUrl"
            type="text"
            autoComplete="off"
            placeholder="https://open.spotify.com/track/..."
            aria-invalid={spotifyError ? true : undefined}
            aria-describedby={spotifyError ? 'spotifyTrackError' : undefined}
            value={spotifyTrackUrl}
            onChange={(e) => {
              setSpotifyTrackUrl(e.target.value);
              if (spotifyError) setSpotifyError(null);
            }}
          />
          {spotifyError ? (
            <p id="spotifyTrackError" className="field-error" role="alert">
              {spotifyError}
            </p>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor="inputSecretBody">Isi Pesan Rahasia (pisahkan halaman dgn baris kosong)</label>
          <textarea
            id="inputSecretBody"
            name="secretMessageBody"
            autoComplete="off"
            value={secretMessageBody}
            onChange={(e) => setSecretMessageBody(e.target.value)}
            required
          />
        </div>

        <div className="editor-actions">
          <button type="button" className="ghost-btn" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="primary-btn">
            Terapkan
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
}
