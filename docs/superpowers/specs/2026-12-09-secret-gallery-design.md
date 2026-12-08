# Desain Fitur Galeri Foto In-LCD pada Pesan Rahasia

**Tanggal:** 2026-12-09  
**Status:** Menunggu persetujuan pengguna  

## 1. Tujuan & Konteks
Memperkaya isi **Pesan Rahasia** (`sms-4` yang dibuka dengan PIN 4 digit) agar tidak hanya berisi halaman teks, tetapi juga menampilkan **beberapa gambar kenangan yang dapat diklik langsung di dalam layar LCD Nokia**. Gambar dirender dengan efek monokrom dot-matrix Nokia menggunakan CSS native agar ringan, responsif, dan menyatu dengan backlight LCD tanpa membuka modal baru.

## 2. Batasan & Non-Goals
- **Pertahankan PIN 4 digit:** Alur penguncian dan verifikasi PIN (`screen === 'pin'` → `verifyPin`) tetap tidak berubah.
- **Tanpa modal baru:** Mengklik gambar tidak boleh membuka `ModalBackdrop` (berbeda dengan pemutar Spotify); seluruh interaksi foto terjadi di dalam area `.lcd-screen`.
- **Performa ringan & native CSS:** Tidak menggunakan `<canvas>` pixel-dithering atau library pemrosesan gambar eksternal.
- **Keterbatasan ruang LCD:** Area `.lcd-body` berukuran bersih `196 × 120 px`. Seluruh elemen galeri dan viewer foto harus muat tanpa overflow maupun teks terpotong.
- **Non-Goal:** Tidak menambahkan uploader file gambar ke `EditorModal` (DEV) pada tahap ini; gambar dikonfigurasi lewat daftar data lokal di `src/data/messages.ts` dan folder `public/images/` agar mudah diganti dengan foto asli (JPG/PNG/WebP/SVG).

## 3. Pendekatan yang Dipertimbangkan
1. **Halaman Galeri Thumbnail → Klik Masuk Mode Foto Penuh In-LCD *(Dipilih)***
   - Halaman awal Pesan Rahasia tetap berupa halaman teks (`1/3`, `2/3`). Halaman terakhir (`3/3`) menampilkan grid thumbnail gambar bergaya Nokia. Mengklik salah satu gambar (atau menekan `OK`) langsung mengubah tampilan `.lcd-body` menjadi mode **Foto Penuh In-LCD** dengan caption singkat dan navigasi antar foto.
   - *Trade-off:* Ada 1 transisi dari daftar thumbnail ke foto penuh, namun foto mendapat hampir seluruh ruang `196 × 120 px` sehingga jelas dilihat dan caption tetap terbaca.
2. **Split View (1 Foto Preview + Deretan Thumbnail Sekaligus)**
   - Menampilkan preview dan thumbnail bersamaan di halaman yang sama.
   - *Trade-off:* Ruang `196 × 120 px` terbagi dua sehingga preview menjadi terlalu sempit dan caption hampir tidak muat.
3. **Halaman Campur (Teks Pendek + 1 Gambar per Halaman)**
   - Menggabungkan 1 gambar dan teks pada tiap halaman.
   - *Trade-off:* Pengguna tidak bisa memilih gambar sekaligus dari daftar, dan teks pesan terpaksa dipotong pendek.

## 4. Desain Arsitektur & Perilaku

### 4.1 Model Data (`src/types.ts` & `src/data/messages.ts`)
- Menambahkan tipe `SecretPhoto`:
  ```ts
  export interface SecretPhoto {
    id: string;
    src: string;
    alt: string;
    caption: string;
  }
  ```
- Menambahkan properti opsional `photos?: SecretPhoto[]` pada `SmsMessage`.
- Untuk `sms-4` (`Pesan Rahasia`), `DEFAULT_SECRET_PHOTOS` berisi **3 gambar contoh lokal** di `public/images/` (`/images/kenangan-1.svg`, `/images/kenangan-2.svg`, `/images/kenangan-3.svg`) dengan caption singkat (`<= 40` karakter agar muat 1–2 baris di LCD).
- `buildMessages(config)` menyertakan `photos: [...DEFAULT_SECRET_PHOTOS]` pada `sms-4`, sehingga halaman teks tetap dapat dikustomisasi dari `config.secretMessageBody` dan halaman galeri otomatis muncul sebagai halaman terakhir (`totalPages = msg.pages.length + (hasPhotos ? 1 : 0)`).

### 4.2 State & Navigasi (`src/App.tsx` & `src/components/LcdScreen.tsx`)
State baru di `App.tsx` (reset otomatis saat membuka pesan lain, menyimpan config, atau keluar ke `inbox`):
- `selectedPhotoIndex: number` (default `0`) — indeks foto tersorot pada grid galeri maupun yang tampil di viewer.
- `isViewingPhoto: boolean` (default `false`) — penanda mode Foto Penuh In-LCD aktif di dalam `screen === 'message'`.

