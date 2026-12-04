# Retro SMS (HP Jadul) — Modular React Architecture Design

## Intent & Overview
Migrate the single-file interactive prototype `docs/retro-sms.html` into a modular **Vite + React 19 + TypeScript + Bun** application modeled after `bagoesrex/polaroid-memories`. The migration preserves the 1:1 skeuomorphic Nokia 3310 visual design, fixed-viewport stage scaling (`520×860`), procedural Web Audio synthesis, 5-screen LCD state flow, physical keyboard controls, and tactile sticky note—while adopting `polaroid-memories`'s repository conventions, self-hosted fonts, DEV-only live customization (`EditorModal` + `BrandFooter`), `node --test` sanity suite, and Vercel React Best Practices.

## Approaches Considered
1. **Pola 1:1 `polaroid-memories` — Standard React Hooks + Single Vanilla CSS (Chosen)**
   - *Why chosen*: Matches `polaroid-memories` folder structure and conventions directly, requires zero extra runtime dependencies, preserves pixel-accurate skeuomorphic gradients/shadows and `520×860` stage scaling without CSS rewrite risk, and keeps state transitions transparent in `src/App.tsx`.
2. **`useReducer` State Machine + Single Vanilla CSS**
   - Isolates LCD screen transitions in a dedicated reducer module, but introduces boilerplate action types and diverges from the simpler hook-based pattern in `polaroid-memories`.
3. **Tailwind CSS / CSS Modules Migration**
   - Rewrites working skeuomorphic CSS and risks subtle visual drift across LCD overlays, key bevels, and viewport scaling for no practical gain.

## Goals
- Modular React 19 + TypeScript codebase structured cleanly like `bagoesrex/polaroid-memories`.
- Zero new third-party UI or state dependencies; use React 19 + Vite 8 + `@vitejs/plugin-react` + `babel-plugin-react-compiler` + Bun (`bun.lock`).
- Full feature parity with `docs/retro-sms.html`:
  - Viewport-locked fixed-aspect stage (`520×860`) responsive to `window.resize`, `orientationchange`, and `visualViewport`.
  - Procedural Web Audio API sound effects (`keyBeep`, `smsAlert`, `unlockChime`, `errorBuzz`, and looping monophonic ringtone melody) with mute/unmute toggle and automatic cleanup.
  - 5 LCD views (`standby`, `inbox`, `message`, `pin`, `calling`), backlight wake timer, phone vibrate & error shake animations, multi-page SMS reading, and T9 keypad dialing (calling the secret PIN triggers a special call state).
  - Tactile yellow sticky note + accessible zoomed `NoteModal` with PIN clue.
  - Full mouse/touch + physical keyboard navigation (`Enter`, `Backspace`/`Escape`, `ArrowUp`/`ArrowDown`, `0-9`, `*`, `#`).
- Adopted enhancements from `polaroid-memories`:
  - **Self-hosted fonts** (`public/fonts/caveat-latin.woff2`, `silkscreen-latin.woff2`, `vt323-latin.woff2`) with `@font-face` and `<link rel="preload">`, removing external Google Fonts CDN dependency.
  - **DEV-only `EditorModal` & `BrandFooter`**: lazy-loaded exclusively when `import.meta.env.DEV` is true (pruned from production builds) for live demo customization.
  - **Accessible `ModalBackdrop`**: Escape handling, Tab focus trap, body scroll lock, backdrop click dismissal, and `overscroll-behavior: contain`.
  - **`Toast` feedback** for live edits, audio/demo notifications, and reset actions.
  - **`test/sanity.test.mjs`**: automated assertions covering data integrity, self-hosted fonts, accessibility/CSS rules, DEV bundle pruning, and production build output.
- **Vercel React Best Practices** applied throughout:
  - `bundle-conditional` & `bundle-dynamic-imports`: `import.meta.env.DEV ? lazy(...) : null` for `EditorModal` and `BrandFooter`; direct module imports with zero barrel files (`bundle-barrel-imports`).
  - `rerender-derived-state-no-effect`: derive `unreadCount`, `headerKicker`, `hintText`, and softkey labels during render instead of redundant state/effects.
  - `rerender-use-ref-transient-values` & `advanced-event-handler-refs`: keep timer IDs (`backlightTimer`, `melodyTimer`, `toastTimer`, `pinVerifyTimer`) and latest keyboard handler callbacks in refs so global listeners attach once without re-binding on every keypress.
  - `rerender-functional-setstate`: use functional updates when toggling sound or updating message read/unlocked flags.
  - `rerender-memo` & `rendering-hoist-jsx`: memoize stable child components (`TopBar`, `NavCluster`, `Keypad`, `StickyNote`, `BottomHint`) and hoist static keypad definitions and decorative JSX outside component functions.
  - `rendering-conditional-render`: prefer explicit ternary expressions (`cond ? <Comp /> : null`) over `&&`.

