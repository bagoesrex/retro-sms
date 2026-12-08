# Secret Message In-LCD Photo Gallery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menambahkan halaman galeri foto bergaya **Split View** (1 foto preview aktif + deretan thumbnail sekaligus) ke **Pesan Rahasia** (`sms-4`) setelah PIN 4 digit terbuka dengan **Urutan B** (teks pembuka → galeri Split View → pesan terakhir), langsung di dalam layar LCD Nokia dengan efek monokrom dot-matrix CSS native (tanpa modal baru).

**Architecture:** `SmsMessage` diperluas dengan `photos?: SecretPhoto[]`. `App.tsx` cukup memakai `selectedPhotoIndex` (tanpa sub-mode `isViewingPhoto`) untuk mengatur navigasi terpadu (klik thumbnail, klik preview, D-pad `▲/▼`, `OK`, `C`) antara teks pembuka (`pages[0]`), Split View galeri (`galleryPageIndex = Math.max(0, pages.length - 1)`), dan pesan terakhir (`pages[last]`) di `LcdScreen.tsx`, sementara `retro-sms.css` merender `.lcd-split-stage` / `.lcd-split-main` / `.lcd-split-thumbs` dengan `grayscale`, `contrast`, `mix-blend-mode: multiply`, `image-rendering: pixelated`, dan overlay dot-matrix.

**Tech Stack:** React 19, TypeScript, Vite, CSS3 native (`mix-blend-mode`, `filter`, CSS Grid), Node built-in test runner (`node --test`).

**Spec:** `docs/superpowers/specs/2026-12-09-secret-gallery-design.md`

## Global Constraints

- Sistem **PIN 4 digit** (`screen === 'pin'` → `verifyPin`) wajib dipertahankan tanpa perubahan perilaku.
- Mengklik gambar **tidak boleh** membuka `ModalBackdrop` baru (`ActiveModal` tetap `'note' | 'editor' | 'spotify' | null`).
- Efek Nokia LCD harus memakai **CSS native** tanpa `<canvas>` maupun library pemrosesan gambar eksternal.
- Seluruh konten galeri dan viewer foto harus muat di dalam `.lcd-body` (`196 × 120 px`) tanpa overflow atau teks terpotong.
- Aset gambar contoh disimpan lokal di `public/images/` agar mudah diganti foto asli (JPG/PNG/WebP/SVG) dan tetap tersalin ke `dist/images/` saat production build.

## Review Focus

- `buildMessages(customConfig)` dengan jumlah halaman teks kustom (1 atau 3 halaman) harus tetap menyematkan `photos` hanya pada `sms-4` (`hasMelody: false`, `locked: true`) dan tidak membagi referensi array yang bisa bermutasi antar pemanggilan.
- Keluar dari Pesan Rahasia ke `inbox` (via `C`/`Kembali`), membuka pesan lain (`openMessage`), atau menyimpan kustomisasi di `EditorModal` (`handleSaveConfig`) wajib mereset `selectedPhotoIndex = 0` agar state foto tidak bocor ke pesan lain.
- Urutan halaman di Pesan Rahasia mengikuti **Urutan B**: teks pembuka (`pages[0]`) → Split View galeri (`galleryPageIndex = Math.max(0, pages.length - 1)`) → pesan terakhir (`pages[last]`), dengan indeks teks setelah galeri dipetakan ke `pages[pageIndex - 1]`.
- Navigasi D-pad `▲/▼` pada halaman galeri harus memindahkan `selectedPhotoIndex` (`0..photos.length - 1`), mundur ke halaman teks pembuka saat `▲` ditekan di indeks `0`, dan lanjut ke pesan terakhir saat `▼` ditekan di indeks terakhir.
- Preview dan kolom thumbnail di `.lcd-body` (`196 × 120 px`) wajib memiliki pengaman `min-height: 0` dan `overflow: hidden`, latar buram `--lcd-bg` / `--lcd-bg-lit` untuk `mix-blend-mode: multiply`, serta aturan `:focus-visible` untuk aksesibilitas keyboard.

---

### Task 1: Data Model, Local Nokia SVG Assets, and `buildMessages` Photo Support

**Files:**
- Modify: `src/types.ts:1-26`
- Modify: `src/data/messages.ts:1-133`
- Create: `public/images/kenangan-1.svg`
- Create: `public/images/kenangan-2.svg`
- Create: `public/images/kenangan-3.svg`
- Test: `test/sanity.test.mjs`

