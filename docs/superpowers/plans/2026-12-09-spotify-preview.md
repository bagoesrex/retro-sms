# Spotify Preview Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengintegrasikan pemutar Spotify Embed (`152px` compact) ke dalam pesan "Lagu kita ♫" lewat modal retro yang aman dari overflow dan tidak menimpa elemen lain.

**Architecture:** Layar LCD tetap mempertahankan tampilan dot-matrix dengan tombol `OK` / `.msg-music-bar` sebagai pemicu modal `SpotifyModal` (di atas `ModalBackdrop`). URL/URI/ID lagu Spotify divalidasi lewat parser murni menjadi URL embed `open.spotify.com/embed/track/{id}`, sementara melodi 8-bit Web Audio tetap tersedia sebagai toggle sekunder di dalam modal.

**Tech Stack:** React 19, TypeScript, Vite 8, CSS, Node built-in test runner (`node --test`).

**Spec:** `docs/superpowers/specs/2026-12-08-spotify-preview-design.md`

## Global Constraints

- Aplikasi 100% static client-side tanpa backend, tanpa Spotify Web API (`preview_url` deprecated), dan tanpa Web Playback SDK.
- Spotify Embed *compact* menggunakan `height="152"` dan `width="100%"` dengan ruang container minimal `~276px–360px` di viewport sempit agar kontrol player tidak terpotong.
- Semua modal wajib memakai `ModalBackdrop` (`z-index: 50`, `aria-modal="true"`, trap `Tab`, tutup dengan `Escape`, `overscroll-behavior: contain`).
- `iframe.src` hanya boleh berasal dari `https://open.spotify.com/embed/track/{trackId}` yang sudah disanitasi; input invalid harus jatuh aman ke default track ID.
- Seluruh test existing di `test/sanity.test.mjs`, `npm.cmd run build`, dan `npm.cmd run lint` wajib tetap lulus (DEV-only `EditorModal` tetap tidak masuk production bundle).

## Review Focus

- URL Spotify dengan path locale & query tracking (`https://open.spotify.com/intl-id/track/1U1qumuS2O5Qttw8G7UXOZ?si=xyz`) → harus mengekstrak `1U1qumuS2O5Qttw8G7UXOZ` dengan benar (Task 1).
- Input berbahaya / non-track (`javascript:alert(1)`, host non-Spotify, atau URL playlist/album) → harus ditolak `extractSpotifyTrackId` dan fallback ke `DEFAULT_SPOTIFY_TRACK_ID` di `buildSpotifyEmbedUrl` (Task 1).
- Viewport mobile sangat sempit (`<= 380px`) & landscape pendek (`100dvh` terbatas) → `.spotify-card` tidak terpotong bagian atas/bawah (`margin: auto`, `max-height: calc(100dvh - 24px)`) dan padding menyusut agar iframe tidak overflow horizontal (Task 2).
- Menutup `SpotifyModal` lewat backdrop click, tombol tutup, atau `Escape` saat melodi 8-bit sedang diputar → `stopMelody()` wajib terpanggil agar audio tidak terus berbunyi di belakang layar (Task 3).
- Mengisi `EditorModal` dengan input Spotify URL kosong atau invalid → tersanitasi ke `config.spotifyTrackUrl` / default tanpa merusak pemutar (Task 3).

---

### Task 1: Spotify Track Parser, `GiftConfig`, and Safe Embed URL Builder

**Files:**
- Modify: `src/types.ts:1-25`
- Modify: `src/data/messages.ts:1-97`
- Test: `test/sanity.test.mjs`

**Interfaces:**
- Consumes: `GiftConfig` (`src/types.ts`)
- Produces:
  - `ActiveModal = 'note' | 'editor' | 'spotify' | null` (`src/types.ts`)
  - `GiftConfig.spotifyTrackUrl: string` (`src/types.ts`)
  - `DEFAULT_SPOTIFY_TRACK_ID: string` (`src/data/messages.ts`)
  - `extractSpotifyTrackId(input: string): string | null` (`src/data/messages.ts`)
  - `buildSpotifyEmbedUrl(input: string, fallbackId?: string): string` (`src/data/messages.ts`)

