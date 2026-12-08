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

  for (const fontFile of ['caveat-latin.woff2', 'silkscreen-latin.woff2', 'silkscreen-bold-latin.woff2', 'vt323-latin.woff2']) {
    assert.ok(fs.existsSync(path.resolve('public/fonts', fontFile)), `public/fonts/${fontFile} must exist`);
    assert.ok(
      html.includes('rel="preload"') && html.includes(`/fonts/${fontFile}`),
      `index.html must preload /fonts/${fontFile}`
    );
  }
});

test('Messages data helpers sanitize PIN, build 4 messages, and split secret pages', async () => {
  const { DEFAULT_CONFIG, DEFAULT_MESSAGES, sanitizePin, splitMessagePages, buildMessages } =
    await import('../src/data/messages.ts');

  assert.equal(DEFAULT_CONFIG.secretPin, '1402');
  assert.equal(DEFAULT_MESSAGES.length, 4);
  assert.equal(sanitizePin('14ab', '1402'), '1402');
  assert.equal(sanitizePin('123', '1402'), '1402');
  assert.equal(sanitizePin('2508', '1402'), '2508');
  assert.deepEqual(splitMessagePages('Halaman 1\n\nHalaman 2\n\n'), ['Halaman 1', 'Halaman 2']);

  const customConfig = {
    ...DEFAULT_CONFIG,
    sender: 'Kamu',
    secretPin: '2508',
    secretMessageBody: 'Pesan baru 1\n\nPesan baru 2',
  };
  const rebuilt = buildMessages(customConfig);
  assert.equal(rebuilt.length, 4);
  assert.equal(rebuilt[0].sender, 'Kamu');
  assert.equal(rebuilt[3].locked, true);
  assert.equal(rebuilt[3].read, false);
  assert.deepEqual(rebuilt[3].pages, ['Pesan baru 1', 'Pesan baru 2']);
});

test('Sound engine handles muted melody and timer cleanup safely', async () => {
  const { startMelody, stopMelody, isMelodyPlaying } = await import('../src/audio/soundEffects.ts');

  assert.equal(startMelody(false), false);
  assert.equal(isMelodyPlaying(), false);
  stopMelody();
  assert.equal(isMelodyPlaying(), false);
});

test('Stylesheet includes self-hosted fonts, touch-action, reduced-motion, and modal accessibility', () => {
  const css = fs.readFileSync(path.resolve('src/styles/retro-sms.css'), 'utf8');
  for (const fontFile of ['caveat-latin.woff2', 'silkscreen-latin.woff2', 'vt323-latin.woff2']) {
    assert.ok(css.includes(`/fonts/${fontFile}`), `retro-sms.css must reference /fonts/${fontFile}`);
  }
  assert.ok(css.includes('touch-action: manipulation;'), 'touch-action: manipulation must be applied');
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'), 'CSS must honor prefers-reduced-motion');
  assert.ok(css.includes(':focus-visible'), 'Interactive controls must define :focus-visible');
  assert.ok(css.includes('overscroll-behavior: contain;'), 'Modals must contain overscroll');
  assert.ok(css.includes('overflow-wrap: anywhere;'), 'User-editable text containers must wrap anywhere');
});

test('ModalBackdrop implements Escape handling, Tab focus trap, and ref-stabilized close', () => {
  const modalPath = path.resolve('src/components/ModalBackdrop.tsx');
  assert.ok(fs.existsSync(modalPath), 'ModalBackdrop.tsx must exist');
  const modalFile = fs.readFileSync(modalPath, 'utf8');
  assert.ok(modalFile.includes('Escape'), 'ModalBackdrop must handle Escape');
  assert.ok(modalFile.includes("'Tab'"), 'ModalBackdrop must trap Tab focus');
  assert.ok(modalFile.includes('aria-modal="true"'), 'ModalBackdrop must declare aria-modal="true"');
  assert.ok(modalFile.includes('onCloseRef'), 'ModalBackdrop must store onClose in a ref');
});