## Non-Goals & Anti-Goals
- No backend API, database, or URL-persisted state (in-memory state + DEV demo editor only, matching `polaroid-memories`).
- No state management libraries (Zustand/Redux) or CSS frameworks (Tailwind/styled-components).
- No multi-tap T9 SMS composition/reply editor, and no dynamic adding/removing of SMS slots beyond the 4 built-in messages (keeps the `186px` LCD inbox and `1–4` keypad shortcuts crisp without scrollbar overflow).

## Structure & File Layout
```
retro-sms/
├── docs/
│   ├── retro-sms.html
│   └── superpowers/
│       └── specs/
│           └── 2026-12-05-retro-sms-modular-react-design.md
├── public/
│   ├── favicon.svg
│   └── fonts/
│       ├── caveat-latin.woff2
│       ├── silkscreen-latin.woff2
│       └── vt323-latin.woff2
├── src/
│   ├── audio/
│   │   └── soundEffects.ts       # Web Audio API synth tones, chime, buzz & monophonic melody
│   ├── components/
│   │   ├── BottomHint.tsx        # Dynamic context hint & retro edition footer (inside #stage)
│   │   ├── BrandFooter.tsx       # DEV-only floating GiftKuy promo card & editor CTA (outside #stage)
│   │   ├── EditorModal.tsx       # DEV-only live customization modal
│   │   ├── Keypad.tsx            # 3x4 T9 physical keypad (1-9, *, 0, #)
│   │   ├── LcdScreen.tsx         # LCD bezel, backlight, dot-matrix overlay, status bar, 5 views, softkeys
│   │   ├── ModalBackdrop.tsx     # Accessible modal dialog shell (focus trap, Esc, scroll lock)
│   │   ├── NavCluster.tsx        # C (clear), OK (navi), and ▲/▼ rocker buttons
│   │   ├── NoteModal.tsx         # Enlarged sticky note dialog
│   │   ├── PhoneBody.tsx         # Nokia-inspired chassis, grips, earpiece, faceplate, mic slit
│   │   ├── StickyNote.tsx        # Corner yellow sticky note showing secret PIN clue
│   │   ├── Toast.tsx             # Floating toast alert
│   │   └── TopBar.tsx            # Unread counter kicker, dedication, sound toggle, DEV edit button
│   ├── data/
│   │   └── messages.ts           # DEFAULT_CONFIG & DEFAULT_MESSAGES
│   ├── styles/
│   │   └── retro-sms.css         # Skeuomorphic CSS, @font-face declarations, animations, a11y rules
│   ├── App.tsx                   # Main orchestrator: state, stage scaler, keyboard/keypad handlers
│   ├── index.css                 # Minimal base import
│   ├── main.tsx                  # React 19 StrictMode root mount
│   └── types.ts                  # ScreenMode, SmsMessage, GiftConfig, ActiveModal
├── test/
│   └── sanity.test.mjs           # Node built-in test runner checks for build, fonts, a11y, bundle pruning
├── eslint.config.js
├── index.html                    # Indonesian lang, theme-color, font preloads
├── package.json
├── tsconfig.app.json
├── tsconfig.json
├── tsconfig.node.json
└── vite.config.ts
```

## Architecture & Data Flow
- **`src/types.ts`**:
  - `ScreenMode = 'standby' | 'inbox' | 'message' | 'pin' | 'calling'`
  - `ActiveModal = 'note' | 'editor' | null`
  - `SmsMessage = { id: string; sender: string; title: string; time: string; locked: boolean; read: boolean; hasMelody: boolean; pages: string[] }`
  - `GiftConfig = { recipient: string; sender: string; secretPin: string; stickyNoteLabel: string; stickyNoteModalText: string; secretMessageBody: string; dateLabel: string }`
- **State in `src/App.tsx`**:
  - `config` (`GiftConfig` initialized from `DEFAULT_CONFIG`), `messages` (`SmsMessage[]` built from `DEFAULT_MESSAGES` + `config`), `screen` (`ScreenMode`), `selectedIndex`, `activeMsgIndex`, `pageIndex`, `pinInput`, `pinError`, `dialNumber`, `soundEnabled`, `melodyPlaying`, `isBacklit`, `phoneMotion` (`'idle' | 'vibrate' | 'shake'`), `activeModal`, `toastMessage`, and `clock` (updated on a lightweight interval while on standby).
  - Fixed-layout stage scaling (`520×860`) via a `stageRef` transformed in `useEffect` listening to `resize`, `orientationchange`, and `visualViewport.resize` (passive).

