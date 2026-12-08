import { useState, useEffect, useLayoutEffect, useRef, useCallback, lazy, Suspense } from 'react';
import type { ActiveModal, GiftConfig, PhoneMotion, ScreenMode, SmsMessage } from './types.ts';
import { DEFAULT_CONFIG, buildMessages } from './data/messages.ts';
import { formatDeviceDateTime, msUntilNextMinute, type DeviceDateTime } from './clock.ts';
import {
  warmupAudio,
  playKeyBeep,
  playUnlockChime,
  playErrorBuzz,
  startMelody,
  stopMelody,
} from './audio/soundEffects.ts';

import { TopBar } from './components/TopBar.tsx';
import { PhoneBody } from './components/PhoneBody.tsx';
import { LcdScreen } from './components/LcdScreen.tsx';
import { NavCluster } from './components/NavCluster.tsx';
import { Keypad } from './components/Keypad.tsx';
import { StickyNote } from './components/StickyNote.tsx';
import { BottomHint } from './components/BottomHint.tsx';
import { NoteModal } from './components/NoteModal.tsx';
import { SpotifyModal } from './components/SpotifyModal.tsx';
import { Toast } from './components/Toast.tsx';

const DevBrandFooter = import.meta.env.DEV
  ? lazy(() => import('./components/BrandFooter.tsx').then((m) => ({ default: m.BrandFooter })))
  : null;

const DevEditorModal = import.meta.env.DEV
  ? lazy(() => import('./components/EditorModal.tsx').then((m) => ({ default: m.EditorModal })))
  : null;

const PHONE_FIT_W = 380;
const PHONE_FIT_H = 646;

