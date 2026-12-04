# Retro SMS (HP Jadul) — Modular React Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate `docs/retro-sms.html` into a modular Vite + React 19 + TypeScript + Bun application modeled after `bagoesrex/polaroid-memories`, including self-hosted fonts, DEV-only live customization (`EditorModal` & `BrandFooter`), `node --test` sanity checks, and Vercel React Best Practices.

**Architecture:** `src/App.tsx` orchestrates the 5 LCD screens (`standby`, `inbox`, `message`, `pin`, `calling`), fixed `520×860` stage scaling, physical keyboard delegation via stable refs, and DEV-only lazy modals, while keeping UI styling in a single imported `src/styles/retro-sms.css` and procedural audio in `src/audio/soundEffects.ts`. Pure data helpers and Web Audio state transitions are isolated in `src/data/messages.ts` and `src/audio/soundEffects.ts` so `node --test` verifies both runtime behavior and production build/accessibility invariants.

**Tech Stack:** Bun, Vite 8, React 19, TypeScript ~6.0, `@vitejs/plugin-react` + `babel-plugin-react-compiler`, ESLint 10, Node built-in `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-05-retro-sms-modular-react-design.md`

## Global Constraints

- React 19 + TypeScript + Vite + Bun (`bun.lock`), zero external UI, state, or CSS framework dependencies.
- Keep `docs/retro-sms.html` untouched as reference source.
- Self-hosted `.woff2` fonts only (`public/fonts/caveat-latin.woff2`, `silkscreen-latin.woff2`, `vt323-latin.woff2`); zero external Google Fonts CDN links.
- Fixed 4 SMS slots (`DEFAULT_MESSAGES`); `EditorModal` and `BrandFooter` load only when `import.meta.env.DEV` is true and must be pruned from `dist/`.
- Direct module imports only (`bundle-barrel-imports` — no `index.ts` barrel files).
- Production JS bundle in `dist/assets/*.js` must be `< 300 * 1024` bytes.
- Accessibility & CSS performance: `<html lang="id">`, `<meta name="viewport" content="width=device-width, initial-scale=1.0" />`, `touch-action: manipulation`, `@media (prefers-reduced-motion: reduce)`, `:focus-visible`, `overscroll-behavior: contain`, `overflow-wrap: anywhere`, semantic `<button type="button">`.

## Review Focus

1. **Non-digit / incomplete PIN input (`*`, `#`, `< 4` digits):** pressing `*`/`#` on the `pin` screen must not enter `pinInput`, and `EditorModal` must enforce 4 numeric digits with `DEFAULT_CONFIG.secretPin` fallback. (Pinned in Task 2 & Task 5)
2. **Melody timer leak on rapid navigation, mute, or editor save:** pressing `C`, muting sound, or saving `EditorModal` mid-melody must clear `melodyTimer` immediately and reset `melodyPlaying` to `false`. (Pinned in Task 2 & Task 6)
3. **Physical keyboard leakage while `NoteModal` or `EditorModal` is open:** typing inside `EditorModal` inputs must never trigger keypad dialing or LCD navigation; `NoteModal` closes on `Escape` and blocks underlying phone shortcuts. (Pinned in Task 3 & Task 6)
4. **Dynamic `secretPin` and `sender` on calling screen & sticky note:** calling the updated `config.secretPin` shows `Memanggil {sender}...` with heart icon, while any other number shows `Memanggil {dialNumber}`, and `StickyNote`/`NoteModal` reflect the updated PIN. (Pinned in Task 5 & Task 6)
5. **State reset & re-lock on `EditorModal` save:** saving `EditorModal` after unlocking message #4 must re-lock message #4, mark all 4 messages unread, clear `pinInput`/`dialNumber`, and return `screen` to `'standby'`. (Pinned in Task 2 & Task 6)

---

### File Structure Map