test('Phone hardware and LCD components use semantic buttons, memo, and hoisted static data', () => {
  for (const name of ['Keypad.tsx', 'NavCluster.tsx', 'TopBar.tsx', 'StickyNote.tsx']) {
    const src = fs.readFileSync(path.resolve('src/components', name), 'utf8');
    assert.ok(src.includes('<button') && src.includes('type="button"'), `${name} must use semantic <button type="button">`);
    assert.ok(src.includes('memo('), `${name} must wrap component with memo()`);
  }

  const keypadSrc = fs.readFileSync(path.resolve('src/components/Keypad.tsx'), 'utf8');
  assert.ok(keypadSrc.includes('const KEYPAD_KEYS'), 'Keypad.tsx must hoist KEYPAD_KEYS at module scope');

  const lcdSrc = fs.readFileSync(path.resolve('src/components/LcdScreen.tsx'), 'utf8');
  assert.ok(!lcdSrc.includes('role="button"'), 'LcdScreen.tsx must not use role="button" on non-button elements');
  assert.ok(lcdSrc.includes('Memanggil ${sender}...'), 'LcdScreen calling view must use dynamic sender');
});

test('NoteModal, EditorModal, Toast, and BrandFooter satisfy accessibility and form contracts', () => {
  const noteSrc = fs.readFileSync(path.resolve('src/components/NoteModal.tsx'), 'utf8');
  assert.ok(noteSrc.includes('ModalBackdrop'), 'NoteModal must wrap content in ModalBackdrop');
  assert.ok(noteSrc.includes('{secretPin}'), 'NoteModal must render dynamic secretPin');

  const editorSrc = fs.readFileSync(path.resolve('src/components/EditorModal.tsx'), 'utf8');
  assert.ok(editorSrc.includes('ModalBackdrop'), 'EditorModal must wrap content in ModalBackdrop');
  for (const fieldName of ['recipient', 'sender', 'secretPin', 'stickyNoteLabel', 'secretMessageBody']) {
    assert.ok(editorSrc.includes(`name="${fieldName}"`), `EditorModal must declare name="${fieldName}"`);
  }
  assert.ok(editorSrc.includes('autoComplete="off"'), 'EditorModal inputs must declare autoComplete="off"');
  assert.ok(editorSrc.includes('pattern="\\d{4}"') && editorSrc.includes('maxLength={4}'), 'secretPin must enforce 4 digits');
  assert.ok(editorSrc.includes('sanitizePin('), 'EditorModal must sanitize PIN before save');

  const brandSrc = fs.readFileSync(path.resolve('src/components/BrandFooter.tsx'), 'utf8');
  assert.ok(brandSrc.includes('MADE WITH GIFTKUY.ID'), 'BrandFooter must render GiftKuy tag');
  assert.ok(brandSrc.includes('Coba Kustomisasi Demo'), 'BrandFooter must render CTA button');

  const toastSrc = fs.readFileSync(path.resolve('src/components/Toast.tsx'), 'utf8');
  assert.ok(toastSrc.includes('role="status"'), 'Toast must declare role="status"');
});

test('App.tsx applies React best practices, DEV lazy loading, and modal keyboard guard', () => {
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('import.meta.env.DEV'), 'App.tsx must gate DEV components behind import.meta.env.DEV');
  assert.ok(appSrc.includes('lazy('), 'App.tsx must lazy-load DEV components');
  assert.ok(appSrc.includes('{ once: true, passive: true }'), 'Audio warmup listener must be passive');
  assert.ok(appSrc.includes('if (state.activeModal !== null) return;'), 'Global keydown must skip phone actions while modal is open');
  assert.ok(appSrc.includes('stopMelody()'), 'App.tsx must clean up melody on clear/mute/save');
});