## Author Calls (Resolved Design Details)
1. **`EditorModal` Scope & `GiftConfig` Synchronization**:
   - Keeps the 4 SMS slots fixed (`DEFAULT_MESSAGES`), matching `polaroid-memories`'s focused `EditorModal` approach.
   - `EditorModal` provides inputs for:
     - `recipient` (updates TopBar `"untuk {recipient}"`),
     - `sender` (updates non-secret SMS sender label and the special `"Memanggil {sender}..."` screen when calling `config.secretPin`),
     - `secretPin` (validated 4-digit numeric PIN, dynamically rendered in both `StickyNote` and `NoteModal` so the PIN clue never goes stale),
     - `stickyNoteLabel` / `stickyNoteModalText` (customizable note text surrounding the dynamic PIN),
     - `secretMessageBody` (editable text for the 4th locked SMS, split by blank lines `\n\n` into LCD pages).
   - Saving `EditorModal` closes the modal, stops any playing melody, resets `screen` to `'standby'`, clears `pinInput`/`dialNumber`, and resets message `read`/`locked` flags to initial state (4th message re-locked) so the user can replay the reveal cleanly.
2. **`BrandFooter` vs `BottomHint` Placement**:
   - `BottomHint.tsx` stays inside the `520×860` `#stage` at the bottom (dynamic instruction hint + `GIFTKUY 3310 • RETRO EDITION`).
   - DEV-only `BrandFooter.tsx` (`MADE WITH GIFTKUY.ID` + `"Coba Kustomisasi Demo"` CTA) renders outside `#stage` as a compact floating card (`position: fixed; bottom: 16px; right: 16px; z-index: 15`) on wider viewports and hides below `760px` width (where `TopBar`'s `"Edit Demo"` button remains accessible), preserving `html, body { overflow: hidden }` and `#viewport-lock`.
3. **`index.html` Viewport Meta & `test/sanity.test.mjs` Contract**:
   - `index.html` uses `<meta name="viewport" content="width=device-width, initial-scale=1.0" />` (drops `maximum-scale=1.0, user-scalable=no` for pinch-zoom accessibility) and `<meta name="theme-color" content="#141110" />`.
   - `test/sanity.test.mjs` enforces:
     - `DEFAULT_CONFIG` & `DEFAULT_MESSAGES` integrity in `src/data/messages.ts`.
     - Self-hosted fonts (`caveat-latin.woff2`, `silkscreen-latin.woff2`, `vt323-latin.woff2`) present in both `public/fonts/` and `dist/fonts/`, preloaded in `index.html`, declared via `@font-face` in `src/styles/retro-sms.css`, and zero `fonts.googleapis.com` links.
     - Accessibility & CSS rules: `touch-action: manipulation`, `@media (prefers-reduced-motion: reduce)`, `:focus-visible`, `overscroll-behavior: contain`, `overflow-wrap: anywhere`, semantic `<button type="button">` controls, and `ModalBackdrop` handling `Escape` + Tab focus trap.
     - Production build output (`dist/index.html`, `dist/assets/*.js`, `dist/assets/*.css`) with JS bundle `< 300 * 1024` bytes and zero DEV-only strings (`Kustomisasi Demo`, `MADE WITH GIFTKUY`) in the production JS bundle.

## Audio Engine (`src/audio/soundEffects.ts`)
- Encapsulates `AudioContext` lazy initialization, `warmupAudio()`, `playKeyBeep(key)`, `playSmsAlert()`, `playUnlockChime()`, `playErrorBuzz()`, and `startMelody(onStop)` / `stopMelody()`, ensuring timers clear cleanly on unmount, mute toggle, or pressing `C`.

## What Is Left to the Builder
- Acquire/download the Latin `.woff2` subsets for `Caveat`, `Silkscreen`, and `VT323` into `public/fonts/`.
- Exact CSS class harmonization between `retro-sms.css` and `ModalBackdrop`, `EditorModal`, `BrandFooter`, and `Toast`.

## Verification Plan
1. `bun run lint` — zero ESLint / React Compiler / TypeScript issues.
2. `bun run build` — clean `tsc -b && vite build` output in `dist/`.
3. `bun run test` (`node --test test/sanity.test.mjs`) — all sanity, font, accessibility, and production bundle pruning checks pass.
4. Browser verification of all 5 LCD screens, PIN `1402` unlock + wrong PIN error buzz/shake, ringtone melody playback/stop, sticky note modal, keyboard controls, zoom-invariant `520×860` stage scaling, and DEV `EditorModal` live updates.
