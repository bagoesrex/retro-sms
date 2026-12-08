# Design Spec: Integrasi Spotify Preview di "Lagu Kita"

## Intent & Why
Menambahkan pemutar preview Spotify langsung pada pesan **"Lagu kita ♫"** (`sms-3`) sehingga penerima hadiah bisa langsung memutar lagu personal di halaman hadiah HP jadul ini, tanpa merusak proporsi layar LCD dot-matrix dan tanpa menyebabkan overflow atau elemen tertimpa di ukuran layar mana pun.

## Goals, Non-Goals, Anti-Goals
- **Goals:**
  - Memutar preview lagu Spotify langsung di dalam halaman (30 detik untuk pengunjung non-login, atau full track bila login Spotify di browser) lewat tombol putar pada pesan `"Lagu kita ♫"`.
  - Menjaga area `#stage`, `.phone-scene`, `.sticky-note`, dan `.brand-footer-float` bebas overflow maupun tabrakan visual di seluruh viewport (termasuk HP sempit 320px–360px dan landscape pendek).
  - Mempertahankan melodi 8-bit Web Audio (`startMelody`) sebagai opsi nostalgia pendamping di dalam modal player.
  - Menyediakan pengaturan link/URI/ID lagu Spotify di `EditorModal` (DEV) dengan sanitasi ketat.
- **Non-Goals:**
  - Tidak menggunakan Spotify Web API (`preview_url` sudah dideprekasi/null untuk mayoritas track dan memerlukan backend + OAuth).
  - Tidak menggunakan Spotify Web Playback SDK (mewajibkan pengguna login akun Spotify Premium).
  - Tidak melakukan scraping HTML `open.spotify.com/embed`.
- **Anti-Goals:**
  - Tidak menyematkan `<iframe>` Spotify (lebar minimal resmi `280px`, tinggi `152px`) ke dalam `.lcd-body` (`212px × 130px`) yang pasti menyebabkan clipping atau teks tertimpa.
  - Tidak memasukkan URL input mentah ke `iframe.src` tanpa validasi host & format track ID.

## Constraints
- Aplikasi berjalan 100% static client-side (Vite + React) tanpa backend.
- Spotify Embed player *compact* (`height: 152px`) membutuhkan lebar container minimal sekitar `280px` agar kontrol player tidak terpotong.
- Semua modal wajib menggunakan `ModalBackdrop` (`z-index: 50`, `aria-modal="true"`, trap `Tab`, tutup dengan `Escape`, `overscroll-behavior: contain`).

## Approaches
1. **Opsi A (Dipilih): Spotify Modal Player via `ModalBackdrop`**
   - *Mekanisme:* Layar LCD pesan `"Lagu kita ♫"` tetap bergaya dot-matrix (`.msg-music-bar` + softkey `Putar`). Saat diklik / tekan `OK`, membuka `SpotifyModal` di atas `ModalBackdrop` berisi Spotify Embed `152px` (`width: 100%`), kontrol opsional nada dering 8-bit, dan tombol tutup.
   - *Trade-off:* Membutuhkan satu layer modal saat lagu diputar, tetapi menjamin nol overflow, nol tabrakan dengan sticky note/footer, serta konsisten dengan `NoteModal`.
2. **Opsi B (Ditolak): Embed di dalam `.lcd-body` dengan `transform: scale()`**
   - *Trade-off:* Kontrol tap menjadi terlalu kecil di mobile, ruang teks pesan terhimpit, dan UI modern Spotify bertabrakan dengan dot-matrix LCD.
3. **Opsi C (Ditolak): Player card persisten di luar HP pada `#stage`**
   - *Trade-off:* Memakan ruang `100dvh` sehingga HP mengecil drastis di mobile dan berisiko menimpa `.brand-footer-float` atau `.sticky-note`.

