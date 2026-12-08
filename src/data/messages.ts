import type { GiftConfig, SecretPhoto, SmsMessage } from '../types.ts';

export const DEFAULT_SPOTIFY_TRACK_ID = '1U1qumuS2O5Qttw8G7UXOZ';

export const DEFAULT_SECRET_PHOTOS: readonly SecretPhoto[] = [
  {
    id: 'photo-1',
    src: '/images/kenangan-1.svg',
    alt: 'Ilustrasi payung saat hujan pertama kita',
    caption: 'Payung pinjeman pas hujan :)',
  },
  {
    id: 'photo-2',
    src: '/images/kenangan-2.svg',
    alt: 'Ilustrasi dua cangkir kopi hangat bersama',
    caption: 'Ngopi & cerita panjang lebar',
  },
  {
    id: 'photo-3',
    src: '/images/kenangan-3.svg',
    alt: 'Ilustrasi langit malam dan bulan sabit',
    caption: 'Tetap saling jaga selalu <3',
  },
];

export const DEFAULT_CONFIG: GiftConfig = {
  recipient: 'Tole',
  sender: 'Aku',
  secretPin: '1402',
  stickyNoteLabel: 'tgl jadian kita',
  stickyNoteModalText: 'Jangan lupa ya, PIN buat buka pesan terakhir itu tanggal jadian kita:',
  secretMessageBody:
    'Makasih ya sudah\nbertahan & tumbuh\nbareng sejauh ini.\nKamu hebat banget!\n\nSemoga di semua hari\nyang bakal datang,\nkita tetap saling jaga\ndan tetap bersama <3',
  spotifyTrackUrl: `https://open.spotify.com/track/${DEFAULT_SPOTIFY_TRACK_ID}`,
};

export const DEFAULT_MESSAGES: readonly SmsMessage[] = [
  {
    id: 'sms-1',
    sender: 'Aku',
    title: 'Masih inget ini?',
    time: '14/02 20:11',
    locked: false,
    read: false,
    hasMelody: false,
    pages: [
      'Haii...\nCuma mau ngingetin,\ndulu kita kenalan\ncuma gara-gara hujan\ndan payung pinjeman :)',
      'Eh ternyata sampai\nsekarang, kamu masih\njadi tempat pulang\npaling nyaman buatku.',
    ],
  },
  {
    id: 'sms-2',
    sender: 'Aku',
    title: 'Hal kecil ttg kamu',
    time: '14/02 21:05',
    locked: false,
    read: false,
    hasMelody: false,
    pages: [
      'Aku suka banget tiap\nkamu cerita panjang\nlebar soal harimu,\napalagi pas ketawa.',
      'Jangan pernah ngerasa\nceritamu gak penting\nya. Aku selalu suka\ndengerin semuanya :)',
    ],
  },
  {
    id: 'sms-3',
    sender: 'Aku',
    title: 'Lagu kita ♫',
    time: '14/02 21:48',
    locked: false,
    read: false,
    hasMelody: true,
    pages: [
      'Tiap denger melodi\nini, inget aku ya ♫\nTekan OK buat putar:',
    ],
  },
  {
    id: 'sms-4',
    sender: 'Rahasia',
    title: 'Pesan Rahasia',
    time: '14/02 23:59',
    locked: true,
    read: false,
    hasMelody: false,
    pages: [
      'Makasih ya sudah\nbertahan & tumbuh\nbareng sejauh ini.\nKamu hebat banget!',
      'Semoga di semua hari\nyang bakal datang,\nkita tetap saling jaga\ndan tetap bersama <3',
    ],
    photos: DEFAULT_SECRET_PHOTOS.map((photo) => ({ ...photo })),
  },
];

export function sanitizePin(input: string, fallback = DEFAULT_CONFIG.secretPin): string {
  const trimmed = input.trim();
  return /^\d{4}$/.test(trimmed) ? trimmed : fallback;
}

const SPOTIFY_TRACK_ID_RE = /^[A-Za-z0-9]{22}$/;
const SPOTIFY_URI_RE = /^spotify:track:([A-Za-z0-9]{22})$/i;

export function extractSpotifyTrackId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (SPOTIFY_TRACK_ID_RE.test(trimmed)) return trimmed;

  const uriMatch = trimmed.match(SPOTIFY_URI_RE);
  if (uriMatch) return uriMatch[1];

  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:' || url.hostname !== 'open.spotify.com') {
      return null;
    }
    const segments = url.pathname.split('/').filter(Boolean);
    const offset = /^intl-[a-z-]+$/i.test(segments[0] ?? '') ? 1 : 0;
    if (segments[offset] === 'track' && SPOTIFY_TRACK_ID_RE.test(segments[offset + 1] ?? '')) {
      return segments[offset + 1];
    }
    return null;
  } catch {
    return null;
  }
}

export function buildSpotifyEmbedUrl(input: string, fallbackId = DEFAULT_SPOTIFY_TRACK_ID): string {
  const safeFallback = SPOTIFY_TRACK_ID_RE.test(fallbackId) ? fallbackId : DEFAULT_SPOTIFY_TRACK_ID;
  const trackId = extractSpotifyTrackId(input) ?? safeFallback;
  return `https://open.spotify.com/embed/track/${trackId}?utm_source=generator&theme=0`;
}

export function splitMessagePages(body: string): string[] {
  const pages = body
    .split(/\r?\n\s*\r?\n/)
    .map((page) => page.trim())
    .filter(Boolean);
  return pages.length > 0 ? pages : ['...'];
}

export function buildMessages(config: GiftConfig): SmsMessage[] {
  return DEFAULT_MESSAGES.map((msg, idx) => {
    if (idx === 3) {
      return {
        ...msg,
        locked: true,
        read: false,
        pages: splitMessagePages(config.secretMessageBody),
        photos: DEFAULT_SECRET_PHOTOS.map((photo) => ({ ...photo })),
      };
    }
    return {
      ...msg,
      sender: config.sender,
      read: false,
      pages: [...msg.pages],
    };
  });
}