| File | Responsibility |
|---|---|
| `package.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `.gitignore` | Bun + Vite 8 + React 19 + React Compiler + TypeScript + ESLint config |
| `index.html`, `public/favicon.svg`, `public/fonts/*.woff2` | Indonesian HTML shell, theme-color, local font preloads, self-hosted woff2 fonts |
| `src/types.ts` | `ScreenMode`, `ActiveModal`, `PhoneMotion`, `SmsMessage`, `GiftConfig` |
| `src/data/messages.ts` | `DEFAULT_CONFIG`, `DEFAULT_MESSAGES`, `buildMessages()`, `splitPages()`, `sanitizePin()` |
| `src/audio/soundEffects.ts` | Procedural Web Audio API beeps, SMS alert, unlock chime, error buzz, melody loop |
| `src/styles/retro-sms.css` | `@font-face` rules, skeuomorphic phone/LCD CSS, animations, modals, a11y rules |
| `src/components/ModalBackdrop.tsx` | Accessible dialog wrapper (Escape, Tab focus trap, body scroll lock, ref-stabilized close) |
| `src/components/TopBar.tsx` | Unread kicker, `"untuk {recipient}"`, DEV `Edit Demo` button, sound toggle |
| `src/components/PhoneBody.tsx` | Nokia-inspired body, side grips, earpiece, faceplate, brand plate, mic slit |
| `src/components/LcdScreen.tsx` | Backlight, dot-matrix overlay, status bar, 5 LCD views, clickable softkey bar |
| `src/components/NavCluster.tsx` | `C`, `OK`, `▲`, `▼` hardware buttons |
| `src/components/Keypad.tsx` | Memoized `3×4` T9 keypad (`1–9`, `*`, `0`, `#`) |
| `src/components/StickyNote.tsx` | Corner yellow sticky note displaying dynamic `secretPin` clue |
| `src/components/BottomHint.tsx` | Dynamic context hint + `GIFTKUY 3310 • RETRO EDITION` |
| `src/components/NoteModal.tsx` | Zoomed sticky note modal wrapped in `ModalBackdrop` |
| `src/components/Toast.tsx` | Floating status toast |
| `src/components/EditorModal.tsx` | DEV-only lazy demo customization form |
| `src/components/BrandFooter.tsx` | DEV-only lazy floating GiftKuy promo bar outside `#stage` |
| `src/App.tsx` | State orchestrator, `520×860` stage scaler, global keyboard handler, DEV lazy imports |
| `src/main.tsx`, `src/index.css` | React 19 root mount and base CSS import |
| `test/sanity.test.mjs` | Automated `node --test` checks covering all spec and Review Focus invariants |

---

### Task 1: Project Scaffold, Config, Self-Hosted Fonts & `index.html`

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `eslint.config.js`, `.gitignore`
- Create: `index.html`, `public/favicon.svg`, `public/fonts/caveat-latin.woff2`, `public/fonts/silkscreen-latin.woff2`, `public/fonts/vt323-latin.woff2`
- Create: `src/index.css`, `src/main.tsx`, `src/styles/retro-sms.css` (stub `@font-face` rules for Task 1 font test)
- Test: `test/sanity.test.mjs`

**Interfaces:**
- Produces: runnable `bun` scripts (`dev`, `build`, `lint`, `preview`, `test`), preloaded `/fonts/{caveat,silkscreen,vt323}-latin.woff2`.

- [ ] **Step 1: Write the failing font & HTML metadata test in `test/sanity.test.mjs`**

```js
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';

test('HTML metadata and self-hosted fonts are configured without Google Fonts CDN', () => {
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  assert.ok(html.includes('<html lang="id">'), 'HTML lang must be id');
  assert.ok(html.includes('name="theme-color"'), 'HTML must define theme-color');
  assert.ok(!html.includes('user-scalable=no'), 'Viewport must not disable zoom');
  assert.ok(!html.includes('fonts.googleapis.com'), 'Must not link Google Fonts CDN');

  for (const fontFile of ['caveat-latin.woff2', 'silkscreen-latin.woff2', 'vt323-latin.woff2']) {
    assert.ok(fs.existsSync(path.resolve('public/fonts', fontFile)), `public/fonts/${fontFile} must exist`);
    assert.ok(
      html.includes('rel="preload"') && html.includes(`/fonts/${fontFile}`),
      `index.html must preload /fonts/${fontFile}`
    );
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/sanity.test.mjs`
Expected: FAIL (`ENOENT: no such file or directory, open '.../index.html'`)

- [ ] **Step 3: Create project config files (`package.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `.gitignore`)**

Match `polaroid-memories` versions and scripts:
- `package.json`: `"name": "retro-sms"`, `"type": "module"`, scripts `dev`, `build` (`tsc -b && vite build`), `lint` (`eslint .`), `preview`, `test` (`node --test test/sanity.test.mjs`); `react`, `react-dom` (`^19.3.1`), `@vitejs/plugin-react`, `@rolldown/plugin-babel`, `babel-plugin-react-compiler`, `vite`, `typescript`, `eslint`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals`, `@types/react`, `@types/react-dom`, `@types/node`, `@types/babel__core`.
- `vite.config.ts`: `react()` + `babel({ presets: [reactCompilerPreset()] })`.
- `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `eslint.config.js`, `.gitignore` matching `polaroid-memories`.

- [ ] **Step 4: Install dependencies with Bun**

Run: `bun install`
Expected: `bun.lock` created and packages installed cleanly.

- [ ] **Step 5: Download Latin `.woff2` fonts into `public/fonts/` and create `public/favicon.svg`, `index.html`, `src/index.css`, `src/main.tsx`**

Fetch the Latin `.woff2` subsets for `Caveat` (weights 500/700 or variable), `Silkscreen` (400/700), and `VT323` (400) via `@fontsource` / Google Fonts woff2 user-agent download into `public/fonts/{caveat-latin.woff2,silkscreen-latin.woff2,vt323-latin.woff2}`. Create `public/favicon.svg` (minimal pixel phone/SMS icon), `index.html` with `<html lang="id">`, `<meta name="viewport" content="width=device-width, initial-scale=1.0" />`, `<meta name="theme-color" content="#141110" />`, `<title>HP Jadul SMS — Giftkuy</title>`, and `<link rel="preload" as="font" type="font/woff2" href="/fonts/..." crossorigin />` for all three fonts.

- [ ] **Step 6: Run test to verify it passes**

Run: `bun run test`
Expected: PASS

---

### Task 2: Domain Types, Messages Data & Procedural Sound Engine

**Files:**
- Create: `src/types.ts`
- Create: `src/data/messages.ts`
- Create: `src/audio/soundEffects.ts`
- Modify: `test/sanity.test.mjs`

**Interfaces:**
- Produces in `src/types.ts`:
  - `export type ScreenMode = 'standby' | 'inbox' | 'message' | 'pin' | 'calling';`
  - `export type ActiveModal = 'note' | 'editor' | null;`
  - `export type PhoneMotion = 'idle' | 'vibrate' | 'shake';`
  - `export interface SmsMessage { id: string; sender: string; title: string; time: string; locked: boolean; read: boolean; hasMelody: boolean; pages: string[]; }`
  - `export interface GiftConfig { recipient: string; sender: string; secretPin: string; stickyNoteLabel: string; stickyNoteModalText: string; secretMessageBody: string; dateLabel: string; }`
- Produces in `src/data/messages.ts`:
  - `export const DEFAULT_CONFIG: GiftConfig`
  - `export const DEFAULT_MESSAGES: readonly SmsMessage[]`
  - `export function sanitizePin(input: string, fallback?: string): string`
  - `export function splitMessagePages(body: string): string[]`
  - `export function buildMessages(config: GiftConfig): SmsMessage[]`
- Produces in `src/audio/soundEffects.ts`:
  - `export function warmupAudio(): void`
  - `export function playKeyBeep(soundEnabled: boolean, key: string): void`
  - `export function playSmsAlert(soundEnabled: boolean): void`
  - `export function playUnlockChime(soundEnabled: boolean): void`
  - `export function playErrorBuzz(soundEnabled: boolean): void`
  - `export function startMelody(soundEnabled: boolean, onStop?: () => void): boolean`
  - `export function stopMelody(): void`
  - `export function isMelodyPlaying(): boolean`

- [ ] **Step 1: Add failing tests for data integrity, PIN sanitization, `buildMessages`, and melody timer stop in `test/sanity.test.mjs`**

Assert:
- `sanitizePin('14ab', '1402') === '1402'` and `sanitizePin('2508', '1402') === '2508'` (Review Focus #1).
- `buildMessages(customConfig)` returns 4 messages, sets `sender: customConfig.sender` on non-secret messages, keeps index 3 `locked: true` and `read: false`, and splits `secretMessageBody` by `\n\n` into `pages` (Review Focus #5).
- `startMelody(false)` returns `false` and `stopMelody()` leaves `isMelodyPlaying() === false` safely in non-browser/muted mode (Review Focus #2).

- [ ] **Step 2: Run test to verify it fails**

Run: `bun run test`
Expected: FAIL (modules `src/data/messages.ts` / `src/audio/soundEffects.ts` do not exist)

- [ ] **Step 3: Implement `src/types.ts` and `src/data/messages.ts`**

Copy exact default Indonesian messages and `SECRET_PIN = '1402'`, `recipient = 'Tole'`, `sender = 'Aku'`, `dateLabel = '14 Feb • Kenangan'`, `stickyNoteLabel = 'tgl jadian kita'`, and `stickyNoteModalText = 'Jangan lupa ya, PIN buat buka pesan terakhir itu tanggal jadian kita:'` from `docs/retro-sms.html`. Implement `sanitizePin`, `splitMessagePages`, and `buildMessages(config: GiftConfig): SmsMessage[]`.

- [ ] **Step 4: Implement `src/audio/soundEffects.ts`**

Port the Web Audio API tone generator, key frequency map (`1–9`, `*`, `0`, `#`, `ok`, `c`, `nav`), `playSmsAlert`, `playUnlockChime`, `playErrorBuzz`, and `startMelody`/`stopMelody` monophonic ringtone sequencer. Ensure `stopMelody()` clears `melodyTimer`, sets `melodyPlaying = false`, and resets cleanly.

- [ ] **Step 5: Run tests via Bun (`bun test` or `node --experimental-strip-types --test` / verify in `test/sanity.test.mjs`)**

Note: Node 22+/Bun supports `.ts` imports natively or via `bun test`; configure `test/sanity.test.mjs` to work cleanly under `node --test` (using Node's native TypeScript stripping or `ts` file checks + `bun` / `node --experimental-strip-types` if needed—check local Node/Bun version at execution time).
Run: `bun run test`
Expected: PASS

---

### Task 3: Stylesheet (`src/styles/retro-sms.css`) & Accessible `ModalBackdrop`

**Files:**
- Create: `src/styles/retro-sms.css`
- Create: `src/components/ModalBackdrop.tsx`
- Modify: `src/index.css`
- Modify: `test/sanity.test.mjs`

**Interfaces:**
- Consumes: `public/fonts/*.woff2`
- Produces: `export interface ModalBackdropProps { ariaLabel: string; onClose: () => void; children: ReactNode; }` and `export function ModalBackdrop(...)`

- [ ] **Step 1: Write failing tests in `test/sanity.test.mjs` for CSS rules and `ModalBackdrop.tsx`**

Assert in `src/styles/retro-sms.css`:
- `@font-face` references `/fonts/caveat-latin.woff2`, `/fonts/silkscreen-latin.woff2`, `/fonts/vt323-latin.woff2`.
- Contains `touch-action: manipulation;`, `@media (prefers-reduced-motion: reduce)`, `:focus-visible`, `overscroll-behavior: contain;`, and `overflow-wrap: anywhere;`.
Assert in `src/components/ModalBackdrop.tsx`:
- Handles `Escape` and `Tab` focus trap, stores `onClose` in a ref (`advanced-event-handler-refs`), and sets `aria-modal="true"`.

- [ ] **Step 2: Run test to verify it fails**

Run: `bun run test`
Expected: FAIL

- [ ] **Step 3: Implement `src/styles/retro-sms.css` and `src/index.css`**

Port all CSS from `docs/retro-sms.html` faithfully (variables, `#viewport-lock`, `#stage` `520×860`, `.ambient-beam`, `.top-bar`, `.phone-scene`, `.phone-body` + `.vibrating` / `.shake-error`, `.faceplate`, `.lcd-bezel`, `.lcd-screen` + `.backlight` + dot-matrix `::after`, `.nav-cluster`, `.keypad`, `.sticky-note`, `.bottom-hint`, `.note-modal` / `.modal-backdrop`). Add:
- `@font-face` rules pointing to `/fonts/{caveat,silkscreen,vt323}-latin.woff2` with `font-display: swap`.
- `touch-action: manipulation` on interactive buttons.
- `:focus-visible` outlines for keyboard accessibility.
- `@media (prefers-reduced-motion: reduce)` disabling shake/vibrate/blink/bounce animations.
- Styles for `.editor-card` (`overscroll-behavior: contain`, `overflow-wrap: anywhere`), `.toast`, and DEV-only floating `.brand-footer-float` (hidden below `max-width: 760px`).
Update `src/index.css` to `@import './styles/retro-sms.css';`.

- [ ] **Step 4: Implement `src/components/ModalBackdrop.tsx`**

Implement accessible modal backdrop modeled on `polaroid-memories/src/components/ModalBackdrop.tsx`: focus trapping on `Tab`/`Shift+Tab`, `Escape` dismissal (stopping propagation so underlying global listeners don't react), `document.body.style.overflow = 'hidden'`, focus restoration on unmount, and backdrop click dismissal.

- [ ] **Step 5: Run test to verify it passes**

Run: `bun run test`
Expected: PASS

---

### Task 4: Phone Hardware & LCD Display Components

**Files:**
- Create: `src/components/TopBar.tsx`
- Create: `src/components/PhoneBody.tsx`
- Create: `src/components/LcdScreen.tsx`
- Create: `src/components/NavCluster.tsx`
- Create: `src/components/Keypad.tsx`
- Create: `src/components/StickyNote.tsx`
- Create: `src/components/BottomHint.tsx`
- Modify: `test/sanity.test.mjs`

**Interfaces:**
- `TopBar({ unreadCount, recipient, soundEnabled, onToggleSound, onOpenEditor }: TopBarProps)`
- `PhoneBody({ phoneMotion, children }: PhoneBodyProps)`
- `LcdScreen({ screen, isBacklit, clock, dateLabel, sender, secretPin, dialNumber, messages, selectedIndex, activeMsgIndex, pageIndex, pinInput, pinError, melodyPlaying, onOk, onBack, onOpenNote, onSelectMessage }: LcdScreenProps)`
- `NavCluster({ onClear, onOk, onUp, onDown }: NavClusterProps)`
- `Keypad({ onKeyPress }: KeypadProps)`
- `StickyNote({ label, secretPin, onClick }: StickyNoteProps)`
- `BottomHint({ hintText }: BottomHintProps)`

- [ ] **Step 1: Add failing tests in `test/sanity.test.mjs` for semantic buttons and static JSX/data hoisting**

Assert:
- `Keypad.tsx`, `NavCluster.tsx`, `TopBar.tsx`, and `StickyNote.tsx` use `<button type="button"` and `memo(`.
- `Keypad.tsx` hoists `KEYPAD_KEYS` at module scope (`rendering-hoist-jsx`).
- `LcdScreen.tsx` uses explicit ternary rendering (no `{count && ...}` pitfalls) and maps clickable rows/softkeys using `<button type="button">` or accessible interactive controls without `role="button"` on `<div>`.

- [ ] **Step 2: Run test to verify it fails**

Run: `bun run test`
Expected: FAIL

- [ ] **Step 3: Implement `TopBar.tsx`, `PhoneBody.tsx`, `NavCluster.tsx`, `Keypad.tsx`, `StickyNote.tsx`, `BottomHint.tsx`**

Apply `memo()` to `TopBar`, `NavCluster`, `Keypad`, `StickyNote`, `BottomHint`. Hoist static decorative elements (earpiece dots, signal bars, battery icon, keypad key layout) outside component bodies. Keep `TopBar` layout consistent with `retro-sms.html` (`.header-kicker` + `.header-dedication` on left, optional DEV `Edit Demo` button + `soundToggle` on right).

- [ ] **Step 4: Implement `LcdScreen.tsx`**

Render all 5 LCD modes (`standby`, `inbox`, `message`, `pin`, `calling`) matching `docs/retro-sms.html` 1:1. On `calling`, when `dialNumber === secretPin`, show heart icon `♥`, `Memanggil {sender}...`, and `Selalu ada buat kamu :)` (Review Focus #4). Keep LCD softkey footer interactive via `<button type="button">` styled cleanly as `.softkey-action`.

- [ ] **Step 5: Run test to verify it passes**

Run: `bun run test`
Expected: PASS

---

### Task 5: Modals, Toast & DEV-Only Customization Components

**Files:**
- Create: `src/components/NoteModal.tsx`
- Create: `src/components/Toast.tsx`
- Create: `src/components/EditorModal.tsx`
- Create: `src/components/BrandFooter.tsx`
- Modify: `test/sanity.test.mjs`

**Interfaces:**
- `NoteModal({ modalText, secretPin, onClose }: NoteModalProps)`
- `Toast({ message }: { message: string | null })`
- `EditorModal({ config, onSave, onClose }: EditorModalProps)`
- `BrandFooter({ onOpenEditor }: { onOpenEditor: () => void })`

- [ ] **Step 1: Add failing tests in `test/sanity.test.mjs` for `EditorModal` and `NoteModal` contracts**

Assert:
- `EditorModal.tsx` wraps content in `ModalBackdrop`, declares `name=` and `autoComplete="off"` on all fields (`recipient`, `sender`, `secretPin`, `stickyNoteLabel`, `secretMessageBody`), enforces `pattern="\\d{4}"` and `maxLength={4}` on `secretPin` (Review Focus #1), and sanitizes PIN before calling `onSave`.
- `NoteModal.tsx` wraps content in `ModalBackdrop` and renders `{secretPin}` dynamically (Review Focus #4).
- `BrandFooter.tsx` renders `MADE WITH GIFTKUY.ID` and `Coba Kustomisasi Demo` button.

- [ ] **Step 2: Run test to verify it fails**

Run: `bun run test`
Expected: FAIL

- [ ] **Step 3: Implement `NoteModal.tsx` and `Toast.tsx`**

`NoteModal` renders the yellow `.note-card` inside `ModalBackdrop` with `{modalText}` + `<strong>{secretPin}</strong> 💛` and `"TARUH KEMBALI"` button. `Toast` renders a non-blocking `role="status"` pill when `message !== null`.

- [ ] **Step 4: Implement `EditorModal.tsx` and `BrandFooter.tsx`**

`EditorModal` initializes local form state from `config` and validates/normalizes on submit via `sanitizePin` before invoking `onSave`. `BrandFooter` uses `memo()` and renders the DEV-only floating promo badge + `"Coba Kustomisasi Demo"` CTA.

- [ ] **Step 5: Run test to verify it passes**

Run: `bun run test`
Expected: PASS

---

### Task 6: Main Orchestrator (`src/App.tsx`), README & Full Production Verification

**Files:**
- Create: `src/App.tsx`
- Create: `README.md`
- Modify: `test/sanity.test.mjs`

**Interfaces:**
- Consumes all components, `src/data/messages.ts`, `src/audio/soundEffects.ts`, `src/types.ts`.
- Produces default export `App` mounted by `src/main.tsx`.

- [ ] **Step 1: Add final production & best-practices tests to `test/sanity.test.mjs`**

Assert:
- `src/App.tsx` lazy-loads `EditorModal` and `BrandFooter` gated behind `import.meta.env.DEV`, stores transient timers/callbacks in refs, uses passive `pointerdown` warmup (`{ once: true, passive: true }`), and ignores global keydown events when `activeModal !== null` (Review Focus #3).
- `dist/index.html` and `dist/assets/*.js` / `*.css` exist after build, all 3 fonts exist in `dist/fonts/`, JS bundle `< 300 * 1024` bytes, and JS bundle does NOT contain `'Kustomisasi Demo'` or `'MADE WITH GIFTKUY'`.

- [ ] **Step 2: Implement `src/App.tsx` and `README.md`**

Implement `App.tsx` applying Vercel React Best Practices:
- `const DevBrandFooter = import.meta.env.DEV ? lazy(...) : null;`
- `const DevEditorModal = import.meta.env.DEV ? lazy(...) : null;`
- Derive `unreadCount` and `hintText` directly during render (`rerender-derived-state-no-effect`).
- Stage scaler (`520×860`) in `useEffect` attached to `resize`, `orientationchange`, and `visualViewport?.resize`.
- Clock update interval (runs every 15s) formatted `HH:MM`.
- Initial SMS vibration via timeout ref (cleaned up on unmount).
- Stable ref holding latest `handleOk`, `handleClear`, `handleArrow`, `handleDigit`, and `activeModal` so the global `keydown` listener attaches once (`advanced-event-handler-refs`) and skips phone shortcuts whenever `activeModal !== null` (Review Focus #3).
- `handleSaveConfig`: stops melody (`stopMelody()`), updates `config`, rebuilds `messages` via `buildMessages(newConfig)` (re-locking #4 and marking all unread), resets `screen` to `'standby'`, clears `pinInput`/`dialNumber`, closes modal, and shows toast (Review Focus #2, #5).

- [ ] **Step 3: Run ESLint and TypeScript/Vite production build**

Run: `bun run lint`
Expected: Exit code `0`, zero warnings/errors.

Run: `bun run build`
Expected: `dist/` built cleanly (`tsc -b && vite build`).

- [ ] **Step 4: Run full sanity test suite**

Run: `bun run test`
Expected: All tests in `test/sanity.test.mjs` PASS.

- [ ] **Step 5: Verify running app in browser (dev & preview)**

Run `bun run dev` and manually/headless verify:
- Standby clock, unread alert, `OK` -> inbox, `▲`/`▼` + `1–4` shortcuts, multi-page message reading.
- Message #4 PIN lock: `*`/`#` ignored, wrong PIN triggers buzz + shake, `1402` unlocks & chimes.
- Message #3 monophonic melody starts on `OK` and stops cleanly on `OK`, `C`, mute toggle, or DEV `EditorModal` save.
- `StickyNote` opens `NoteModal`, `Escape` closes it without triggering underlying `C`.
- DEV `EditorModal` updates `recipient`, `sender`, `secretPin`, and secret message live; dialing the updated `secretPin` shows `Memanggil {sender}...`.

---

## Self-Review Check

- **Spec coverage:** Every file in the spec structure map (`package.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `index.html`, `public/favicon.svg`, `public/fonts/*`, `src/types.ts`, `src/data/messages.ts`, `src/audio/soundEffects.ts`, `src/styles/retro-sms.css`, all 12 components in `src/components/`, `src/App.tsx`, `src/main.tsx`, `src/index.css`, `test/sanity.test.mjs`) is covered across Tasks 1–6.
- **Step scan:** Every task has explicit files, interfaces, failing test -> run -> implement -> run cycle, and concrete commands.
- **Type consistency:** `ScreenMode`, `ActiveModal`, `PhoneMotion`, `SmsMessage`, `GiftConfig`, `buildMessages`, `sanitizePin`, and sound effect exports match identically across all tasks.
- **Review Focus:** All 5 failure modes are explicitly pinned to task steps and test assertions.