export default function App() {
  const [config, setConfig] = useState<GiftConfig>(DEFAULT_CONFIG);
  const [messages, setMessages] = useState<SmsMessage[]>(() => buildMessages(DEFAULT_CONFIG));
  const [screen, setScreen] = useState<ScreenMode>('standby');
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [activeMsgIndex, setActiveMsgIndex] = useState<number>(0);
  const [pageIndex, setPageIndex] = useState<number>(0);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number>(0);
  const [isViewingPhoto, setIsViewingPhoto] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<boolean>(false);
  const [dialNumber, setDialNumber] = useState<string>('');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [melodyPlaying, setMelodyPlaying] = useState<boolean>(false);
  const [isBacklit, setIsBacklit] = useState<boolean>(true);
  const [phoneMotion, setPhoneMotion] = useState<PhoneMotion>('idle');
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [deviceTime, setDeviceTime] = useState<DeviceDateTime>(() => formatDeviceDateTime());

  const phoneStageRef = useRef<HTMLDivElement>(null);
  const phoneSceneRef = useRef<HTMLDivElement>(null);
  const backlightTimerRef = useRef<number | null>(null);
  const motionTimerRef = useRef<number | null>(null);
  const pinTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const standbyCheckRef = useRef<{ screen: ScreenMode; dialNumber: string }>({
    screen,
    dialNumber,
  });

  useEffect(() => {
    standbyCheckRef.current = { screen, dialNumber };
  }, [screen, dialNumber]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  const triggerMotion = useCallback((motion: Exclude<PhoneMotion, 'idle'>, durationMs: number) => {
    if (motionTimerRef.current !== null) {
      clearTimeout(motionTimerRef.current);
    }
    // Reset to idle on next frame if repeating same animation
    setPhoneMotion('idle');
    requestAnimationFrame(() => {
      setPhoneMotion(motion);
    });
    motionTimerRef.current = window.setTimeout(() => {
      setPhoneMotion('idle');
      motionTimerRef.current = null;
    }, durationMs);
  }, []);

  const flashBacklight = useCallback(() => {
    setIsBacklit(true);
    if (backlightTimerRef.current !== null) {
      clearTimeout(backlightTimerRef.current);
    }
    backlightTimerRef.current = window.setTimeout(() => {
      const latest = standbyCheckRef.current;
      if (latest.screen === 'standby' && !latest.dialNumber) {
        setIsBacklit(false);
      }
      backlightTimerRef.current = null;
    }, 6500);
  }, []);

  // Scale only .phone-scene before first paint so unscaled phone never flashes on load
  useLayoutEffect(() => {
    const stageContainer = phoneStageRef.current;
    const phoneScene = phoneSceneRef.current;
    if (!stageContainer || !phoneScene) return;

    const updatePhoneScale = () => {
      const availW = stageContainer.clientWidth;
      const availH = stageContainer.clientHeight;
      if (availW <= 0 || availH <= 0) return;
      const scale = Math.max(0.25, Math.min(availW / PHONE_FIT_W, availH / PHONE_FIT_H));
      phoneScene.style.transform = `scale(${scale.toFixed(6)})`;
      phoneScene.style.visibility = 'visible';
    };

    updatePhoneScale();
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updatePhoneScale) : null;
    observer?.observe(stageContainer);
    window.addEventListener('resize', updatePhoneScale, { passive: true });
    window.addEventListener('orientationchange', updatePhoneScale, { passive: true });
    window.visualViewport?.addEventListener('resize', updatePhoneScale, { passive: true });

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updatePhoneScale);
      window.removeEventListener('orientationchange', updatePhoneScale);
      window.visualViewport?.removeEventListener('resize', updatePhoneScale);
    };
  }, []);

  // Initial vibration, passive audio warmup, and transient timer cleanup
  useEffect(() => {
    const handleFirstTouch = () => {
      warmupAudio();
    };
    window.addEventListener('pointerdown', handleFirstTouch, { once: true, passive: true });

    const initVibrateTimer = window.setTimeout(() => {
      triggerMotion('vibrate', 760);
    }, 450);

    return () => {
      window.removeEventListener('pointerdown', handleFirstTouch);
      clearTimeout(initVibrateTimer);
      stopMelody();
      if (backlightTimerRef.current !== null) clearTimeout(backlightTimerRef.current);
      if (motionTimerRef.current !== null) clearTimeout(motionTimerRef.current);
      if (pinTimerRef.current !== null) clearTimeout(pinTimerRef.current);
      if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    };
  }, [triggerMotion]);

  // Minute-aligned device clock & date synced on visibility/focus changes
  useEffect(() => {
    let clockTimer: number | null = null;

    const clearClockTimer = () => {
      if (clockTimer !== null) {
        clearTimeout(clockTimer);
        clockTimer = null;
      }
    };

    const syncAndSchedule = () => {
      const now = new Date();
      const next = formatDeviceDateTime(now);
      setDeviceTime((prev) =>
        prev.clock === next.clock && prev.dateLabel === next.dateLabel ? prev : next
      );
      clearClockTimer();
      if (document.visibilityState === 'visible') {
        clockTimer = window.setTimeout(syncAndSchedule, msUntilNextMinute(now));
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        clearClockTimer();
      } else {
        syncAndSchedule();
      }
    };

    syncAndSchedule();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', syncAndSchedule);

    return () => {
      clearClockTimer();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', syncAndSchedule);
    };
  }, []);

  const openMessage = useCallback(
    (index: number) => {
      const target = messages[index];
      if (!target) return;

      setActiveMsgIndex(index);
      setPageIndex(0);
      setSelectedPhotoIndex(0);
      setIsViewingPhoto(false);

      if (target.locked) {
        setScreen('pin');
        setPinInput('');
        setPinError(false);
      } else {
        setMessages((prev) =>
          prev.map((m, idx) => (idx === index ? { ...m, read: true } : m))
        );
        setScreen('message');
      }
    },
    [messages]
  );

  const verifyPin = useCallback(
    (candidatePin: string, msgIndex: number) => {
      if (pinTimerRef.current !== null) {
        clearTimeout(pinTimerRef.current);
        pinTimerRef.current = null;
      }

      if (candidatePin === config.secretPin) {
        setMessages((prev) =>
          prev.map((m, idx) => (idx === msgIndex ? { ...m, locked: false, read: true } : m))
        );
        setPinError(false);
        setPinInput('');
        setScreen('message');
        setPageIndex(0);
        setSelectedPhotoIndex(0);
        setIsViewingPhoto(false);
        playUnlockChime(soundEnabled);
        triggerMotion('vibrate', 760);
      } else {
        setPinError(true);
        setPinInput('');
        playErrorBuzz(soundEnabled);
        triggerMotion('shake', 360);
      }
    },
    [config.secretPin, soundEnabled, triggerMotion]
  );

  const handleOk = useCallback(() => {
    flashBacklight();
    playKeyBeep(soundEnabled, 'ok');

    if (screen === 'standby') {
      if (dialNumber) {
        setScreen('calling');
        playUnlockChime(soundEnabled);
        return;
      }
      setScreen('inbox');
      return;
    }

    if (screen === 'inbox') {
      openMessage(selectedIndex);
      return;
    }

    if (screen === 'message') {
      const msg = messages[activeMsgIndex];
      if (!msg) return;

      if (msg.hasMelody) {
        setActiveModal('spotify');
        return;
      }

      const photos = msg.photos ?? [];
      const hasGallery = photos.length > 0;
      const isGalleryPage = hasGallery && pageIndex === msg.pages.length;

      if (isGalleryPage) {
        if (isViewingPhoto) {
          if (selectedPhotoIndex < photos.length - 1) {
            setSelectedPhotoIndex((i) => i + 1);
          } else {
            setIsViewingPhoto(false);
          }
        } else {
          setIsViewingPhoto(true);
        }
        return;
      }

      const lastPageIndex = msg.pages.length - 1 + (hasGallery ? 1 : 0);
      if (pageIndex < lastPageIndex) {
        setPageIndex((p) => p + 1);
      } else {
        setIsViewingPhoto(false);
        setSelectedPhotoIndex(0);
        setScreen('inbox');
      }
      return;
    }

    if (screen === 'pin') {
      if (pinInput.length === 4) {
        verifyPin(pinInput, activeMsgIndex);
      } else {
        playErrorBuzz(soundEnabled);
        triggerMotion('shake', 360);
      }
    }
  }, [
    flashBacklight,
    soundEnabled,
    screen,
    dialNumber,
    openMessage,
    selectedIndex,
    messages,
    activeMsgIndex,
    pageIndex,
    isViewingPhoto,
    selectedPhotoIndex,
    pinInput,
    verifyPin,
    triggerMotion,
  ]);

  const handleClear = useCallback(() => {
    flashBacklight();
    playKeyBeep(soundEnabled, 'c');
    stopMelody();
    setMelodyPlaying(false);

    if (pinTimerRef.current !== null) {
      clearTimeout(pinTimerRef.current);
      pinTimerRef.current = null;
    }

    if (screen === 'standby') {
      if (dialNumber.length > 0) {
        setDialNumber((prev) => prev.slice(0, -1));
      }
      return;
    }

    if (screen === 'pin') {
      if (pinInput.length > 0) {
        setPinInput((prev) => prev.slice(0, -1));
        setPinError(false);
      } else {
        setScreen('inbox');
      }
      return;
    }

    if (screen === 'message') {
      if (isViewingPhoto) {
        setIsViewingPhoto(false);
        return;
      }
      setIsViewingPhoto(false);
      setSelectedPhotoIndex(0);
      setScreen('inbox');
      return;
    }

    if (screen === 'inbox' || screen === 'calling') {
      setDialNumber('');
      setScreen('standby');
    }
  }, [flashBacklight, soundEnabled, screen, dialNumber.length, pinInput.length, isViewingPhoto]);

  const handleArrow = useCallback(
    (dir: -1 | 1) => {
      flashBacklight();
      playKeyBeep(soundEnabled, 'nav');

      if (screen === 'inbox') {
        setSelectedIndex((prev) => (prev + dir + messages.length) % messages.length);
        return;
      }

      if (screen === 'message') {
        const msg = messages[activeMsgIndex];
        if (!msg) return;
        const photos = msg.photos ?? [];
        const hasGallery = photos.length > 0;
        const isGalleryPage = hasGallery && pageIndex === msg.pages.length;

        if (isGalleryPage) {
          if (isViewingPhoto) {
            setSelectedPhotoIndex((i) => Math.max(0, Math.min(photos.length - 1, i + dir)));
            return;
          }
          if (dir === -1 && selectedPhotoIndex === 0 && msg.pages.length > 0) {
            setPageIndex(msg.pages.length - 1);
            return;
          }
          setSelectedPhotoIndex((i) => Math.max(0, Math.min(photos.length - 1, i + dir)));
          return;
        }

        const lastPageIndex = msg.pages.length - 1 + (hasGallery ? 1 : 0);
        const next = pageIndex + dir;
        if (next >= 0 && next <= lastPageIndex) {
          setPageIndex(next);
        }
        return;
      }

      if (screen === 'standby' && !dialNumber) {
        setScreen('inbox');
      }
    },
    [
      flashBacklight,
      soundEnabled,
      screen,
      messages,
      activeMsgIndex,
      pageIndex,
      isViewingPhoto,
      selectedPhotoIndex,
      dialNumber,
    ]
  );

  const handleDigit = useCallback(
    (key: string) => {
      flashBacklight();
      playKeyBeep(soundEnabled, key);

      if (screen === 'pin') {
        if (/^[0-9]$/.test(key) && pinInput.length < 4) {
          const nextPin = pinInput + key;
          setPinInput(nextPin);
          setPinError(false);
          if (nextPin.length === 4) {
            if (pinTimerRef.current !== null) clearTimeout(pinTimerRef.current);
            pinTimerRef.current = window.setTimeout(() => {
              pinTimerRef.current = null;
              verifyPin(nextPin, activeMsgIndex);
            }, 220);
          }
        }
        return;
      }

      if (screen === 'standby') {
        setDialNumber((prev) => (prev.length < 11 ? prev + key : prev));
        return;
      }

      if (screen === 'inbox') {
        const num = Number.parseInt(key, 10);
        if (num >= 1 && num <= messages.length) {
          setSelectedIndex(num - 1);
          openMessage(num - 1);
        }
      }
    },
    [
      flashBacklight,
      soundEnabled,
      screen,
      pinInput,
      verifyPin,
      activeMsgIndex,
      messages.length,
      openMessage,
    ]
  );

  const handleSelectMessage = useCallback(
    (index: number) => {
      flashBacklight();
      playKeyBeep(soundEnabled, 'ok');
      setSelectedIndex(index);
      openMessage(index);
    },
    [flashBacklight, soundEnabled, openMessage]
  );

  const handleSelectPhoto = useCallback(
    (index: number) => {
      flashBacklight();
      playKeyBeep(soundEnabled, 'ok');
      setSelectedPhotoIndex(index);
      setIsViewingPhoto(true);
    },
    [flashBacklight, soundEnabled]
  );

  const handleAdvancePhoto = useCallback(() => {
    flashBacklight();
    playKeyBeep(soundEnabled, 'ok');
    const photos = messages[activeMsgIndex]?.photos ?? [];
    if (selectedPhotoIndex < photos.length - 1) {
      setSelectedPhotoIndex((i) => i + 1);
    } else {
      setIsViewingPhoto(false);
    }
  }, [flashBacklight, soundEnabled, messages, activeMsgIndex, selectedPhotoIndex]);

  const handleToggleSound = useCallback(() => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (!next) {
      stopMelody();
      setMelodyPlaying(false);
    } else {
      playKeyBeep(true, 'ok');
    }
  }, [soundEnabled]);

  const handleToggleMelody = useCallback(() => {
    if (melodyPlaying) {
      stopMelody();
      setMelodyPlaying(false);
    } else {
      const started = startMelody(soundEnabled, () => setMelodyPlaying(false));
      setMelodyPlaying(started);
      if (!started) {
        showToast('Aktifkan suara untuk memutar melodi.');
      }
    }
  }, [melodyPlaying, soundEnabled, showToast]);

  const handleOpenNote = useCallback(() => {
    setActiveModal('note');
  }, []);

  const handleOpenEditor = useCallback(() => {
    setActiveModal('editor');
  }, []);

  const handleCloseModal = useCallback(() => {
    stopMelody();
    setMelodyPlaying(false);
    setActiveModal(null);
  }, []);

  const handleSaveConfig = useCallback(
    (newConfig: GiftConfig) => {
      stopMelody();
      setMelodyPlaying(false);
      if (pinTimerRef.current !== null) {
        clearTimeout(pinTimerRef.current);
        pinTimerRef.current = null;
      }
      setConfig(newConfig);
      setMessages(buildMessages(newConfig));
      setScreen('standby');
      setSelectedIndex(0);
      setActiveMsgIndex(0);
      setPageIndex(0);
      setSelectedPhotoIndex(0);
      setIsViewingPhoto(false);
      setPinInput('');
      setPinError(false);
      setDialNumber('');
      setActiveModal(null);
      showToast('Tampilan demo berhasil diperbarui.');
    },
    [showToast]
  );

  const handleUp = useCallback(() => handleArrow(-1), [handleArrow]);
  const handleDown = useCallback(() => handleArrow(1), [handleArrow]);

  // Keep latest handlers in a ref so the global keydown listener attaches once
  const keyStateRef = useRef({
    activeModal,
    handleOk,
    handleClear,
    handleArrow,
    handleDigit,
  });

  useEffect(() => {
    keyStateRef.current = {
      activeModal,
      handleOk,
      handleClear,
      handleArrow,
      handleDigit,
    };
  }, [activeModal, handleOk, handleClear, handleArrow, handleDigit]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = keyStateRef.current;
      if (state.activeModal !== null) return;

      if (e.key === 'Enter') {
        e.preventDefault();
        state.handleOk();
      } else if (e.key === 'Backspace' || e.key === 'Escape') {
        e.preventDefault();
        state.handleClear();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.handleArrow(-1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.handleArrow(1);
      } else if (/^[0-9*#]$/.test(e.key)) {
        state.handleDigit(e.key);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Derive unread count and bottom hint directly during render
  const unreadCount = messages.reduce((acc, m) => acc + (m.read ? 0 : 1), 0);
  const activeMsg = messages[activeMsgIndex];

  let hintText = 'tekan tombol biru OK untuk membuka kotak masuk...';
  if (screen === 'standby') {
    hintText = dialNumber
      ? 'tekan OK untuk memanggil, atau C untuk menghapus'
      : 'tekan tombol biru OK untuk membuka kotak masuk...';
  } else if (screen === 'inbox') {
    hintText = 'pakai ▲ / ▼ untuk memilih pesan, lalu tekan OK';
  } else if (screen === 'message' && activeMsg) {
    const photos = activeMsg.photos ?? [];
    const hasGallery = photos.length > 0;
    const isGalleryPage = hasGallery && pageIndex === activeMsg.pages.length;
    const lastPageIndex = activeMsg.pages.length - 1 + (hasGallery ? 1 : 0);

    if (activeMsg.hasMelody) {
      hintText = 'tekan OK untuk membuka pemutar Spotify, C untuk kembali';
    } else if (isGalleryPage && isViewingPhoto) {
      hintText = 'klik foto atau tekan ▲ / ▼ untuk ganti foto, C untuk kembali ke galeri';
    } else if (isGalleryPage) {
      hintText = 'klik salah satu foto untuk melihat di layar, ▲ untuk kembali ke teks';
    } else if (pageIndex < lastPageIndex) {
      hintText = 'tekan OK atau ▼ untuk lanjut halaman berikutnya';
    } else {
      hintText = 'tekan C atau OK untuk kembali ke kotak masuk';
    }
  } else if (screen === 'pin') {
    hintText = 'ketik 4 digit PIN di keypad (cek catatan kuning di samping HP)';
  } else if (screen === 'calling') {
    hintText = 'tekan C untuk menutup panggilan';
  }

  return (
    <>
      <div id="viewport-lock">
        <main id="stage" aria-label="HP Jadul SMS Giftkuy">
          <div className="ambient-beam" aria-hidden="true" />

          <TopBar
            unreadCount={unreadCount}
            recipient={config.recipient}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            onOpenEditor={DevEditorModal ? handleOpenEditor : undefined}
          />

          <div className="phone-stage" ref={phoneStageRef}>
            <section className="phone-scene" ref={phoneSceneRef}>
              <div className="phone-shadow" aria-hidden="true" />

              <PhoneBody phoneMotion={phoneMotion}>
                <div className="faceplate">
                  <div className="brand-plate">GIFTKUY</div>

                  <LcdScreen
                    screen={screen}
                    isBacklit={isBacklit}
                    clock={deviceTime.clock}
                    dateLabel={deviceTime.dateLabel}
                    sender={config.sender}
                    secretPin={config.secretPin}
                    dialNumber={dialNumber}
                    messages={messages}
                    selectedIndex={selectedIndex}
                    activeMsgIndex={activeMsgIndex}
                    pageIndex={pageIndex}
                    pinInput={pinInput}
                    pinError={pinError}
                    melodyPlaying={melodyPlaying}
                    selectedPhotoIndex={selectedPhotoIndex}
                    isViewingPhoto={isViewingPhoto}
                    onOk={handleOk}
                    onBack={handleClear}
                    onOpenNote={handleOpenNote}
                    onSelectMessage={handleSelectMessage}
                    onSelectPhoto={handleSelectPhoto}
                    onAdvancePhoto={handleAdvancePhoto}
                  />

                  <NavCluster
                    onClear={handleClear}
                    onOk={handleOk}
                    onUp={handleUp}
                    onDown={handleDown}
                  />
                </div>

                <Keypad onKeyPress={handleDigit} />
              </PhoneBody>

              <StickyNote
                label={config.stickyNoteLabel}
                secretPin={config.secretPin}
                onClick={handleOpenNote}
              />
            </section>
          </div>

          <BottomHint hintText={hintText} />
        </main>
      </div>

      {DevBrandFooter ? (
        <Suspense fallback={null}>
          <DevBrandFooter onOpenEditor={handleOpenEditor} />
        </Suspense>
      ) : null}

      {activeModal === 'note' ? (
        <NoteModal
          modalText={config.stickyNoteModalText}
          secretPin={config.secretPin}
          onClose={handleCloseModal}
        />
      ) : null}

      {activeModal === 'spotify' ? (
        <SpotifyModal
          spotifyTrackUrl={config.spotifyTrackUrl}
          soundEnabled={soundEnabled}
          melodyPlaying={melodyPlaying}
          onToggleMelody={handleToggleMelody}
          onClose={handleCloseModal}
        />
      ) : null}

      {DevEditorModal && activeModal === 'editor' ? (
        <Suspense fallback={null}>
          <DevEditorModal
            config={config}
            onSave={handleSaveConfig}
            onClose={handleCloseModal}
          />
        </Suspense>
      ) : null}

      <Toast message={toastMessage} />
    </>
  );
}