**Interfaces:**
- Consumes: `GiftConfig`, `SmsMessage` (`src/types.ts`)
- Produces:
  - `SecretPhoto` (`id`, `src`, `alt`, `caption`) dan `SmsMessage.photos?: SecretPhoto[]` (`src/types.ts`)
  - `DEFAULT_SECRET_PHOTOS: readonly SecretPhoto[]` (`src/data/messages.ts`)
  - `buildMessages(config: GiftConfig): SmsMessage[]` yang menyertakan `photos` kloning baru pada `sms-4` (`src/data/messages.ts`)

- [x] **Step 1: Write the failing test for `SecretPhoto`, `DEFAULT_SECRET_PHOTOS`, and `buildMessages` cloning**

Tambahkan test baru di `test/sanity.test.mjs` (dengan caption ringkas `<= 25` karakter agar pas 1 baris di Split View):

```js
test('Secret message includes 3 local Nokia gallery photos and buildMessages preserves them safely', async () => {
  const { DEFAULT_CONFIG, DEFAULT_MESSAGES, DEFAULT_SECRET_PHOTOS, buildMessages } =
    await import('../src/data/messages.ts');

  assert.equal(DEFAULT_SECRET_PHOTOS.length, 3);
  for (const photo of DEFAULT_SECRET_PHOTOS) {
    assert.ok(photo.id && photo.alt, 'Each SecretPhoto must have id and alt');
    assert.ok(photo.src.startsWith('/images/'), `Photo src "${photo.src}" must live under /images/`);
    assert.ok(photo.caption.length <= 25, `Caption "${photo.caption}" must fit 1 line in <= 25 chars`);
    const assetFile = path.resolve('public', photo.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(assetFile), `Local image asset ${assetFile} must exist`);
  }

  assert.equal(DEFAULT_MESSAGES[3].photos?.length, 3);

  const built = buildMessages({
    ...DEFAULT_CONFIG,
    secretMessageBody: 'Halaman tunggal',
  });
  assert.deepEqual(built[3].pages, ['Halaman tunggal']);
  assert.equal(built[3].locked, true);
  assert.equal(built[3].photos?.length, 3);
  assert.notEqual(built[3].photos, DEFAULT_SECRET_PHOTOS, 'buildMessages must clone photos array');
  assert.equal(built[0].photos, undefined, 'Non-secret messages must not carry secret photos');
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `npm.cmd test`
Expected: FAIL karena `DEFAULT_SECRET_PHOTOS` belum diekspor dan `public/images/*.svg` belum ada.

- [x] **Step 3: Extend `src/types.ts`, add 3 monochrome-friendly SVGs in `public/images/`, and update `src/data/messages.ts`**

- Di `src/types.ts`: tambahkan `export interface SecretPhoto { id: string; src: string; alt: string; caption: string; }` dan field `photos?: SecretPhoto[];` pada `SmsMessage`.
- Buat 3 ilustrasi SVG kontras tinggi (hitam `#1a2414` di atas latar putih `#ffffff`, `viewBox="0 0 96 64"`, gaya piksel/siluet retro) di `public/images/kenangan-1.svg` (payung saat hujan), `public/images/kenangan-2.svg` (dua cangkir kopi hangat), dan `public/images/kenangan-3.svg` (langit malam dengan bulan sabit & hati) agar menyatu mulus dengan `mix-blend-mode: multiply` di LCD hijau.
- Di `src/data/messages.ts`: ekspor `DEFAULT_SECRET_PHOTOS: readonly SecretPhoto[]` (3 item dengan caption `<= 25` karakter), pasang `photos` kloning pada `sms-4` di `DEFAULT_MESSAGES`, dan pada `buildMessages(config)` pastikan indeks `3` mengembalikan `photos: DEFAULT_SECRET_PHOTOS.map((p) => ({ ...p }))`.

- [x] **Step 4: Run tests to verify they pass**

Run: `npm.cmd test`
Expected: PASS

- [x] **Step 5: Commit**

```bash
git add src/types.ts src/data/messages.ts public/images/kenangan-1.svg public/images/kenangan-2.svg public/images/kenangan-3.svg test/sanity.test.mjs
git commit -m "feat: add SecretPhoto data model and local sample gallery assets"
```

---

### Task 2: Nokia LCD Monochrome CSS Effects & Split View Gallery Styles

**Files:**
- Modify: `src/styles/retro-sms.css:661-808`
- Test: `test/sanity.test.mjs`

**Interfaces:**
- Consumes: Variabel LCD existing (`--lcd-bg`, `--lcd-bg-lit`, `--lcd-ink`) dan `.lcd-body` (`196 × 120 px`) di `src/styles/retro-sms.css`
- Produces: Class CSS `.lcd-split-stage`, `.lcd-split-main`, `.lcd-split-thumbs`, `.lcd-thumb-item`, `.lcd-thumb-frame`, `.lcd-pixel-img`, `.lcd-photo-frame`, `.lcd-photo-caption`

- [x] **Step 1: Write the failing test for Split View CSS effects and anti-overflow rules**

Tambahkan test di `test/sanity.test.mjs` yang memverifikasi selector Split View (`.lcd-split-stage`, `.lcd-split-main`, `.lcd-split-thumbs`, `.lcd-thumb-item`, `.lcd-thumb-frame`, `.lcd-pixel-img`, `.lcd-photo-frame`, `.lcd-photo-caption`), filter Nokia (`grayscale(1)`, `mix-blend-mode: multiply;`, `image-rendering: pixelated;`), pengaman `min-height: 0; overflow: hidden;`, latar buram `--lcd-bg` / `--lcd-bg-lit`, serta `:focus-visible` kontras pada thumbnail terpilih.

- [x] **Step 2: Run test to verify it fails**

Run: `npm.cmd test`
Expected: FAIL karena selector Split View belum ada di `src/styles/retro-sms.css`.

- [x] **Step 3: Add Nokia LCD Split View CSS in `src/styles/retro-sms.css`**

Tambahkan di bawah bagian `/* Message Reader */` (`src/styles/retro-sms.css`):
- `.lcd-split-stage`: `flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 3px; overflow: hidden;`
- `.lcd-split-main`: `flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 44px; gap: 5px;`
- `.lcd-split-thumbs`: `display: grid; grid-auto-rows: minmax(0, 1fr); gap: 3px; min-width: 0; min-height: 0; overflow: hidden;`
- `.lcd-thumb-item`: `<button>` flex-stretch dengan state `.selected` (`border-color: var(--lcd-ink); background: var(--lcd-ink);`) dan `:focus-visible` kontras tinggi (`.lcd-thumb-item.selected:focus-visible` memakai `--lcd-bg-lit`).
- `.lcd-thumb-frame` & `.lcd-photo-frame`: latar buram `var(--lcd-bg)` / `.lcd-screen.backlight ... var(--lcd-bg-lit)`, `min-height: 0; overflow: hidden;`, `border` `--lcd-ink`, dan overlay dot-matrix `2px × 2px` via `::after` dengan `pointer-events: none;`.
- `.lcd-pixel-img`: `width: 100%; height: 100%; object-fit: cover; display: block; filter: grayscale(1) contrast(1.45) brightness(1.06); mix-blend-mode: multiply; image-rendering: pixelated;`.
- `.lcd-photo-caption`: `font-size: 13px; line-height: 1.1; flex-shrink: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`.
- Tambahkan `.lcd-thumb-frame` dan `.lcd-photo-frame` ke aturan `@media (prefers-reduced-motion: reduce)`.

- [x] **Step 4: Run tests and lint to verify they pass**

Run: `npm.cmd run lint; npm.cmd test`
Expected: PASS

- [x] **Step 5: Commit**

Commit awal gaya galeri dan pembaruan Split View di `src/styles/retro-sms.css`.

---

### Task 3: `LcdScreen` Split View Gallery & `App.tsx` Urutan B Navigation Integration

**Files:**
- Modify: `src/components/LcdScreen.tsx:1-285`
- Modify: `src/App.tsx:40-715`
- Test: `test/sanity.test.mjs`

**Interfaces:**
- Consumes:
  - `SecretPhoto` (`src/types.ts`)
  - Selector CSS Split View dari Task 2 (`src/styles/retro-sms.css`)
- Produces:
  - `LcdScreenProps` diperluas dengan:
    - `selectedPhotoIndex: number`
    - `onSelectPhoto: (index: number) => void`
    - `onAdvancePhoto: () => void`
  - Navigasi penuh di `App.tsx` mengikuti **Urutan B**: teks pembuka (`pages[0]`) ↔ Split View galeri (`galleryPageIndex = Math.max(0, pages.length - 1)`) ↔ pesan terakhir (`pages[last]`), tanpa sub-mode `isViewingPhoto`, tanpa mengubah alur PIN 4 digit, dan tanpa membuka modal baru.

- [x] **Step 1: Write the failing test for Split View rendering and Urutan B navigation**

Tambahkan test di `test/sanity.test.mjs` yang memastikan `LcdScreen.tsx` merender `.lcd-split-stage`, `.lcd-split-main`, `.lcd-split-thumbs`, dan `.lcd-pixel-img` pada `galleryPageIndex` serta memetakan halaman setelahnya (`pageIndex > galleryPageIndex`), sementara `App.tsx` tidak memakai `isViewingPhoto`, tidak membuka modal foto, dan mereset `selectedPhotoIndex = 0` di `handleClear`, `openMessage`, serta `handleSaveConfig`.

- [x] **Step 2: Run test to verify it fails**

Run: `npm.cmd test`
Expected: FAIL sebelum refactor Split View + Urutan B diterapkan.

- [x] **Step 3: Implement Split View in `src/components/LcdScreen.tsx` and wire Urutan B navigation in `src/App.tsx`**

Di `src/components/LcdScreen.tsx`:
- Tambahkan `selectedPhotoIndex: number`, `onSelectPhoto: (index: number) => void`, `onAdvancePhoto: () => void` ke `LcdScreenProps`.
- Pada cabang `screen === 'message' && activeMsg`:
  - Hitung `photos = activeMsg.photos ?? []`, `hasGallery = photos.length > 0`, `totalPages = activeMsg.pages.length + (hasGallery ? 1 : 0)`, `galleryPageIndex = hasGallery ? Math.max(0, activeMsg.pages.length - 1) : -1`, `isGalleryPage = hasGallery && pageIndex === galleryPageIndex`, `isLastPage = pageIndex >= totalPages - 1`.
  - Jika `isGalleryPage`: render `.msg-meta` (`Foto {safePhotoIndex + 1}/{photos.length}` kiri, `{pageIndex + 1}/{totalPages}` kanan), `.lcd-split-stage` berisi `.lcd-split-main` (tombol preview `.lcd-photo-frame` memanggil `onAdvancePhoto` di kiri + kolom `.lcd-split-thumbs` memetakan thumbnail `.lcd-thumb-item` memanggil `onSelectPhoto(idx)` di kanan), dan `.lcd-photo-caption` 1 baris di bawah; softkey `Kembali` (`onBack`) | `{isLastPage ? 'Selesai' : 'Lanjut'}` (`onOk`).
  - Jika halaman teks: petakan `textIndex = hasGallery && pageIndex > galleryPageIndex ? pageIndex - 1 : pageIndex` dan tampilkan `{pageIndex + 1}/{totalPages}` di `.msg-meta`.

Di `src/App.tsx`:
- Pertahankan state `selectedPhotoIndex` (default `0`, tanpa `isViewingPhoto`).
- Reset `setSelectedPhotoIndex(0)` pada `openMessage`, `verifyPin`, `handleClear`, `handleOk` (halaman terakhir), dan `handleSaveConfig`.
- Perbarui `handleOk` (`screen === 'message'`): `OK` pada halaman galeri langsung lanjut ke halaman pesan terakhir (`pageIndex + 1`).
- Perbarui `handleArrow(dir)`: pada `galleryPageIndex`, pindah antar foto `0..photos.length - 1`, mundur ke teks pembuka bila `▲` di foto `0`, atau lanjut ke pesan terakhir bila `▼` di foto terakhir; dari pesan terakhir lalu `▲`, pulihkan `selectedPhotoIndex = photos.length - 1`.
- Implementasikan `handleSelectPhoto(index)` (clamp index) dan `handleAdvancePhoto()` (siklus `(i + 1) % photos.length`), perbarui `hintText`, dan teruskan props ke `<LcdScreen />`.

- [x] **Step 4: Run build, lint, and full test suite**

Run: `npm.cmd run build; npm.cmd run lint; npm.cmd test`
Expected: Build exit 0, lint exit 0, seluruh test PASS.

- [x] **Step 5: Verify `dist/images/` production copy in `test/sanity.test.mjs` & commit**

Cek `dist/images/kenangan-1.svg`..`3.svg` pada `test/sanity.test.mjs` dan commit seluruh perubahan Split View + Urutan B di `feat/secret-gallery`.