test('Production build outputs exist, fonts copy cleanly, and DEV code is pruned', () => {
  assert.ok(fs.existsSync(path.resolve('dist/index.html')), 'dist/index.html must exist');
  for (const fontFile of ['caveat-latin.woff2', 'silkscreen-latin.woff2', 'vt323-latin.woff2']) {
    assert.ok(fs.existsSync(path.resolve('dist/fonts', fontFile)), `dist/fonts/${fontFile} must exist`);
  }
  for (const imgFile of ['kenangan-1.svg', 'kenangan-2.svg', 'kenangan-3.svg']) {
    assert.ok(fs.existsSync(path.resolve('dist/images', imgFile)), `dist/images/${imgFile} must exist`);
  }

  const assets = fs.readdirSync(path.resolve('dist/assets'));
  const jsFile = assets.find((f) => f.endsWith('.js'));
  const cssFile = assets.find((f) => f.endsWith('.css'));
  assert.ok(jsFile, 'Production JS bundle must exist');
  assert.ok(cssFile, 'Production CSS bundle must exist');

  const jsPath = path.resolve('dist/assets', jsFile);
  const jsSize = fs.statSync(jsPath).size;
  assert.ok(jsSize < 300 * 1024, `JS bundle (${jsSize} bytes) must be under 300kB`);

  const jsBundle = fs.readFileSync(jsPath, 'utf8');
  assert.ok(!jsBundle.includes('Kustomisasi Demo'), 'Dev EditorModal must not be bundled in production');
  assert.ok(!jsBundle.includes('MADE WITH GIFTKUY'), 'Dev BrandFooter must not be bundled in production');
});

test('handleToggleSound runs side effects outside setSoundEnabled updater (StrictMode safe)', () => {
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  const toggleMatch = appSrc.match(/const handleToggleSound = useCallback\(([\s\S]*?)\n  \}, \[/);
  assert.ok(toggleMatch, 'handleToggleSound must exist in App.tsx');
  assert.ok(
    !toggleMatch[1].includes('setSoundEnabled((prev) =>'),
    'handleToggleSound must not put side effects inside setSoundEnabled updater'
  );
  assert.ok(toggleMatch[1].includes('setSoundEnabled(next)'), 'handleToggleSound must update soundEnabled directly');
});

test('verifyPin clears pending pinTimerRef to prevent double-verification race on rapid OK/Enter', () => {
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  const verifyMatch = appSrc.match(/const verifyPin = useCallback\(([\s\S]*?)\n  \}, \[/);
  assert.ok(verifyMatch, 'verifyPin must exist in App.tsx');
  assert.ok(
    verifyMatch[1].includes('pinTimerRef.current !== null'),
    'verifyPin must cancel any pending pinTimerRef auto-verify timer'
  );
});

test('Phone scene scales dynamically inside flex stage without breakpoints so top-bar stays pinned at top', () => {
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('phoneStageRef') && appSrc.includes('phoneSceneRef'), 'App.tsx must separate stage container and scaled phone scene');
  assert.ok(appSrc.includes('useLayoutEffect('), 'App.tsx must compute initial phone scale synchronously in useLayoutEffect');
  assert.ok(appSrc.includes('ResizeObserver'), 'App.tsx must observe phone-stage size changes');
  assert.ok(!appSrc.includes('compact-stage'), 'App.tsx must not use breakpoint class toggles');

  const css = fs.readFileSync(path.resolve('src/styles/retro-sms.css'), 'utf8');
  assert.ok(css.includes('height: 100dvh;'), '#viewport-lock must use 100dvh for mobile browser bars');
  assert.ok(css.includes('.phone-stage'), 'retro-sms.css must define flexible .phone-stage wrapper');
  assert.ok(css.includes('env(safe-area-inset-top)'), '#stage must respect safe-area-inset-top');
  assert.ok(css.includes('visibility: hidden;'), '.phone-scene must stay hidden until initial scale is computed');
});

test('Device clock formats local time/date and aligns updates to minute boundaries', async () => {
  const { formatDeviceDateTime, msUntilNextMinute } = await import('../src/clock.ts');

  const morning = formatDeviceDateTime(new Date(2026, 11, 5, 9, 5, 30));
  assert.equal(morning.clock, '09:05');
  assert.equal(morning.dateLabel, 'Sab, 5 Des 2026');

  const midnight = formatDeviceDateTime(new Date(2026, 0, 1, 0, 0, 0));
  assert.equal(midnight.clock, '00:00');
  assert.equal(midnight.dateLabel, 'Kam, 1 Jan 2026');

  assert.equal(msUntilNextMinute(new Date(2026, 11, 5, 9, 5, 45, 250)), 14800);
  assert.equal(msUntilNextMinute(new Date(2026, 11, 5, 9, 5, 59, 990)), 60);
});

test('App.tsx syncs device clock/date on minute boundaries and visibility/focus changes', () => {
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('formatDeviceDateTime'), 'App.tsx must use formatDeviceDateTime');
  assert.ok(appSrc.includes('msUntilNextMinute'), 'App.tsx must align clock timer to minute boundary');
  assert.ok(appSrc.includes('visibilitychange'), 'App.tsx must sync clock on visibilitychange');
  assert.ok(appSrc.includes('dateLabel={deviceTime.dateLabel}'), 'LcdScreen must receive live device dateLabel');
});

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