- [ ] **Step 1: Write the failing tests for Spotify URL parsing and fallback sanitization**

Tambahkan test baru di `test/sanity.test.mjs`:

```js
test('Spotify helpers extract valid track IDs and sanitize untrusted inputs', async () => {
  const {
    DEFAULT_CONFIG,
    DEFAULT_SPOTIFY_TRACK_ID,
    extractSpotifyTrackId,
    buildSpotifyEmbedUrl,
  } = await import('../src/data/messages.ts');

  assert.ok(DEFAULT_CONFIG.spotifyTrackUrl.includes(DEFAULT_SPOTIFY_TRACK_ID));
  assert.equal(
    extractSpotifyTrackId('https://open.spotify.com/track/1U1qumuS2O5Qttw8G7UXOZ?si=test123'),
    '1U1qumuS2O5Qttw8G7UXOZ'
  );
  assert.equal(
    extractSpotifyTrackId('https://open.spotify.com/intl-id/track/41OCQS2Mul3MluLUUsfadr?si=abc'),
    '41OCQS2Mul3MluLUUsfadr'
  );
  assert.equal(
    extractSpotifyTrackId('spotify:track:1U1qumuS2O5Qttw8G7UXOZ'),
    '1U1qumuS2O5Qttw8G7UXOZ'
  );
  assert.equal(extractSpotifyTrackId('1U1qumuS2O5Qttw8G7UXOZ'), '1U1qumuS2O5Qttw8G7UXOZ');

  assert.equal(extractSpotifyTrackId('javascript:alert(1)'), null);
  assert.equal(extractSpotifyTrackId('https://evil.example/track/1U1qumuS2O5Qttw8G7UXOZ'), null);
  assert.equal(
    extractSpotifyTrackId('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M'),
    null
  );
  assert.equal(extractSpotifyTrackId(''), null);

  assert.equal(
    buildSpotifyEmbedUrl('https://evil.example/track/1U1qumuS2O5Qttw8G7UXOZ'),
    `https://open.spotify.com/embed/track/${DEFAULT_SPOTIFY_TRACK_ID}?utm_source=generator&theme=0`
  );
  assert.equal(
    buildSpotifyEmbedUrl('https://open.spotify.com/track/41OCQS2Mul3MluLUUsfadr'),
    'https://open.spotify.com/embed/track/41OCQS2Mul3MluLUUsfadr?utm_source=generator&theme=0'
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/sanity.test.mjs`
Expected: FAIL karena `DEFAULT_SPOTIFY_TRACK_ID`, `extractSpotifyTrackId`, dan `buildSpotifyEmbedUrl` belum didefinisikan.

- [ ] **Step 3: Update `src/types.ts` and implement Spotify helpers in `src/data/messages.ts`**

1. Di `src/types.ts`:
   - Ubah `ActiveModal` menjadi `'note' | 'editor' | 'spotify' | null`.
   - Tambah `spotifyTrackUrl: string;` pada `GiftConfig`.
2. Di `src/data/messages.ts`:
   - Definisikan `export const DEFAULT_SPOTIFY_TRACK_ID = '1U1qumuS2O5Qttw8G7UXOZ';`.
   - Tambahkan `spotifyTrackUrl: \`https://open.spotify.com/track/${DEFAULT_SPOTIFY_TRACK_ID}\`` pada `DEFAULT_CONFIG`.
   - Implementasikan `extractSpotifyTrackId(input: string): string | null`: trim input, cek ID Base62 langsung `^[A-Za-z0-9]{22}$`, cek URI `^spotify:track:([A-Za-z0-9]{22})$`, atau parse lewat `new URL(trimmed)` dengan `url.protocol === 'https:'`, `url.hostname === 'open.spotify.com'`, dan segment path `track/{id}` (mendukung opsional prefix `/intl-[a-z-]+/`).
   - Implementasikan `buildSpotifyEmbedUrl(input: string, fallbackId = DEFAULT_SPOTIFY_TRACK_ID): string` yang mengembalikan `` `https://open.spotify.com/embed/track/${trackId}?utm_source=generator&theme=0` `` (pastikan `fallbackId` juga valid Base62 atau fallback ke `DEFAULT_SPOTIFY_TRACK_ID`).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test test/sanity.test.mjs`
Expected: PASS (termasuk test Spotify helpers baru).

- [ ] **Step 5: Commit**

```bash
git add src/types.ts src/data/messages.ts test/sanity.test.mjs
git commit -m "feat: add Spotify track ID parser and GiftConfig field"
```

---

### Task 2: `SpotifyModal` Component and Anti-Overflow Modal Styles

**Files:**
- Create: `src/components/SpotifyModal.tsx`
- Modify: `src/styles/retro-sms.css`
- Test: `test/sanity.test.mjs`

**Interfaces:**
- Consumes:
  - `ModalBackdrop` (`src/components/ModalBackdrop.tsx`)
  - `buildSpotifyEmbedUrl(input: string, fallbackId?: string): string` (`src/data/messages.ts`)
- Produces:
  - `SpotifyModalProps` & `export function SpotifyModal(props: SpotifyModalProps)` (`src/components/SpotifyModal.tsx`)

- [ ] **Step 1: Write the failing test for `SpotifyModal` and responsive anti-overflow CSS**

Tambahkan test di `test/sanity.test.mjs`:

```js
test('SpotifyModal wraps ModalBackdrop, uses safe Spotify embed iframe, and CSS prevents overflow', () => {
  const spotifyModalPath = path.resolve('src/components/SpotifyModal.tsx');
  assert.ok(fs.existsSync(spotifyModalPath), 'SpotifyModal.tsx must exist');
  const modalSrc = fs.readFileSync(spotifyModalPath, 'utf8');
  assert.ok(modalSrc.includes('ModalBackdrop'), 'SpotifyModal must wrap content in ModalBackdrop');
  assert.ok(modalSrc.includes('buildSpotifyEmbedUrl('), 'SpotifyModal must sanitize embed URL via buildSpotifyEmbedUrl');
  assert.ok(modalSrc.includes('height={152}') || modalSrc.includes('height="152"'), 'SpotifyModal must use compact 152px embed height');
  assert.ok(
    modalSrc.includes('encrypted-media') && modalSrc.includes('picture-in-picture'),
    'SpotifyModal iframe must set Spotify embed allow permissions'
  );

  const css = fs.readFileSync(path.resolve('src/styles/retro-sms.css'), 'utf8');
  assert.ok(css.includes('.spotify-card'), 'retro-sms.css must define .spotify-card');
  assert.ok(css.includes('max-height: calc(100dvh - 24px);'), '.spotify-card must clamp height inside 100dvh');
  assert.ok(css.includes('.spotify-embed-frame'), 'retro-sms.css must define .spotify-embed-frame');
  assert.ok(css.includes('@media (max-width: 380px)'), 'retro-sms.css must tighten modal padding on <= 380px viewports');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/sanity.test.mjs`
Expected: FAIL karena `src/components/SpotifyModal.tsx` dan class `.spotify-card` belum ada.

- [ ] **Step 3: Create `src/components/SpotifyModal.tsx` and add `.spotify-card` styles in `src/styles/retro-sms.css`**

1. Buat `src/components/SpotifyModal.tsx`:
   - Props:
     ```ts
     export interface SpotifyModalProps {
       spotifyTrackUrl: string;
       soundEnabled: boolean;
       melodyPlaying: boolean;
       onToggleMelody: () => void;
       onClose: () => void;
     }
     ```
   - Gunakan `ModalBackdrop` dengan `ariaLabel="Pemutar lagu Spotify"`.
   - Render `.spotify-card` berisi:
     - `.spotify-header`: judul `♫ Lagu Kita` dan subteks `Preview 30 detik • Login Spotify untuk lagu penuh`.
     - `.spotify-embed-frame`: `<iframe title="Spotify Lagu Kita" src={buildSpotifyEmbedUrl(spotifyTrackUrl)} width="100%" height={152} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />`.
     - `.spotify-actions`:
       - Tombol sekunder `<button type="button" className="ghost-btn spotify-8bit-btn" aria-pressed={melodyPlaying} onClick={onToggleMelody}>` dengan label `melodyPlaying ? 'Hentikan 8-bit' : soundEnabled ? 'Nada Dering 8-bit' : '8-bit (Suara Mati)'`.
       - Tombol `<button type="button" className="primary-btn" onClick={onClose}>Tutup</button>`.
2. Di `src/styles/retro-sms.css` (sebelum `@media (max-width: 760px)`):
   - `.spotify-card`: `width: min(360px, 100%); margin: auto; max-height: calc(100dvh - 24px); overflow-y: auto; overscroll-behavior: contain; background: #1f1916; border: 1px solid rgba(239, 233, 223, 0.16); border-radius: 16px; padding: 18px; box-shadow: 0 24px 50px rgba(0, 0, 0, 0.65); color: #efe9df; display: flex; flex-direction: column; gap: 12px;`
   - `.spotify-header`: `display: flex; flex-direction: column; gap: 3px; min-width: 0;`
   - `.spotify-title`: `font-family: "Silkscreen", monospace; font-size: 13px; letter-spacing: 0.6px; color: #f6e27a;`
   - `.spotify-sub`: `font-size: 12px; line-height: 1.35; color: #c9b9a6;`
   - `.spotify-embed-frame`: `width: 100%; height: 152px; border-radius: 12px; overflow: hidden; background: #121212; flex-shrink: 0;`
   - `.spotify-embed-frame iframe`: `display: block; width: 100%; height: 152px; border: 0;`
   - `.spotify-actions`: `display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between;`
   - Tambah `@media (max-width: 380px)`: `.modal-backdrop { padding: 10px; }` dan `.spotify-card { padding: 14px 12px; }`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test test/sanity.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/SpotifyModal.tsx src/styles/retro-sms.css test/sanity.test.mjs
git commit -m "feat: add SpotifyModal component with anti-overflow responsive styles"
```

---

### Task 3: Integrate `SpotifyModal` into `App.tsx`, `LcdScreen.tsx`, and `EditorModal.tsx`

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/components/LcdScreen.tsx`
- Modify: `src/components/EditorModal.tsx`
- Test: `test/sanity.test.mjs`

**Interfaces:**
- Consumes:
  - `SpotifyModal` (`src/components/SpotifyModal.tsx`)
  - `extractSpotifyTrackId` (`src/data/messages.ts`)
  - `GiftConfig.spotifyTrackUrl`, `ActiveModal` (`src/types.ts`)
- Produces:
  - Integrasi penuh di `App.tsx` (`activeModal === 'spotify'`, `handleToggleMelody`, cleanup `stopMelody()` di `handleCloseModal`)
  - Input `name="spotifyTrackUrl"` di `EditorModal.tsx`

- [ ] **Step 1: Write the failing test for App, LcdScreen, and EditorModal integration**

Tambahkan assertions di `test/sanity.test.mjs`:

```js
test('App, LcdScreen, and EditorModal integrate SpotifyModal, 8-bit cleanup, and URL input', () => {
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('SpotifyModal'), 'App.tsx must import and render SpotifyModal');
  assert.ok(appSrc.includes("setActiveModal('spotify')"), 'App.tsx must open SpotifyModal on melody action');

  const closeMatch = appSrc.match(/const handleCloseModal = useCallback\(([\s\S]*?)\n  \}, \[/);
  assert.ok(closeMatch, 'handleCloseModal must exist in App.tsx');
  assert.ok(closeMatch[1].includes('stopMelody()'), 'handleCloseModal must stop any active 8-bit melody');

  const lcdSrc = fs.readFileSync(path.resolve('src/components/LcdScreen.tsx'), 'utf8');
  assert.ok(lcdSrc.includes('Putar di Spotify'), 'LcdScreen must label the Spotify player trigger cleanly');

  const editorSrc = fs.readFileSync(path.resolve('src/components/EditorModal.tsx'), 'utf8');
  assert.ok(editorSrc.includes('name="spotifyTrackUrl"'), 'EditorModal must declare name="spotifyTrackUrl"');
  assert.ok(editorSrc.includes('extractSpotifyTrackId('), 'EditorModal must validate spotifyTrackUrl on submit');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/sanity.test.mjs`
Expected: FAIL karena `App.tsx`, `LcdScreen.tsx`, dan `EditorModal.tsx` belum terintegrasi dengan `SpotifyModal` dan `spotifyTrackUrl`.

- [ ] **Step 3: Implement wiring in `LcdScreen.tsx`, `App.tsx`, and `EditorModal.tsx`**

1. Di `src/components/LcdScreen.tsx`:
   - Pada `msg.hasMelody` (`screen === 'message'`):
     - `rightLabel` saat `activeMsg.hasMelody` cukup `'Putar'`.
     - Pada `.msg-music-bar` (tombol di dalam `.lcd-body`): tampilkan `melodyPlaying ? 'Nada 8-bit diputar...' : 'Putar di Spotify'`.
2. Di `src/App.tsx`:
   - Import `SpotifyModal` dari `./components/SpotifyModal.tsx`.
   - Tambah `handleToggleMelody = useCallback(() => { ... }, [melodyPlaying, soundEnabled, showToast])` yang memulai/menghentikan `startMelody(soundEnabled, () => setMelodyPlaying(false))` dan menampilkan toast `'Aktifkan suara untuk memutar melodi.'` bila `started` false.
   - Di `handleOk` saat `screen === 'message'` dan `msg.hasMelody`: panggil `setActiveModal('spotify')` (bukan langsung menyalakan 8-bit tanpa modal).
   - Di `handleCloseModal`: panggil `stopMelody(); setMelodyPlaying(false); setActiveModal(null);`.
   - Perbarui `hintText` saat `screen === 'message' && activeMsg?.hasMelody`: `'tekan OK untuk membuka pemutar Spotify, C untuk kembali'`.
   - Render `<SpotifyModal>` saat `activeModal === 'spotify'` dengan `spotifyTrackUrl={config.spotifyTrackUrl}`, `soundEnabled`, `melodyPlaying`, `onToggleMelody={handleToggleMelody}`, `onClose={handleCloseModal}`.
3. Di `src/components/EditorModal.tsx`:
   - Import `extractSpotifyTrackId` dari `../data/messages.ts`.
   - Tambah state `const [spotifyTrackUrl, setSpotifyTrackUrl] = useState(config.spotifyTrackUrl);`.
   - Tambah `.field` input untuk `Link / ID Lagu Spotify` (`id="inputSpotifyTrack"`, `name="spotifyTrackUrl"`, `type="text"`, `autoComplete="off"`, placeholder `"https://open.spotify.com/track/..."`).
   - Pada `handleSubmit`: sanitasi dengan `const validTrackId = extractSpotifyTrackId(spotifyTrackUrl);` — jika valid simpan `spotifyTrackUrl.trim()`, jika tidak valid pertahankan `config.spotifyTrackUrl`.

- [ ] **Step 4: Run full build, lint, and test suite**

Run:
1. `npm.cmd run build` (Expected: exit 0, `dist/` updated & `EditorModal`/`BrandFooter` tetap ter-prune dari bundle produksi).
2. `npm.cmd run lint` (Expected: exit 0, 0 errors/warnings).
3. `npm.cmd test` (Expected: semua test PASS, 0 failures).

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/components/LcdScreen.tsx src/components/EditorModal.tsx test/sanity.test.mjs
git commit -m "feat: wire SpotifyModal into Lagu Kita and DEV demo editor"
```