Aturan interaksi (mouse/touch & D-pad/keyboard):
- **Membuka Pesan Rahasia:** `PIN 4 digit` benar → masuk halaman `1/N` (teks), `isViewingPhoto = false`, `selectedPhotoIndex = 0`.
- **Berpindah Halaman Teks → Galeri:** Saat berada di halaman teks terakhir, menekan `OK` atau `▼` (`ArrowDown`) masuk ke halaman galeri (`pageIndex === msg.pages.length`).
- **Di Halaman Galeri (`isViewingPhoto === false`):**
  - **Klik thumbnail (`onSelectPhoto(idx)`):** Langsung set `selectedPhotoIndex = idx` dan `isViewingPhoto = true` (tampilan LCD langsung berpindah ke foto penuh).
  - **`▲ / ▼` (`ArrowUp / ArrowDown`):** Menggeser sorotan thumbnail (`0 .. photos.length - 1`). Menekan `▲` saat berada di thumbnail `0` kembali ke halaman teks terakhir (`pageIndex = msg.pages.length - 1`).
  - **`OK` (`Enter`) / softkey `Buka`:** Membuka foto yang sedang tersorot (`isViewingPhoto = true`).
  - **`C` (`Backspace/Escape`) / softkey `Kembali`:** Kembali ke `inbox`.
- **Di Mode Foto Penuh In-LCD (`isViewingPhoto === true`):**
  - **Tampilan `.lcd-body`:**
    - `.msg-meta`: label `Foto` (kiri) dan indeks `{selectedPhotoIndex + 1}/{photos.length}` (kanan).
    - `.lcd-photo-stage`: bingkai foto monokrom LCD ukuran penuh dengan `onClick` untuk lanjut ke foto berikutnya (atau kembali ke galeri setelah foto terakhir), plus label/caption singkat (`.lcd-photo-caption`, maksimal 2 baris, `overflow: hidden`).
  - **Navigasi:**
    - `▲ / ▼`: Pindah ke foto sebelumnya / berikutnya (dibatasi `0 .. photos.length - 1`).
    - `OK` / softkey kanan (`Lanjut` / `Selesai`): Maju ke foto berikutnya; jika sudah di foto terakhir, menutup viewer (`isViewingPhoto = false`) kembali ke halaman galeri.
    - `C` / softkey kiri (`Kembali`): Langsung menutup viewer (`isViewingPhoto = false`) kembali ke halaman galeri.

### 4.3 Efek Layar Nokia Monokrom CSS (`src/styles/retro-sms.css`)
- Memanfaatkan `.lcd-screen` (`--lcd-bg: #9ab574`, `--lcd-bg-lit: #b4d186`, `--lcd-ink: #1a2414`) serta overlay grid `.lcd-screen::after` (`3px × 3px`, `z-index: 3`).
- Pada elemen frame thumbnail (`.lcd-thumb-frame`) dan viewer (`.lcd-photo-frame`):
  - Latar dasar `var(--lcd-bg-lit)` agar kontras stabil, `border: 1.5px solid var(--lcd-ink)`, `position: relative`, `overflow: hidden`.
  - Gambar `.lcd-pixel-img`:
    - `width: 100%; height: 100%; object-fit: cover; display: block;`
    - `filter: grayscale(1) contrast(1.45) brightness(1.06);`
    - `mix-blend-mode: multiply;` (piksel terang transparan ke warna hijau LCD, piksel gelap menjadi tinta hijau tua).
    - `image-rendering: pixelated;`
  - Pseudo-element `::after` pada frame foto menambahkan pola dot-matrix piksel `2px × 2px` halus (`repeating-linear-gradient`) dan bayangan inset tipis (`inset 0 1px 3px rgba(26, 36, 20, 0.35)`), sehingga foto asli berwarna maupun ilustrasi SVG akan terlihat menyatu sebagai tampilan LCD Nokia 3310 asli.
- Thumbnail aktif/terpilih (`.lcd-thumb-item.selected`) ditandai outline/border ganda kontras dan nomor indeks berlatar tinta LCD (`background: var(--lcd-ink); color: var(--lcd-bg-lit)`).
- Layout grid thumbnail menggunakan `grid-template-columns: repeat(3, minmax(0, 1fr))` (atau `repeat(auto-fit, ...)` yang aman di `196px`) dengan `min-height: 0` sehingga 3 thumbnail + judul kecil muat di `120px` tinggi `.lcd-body` tanpa terpotong.

### 4.4 Aset Gambar Contoh (`public/images/`)
- Membuat 3 ilustrasi SVG monokrom/kontras tinggi bertema kenangan di `public/images/kenangan-1.svg`, `kenangan-2.svg`, dan `kenangan-3.svg` (ukuran kecil, ringan, dan bebas dependensi eksternal).
- Karena `mix-blend-mode: multiply` dan `grayscale(1) contrast(1.45)` diterapkan pada `<img>`, pengguna dapat langsung mengganti file di `public/images/` dengan foto pribadi berformat `.jpg`/`.png`/`.webp` tanpa mengubah logika komponen.

## 5. Rencana Pengujian & Verifikasi
- Unit/contract test di `test/sanity.test.mjs`:
  - `buildMessages(DEFAULT_CONFIG)` menyertakan `photos` pada Pesan Rahasia (`sms-4`) dengan 3 item valid, dan aset `public/images/*.svg` tersedia serta tersalin ke `dist/images/`.
  - `LcdScreen.tsx` dan `App.tsx` menangani transisi halaman galeri (`isViewingPhoto`, `selectedPhotoIndex`) dan tetap menjaga alur PIN 4 digit tanpa modal foto baru.
  - `src/styles/retro-sms.css` mendefinisikan efek LCD Nokia (`grayscale`, `mix-blend-mode: multiply`, `.lcd-thumb-grid`, `.lcd-photo-frame`) dengan pengaman anti-overflow (`min-height: 0`, `overflow: hidden`).
- Menjalankan `npm.cmd run build`, `npm.cmd run lint`, dan `npm.cmd test`.