test('EditorModal blocks invalid non-empty Spotify URL with error feedback and resets empty input to default', () => {
  const editorSrc = fs.readFileSync(path.resolve('src/components/EditorModal.tsx'), 'utf8');
  assert.ok(editorSrc.includes('role="alert"'), 'EditorModal must show accessible alert for invalid Spotify URL');
  assert.ok(editorSrc.includes('DEFAULT_CONFIG.spotifyTrackUrl'), 'EditorModal must reset empty Spotify URL to default');
  assert.ok(editorSrc.includes('aria-invalid'), 'EditorModal Spotify input must expose aria-invalid on error');
});

test('Lagu Kita message fits cleanly above Putar di Spotify button and avoids nada dering wording', async () => {
  const { DEFAULT_MESSAGES } = await import('../src/data/messages.ts');
  const songMsg = DEFAULT_MESSAGES.find((m) => m.hasMelody);
  assert.ok(songMsg, 'Melody message must exist');

  for (const page of songMsg.pages) {
    const lines = page.split('\n');
    assert.ok(
      lines.length <= 3,
      `Melody message page has ${lines.length} lines; max 3 lines fit cleanly above .msg-music-bar`
    );
    for (const line of lines) {
      assert.ok(
        line.length <= 21,
        `Line "${line}" (${line.length} chars) may wrap inside 196px LCD width`
      );
    }
  }

  for (const relPath of [
    'src/data/messages.ts',
    'src/components/SpotifyModal.tsx',
    'src/components/LcdScreen.tsx',
    'src/App.tsx',
    'README.md',
  ]) {
    const content = fs.readFileSync(path.resolve(relPath), 'utf8');
    assert.ok(
      !/nada dering/i.test(content),
      `${relPath} must not use "nada dering" wording`
    );
  }

  const css = fs.readFileSync(path.resolve('src/styles/retro-sms.css'), 'utf8');
  const musicBarMatch = css.match(/\.msg-music-bar\s*\{([\s\S]*?)\}/);
  assert.ok(musicBarMatch && musicBarMatch[1].includes('flex-shrink: 0;'), '.msg-music-bar must set flex-shrink: 0');
});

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

test('Stylesheet defines Nokia LCD Split View layout, monochrome filters, and anti-overflow rules', () => {
  const css = fs.readFileSync(path.resolve('src/styles/retro-sms.css'), 'utf8');
  for (const selector of [
    '.lcd-split-stage',
    '.lcd-split-main',
    '.lcd-split-thumbs',
    '.lcd-thumb-item',
    '.lcd-thumb-frame',
    '.lcd-pixel-img',
    '.lcd-photo-frame',
    '.lcd-photo-caption',
  ]) {
    assert.ok(css.includes(selector), `retro-sms.css must define ${selector}`);
  }

  assert.ok(css.includes('grayscale(1)'), '.lcd-pixel-img must apply grayscale(1)');
  assert.ok(css.includes('mix-blend-mode: multiply;'), '.lcd-pixel-img must blend with LCD background');
  assert.ok(css.includes('image-rendering: pixelated;'), '.lcd-pixel-img must use pixelated rendering');

  const stageMatch = css.match(/\.lcd-split-stage\s*\{([\s\S]*?)\}/);
  assert.ok(
    stageMatch && stageMatch[1].includes('min-height: 0;') && stageMatch[1].includes('overflow: hidden;'),
    '.lcd-split-stage must clamp height and hide overflow inside 120px .lcd-body'
  );

  const mainMatch = css.match(/\.lcd-split-main\s*\{([\s\S]*?)\}/);
  assert.ok(
    mainMatch && mainMatch[1].includes('min-height: 0;') && mainMatch[1].includes('grid-template-columns:'),
    '.lcd-split-main must define 2-column Split View grid with min-height: 0'
  );

  const frameMatch = css.match(/\.lcd-photo-frame\s*\{([\s\S]*?)\}/);
  assert.ok(
    frameMatch && frameMatch[1].includes('min-height: 0;') && frameMatch[1].includes('overflow: hidden;'),
    '.lcd-photo-frame must clamp height and hide overflow inside 120px .lcd-body'
  );
  assert.ok(
    css.includes('background: var(--lcd-bg);') && css.includes('.lcd-screen.backlight .lcd-photo-frame'),
    'Photo frames must set opaque --lcd-bg / --lcd-bg-lit backdrop inside .lcd-body stacking context for mix-blend-mode: multiply'
  );
  assert.ok(
    !frameMatch[1].includes('background: transparent'),
    '.lcd-photo-frame must not use background: transparent inside .lcd-body stacking context'
  );
  assert.ok(
    css.includes('.lcd-thumb-item.selected:focus-visible'),
    'Selected thumbnail must keep a visible high-contrast focus-visible outline'
  );
});

