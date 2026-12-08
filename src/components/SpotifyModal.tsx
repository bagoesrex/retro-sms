import { buildSpotifyEmbedUrl } from '../data/messages.ts';
import { ModalBackdrop } from './ModalBackdrop.tsx';

export interface SpotifyModalProps {
  spotifyTrackUrl: string;
  soundEnabled: boolean;
  melodyPlaying: boolean;
  onToggleMelody: () => void;
  onClose: () => void;
}

export function SpotifyModal({
  spotifyTrackUrl,
  soundEnabled,
  melodyPlaying,
  onToggleMelody,
  onClose,
}: SpotifyModalProps) {
  const embedUrl = buildSpotifyEmbedUrl(spotifyTrackUrl);
  const melodyLabel = melodyPlaying
    ? 'Hentikan 8-bit'
    : soundEnabled
      ? 'Nada Dering 8-bit'
      : '8-bit (Suara Mati)';

  return (
    <ModalBackdrop ariaLabel="Pemutar lagu Spotify" onClose={onClose}>
      <div className="spotify-card">
        <div className="spotify-header">
          <h2 className="spotify-title">♫ Lagu Kita</h2>
          <p className="spotify-sub">Preview 30 detik • Login Spotify untuk lagu penuh</p>
        </div>

        <div className="spotify-embed-frame">
          <iframe
            title="Spotify Lagu Kita"
            src={embedUrl}
            width="100%"
            height={152}
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
          />
        </div>

        <div className="spotify-actions">
          <button
            type="button"
            className="ghost-btn spotify-8bit-btn"
            aria-pressed={melodyPlaying}
            onClick={onToggleMelody}
          >
            {melodyLabel}
          </button>
          <button type="button" className="primary-btn" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}
