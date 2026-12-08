# Desain Fitur Galeri Foto Split View In-LCD pada Pesan Rahasia

**Tanggal:** 2026-12-09  
**Status:** Disetujui (Revisi ke Opsi 2 Split View + Urutan B)  

## 1. Tujuan & Konteks
Memperkaya isi **Pesan Rahasia** (`sms-4` yang dibuka dengan PIN 4 digit) agar tidak hanya berisi halaman teks, tetapi juga menyisipkan halaman **galeri foto interaktif bergaya Split View** langsung di dalam layar LCD Nokia (tanpa membuka modal baru), lalu ditutup dengan **pesan terakhir** yang ingin disampaikan.

## 2. Batasan & Non-Goals
- **Pertahankan PIN 4 digit:** Alur penguncian dan verifikasi PIN (`screen === 'pin'` → `verifyPin`) tetap tidak berubah.
- **Tanpa modal baru:** Mengklik thumbnail atau preview foto mengubah tampilan langsung di dalam `.lcd-screen` (`ActiveModal` tetap `'note' | 'editor' | 'spotify' | null`).
- **Performa ringan & native CSS:** Efek monokrom dot-matrix Nokia menggunakan CSS native (`grayscale`, `contrast`, `mix-blend-mode: multiply`, `image-rendering: pixelated`, dan overlay grid piksel) tanpa `<canvas>` maupun library eksternal.
- **Keterbatasan ruang LCD:** Area `.lcd-body` berukuran bersih `196 × 120 px`. Seluruh elemen Split View (preview, deretan thumbnail, dan caption) harus muat tanpa overflow atau terpotong.
- **Non-Goal:** Tidak menambahkan uploader foto di `EditorModal` (DEV); gambar dikelola melalui `public/images/` dan `DEFAULT_SECRET_PHOTOS` di `src/data/messages.ts`.

## 3. Pendekatan yang Dipilih (Opsi 2 — Split View + Urutan B)
1. **Opsi 1 — Halaman Galeri Thumbnail → Masuk Foto Penuh** *(Diganti)*
   - Memerlukan 1 langkah transisi masuk/keluar antara daftar thumbnail dan foto penuh.
2. **Opsi 2 — Split View (1 Foto Preview + Deretan Thumbnail Sekaligus) *(Dipilih)***
   - Menampilkan 1 foto preview aktif di sisi kiri dan deretan 3 thumbnail di sisi kanan secara bersamaan, dengan caption singkat di bagian bawah. Mengklik thumbnail langsung menukar foto preview & caption di tempat yang sama.
3. **Opsi 3 — Halaman Campur Teks + 1 Gambar** *(Ditolak)*
   - Pengguna tidak dapat melihat dan memilih beberapa gambar sekaligus.

### Urutan Halaman Pesan Rahasia (Urutan B)
- **Halaman `1/3` (Teks Pembuka):** Halaman teks pertama (`pages[0]`, `"Makasih ya sudah..."`).
- **Halaman `2/3` (Galeri Foto Split View):** 1 foto preview besar di kiri + 3 thumbnail dapat-diklik di kanan + caption singkat 1 baris di bawah.
- **Halaman `3/3` (Pesan Terakhir):** Halaman teks penutup (`pages[last]`, `"Semoga di semua hari..."`) dengan softkey `Selesai` untuk kembali ke `inbox`.

## 4. Desain Arsitektur & Perilaku

### 4.1 Model Data (`src/types.ts` & `src/data/messages.ts`)
- `SecretPhoto { id: string; src: string; alt: string; caption: string }` dan `SmsMessage.photos?: SecretPhoto[]`.
- `DEFAULT_SECRET_PHOTOS` memuat 3 gambar lokal (`/images/kenangan-1.svg`..`3.svg`) dengan `caption` ringkas (`<= 25` karakter agar pas 1 baris di `196 px` tanpa terpotong).
- `buildMessages(config)` menaruh `photos` kloning baru khusus pada `sms-4`.

### 4.2 Penempatan Galeri & Navigasi (`src/App.tsx` & `src/components/LcdScreen.tsx`)
- Tidak memerlukan sub-mode modal maupun `isViewingPhoto`; state foto cukup `selectedPhotoIndex: number` (default `0`, di-reset saat membuka pesan, unlock PIN, keluar ke `inbox`, dan `handleSaveConfig`).
- Indeks halaman galeri dihitung dinamis: `galleryPageIndex = hasGallery ? Math.max(0, msg.pages.length - 1) : -1`, dengan `totalPages = msg.pages.length + (hasGallery ? 1 : 0)`.
  - Jika `pages.length === 2` (default): halaman `0` teks pembuka, halaman `1` Split View galeri, halaman `2` teks pesan terakhir (`pages[1]`).
  - Jika `pages.length >= 2` (kustom): galeri selalu ditempatkan tepat sebelum halaman teks terakhir.
  - Jika `pages.length === 1` (kustom): galeri di halaman `0`, pesan terakhir di halaman `1`.
- Interaksi di halaman Galeri Split View:
  - **Klik thumbnail (`onSelectPhoto(idx)`):** Langsung mengubah `selectedPhotoIndex = idx` sehingga foto preview & caption di kiri langsung berganti.
  - **Klik foto preview besar (`onAdvancePhoto`):** Berputar ke foto berikutnya `(selectedPhotoIndex + 1) % photos.length`.
  - **`OK` / softkey `Lanjut`:** Berpindah ke halaman berikutnya (yaitu **pesan terakhir**).
  - **`▲ / ▼` (`ArrowUp / ArrowDown`):** Mengganti foto tersorot (`0..photos.length - 1`); jika di foto pertama lalu tekan `▲`, kembali ke teks pembuka (`pageIndex - 1`); jika di foto terakhir lalu tekan `▼`, lanjut ke pesan terakhir (`pageIndex + 1`).
  - **`C` / softkey `Kembali`:** Kembali ke `inbox`.

### 4.3 Tata Letak & Efek Layar Nokia (`src/styles/retro-sms.css`)
- `.lcd-split-stage` (`flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 3px; overflow: hidden`) mengisi sisa `98px` di bawah `.msg-meta`.
- `.lcd-split-main` (`flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 44px; gap: 5px;`) membagi area menjadi preview utama di kiri (`~147 × 80 px`) dan kolom 3 thumbnail vertikal di kanan (`.lcd-split-thumbs` dengan `grid-template-rows: repeat(3, minmax(0, 1fr)); gap: 3px;`).
- `.lcd-photo-frame` dan `.lcd-thumb-frame` menggunakan latar buram `var(--lcd-bg)` / `var(--lcd-bg-lit)` di dalam stacking context `.lcd-body`, `border: 1.5px solid var(--lcd-ink)`, overlay grid dot-matrix `2px`, dan gambar `.lcd-pixel-img` (`grayscale(1) contrast(1.45) brightness(1.06)`, `mix-blend-mode: multiply`, `image-rendering: pixelated`).
- `.lcd-photo-caption` berukuran `13px`, `line-height: 1.1`, `white-space: nowrap; overflow: hidden; text-overflow: ellipsis;` sehingga caption selalu 1 baris rapi dan preview mendapat ruang maksimal.