## Architecture & Design Decisions
1. **Data & Sanitasi (`src/types.ts`, `src/data/messages.ts`):**
   - Tambah field `spotifyTrackUrl: string` pada `GiftConfig` dengan nilai default track Spotify yang valid.
   - Tambah helper murni `extractSpotifyTrackId(input: string): string | null` dan `buildSpotifyEmbedUrl(input: string, fallbackId?: string): string`:
     - Menerima URL `https://open.spotify.com/track/{id}` (opsional prefix `/intl-xx/` dan query `?si=...`), URI `spotify:track:{id}`, atau track ID Base62 langsung (`^[A-Za-z0-9]{22}$`).
     - Hanya menghasilkan URL embed resmi `https://open.spotify.com/embed/track/${trackId}?utm_source=generator&theme=0`. Input invalid jatuh aman ke track ID default.
2. **UI & Interaksi (`src/App.tsx`, `src/components/LcdScreen.tsx`, `src/components/SpotifyModal.tsx`):**
   - Tambah `'spotify'` pada `ActiveModal` (`'note' | 'editor' | 'spotify' | null`).
   - Pada `LcdScreen` saat `screen === 'message'` dan `activeMsg.hasMelody`:
     - `.msg-music-bar` dan softkey `OK` (`Putar`) memicu pembukaan `SpotifyModal` (tidak langsung memutar melodi 8-bit di balik layar tanpa modal).
     - `SpotifyModal` dibungkus `ModalBackdrop` (`ariaLabel="Pemutar lagu Spotify"`).
     - Di dalam `.spotify-card`: judul ringkas `♫ Lagu Kita`, keterangan singkat (`Preview 30 detik • Login Spotify untuk lagu penuh`), slot `<iframe>` dengan tinggi reservasi tetap `152px` dan `allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"`, serta baris aksi berisi tombol sekunder `Nada Dering 8-bit` (toggle `startMelody`/`stopMelody`) dan tombol `TUTUP`.
     - Menutup `SpotifyModal` (via backdrop, `Escape`, atau tombol `TUTUP`) otomatis memanggil `stopMelody()` dan mereset `melodyPlaying`.
3. **Anti-Overflow & Responsive Layout (`src/styles/retro-sms.css`):**
   - `.spotify-card`: `width: min(360px, 100%); margin: auto; max-height: calc(100dvh - 24px); overflow-y: auto; overscroll-behavior: contain; padding: 18px;` (`margin: auto` mencegah pemotongan atas/bawah saat flex container di-scroll pada layar landscape pendek).
   - `.spotify-embed-frame`: `width: 100%; height: 152px; border-radius: 12px; overflow: hidden; background: #121212;` dengan `iframe { display: block; width: 100%; height: 152px; border: 0; }` (nol layout shift, nol celah baseline, nol overflow horizontal).
   - `.spotify-actions`: `display: flex; flex-wrap: wrap; gap: 8px; justify-content: space-between; align-items: center;` agar tombol tidak saling menimpa di layar sempit.
   - Pada `@media (max-width: 380px)`: `.modal-backdrop` memakai `padding: 10px;` dan `.spotify-card` memakai `padding: 14px 12px;` supaya lebar efektif `<iframe>` tetap lega (`~276px–336px`).
4. **Editor Demo DEV (`src/components/EditorModal.tsx`):**
   - Tambah input `Link / ID Lagu Spotify` (`name="spotifyTrackUrl"`, `autoComplete="off"`) agar pembuat demo dapat menempel link lagu Spotify dan langsung melihat hasilnya saat klik `Terapkan`.

## What's Left to the Builder
- Menentukan track ID default yang valid dan ramah semua wilayah untuk `DEFAULT_CONFIG.spotifyTrackUrl`.
- Memastikan seluruh kontrak aksesibilitas, sanitasi URL, dan layout guard tercakup di `test/sanity.test.mjs`, serta lolos `npm run build`, `npm run lint`, dan `npm test`.