test('LcdScreen and App.tsx render Split View gallery before final closing message without opening any modal', () => {
  const lcdSrc = fs.readFileSync(path.resolve('src/components/LcdScreen.tsx'), 'utf8');
  assert.ok(lcdSrc.includes('selectedPhotoIndex'), 'LcdScreen must accept selectedPhotoIndex');
  assert.ok(!lcdSrc.includes('isViewingPhoto'), 'Split View LcdScreen must not require isViewingPhoto sub-mode');
  assert.ok(lcdSrc.includes('onSelectPhoto'), 'LcdScreen must accept onSelectPhoto');
  assert.ok(lcdSrc.includes('onAdvancePhoto'), 'LcdScreen must accept onAdvancePhoto');
  assert.ok(lcdSrc.includes('lcd-split-stage'), 'LcdScreen must render .lcd-split-stage');
  assert.ok(lcdSrc.includes('lcd-split-main'), 'LcdScreen must render .lcd-split-main');
  assert.ok(lcdSrc.includes('lcd-split-thumbs'), 'LcdScreen must render .lcd-split-thumbs');
  assert.ok(lcdSrc.includes('lcd-pixel-img'), 'LcdScreen must render .lcd-pixel-img');
  assert.ok(lcdSrc.includes('galleryPageIndex'), 'LcdScreen must place gallery before the final text page (Urutan B)');
  assert.ok(lcdSrc.includes('pageIndex > galleryPageIndex'), 'LcdScreen must map closing text page after galleryPageIndex');

  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(!appSrc.includes('isViewingPhoto'), 'Split View App.tsx must not use isViewingPhoto sub-mode');
  assert.ok(appSrc.includes('selectedPhotoIndex'), 'App.tsx must track selectedPhotoIndex state');
  assert.ok(appSrc.includes('galleryPageIndex'), 'App.tsx must route D-pad navigation via galleryPageIndex (Urutan B)');
  assert.ok(!appSrc.includes("setActiveModal('photo"), 'Clicking a photo must never open a new modal');

  const clearMatch = appSrc.match(/const handleClear = useCallback\(([\s\S]*?)\n  \}, \[/);
  assert.ok(clearMatch, 'handleClear must exist in App.tsx');
  assert.ok(
    clearMatch[1].includes('setSelectedPhotoIndex(0)') && clearMatch[1].includes("setScreen('inbox')"),
    'handleClear must reset selectedPhotoIndex and return to inbox'
  );

  const openMatch = appSrc.match(/const openMessage = useCallback\(([\s\S]*?)\n  \}, \[/);
  assert.ok(
    openMatch && openMatch[1].includes('setSelectedPhotoIndex(0)'),
    'openMessage must reset selectedPhotoIndex'
  );

  const saveMatch = appSrc.match(/const handleSaveConfig = useCallback\(([\s\S]*?)\n  \}, \[/);
  assert.ok(
    saveMatch && saveMatch[1].includes('setSelectedPhotoIndex(0)'),
    'handleSaveConfig must reset selectedPhotoIndex'
  );
});

