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

- [ ] **Step 1: Write the failing test for `SecretPhoto`, `DEFAULT_SECRET_PHOTOS`, and `buildMessages` cloning**

Tambahkan test baru di `test/sanity.test.mjs`:

```js
test('Secret message includes 3 local Nokia gallery photos and buildMessages preserves them safely', async () => {
  const { DEFAULT_CONFIG, DEFAULT_MESSAGES, DEFAULT_SECRET_PHOTOS, buildMessages } =
    await import('../src/data/messages.ts');

  assert.equal(DEFAULT_SECRET_PHOTOS.length, 3);
  for (const photo of DEFAULT_SECRET_PHOTOS) {
    assert.ok(photo.id && photo.alt, 'Each SecretPhoto must have id and alt');
    assert.ok(photo.src.startsWith('/images/'), `Photo src "${photo.src}" must live under /images/`);
    assert.ok(photo.caption.length <= 40, `Caption "${photo.caption}" must fit in <= 40 chars`);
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

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test`
Expected: FAIL karena `DEFAULT_SECRET_PHOTOS` belum diekspor dan `public/images/*.svg` belum ada.

- [ ] **Step 3: Extend `src/types.ts`, add 3 monochrome-friendly SVGs in `public/images/`, and update `src/data/messages.ts`**

