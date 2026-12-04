import type { GiftConfig, SmsMessage } from '../types.ts';

export const DEFAULT_CONFIG: GiftConfig = {
  recipient: 'Tole',
  sender: 'Aku',
  secretPin: '1402',
  stickyNoteLabel: 'tgl jadian kita',
  stickyNoteModalText: 'Jangan lupa ya, PIN buat buka pesan terakhir itu tanggal jadian kita:',
  secretMessageBody:
    'Makasih ya sudah\nbertahan & tumbuh\nbareng sejauh ini.\nKamu hebat banget!\n\nSemoga di semua hari\nyang bakal datang,\nkita tetap saling jaga\ndan tetap bersama <3',
  dateLabel: '14 Feb • Kenangan',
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
      'Tekan OK buat putar\nnada dering kecil ini.\n\nTiap denger melodi\nini, inget aku ya ♫',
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
  },
];

export function sanitizePin(input: string, fallback = DEFAULT_CONFIG.secretPin): string {
  const trimmed = input.trim();
  return /^\d{4}$/.test(trimmed) ? trimmed : fallback;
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