- Di `src/types.ts`: tambahkan `export interface SecretPhoto { id: string; src: string; alt: string; caption: string; }` dan field `photos?: SecretPhoto[];` pada `SmsMessage`.
- Buat 3 ilustrasi SVG kontras tinggi (hitam `#1a2414` di atas latar putih `#ffffff`, `viewBox="0 0 96 64"`, gaya piksel/siluet retro) di `public/images/kenangan-1.svg` (payung saat hujan), `public/images/kenangan-2.svg` (dua cangkir kopi hangat), dan `public/images/kenangan-3.svg` (langit malam dengan bulan sabit & hati) agar menyatu mulus dengan `mix-blend-mode: multiply` di LCD hijau.
- Di `src/data/messages.ts`: ekspor `DEFAULT_SECRET_PHOTOS: readonly SecretPhoto[]` (3 item dengan caption `<= 40` karakter), pasang `photos: [...DEFAULT_SECRET_PHOTOS]` pada `sms-4` di `DEFAULT_MESSAGES`, dan pada `buildMessages(config)` pastikan indeks `3` mengembalikan `photos: DEFAULT_SECRET_PHOTOS.map((p) => ({ ...p }))`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm.cmd test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/types.ts src/data/messages.ts public/images/kenangan-1.svg public/images/kenangan-2.svg public/images/kenangan-3.svg test/sanity.test.mjs
git commit -m "feat: add SecretPhoto data model and local sample gallery assets"
```

---

### Task 2: Nokia LCD Monochrome CSS Effects & Anti-Overflow Gallery Styles

**Files:**
- Modify: `src/styles/retro-sms.css:610-660`
- Test: `test/sanity.test.mjs`

**Interfaces:**
- Consumes: Variabel LCD existing (`--lcd-bg`, `--lcd-bg-lit`, `--lcd-ink`) dan `.lcd-body` (`196 × 120 px`) di `src/styles/retro-sms.css`
- Produces: Class CSS `.lcd-gallery-hint`, `.lcd-thumb-grid`, `.lcd-thumb-item`, `.lcd-thumb-frame`, `.lcd-thumb-badge`, `.lcd-pixel-img`, `.lcd-photo-stage`, `.lcd-photo-frame`, `.lcd-photo-caption`

- [ ] **Step 1: Write the failing test for Nokia LCD CSS effects and anti-overflow rules**

Tambahkan test baru di `test/sanity.test.mjs`:

```js
test('Stylesheet defines Nokia LCD monochrome photo filters, dot-matrix overlay, and anti-overflow gallery rules', () => {
  const css = fs.readFileSync(path.resolve('src/styles/retro-sms.css'), 'utf8');
  for (const selector of [
    '.lcd-thumb-grid',
    '.lcd-thumb-item',
    '.lcd-thumb-frame',
    '.lcd-pixel-img',
    '.lcd-photo-stage',
    '.lcd-photo-frame',
    '.lcd-photo-caption',
  ]) {
    assert.ok(css.includes(selector), `retro-sms.css must define ${selector}`);
  }

  assert.ok(css.includes('grayscale(1)'), '.lcd-pixel-img must apply grayscale(1)');
  assert.ok(css.includes('mix-blend-mode: multiply;'), '.lcd-pixel-img must blend with LCD background');
  assert.ok(css.includes('image-rendering: pixelated;'), '.lcd-pixel-img must use pixelated rendering');

  const gridMatch = css.match(/\.lcd-thumb-grid\s*\{([\s\S]*?)\}/);
  assert.ok(gridMatch && gridMatch[1].includes('min-height: 0;'), '.lcd-thumb-grid must set min-height: 0');

  const frameMatch = css.match(/\.lcd-photo-frame\s*\{([\s\S]*?)\}/);
  assert.ok(
    frameMatch && frameMatch[1].includes('min-height: 0;') && frameMatch[1].includes('overflow: hidden;'),
    '.lcd-photo-frame must clamp height and hide overflow inside 120px .lcd-body'
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test`
Expected: FAIL karena selector `.lcd-thumb-grid` dan `.lcd-pixel-img` belum ada di `src/styles/retro-sms.css`.

- [ ] **Step 3: Add Nokia LCD gallery & full-photo viewer CSS in `src/styles/retro-sms.css`**

Tambahkan di bawah bagian `/* Message Reader */` (`src/styles/retro-sms.css`):
- `.lcd-gallery-hint`: font `13px`, `line-height: 1`, `margin-bottom: 3px`, `flex-shrink: 0`.
- `.lcd-thumb-grid`: `flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; align-items: stretch; overflow: hidden;`
- `.lcd-thumb-item`: `<button>` transparan flex-column (`gap: 2px; min-height: 0; padding: 2px; border: 1.5px solid transparent; cursor: pointer;`), state `.selected` dengan `border-color: var(--lcd-ink); background: rgba(26, 36, 20, 0.12);`, dan `:focus-visible` dengan `outline: 1.5px solid var(--lcd-ink); outline-offset: -1px;`.
- `.lcd-thumb-frame` & `.lcd-photo-frame`: `position: relative; width: 100%; flex: 1; min-height: 0; overflow: hidden; border: 1.5px solid var(--lcd-ink); background: var(--lcd-bg-lit); box-shadow: inset 0 1px 3px rgba(26, 36, 20, 0.35);` ditambah `::after` pseudo-element dot-matrix `2px × 2px` (`repeating-linear-gradient`) dengan `pointer-events: none;`.
- `.lcd-thumb-badge`: font `11px`, `line-height: 1`, teks `var(--lcd-ink)`, saat `.lcd-thumb-item.selected .lcd-thumb-badge` menjadi `background: var(--lcd-ink); color: var(--lcd-bg-lit); width: 100%;`.
- `.lcd-pixel-img`: `width: 100%; height: 100%; object-fit: cover; display: block; filter: grayscale(1) contrast(1.45) brightness(1.06); mix-blend-mode: multiply; image-rendering: pixelated;`.
- `.lcd-photo-stage`: `flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 3px; overflow: hidden;`.
- `.lcd-photo-frame` sebagai `<button>` (clickable tanpa border default browser yang merusak layout, cursor pointer, `width: 100%`).
- `.lcd-photo-caption`: `font-size: 13px; line-height: 1.1; flex-shrink: 0; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;`.

- [ ] **Step 4: Run tests and lint to verify they pass**

Run: `npm.cmd run lint && npm.cmd test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/styles/retro-sms.css test/sanity.test.mjs
git commit -m "feat: add Nokia monochrome LCD CSS effects and gallery layout styles"
```

---

### Task 3: `LcdScreen` Gallery/Photo Viewer & `App.tsx` Navigation Integration

**Files:**
- Modify: `src/components/LcdScreen.tsx:1-254`
- Modify: `src/App.tsx:36-615`
- Test: `test/sanity.test.mjs`

**Interfaces:**
- Consumes:
  - `SecretPhoto` (`src/types.ts`)
  - Selector CSS dari Task 2 (`src/styles/retro-sms.css`)
- Produces:
  - `LcdScreenProps` diperluas dengan:
    - `selectedPhotoIndex: number`
    - `isViewingPhoto: boolean`
    - `onSelectPhoto: (index: number) => void`
    - `onAdvancePhoto: () => void`
  - Navigasi penuh di `App.tsx` untuk halaman teks ↔ halaman galeri ↔ mode foto penuh in-LCD, tanpa mengubah alur PIN 4 digit atau membuka modal baru.

- [ ] **Step 1: Write the failing test for `LcdScreen` gallery/photo rendering and `App.tsx` state transitions**

Tambahkan test baru di `test/sanity.test.mjs`:

```js
test('LcdScreen renders in-LCD photo gallery and photo viewer without opening any modal', () => {
  const lcdSrc = fs.readFileSync(path.resolve('src/components/LcdScreen.tsx'), 'utf8');
  assert.ok(lcdSrc.includes('selectedPhotoIndex'), 'LcdScreen must accept selectedPhotoIndex');
  assert.ok(lcdSrc.includes('isViewingPhoto'), 'LcdScreen must accept isViewingPhoto');
  assert.ok(lcdSrc.includes('onSelectPhoto'), 'LcdScreen must accept onSelectPhoto');
  assert.ok(lcdSrc.includes('onAdvancePhoto'), 'LcdScreen must accept onAdvancePhoto');
  assert.ok(lcdSrc.includes('lcd-thumb-grid'), 'LcdScreen must render .lcd-thumb-grid');
  assert.ok(lcdSrc.includes('lcd-photo-stage'), 'LcdScreen must render .lcd-photo-stage');
  assert.ok(lcdSrc.includes('lcd-pixel-img'), 'LcdScreen must render .lcd-pixel-img');

  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('isViewingPhoto'), 'App.tsx must track isViewingPhoto state');
  assert.ok(appSrc.includes('selectedPhotoIndex'), 'App.tsx must track selectedPhotoIndex state');
  assert.ok(!appSrc.includes("setActiveModal('photo"), 'Clicking a photo must never open a new modal');

  const clearMatch = appSrc.match(/const handleClear = useCallback\(([\s\S]*?)\n  \}, \[/);
  assert.ok(clearMatch, 'handleClear must exist in App.tsx');
  assert.ok(
    clearMatch[1].includes('isViewingPhoto') && clearMatch[1].includes('setIsViewingPhoto(false)'),
    'handleClear must exit photo viewer back to gallery before returning to inbox'
  );

  const openMatch = appSrc.match(/const openMessage = useCallback\(([\s\S]*?)\n  \}, \[/);
  assert.ok(
    openMatch && openMatch[1].includes('setIsViewingPhoto(false)') && openMatch[1].includes('setSelectedPhotoIndex(0)'),
    'openMessage must reset photo viewer state'
  );

  const saveMatch = appSrc.match(/const handleSaveConfig = useCallback\(([\s\S]*?)\n  \}, \[/);
  assert.ok(
    saveMatch && saveMatch[1].includes('setIsViewingPhoto(false)') && saveMatch[1].includes('setSelectedPhotoIndex(0)'),
    'handleSaveConfig must reset photo viewer state'
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm.cmd test`
Expected: FAIL karena `LcdScreen.tsx` dan `App.tsx` belum memiliki prop/state galeri foto.

- [ ] **Step 3: Implement gallery & in-LCD photo viewer in `src/components/LcdScreen.tsx` and wire navigation in `src/App.tsx`**

Di `src/components/LcdScreen.tsx`:
- Tambahkan `selectedPhotoIndex: number`, `isViewingPhoto: boolean`, `onSelectPhoto: (index: number) => void`, `onAdvancePhoto: () => void` ke `LcdScreenProps`.
- Pada cabang `screen === 'message' && activeMsg`:
  - Hitung `photos = activeMsg.photos ?? []`, `hasGallery = photos.length > 0`, `totalPages = activeMsg.pages.length + (hasGallery ? 1 : 0)`, `isGalleryPage = hasGallery && pageIndex === activeMsg.pages.length`.
  - Jika `isGalleryPage && isViewingPhoto`:
    - Ambil `photo = photos[selectedPhotoIndex] ?? photos[0]`.
    - Render `.msg-meta` (`Foto` kiri, `{selectedPhotoIndex + 1}/{photos.length}` kanan), `.lcd-photo-stage` berisi tombol `.lcd-photo-frame` (memanggil `onAdvancePhoto`, `aria-label` deskriptif) + `<img className="lcd-pixel-img" src={photo.src} alt={photo.alt} />`, dan `<div className="lcd-photo-caption">{photo.caption}</div>`.
    - Softkey: `Kembali` (`onBack`) | `selectedPhotoIndex < photos.length - 1 ? 'Lanjut' : 'Tutup'` (`onOk`).
  - Jika `isGalleryPage && !isViewingPhoto`:
    - Render `.msg-meta` (`Dari: {activeMsg.sender}`, `{pageIndex + 1}/{totalPages}`), `.lcd-gallery-hint` (`Pilih kenangan:`), dan `.lcd-thumb-grid` memetakan `photos` ke `<button type="button" className={...}>` (`aria-pressed={idx === selectedPhotoIndex}`, `onClick={() => onSelectPhoto(idx)}`) berisi `.lcd-thumb-frame` (`<img className="lcd-pixel-img" ... />`) dan `.lcd-thumb-badge` (`#{idx + 1}`).
    - Softkey: `Kembali` (`onBack`) | `Buka` (`onOk`).
  - Jika halaman teks biasa: tampilkan `{pageIndex + 1}/{totalPages}` di `.msg-meta`, dan softkey kanan `'Lanjut'` bila `pageIndex < totalPages - 1` (termasuk menuju halaman galeri) atau `'Selesai'` bila halaman terakhir tanpa galeri.

Di `src/App.tsx`:
- Tambahkan state `selectedPhotoIndex` (default `0`) dan `isViewingPhoto` (default `false`).
- Reset `setIsViewingPhoto(false); setSelectedPhotoIndex(0);` pada `openMessage`, `verifyPin` (saat sukses), dan `handleSaveConfig`.
- Perbarui `handleOk`:
  - Pada `screen === 'message'`, hitung `photos = msg.photos ?? []`, `hasGallery = photos.length > 0`, `isGalleryPage = hasGallery && pageIndex === msg.pages.length`.
  - Jika `isGalleryPage`:
    - Jika `isViewingPhoto`: bila `selectedPhotoIndex < photos.length - 1`, `setSelectedPhotoIndex((i) => i + 1)`; selain itu `setIsViewingPhoto(false)`.
    - Jika `!isViewingPhoto`: `setIsViewingPhoto(true)`.
    - Return.
  - Selain itu, cek `lastPageIndex = msg.pages.length - 1 + (hasGallery ? 1 : 0)`: bila `pageIndex < lastPageIndex`, `setPageIndex((p) => p + 1)`, else `setScreen('inbox')`.
- Perbarui `handleClear`:
  - Jika `screen === 'message' && isViewingPhoto`: `setIsViewingPhoto(false); return;`.
  - Jika `screen === 'message'`: `setIsViewingPhoto(false); setSelectedPhotoIndex(0); setScreen('inbox'); return;`.
- Perbarui `handleArrow(dir)`:
  - Jika `screen === 'message'`:
    - Jika `isGalleryPage`:
      - Jika `isViewingPhoto`: `setSelectedPhotoIndex((i) => Math.max(0, Math.min(photos.length - 1, i + dir)))`.
      - Jika `!isViewingPhoto`: jika `dir === -1 && selectedPhotoIndex === 0 && msg.pages.length > 0`, `setPageIndex(msg.pages.length - 1)`; selain itu `setSelectedPhotoIndex((i) => Math.max(0, Math.min(photos.length - 1, i + dir)))`.
    - Jika halaman teks biasa: pertahankan navigasi `pageIndex + dir` hingga `lastPageIndex` (sehingga `▼` di halaman teks terakhir dapat masuk ke galeri).
- Tambahkan handler `handleSelectPhoto` (set `selectedPhotoIndex`, `setIsViewingPhoto(true)`, `flashBacklight`, `playKeyBeep(soundEnabled, 'ok')`) dan `handleAdvancePhoto` (dipakai saat gambar penuh di-klik: maju ke foto berikutnya atau kembali ke galeri jika foto terakhir, disertai `flashBacklight` & `playKeyBeep`).
- Perbarui `hintText` untuk kondisi `isGalleryPage` (`isViewingPhoto` vs daftar thumbnail) dan passing props baru ke `<LcdScreen />`.

- [ ] **Step 4: Run build, lint, and full test suite**

Run: `npm.cmd run build && npm.cmd run lint && npm.cmd test`
Expected: Build exit 0 (`dist/images/*.svg` ikut tersalin dari `public/images/`), lint exit 0, semua test di `test/sanity.test.mjs` PASS.

- [ ] **Step 5: Verify `dist/images/` production copy in `test/sanity.test.mjs` & commit**

Tambahkan pengecekan `dist/images/kenangan-1.svg`..`3.svg` pada test `'Production build outputs exist, fonts copy cleanly, and DEV code is pruned'` di `test/sanity.test.mjs`, jalankan `npm.cmd run build && npm.cmd test`, lalu commit:

```bash
git add src/components/LcdScreen.tsx src/App.tsx test/sanity.test.mjs
git commit -m "feat: integrate clickable in-LCD photo gallery and viewer into Pesan Rahasia"
```
