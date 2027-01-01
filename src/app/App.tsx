import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { registerSW } from 'virtual:pwa-register';
import {
  clampAudioLatencyMs,
  playCelebrationFanfare,
  playPatternAudio,
  setAudioLatencyConfig,
  stopCalibrationClick,
  stopCelebrationFanfare,
  stopPatternAudio,
} from '../audio/index.ts';
import type { AudioLatencyMode, FanfareKind } from '../audio/index.ts';
import { BlockRenderer, PlaygroundView } from '../blocks/index.ts';
import {
  FeedbackFlagButton,
  FeedbackSheet,
  consumeSharedImages,
  flushFeedbackOutbox,
} from '../feedback/index.ts';
import type {
  BlockResult,
  CityThemeId,
  CompiledCourse,
  FeedbackKind,
  FeedbackOutboxEntry,
  FeedbackSource,
  ProgressState,
  ReviewScope,
  Settings,
  ThemeMode,
} from '../contract/index.ts';
import {
  createFeedbackStoreAdapter,
  importProgressJson,
  listOutbox,
  loadProgress,
  loadSettings,
  requestPersistentStorage,
  saveProgress,
  saveSettings,
  shareOrDownloadProgressBackup,
} from '../db/index.ts';
import {
  DAILY_GOAL_OPTIONS,
  LESSON_COMPLETION_XP,
  MAX_HEARTS,
  ROADMAP_COURSES,
  UNLOCK_MIN_BOX,
  advanceLessonSession,
  advanceReviewSession,
  buildCourseMapModel,
  buildItemAttemptsMap,
  buildMetroDagModel,
  buildUpcomingCourseMapModel,
  createDefaultSettings,
  createInitialProgress,
  createLessonSession,
  createPracticeSession,
  createReviewSession,
  formatReviewDueLabel,
  getDailyGoalProgress,
  getDueConceptIds,
  getMissingPrereqDetails,
  getNextUpcomingReview,
  hasPracticeableConcepts,
  isLessonUnlocked,
  refillDailyHearts,
  resolveCourseDisplayMeta,
  selectHomeLesson,
  shouldNudgeExport,
  skipCurrentLessonStep,
  skipCurrentReviewItem,
  toLocalDateString,
} from '../engine/index.ts';
import type {
  LessonSession,
  MapArrivalGate,
  MapCrossCoursePrereq,
  MetroDagBlocker,
  ReviewSession,
} from '../engine/index.ts';
import {
  CURRICULUM_BUNDLE,
  ITEM_CONTENT_HASHES,
  WHATS_NEW,
  findLesson,
  getAllCourses,
  getPrimaryCourse,
} from './curriculumData.ts';
import { SandboxView } from '../sandbox/index.ts';
import { AudioLatencyCalibrator } from './AudioLatencyCalibrator.tsx';
import { CELEBRATION_DURATION_MS, CelebrationOverlay } from './CelebrationOverlay.tsx';
import { CitySplitBar, ReturnTicketPill } from './CitySplitBar.tsx';
import type { CitySplitLaneSummary } from './CitySplitBar.tsx';
import {
  CourseMapLane,
  SectorVerticalRail,
  buildSectorRailItems,
} from './CourseMapView.tsx';
import type { CourseMapScrollRequest, SectorJumpRequest } from './CourseMapView.tsx';
import { DevHubScreen } from './DevHubScreen.tsx';
import { FeedbackSettingsScreen } from './FeedbackSettingsScreen.tsx';
import { LessonMapFixture } from './LessonMapFixture.tsx';
import { MetroDagDrawer } from './MetroDagDrawer.tsx';
import { NodeInspectorSheet } from './NodeInspectorSheet.tsx';
import { formatWhatsNewTimestamp } from './whatsNew.ts';
import { ReviewScreen } from './ReviewScreen.tsx';
import { parseHashRoute, routeToHash } from './router.ts';
import type { AppRoute } from './router.ts';
import {
  applyThemeToDocument,
  getSystemPrefersLight,
  readStoredThemeMode,
  resolveTheme,
} from './theme.ts';
import type { ResolvedTheme } from './theme.ts';

function hasSharedQueryFlag(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const params = new URLSearchParams(window.location.search);
  return params.get('shared') === '1';
}

function clearSharedQueryFlag(): void {
  if (typeof window === 'undefined' || !hasSharedQueryFlag()) {
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.delete('shared');
  window.history.replaceState(null, '', url.toString());
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '#/'),
  );
  const [progress, setProgress] = useState<ProgressState>(() => createInitialProgress());
  const [settings, setSettings] = useState<Settings>(() => ({
    ...createDefaultSettings(),
    themeMode: readStoredThemeMode() ?? 'dark',
  }));
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(readStoredThemeMode() ?? 'dark', getSystemPrefersLight()),
  );
  const [outbox, setOutbox] = useState<FeedbackOutboxEntry[]>([]);
  const [persistedStorage, setPersistedStorage] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);

  const [updateAvailable, setUpdateAvailable] = useState<boolean>(false);
  const updateSwRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);

  const [lessonSession, setLessonSession] = useState<LessonSession | null>(null);
  const [reviewSession, setReviewSession] = useState<ReviewSession | null>(null);
  const [clockNow, setClockNow] = useState<Date>(() => new Date());
  const [inspectedLessonId, setInspectedLessonId] = useState<string | null>(null);
  const [statsOpen, setStatsOpen] = useState<boolean>(false);
  const [metroDagOpen, setMetroDagOpen] = useState<boolean>(false);
  const [reviewPopoverOpen, setReviewPopoverOpen] = useState<boolean>(false);
  const [activeCourseId, setActiveCourseId] = useState<string>('drum-sequencing');
  const [returnTicket, setReturnTicket] = useState<{
    fromCourseId: string;
    fromCourseShort: string;
    fromLessonId: string;
    fromLessonTitle: string;
    prereqConceptId?: string;
  } | null>(null);
  const [activeSectorByCourse, setActiveSectorByCourse] = useState<Record<string, string>>({});
  const [showRecenterByCourse, setShowRecenterByCourse] = useState<Record<string, boolean>>({});
  const [mapScrollRequest, setMapScrollRequest] = useState<CourseMapScrollRequest | null>(null);
  const [sectorJumpRequest, setSectorJumpRequest] = useState<SectorJumpRequest | null>(null);
  const mapScrollSeqRef = useRef(0);
  const sectorJumpSeqRef = useRef(0);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const suppressTrackScrollRef = useRef(false);
  const suppressTrackTimerRef = useRef<number | null>(null);

  const routeRef = useRef<AppRoute>(route);
  routeRef.current = route;
  const progressRef = useRef<ProgressState>(progress);
  progressRef.current = progress;
  const settingsRef = useRef<Settings>(settings);
  settingsRef.current = settings;
  const hydratedRef = useRef<boolean>(hydrated);
  hydratedRef.current = hydrated;
  const reviewSessionKeyRef = useRef<string | null>(null);

  const [feedbackOpen, setFeedbackOpen] = useState<boolean>(false);
  const [feedbackSource, setFeedbackSource] = useState<FeedbackSource>('flag_button');
  const [feedbackKind, setFeedbackKind] = useState<FeedbackKind>('bug');
  const [sharedFiles, setSharedFiles] = useState<File[]>([]);

  const [draftPat, setDraftPat] = useState<string>('');
  const [draftOwner, setDraftOwner] = useState<string>('FiniteZombie');
  const [draftRepo, setDraftRepo] = useState<string>('learn-hub');
  const [draftCropDefault, setDraftCropDefault] = useState<boolean>(false);
  const [feedbackUploadStatus, setFeedbackUploadStatus] = useState<string>('');
  const [feedbackUploadError, setFeedbackUploadError] = useState<string>('');
  const [audioSyncStatus, setAudioSyncStatus] = useState<string>('');
  const [audioSyncError, setAudioSyncError] = useState<string>('');
  const [appearanceStatus, setAppearanceStatus] = useState<string>('');
  const [appearanceError, setAppearanceError] = useState<string>('');
  const [dailyGoalStatus, setDailyGoalStatus] = useState<string>('');
  const [dailyGoalError, setDailyGoalError] = useState<string>('');
  const [backupStatus, setBackupStatus] = useState<string>('');
  const [backupError, setBackupError] = useState<string>('');
  const importFileInputRef = useRef<HTMLInputElement | null>(null);

  const [celebration, setCelebration] = useState<{ id: number; kind: FanfareKind } | null>(null);
  const celebrationIdRef = useRef(0);
  const celebrationTimerRef = useRef<number | null>(null);

  const clearCelebration = useCallback(() => {
    if (celebrationTimerRef.current !== null) {
      window.clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = null;
    }
    stopCelebrationFanfare();
    setCelebration(null);
  }, []);

  const triggerCelebration = useCallback((kind: FanfareKind) => {
    if (celebrationTimerRef.current !== null) {
      window.clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = null;
    }
    celebrationIdRef.current += 1;
    setCelebration({ id: celebrationIdRef.current, kind });
    void playCelebrationFanfare(kind);
    celebrationTimerRef.current = window.setTimeout(() => {
      celebrationTimerRef.current = null;
      setCelebration(null);
    }, CELEBRATION_DURATION_MS[kind]);
  }, []);

  const handleStepPassed = useCallback(() => {
    triggerCelebration('step');
  }, [triggerCelebration]);

  useEffect(() => {
    return () => {
      if (celebrationTimerRef.current !== null) {
        window.clearTimeout(celebrationTimerRef.current);
        celebrationTimerRef.current = null;
      }
      stopCelebrationFanfare();
    };
  }, []);

  const store = useMemo(
    () =>
      createFeedbackStoreAdapter({
        ledger: CURRICULUM_BUNDLE.ledger,
        itemHashes: ITEM_CONTENT_HASHES,
        onProgressUpdated: (updated) => {
          stopPatternAudio();
          clearCelebration();
          setProgress(updated);
          if (routeRef.current.name === 'review' || routeRef.current.name === 'practice') {
            setReviewSession((prev) => (prev && !prev.completed ? skipCurrentReviewItem(prev) : prev));
          } else if (routeRef.current.name === 'lesson') {
            setLessonSession((prev) => (prev && !prev.completed ? skipCurrentLessonStep(prev) : prev));
          }
        },
      }),
    [clearCelebration],
  );

  const navigate = useCallback(
    (next: AppRoute) => {
      stopPatternAudio();
      if (next.name !== 'settings') {
        stopCalibrationClick();
      }
      clearCelebration();
      const targetHash = routeToHash(next);
      if (typeof window !== 'undefined' && window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      } else {
        setRoute(next);
      }
    },
    [clearCelebration],
  );

  const refreshOutbox = useCallback(async () => {
    const entries = await listOutbox();
    setOutbox(entries);
  }, []);

  const triggerOutboxFlush = useCallback(async () => {
    try {
      const entries = await flushFeedbackOutbox(store);
      setOutbox(entries);
    } catch {
      // Keep local queue intact when offline or unconfigured.
    }
  }, [store]);

  const checkSharedImages = useCallback(async () => {
    try {
      const files = await consumeSharedImages();
      if (files.length > 0) {
        setSharedFiles(files);
        setFeedbackSource('share_target');
        setFeedbackKind('bug');
        setFeedbackOpen(true);
        clearSharedQueryFlag();
      }
    } catch {
      // Ignore share cache read errors when unsupported.
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }
    try {
      updateSwRef.current = registerSW({
        immediate: true,
        onNeedRefresh() {
          setUpdateAvailable(true);
        },
      });
    } catch {
      // Ignore SW registration failures in non-secure or headless contexts.
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const persisted = await requestPersistentStorage();
        const [loadedProgress, loadedSettings, loadedOutbox] = await Promise.all([
          loadProgress(CURRICULUM_BUNDLE.ledger, ITEM_CONTENT_HASHES),
          loadSettings(),
          listOutbox(),
        ]);
        if (!active) {
          return;
        }
        setPersistedStorage(persisted);
        setProgress(loadedProgress);
        settingsRef.current = loadedSettings;
        setSettings(loadedSettings);
        const validCourseIds = new Set(ROADMAP_COURSES.map((c) => c.id));
        if (validCourseIds.has(loadedSettings.activeCourseId)) {
          setActiveCourseId(loadedSettings.activeCourseId);
        }
        setDraftPat(loadedSettings.githubPat ?? '');
        setDraftOwner(loadedSettings.githubOwner);
        setDraftRepo(loadedSettings.githubRepo);
        setDraftCropDefault(loadedSettings.cropStatusBarDefault);
        setOutbox(loadedOutbox);
      } catch {
        // Fallback to in-memory defaults if IndexedDB is unavailable.
      } finally {
        if (active) {
          setHydrated(true);
        }
      }
      await triggerOutboxFlush();
      if (hasSharedQueryFlag() || parseHashRoute(window.location.hash).name === 'feedback-share') {
        await checkSharedImages();
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [checkSharedImages, triggerOutboxFlush]);

  useEffect(() => {
    setAudioLatencyConfig({
      mode: settings.audioLatencyMode,
      manualLatencyMs: settings.manualAudioLatencyMs,
    });
  }, [settings.audioLatencyMode, settings.manualAudioLatencyMs]);

  useEffect(() => {
    setResolvedTheme(applyThemeToDocument(settings.themeMode));
    if (
      settings.themeMode !== 'system' ||
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const handleChange = () => {
      setResolvedTheme(applyThemeToDocument('system'));
    };
    mq.addEventListener('change', handleChange);
    return () => {
      mq.removeEventListener('change', handleChange);
    };
  }, [settings.themeMode]);

  useEffect(() => {
    const onHashChange = () => {
      stopPatternAudio();
      const next = parseHashRoute(window.location.hash);
      if (next.name !== 'settings') {
        stopCalibrationClick();
      }
      clearCelebration();
      setRoute(next);
      if (next.name === 'feedback-share') {
        void checkSharedImages();
      }
    };
    const onOnline = () => {
      void triggerOutboxFlush();
    };
    const onOutboxUpdated = () => {
      void refreshOutbox();
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('online', onOnline);
    window.addEventListener('learn-hub:outbox-updated', onOutboxUpdated);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('learn-hub:outbox-updated', onOutboxUpdated);
    };
  }, [checkSharedImages, clearCelebration, refreshOutbox, triggerOutboxFlush]);

  useEffect(() => {
    if (route.name !== 'lesson') {
      setLessonSession(null);
      return;
    }
    const found = findLesson(route.lessonId);
    if (!found) {
      setLessonSession(null);
      return;
    }
    setLessonSession((prev) => {
      if (prev && prev.lesson.id === route.lessonId) {
        return prev;
      }
      return createLessonSession(found.lesson, progress);
    });
  }, [route, progress]);

  useEffect(() => {
    const syncClock = () => {
      const now = new Date();
      setClockNow(now);
      if (!hydratedRef.current) {
        return;
      }
      const refilled = refillDailyHearts(progressRef.current, toLocalDateString(now));
      if (refilled.changed) {
        setProgress(refilled.progress);
        void saveProgress(refilled.progress).catch(() => {
          // Keep refilled hearts in memory if storage write fails.
        });
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
      }
    };
    window.addEventListener('focus', syncClock);
    document.addEventListener('visibilitychange', onVisibilityChange);
    const intervalId = window.setInterval(syncClock, 60_000);
    return () => {
      window.removeEventListener('focus', syncClock);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    setInspectedLessonId(null);
    setStatsOpen(false);
    setMetroDagOpen(false);
    setReviewPopoverOpen(false);
    if (route.name !== 'settings') {
      stopCalibrationClick();
    }
  }, [route.name]);

  useEffect(() => {
    if ((!statsOpen && !reviewPopoverOpen) || inspectedLessonId || metroDagOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setStatsOpen(false);
        setReviewPopoverOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [inspectedLessonId, metroDagOpen, reviewPopoverOpen, statsOpen]);

  useEffect(() => {
    if (route.name !== 'review' && route.name !== 'practice') {
      reviewSessionKeyRef.current = null;
      setReviewSession(null);
      return;
    }
    if (!hydrated) {
      return;
    }
    const courses = getAllCourses();
    if (courses.length === 0) {
      reviewSessionKeyRef.current = null;
      setReviewSession(null);
      return;
    }
    const routeKey =
      route.name === 'practice'
        ? `practice:${route.courseId ?? ''}:${(route.conceptIds ?? []).join(',')}`
        : `review:${route.courseId ?? ''}:${(route.conceptIds ?? []).join(',')}`;
    if (reviewSessionKeyRef.current === routeKey) {
      return;
    }
    reviewSessionKeyRef.current = routeKey;
    const nowIso = new Date().toISOString();
    setReviewSession(
      route.name === 'practice'
        ? createPracticeSession(courses, progress, {
            ...(route.courseId ? { courseId: route.courseId } : {}),
            ...(route.conceptIds ? { conceptIds: route.conceptIds } : {}),
            nowIso,
          })
        : createReviewSession(courses, progress, {
            ...(route.courseId ? { courseId: route.courseId } : {}),
            ...(route.conceptIds ? { conceptIds: route.conceptIds } : {}),
            nowIso,
          }),
    );
  }, [hydrated, route, progress]);

  useEffect(() => {
    if (!hydrated || route.name !== 'whats-new') {
      return;
    }
    if (settings.lastSeenWhatsNewVersion === WHATS_NEW.appVersion) {
      return;
    }
    const nextSettings: Settings = {
      ...settings,
      lastSeenWhatsNewVersion: WHATS_NEW.appVersion,
    };
    setSettings(nextSettings);
    void saveSettings(nextSettings).catch(() => {
      // Ignore transient write failures.
    });
  }, [hydrated, route, settings]);

  const handleLessonStepComplete = useCallback(
    (result: BlockResult) => {
      stopPatternAudio();
      if (!lessonSession) {
        return;
      }
      const wasCompleted = lessonSession.completed;
      const { session: nextSession, progress: nextProgress } = advanceLessonSession(
        lessonSession,
        progress,
        result,
      );
      setLessonSession(nextSession);
      setProgress(nextProgress);
      if (!wasCompleted && nextSession.completed) {
        triggerCelebration('lesson');
      }
      void saveProgress(nextProgress).catch(() => {
        // Keep in-memory progress visible if storage write fails.
      });
    },
    [lessonSession, progress, triggerCelebration],
  );

  const handleReviewStepComplete = useCallback(
    (result: BlockResult) => {
      stopPatternAudio();
      if (!reviewSession) {
        return;
      }
      const wasCompleted = reviewSession.completed;
      const { session: nextSession, progress: nextProgress } = advanceReviewSession(
        reviewSession,
        progress,
        result,
      );
      setReviewSession(nextSession);
      setProgress(nextProgress);
      if (!wasCompleted && nextSession.completed && nextSession.passedCount > 0) {
        triggerCelebration('lesson');
      }
      void saveProgress(nextProgress).catch(() => {
        // Keep in-memory progress visible if storage write fails.
      });
    },
    [reviewSession, progress, triggerCelebration],
  );

  const handleSaveSettings = useCallback(async () => {
    setFeedbackUploadError('');
    setFeedbackUploadStatus('');
    const owner = draftOwner.trim();
    const repo = draftRepo.trim();
    if (!owner || !repo) {
      setFeedbackUploadError('owner and repo are required');
      return;
    }
    const trimmedPat = draftPat.trim();
    const nextSettings: Settings = {
      ...settings,
      version: 1,
      githubOwner: owner,
      githubRepo: repo,
      cropStatusBarDefault: draftCropDefault,
      ...(trimmedPat ? { githubPat: trimmedPat } : { githubPat: undefined }),
    };
    try {
      await saveSettings(nextSettings);
      setSettings(nextSettings);
      setFeedbackUploadStatus('saved');
      void triggerOutboxFlush();
    } catch (err) {
      setFeedbackUploadError(
        err instanceof Error ? err.message.toLowerCase() : 'failed to save settings',
      );
    }
  }, [draftCropDefault, draftOwner, draftPat, draftRepo, settings, triggerOutboxFlush]);

  const handleExportProgress = useCallback(async () => {
    setBackupError('');
    setBackupStatus('');
    try {
      const result = await shareOrDownloadProgressBackup({
        ledger: CURRICULUM_BUNDLE.ledger,
        itemHashes: ITEM_CONTENT_HASHES,
      });
      if (result.status === 'cancelled') {
        return;
      }
      setSettings(result.settings);
      setBackupStatus('progress exported');
    } catch {
      setBackupError('export failed');
    }
  }, []);

  const handleDismissBackupNudge = useCallback(async () => {
    const nextSettings: Settings = {
      ...settings,
      backupNudgeDismissedAt: new Date().toISOString(),
    };
    setSettings(nextSettings);
    try {
      await saveSettings(nextSettings);
    } catch {
      // Keep dismissal active for the current session even if storage write fails.
    }
  }, [settings]);

  const handleChangeDailyGoalXp = useCallback(
    async (dailyGoalXp: number) => {
      setDailyGoalError('');
      setDailyGoalStatus('');
      const nextSettings: Settings = {
        ...settings,
        dailyGoalXp,
      };
      setSettings(nextSettings);
      try {
        await saveSettings(nextSettings);
        setDailyGoalStatus(`daily goal set to ${dailyGoalXp} xp`);
      } catch {
        setDailyGoalError('failed to save daily goal');
      }
    },
    [settings],
  );

  const persistActiveCourse = useCallback(
    (nextCourseId: string) => {
      setActiveCourseId(nextCourseId);
      setSettings((prev) => {
        if (prev.activeCourseId === nextCourseId) return prev;
        const next: Settings = { ...prev, activeCourseId: nextCourseId };
        void saveSettings(next).catch(() => {
          // Keep active lane in memory if storage write fails.
        });
        return next;
      });
    },
    [],
  );

  const handleChangeReviewScope = useCallback((reviewScope: ReviewScope) => {
    setSettings((prev) => {
      if (prev.reviewScope === reviewScope) return prev;
      const next: Settings = { ...prev, reviewScope };
      void saveSettings(next).catch(() => {
        // Keep review scope in memory if storage write fails.
      });
      return next;
    });
  }, []);

  const handleChangeThemeMode = useCallback(
    async (themeMode: ThemeMode) => {
      setAppearanceError('');
      setAppearanceStatus('');
      setResolvedTheme(applyThemeToDocument(themeMode));
      const nextSettings: Settings = {
        ...settingsRef.current,
        themeMode,
      };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      try {
        await saveSettings(nextSettings);
        setAppearanceStatus(`theme set to ${themeMode}`);
      } catch {
        setAppearanceError('failed to save theme');
      }
    },
    [],
  );

  const handleChangeAudioLatency = useCallback(
    async (next: { audioLatencyMode: AudioLatencyMode; manualAudioLatencyMs: number }) => {
      setAudioSyncError('');
      const clampedMs = clampAudioLatencyMs(next.manualAudioLatencyMs);
      setAudioLatencyConfig({
        mode: next.audioLatencyMode,
        manualLatencyMs: clampedMs,
      });
      const nextSettings: Settings = {
        ...settingsRef.current,
        audioLatencyMode: next.audioLatencyMode,
        manualAudioLatencyMs: clampedMs,
      };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      try {
        await saveSettings(nextSettings);
        setAudioSyncStatus(
          next.audioLatencyMode === 'manual'
            ? `manual sync saved (${clampedMs} ms)`
            : 'auto sync enabled',
        );
      } catch {
        setAudioSyncError('failed to save audio sync');
      }
    },
    [],
  );

  const handleImportProgress = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      setBackupError('');
      setBackupStatus('');
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) {
        return;
      }
      try {
        const text = await file.text();
        const imported = await importProgressJson(
          text,
          CURRICULUM_BUNDLE.ledger,
          ITEM_CONTENT_HASHES,
        );
        setProgress(imported);
        setBackupStatus('progress imported');
      } catch {
        setBackupError('invalid progress file');
      }
    },
    [],
  );

  const pendingFeedbackCount = useMemo(
    () => outbox.filter((entry) => entry.status === 'queued' || entry.status === 'failed').length,
    [outbox],
  );

  const allCourses = getAllCourses();
  const primaryCourse = getPrimaryCourse();
  const nowIso = clockNow.toISOString();

  const laneEntries = useMemo(() => {
    const liveById = new Map(allCourses.map((c) => [c.id, c]));
    return ROADMAP_COURSES.map((meta, idx) => {
      const live = liveById.get(meta.id);
      if (live) {
        const display = resolveCourseDisplayMeta(live, idx);
        const model = buildCourseMapModel(live, progress, {
          now: clockNow,
          allCourses,
          cityTheme: display.cityTheme,
        });
        let completedCount = 0;
        let dueCount = 0;
        let crossBlockedCount = 0;
        for (const node of model.nodes) {
          if (node.completed) completedCount += 1;
          if (node.isDueNow && node.unlocked) dueCount += 1;
          if (node.crossCoursePrereqs.some((p) => !p.met)) crossBlockedCount += 1;
        }
        return {
          courseId: live.id,
          shortTitle: display.shortTitle,
          title: live.title.toLowerCase(),
          motif: display.motif,
          cityTheme: display.cityTheme as CityThemeId,
          liveCourse: live,
          model,
          completedCount,
          totalCount: model.nodes.length,
          dueCount,
          crossBlockedCount,
          isUpcoming: false,
        };
      }
      return {
        courseId: meta.id,
        shortTitle: meta.shortTitle,
        title: meta.title.toLowerCase(),
        motif: meta.motif,
        cityTheme: meta.cityTheme,
        liveCourse: undefined as CompiledCourse | undefined,
        model: buildUpcomingCourseMapModel(meta),
        completedCount: 0,
        totalCount: 0,
        dueCount: 0,
        crossBlockedCount: 0,
        isUpcoming: true,
      };
    });
  }, [allCourses, clockNow, progress]);

  const activeLaneIndex = Math.max(
    0,
    laneEntries.findIndex((lane) => lane.courseId === activeCourseId),
  );
  const activeLane = laneEntries[activeLaneIndex] ?? laneEntries[0]!;
  const activeCourse = activeLane?.liveCourse;
  const courseMapModel = activeLane?.model;
  const metroDagModel = useMemo(
    () => buildMetroDagModel(allCourses, progress, { now: clockNow }),
    [allCourses, clockNow, progress],
  );
  const splitBarLanes: CitySplitLaneSummary[] = useMemo(
    () =>
      laneEntries.map((lane) => ({
        courseId: lane.courseId,
        shortTitle: lane.shortTitle,
        title: lane.title,
        motif: lane.motif,
        cityTheme: lane.cityTheme,
        completedCount: lane.completedCount,
        totalCount: lane.totalCount,
        dueCount: lane.dueCount,
        crossBlockedCount: lane.crossBlockedCount,
        isUpcoming: lane.isUpcoming,
      })),
    [laneEntries],
  );

  const activeSectorItems = useMemo(
    () => (courseMapModel ? buildSectorRailItems(courseMapModel) : []),
    [courseMapModel],
  );

  const scrollTrackToCourse = useCallback(
    (targetCourseId: string, smooth: boolean) => {
      const track = trackRef.current;
      const idx = laneEntries.findIndex((lane) => lane.courseId === targetCourseId);
      if (idx < 0 || !track || track.clientWidth === 0) return;
      const reduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      suppressTrackScrollRef.current = true;
      if (suppressTrackTimerRef.current !== null) {
        window.clearTimeout(suppressTrackTimerRef.current);
      }
      track.scrollTo({
        left: idx * track.clientWidth,
        behavior: smooth && !reduced ? 'smooth' : 'auto',
      });
      suppressTrackTimerRef.current = window.setTimeout(() => {
        suppressTrackScrollRef.current = false;
        suppressTrackTimerRef.current = null;
      }, smooth && !reduced ? 700 : 120);
    },
    [laneEntries],
  );

  useEffect(() => {
    if (!hydrated || (route.name !== 'home' && route.name !== 'feedback-share')) return;
    scrollTrackToCourse(activeCourseId, false);
  }, [activeCourseId, hydrated, route.name, scrollTrackToCourse]);

  useEffect(() => {
    return () => {
      if (suppressTrackTimerRef.current !== null) {
        window.clearTimeout(suppressTrackTimerRef.current);
      }
    };
  }, []);

  const switchToCourse = useCallback(
    (targetCourseId: string, smooth: boolean) => {
      persistActiveCourse(targetCourseId);
      setInspectedLessonId(null);
      setMetroDagOpen(false);
      setReviewPopoverOpen(false);
      setStatsOpen(false);
      if (returnTicket?.fromCourseId === targetCourseId) {
        setReturnTicket(null);
      }
      scrollTrackToCourse(targetCourseId, smooth);
    },
    [persistActiveCourse, returnTicket, scrollTrackToCourse],
  );

  const handleCrossCourseJump = useCallback(
    (
      targetCourseId: string,
      targetLessonId: string,
      originCourseId: string,
      originLessonId: string,
      prereqConceptId?: string,
    ) => {
      const originLane = laneEntries.find((lane) => lane.courseId === originCourseId);
      const originNode = originLane?.model.nodes.find((n) => n.lessonId === originLessonId);
      if (originLane && originNode && originCourseId !== targetCourseId) {
        setReturnTicket({
          fromCourseId: originCourseId,
          fromCourseShort: originLane.shortTitle,
          fromLessonId: originLessonId,
          fromLessonTitle: originNode.title,
          ...(prereqConceptId ? { prereqConceptId } : {}),
        });
      }
      persistActiveCourse(targetCourseId);
      setMetroDagOpen(false);
      setReviewPopoverOpen(false);
      setStatsOpen(false);
      scrollTrackToCourse(targetCourseId, true);
      setInspectedLessonId(targetLessonId);
      mapScrollSeqRef.current += 1;
      setMapScrollRequest({
        lessonId: targetLessonId,
        courseId: targetCourseId,
        seq: mapScrollSeqRef.current,
      });
    },
    [laneEntries, persistActiveCourse, scrollTrackToCourse],
  );

  const handleLaneScrollStateChange = useCallback(
    (courseId: string, activeSecId: string, wantRecenter: boolean) => {
      setActiveSectorByCourse((prev) =>
        prev[courseId] === activeSecId ? prev : { ...prev, [courseId]: activeSecId },
      );
      setShowRecenterByCourse((prev) =>
        Boolean(prev[courseId]) === wantRecenter ? prev : { ...prev, [courseId]: wantRecenter },
      );
    },
    [],
  );

  const homeSelection = useMemo(
    () => (activeCourse ? selectHomeLesson(activeCourse, progress) : undefined),
    [activeCourse, progress],
  );
  const primaryLesson = homeSelection?.lesson;
  const globalDueIds = useMemo(
    () => getDueConceptIds(progress, allCourses, nowIso),
    [allCourses, nowIso, progress],
  );
  const activeCourseDueIds = useMemo(
    () => (activeCourse ? getDueConceptIds(progress, activeCourse, nowIso) : []),
    [activeCourse, nowIso, progress],
  );
  const coursesWithDueCount = useMemo(
    () => laneEntries.filter((lane) => lane.dueCount > 0).length,
    [laneEntries],
  );
  const dueReviewCount =
    settings.reviewScope === 'all' ? globalDueIds.length : activeCourseDueIds.length;
  const dailyGoal = getDailyGoalProgress(progress, settings, toLocalDateString(clockNow));
  const hasUnreadWhatsNew = settings.lastSeenWhatsNewVersion !== WHATS_NEW.appVersion;
  const exportNudge = shouldNudgeExport(settings, clockNow, progress);
  const missingPrereqs = useMemo(
    () =>
      activeCourse && primaryLesson && homeSelection && !homeSelection.unlocked
        ? getMissingPrereqDetails(activeCourse, progress, primaryLesson, clockNow, allCourses)
        : [],
    [activeCourse, allCourses, clockNow, homeSelection, primaryLesson, progress],
  );
  const blockingDuePrereqs = missingPrereqs.filter((entry) => entry.isDueNow);
  const blockingWaitingPrereqs = missingPrereqs.filter(
    (entry) => !entry.isDueNow && entry.dueAt !== undefined,
  );
  const nextUpcoming = useMemo(
    () =>
      getNextUpcomingReview(
        progress,
        settings.reviewScope === 'all' ? allCourses : activeCourse ?? allCourses,
        nowIso,
      ),
    [activeCourse, allCourses, nowIso, progress, settings.reviewScope],
  );
  const canPractice = useMemo(
    () =>
      settings.reviewScope === 'all'
        ? hasPracticeableConcepts(progress, allCourses)
        : Boolean(activeCourse && hasPracticeableConcepts(progress, allCourses, activeCourse.id)),
    [activeCourse, allCourses, progress, settings.reviewScope],
  );
  const practiceTargetIds =
    blockingWaitingPrereqs.length > 0
      ? blockingWaitingPrereqs.map((entry) => entry.conceptId)
      : undefined;
  const lessonBlocked = Boolean(
    homeSelection && (!homeSelection.unlocked || homeSelection.blockedByZeroHearts),
  );
  const inspectedNode = useMemo(() => {
    if (!inspectedLessonId) return null;
    for (const lane of laneEntries) {
      const found = lane.model.nodes.find((node) => node.lessonId === inspectedLessonId);
      if (found) return { node: found, allNodes: lane.model.nodes, courseId: lane.courseId };
    }
    return null;
  }, [inspectedLessonId, laneEntries]);

  const activeLessonInfo = route.name === 'lesson' ? findLesson(route.lessonId) : undefined;
  const activeStep =
    lessonSession && !lessonSession.completed
      ? lessonSession.steps[lessonSession.stepIndex]
      : undefined;
  const activeReviewItem =
    reviewSession && !reviewSession.completed
      ? reviewSession.items[reviewSession.index]
      : undefined;

  const diagnosticsContext = useMemo(() => {
    const hash = typeof window !== 'undefined' ? window.location.hash || '#/' : '#/';
    const courseId =
      activeLessonInfo?.course.id ??
      (route.name === 'review' || route.name === 'practice' ? primaryCourse?.id : undefined);
    const stepId = activeStep?.id ?? activeReviewItem?.originalItemId;
    const itemContentHash = activeStep?.contentHash ?? activeReviewItem?.item.contentHash;
    return {
      appVersion: WHATS_NEW.appVersion,
      route: hash,
      ...(courseId ? { courseId } : {}),
      ...(activeLessonInfo ? { lessonId: activeLessonInfo.lesson.id } : {}),
      ...(stepId ? { stepId } : {}),
      ...(itemContentHash ? { itemContentHash } : {}),
      itemAttempts: buildItemAttemptsMap(progress),
    };
  }, [activeLessonInfo, activeReviewItem, activeStep, primaryCourse, progress, route.name]);

  const openFlagFeedback = useCallback(() => {
    setSharedFiles([]);
    setFeedbackSource('flag_button');
    setFeedbackKind('bug');
    setFeedbackOpen(true);
  }, []);

  const openSettingsFeedback = useCallback(() => {
    setSharedFiles([]);
    setFeedbackSource('settings');
    setFeedbackKind('feature');
    setFeedbackOpen(true);
  }, []);

  const showBottomNav =
    route.name === 'home' ||
    route.name === 'sandbox' ||
    route.name === 'whats-new' ||
    route.name === 'settings';

  const activeNavTab =
    route.name === 'sandbox'
      ? 'sandbox'
      : route.name === 'whats-new'
        ? 'whats-new'
        : route.name === 'settings'
          ? 'settings'
          : 'home';

  return (
    <div
      className={`app-shell${showBottomNav ? ' app-shell-with-nav' : ''}${route.name === 'dev-map' ? ' app-shell-map-fixture' : ''}`}
    >
      {updateAvailable && (
        <div className="update-banner" data-testid="pwa-update-banner" role="alert">
          <p className="update-banner-text">! update available — reload when you finish this step</p>
          <div className="update-banner-actions">
            <button
              type="button"
              className="btn btn-warn"
              onClick={() => {
                if (updateSwRef.current) {
                  void updateSwRef.current(true);
                } else {
                  window.location.reload();
                }
              }}
            >
              reload
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setUpdateAvailable(false)}
            >
              later
            </button>
          </div>
        </div>
      )}

      {route.name === 'home' || route.name === 'feedback-share' ? (
        <main className="screen screen-with-nav home-map-screen" data-testid="home-screen">
          <h1 className="sr-only">ready to drum</h1>
          {courseMapModel && (() => {
            const dailyGoalRatio = Math.min(
              1,
              Math.max(0, dailyGoal.earnedXp / Math.max(1, dailyGoal.goalXp)),
            );
            const ringCircumference = 2 * Math.PI * 10.5;
            const ringDash = ringCircumference * dailyGoalRatio;
            const reviewStatusText =
              dueReviewCount > 0
                ? '● ready'
                : blockingWaitingPrereqs[0]?.dueAt
                  ? `◷ ${formatReviewDueLabel(blockingWaitingPrereqs[0].dueAt, clockNow)}`
                  : nextUpcoming
                    ? `◷ ${formatReviewDueLabel(nextUpcoming.dueAt, clockNow)}`
                    : 'all caught up';

            const topOverlay = (
              <div className="map-overlay-top">
                <div className="map-top-corners">
                  <button
                    type="button"
                    className="map-corner-stats-pill map-glass-strong"
                    data-testid="map-stats-pill"
                    aria-expanded={statsOpen}
                    aria-label="practice stats and daily xp"
                    onClick={() => {
                      setStatsOpen((open) => !open);
                      setReviewPopoverOpen(false);
                    }}
                  >
                    <span className="map-ring-wrap" aria-hidden="true">
                      <svg width="28" height="28" viewBox="0 0 28 28">
                        <circle
                          cx="14"
                          cy="14"
                          r="10.5"
                          fill="none"
                          stroke="var(--border-strong)"
                          strokeWidth="3.2"
                          opacity="0.55"
                        />
                        <circle
                          className="map-ring-arc"
                          cx="14"
                          cy="14"
                          r="10.5"
                          fill="none"
                          stroke="var(--good)"
                          strokeWidth="3.4"
                          strokeDasharray={`${ringDash.toFixed(1)} ${ringCircumference.toFixed(1)}`}
                          strokeLinecap="round"
                          transform="rotate(-90 14 14)"
                        />
                      </svg>
                    </span>
                    <span className={progress.hearts > 0 ? 'map-stat-good' : 'map-stat-bad'}>
                      {progress.hearts > 0 ? `♥ ${progress.hearts}` : '× 0'}
                    </span>
                    <span className="map-stat-sep" aria-hidden="true">
                      ·
                    </span>
                    <span className="map-stat-good">{`${progress.xp} xp`}</span>
                    <span className="map-stat-sep" aria-hidden="true">
                      ·
                    </span>
                    <span>{`${progress.streakDays}d`}</span>
                    <span className="sr-only" data-testid="home-daily-goal">
                      {dailyGoal.reached
                        ? `✓ ${dailyGoal.earnedXp}/${dailyGoal.goalXp} xp`
                        : `xp (${dailyGoal.earnedXp}/${dailyGoal.goalXp})`}
                    </span>
                  </button>

                  <section
                    className="map-corner-reviews"
                    data-testid="home-reviews-card"
                    aria-label="reviews"
                  >
                    <span className="sr-only">{`reviews due (${dueReviewCount}) ${reviewStatusText}`}</span>
                    {dueReviewCount > 0 ? (
                      <button
                        type="button"
                        className="map-right-pill map-right-pill-due"
                        data-testid={
                          coursesWithDueCount >= 2 ? 'review-scope-toggle-pill' : 'start-review-cta'
                        }
                        aria-expanded={coursesWithDueCount >= 2 ? reviewPopoverOpen : undefined}
                        onClick={() => {
                          if (coursesWithDueCount >= 2) {
                            setReviewPopoverOpen((open) => !open);
                            setStatsOpen(false);
                            return;
                          }
                          navigate({
                            name: 'review',
                            ...(settings.reviewScope === 'course' && activeCourse
                              ? { courseId: activeCourse.id }
                              : {}),
                          });
                        }}
                      >
                        {`● ${dueReviewCount} due · ${settings.reviewScope === 'all' ? 'all' : activeLane.shortTitle}`}
                      </button>
                    ) : globalDueIds.length > 0 ? (
                      <button
                        type="button"
                        className="map-right-pill map-right-pill-due"
                        data-testid="review-scope-toggle-pill"
                        aria-expanded={reviewPopoverOpen}
                        onClick={() => {
                          setReviewPopoverOpen((open) => !open);
                          setStatsOpen(false);
                        }}
                      >
                        {`● ${globalDueIds.length} due · other`}
                      </button>
                    ) : canPractice ? (
                      <button
                        type="button"
                        className={`map-right-pill map-glass-strong ${
                          progress.hearts === 0
                            ? 'map-right-pill-bad'
                            : blockingWaitingPrereqs.length > 0
                              ? 'map-right-pill-warn'
                              : 'map-right-pill-good'
                        }`}
                        data-testid="start-practice-cta"
                        onClick={() =>
                          navigate({
                            name: 'practice',
                            ...(settings.reviewScope === 'course' && activeCourse
                              ? { courseId: activeCourse.id }
                              : {}),
                            ...(practiceTargetIds ? { conceptIds: practiceTargetIds } : {}),
                          })
                        }
                      >
                        {progress.hearts === 0
                          ? '◇ earn ♥'
                          : blockingWaitingPrereqs.length > 0
                            ? '◇ weak'
                            : '◇ drill'}
                      </button>
                    ) : (
                      <div className="map-right-status map-glass" aria-hidden="true">
                        ✓ 0 due
                      </div>
                    )}
                  </section>
                </div>

                {reviewPopoverOpen && (
                  <section
                    className="map-stats-popover map-glass-strong"
                    data-testid="review-scope-popover"
                    aria-label="review scope"
                  >
                    <div className="map-stats-popover-head">
                      <strong>due reviews</strong>
                      <button
                        type="button"
                        className="icon-close-btn"
                        aria-label="close review scope"
                        onClick={() => setReviewPopoverOpen(false)}
                      >
                        ×
                      </button>
                    </div>
                    <div className="review-scope-tabs" role="group" aria-label="review queue scope">
                      <button
                        type="button"
                        className={`review-scope-btn${settings.reviewScope === 'all' ? ' active' : ''}`}
                        data-testid="review-scope-all"
                        aria-pressed={settings.reviewScope === 'all'}
                        onClick={() => handleChangeReviewScope('all')}
                      >
                        {`all cities (${globalDueIds.length})`}
                      </button>
                      <button
                        type="button"
                        className={`review-scope-btn${settings.reviewScope === 'course' ? ' active' : ''}`}
                        data-testid="review-scope-course"
                        aria-pressed={settings.reviewScope === 'course'}
                        onClick={() => handleChangeReviewScope('course')}
                      >
                        {`${activeLane.shortTitle} (${activeCourseDueIds.length})`}
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-block"
                      data-testid="start-review-cta"
                      disabled={dueReviewCount === 0}
                      onClick={() => {
                        setReviewPopoverOpen(false);
                        navigate({
                          name: 'review',
                          ...(settings.reviewScope === 'course' && activeCourse
                            ? { courseId: activeCourse.id }
                            : {}),
                        });
                      }}
                    >
                      {dueReviewCount > 0 ? `▶ start review (${dueReviewCount})` : '✓ 0 due in scope'}
                    </button>
                  </section>
                )}

                {statsOpen && (
                  <section
                    className="map-stats-popover map-glass-strong"
                    data-testid="map-stats-popover"
                    aria-label="session telemetry"
                  >
                    <div className="map-stats-popover-head">
                      <strong>ready to drum</strong>
                      <span className="badge">{`v${WHATS_NEW.appVersion}`}</span>
                    </div>
                    <p className="map-stats-popover-meta">
                      {`daily goal ${dailyGoal.earnedXp}/${dailyGoal.goalXp} xp · hearts ${progress.hearts}/${MAX_HEARTS} · streak ${progress.streakDays}d`}
                    </p>
                    <p className="map-stats-popover-meta">
                      {`reviews due (${dueReviewCount}) · ${reviewStatusText}`}
                    </p>
                    <div className="review-scope-tabs" role="group" aria-label="review queue scope">
                      <button
                        type="button"
                        className={`review-scope-btn${settings.reviewScope === 'all' ? ' active' : ''}`}
                        data-testid="stats-review-scope-all"
                        aria-pressed={settings.reviewScope === 'all'}
                        onClick={() => handleChangeReviewScope('all')}
                      >
                        {`all cities (${globalDueIds.length})`}
                      </button>
                      <button
                        type="button"
                        className={`review-scope-btn${settings.reviewScope === 'course' ? ' active' : ''}`}
                        data-testid="stats-review-scope-course"
                        aria-pressed={settings.reviewScope === 'course'}
                        onClick={() => handleChangeReviewScope('course')}
                      >
                        {`${activeLane.shortTitle} (${activeCourseDueIds.length})`}
                      </button>
                    </div>
                    {hasUnreadWhatsNew && (
                      <button
                        type="button"
                        className="card-action-link card-action-link-warn map-stats-whats-new-btn"
                        onClick={() => {
                          setStatsOpen(false);
                          navigate({ name: 'whats-new' });
                        }}
                      >
                        <span>{`! what's new in v${WHATS_NEW.appVersion}`}</span>
                        <span aria-hidden="true">›</span>
                      </button>
                    )}
                  </section>
                )}

                {exportNudge && (
                  <section
                    className="card backup-nudge map-overlay-backup map-glass-strong"
                    data-testid="home-backup-nudge"
                    aria-label="progress backup reminder"
                  >
                    <p className="backup-nudge-text">! weekly backup due — save your progress json</p>
                    <div className="backup-nudge-actions">
                      <button
                        type="button"
                        className="btn btn-warn"
                        data-testid="home-backup-export-btn"
                        onClick={() => void handleExportProgress()}
                      >
                        export json
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        data-testid="home-backup-dismiss-btn"
                        onClick={() => void handleDismissBackupNudge()}
                      >
                        later
                      </button>
                    </div>
                    {backupError && (
                      <p className="status-message status-message-bad">{`× ${backupError}`}</p>
                    )}
                  </section>
                )}
              </div>
            );

            const restingDock = (
              <section
                className="map-cta-bar map-glass-strong"
                data-testid="home-lesson-dock"
                aria-label="current lesson"
              >
                <div className="map-cta-main">
                  <div className="map-cta-meta">
                    {activeLane.isUpcoming ? (
                      <>
                        <h2 className="map-cta-title">{`${activeLane.motif} ${activeLane.title}`}</h2>
                        <p className="map-cta-sub">
                          {`upcoming ${activeLane.courseId === 'loop-to-track-arrangement' ? 'wave 2' : 'wave 1'} city · swipe left to return`}
                        </p>
                      </>
                    ) : (
                      <>
                        {primaryLesson && (
                          <h2 className="map-cta-title">{primaryLesson.title.toLowerCase()}</h2>
                        )}
                        {homeSelection?.completed ? (
                          <p className="map-cta-sub map-cta-sub-good">✓ completed · replay anytime</p>
                        ) : homeSelection && !homeSelection.unlocked ? (
                          <p className="map-cta-sub map-cta-sub-warn" data-testid="home-lock-reason">
                            {blockingDuePrereqs.length > 0
                              ? `! locked · ${blockingDuePrereqs[0]!.title.toLowerCase()} due now`
                              : blockingWaitingPrereqs[0]?.dueAt
                                ? `! locked · ${blockingWaitingPrereqs[0].title.toLowerCase()} ◷ ${formatReviewDueLabel(blockingWaitingPrereqs[0].dueAt, clockNow)}`
                                : '! locked · reach box 2 in prereqs'}
                          </p>
                        ) : homeSelection?.blockedByZeroHearts ? (
                          <p className="map-cta-sub map-cta-sub-bad">
                            {dueReviewCount > 0
                              ? '× 0 hearts left — pass a review'
                              : canPractice
                                ? '× 0 hearts left — finish a drill'
                                : '× 0 hearts left — refills daily'}
                          </p>
                        ) : primaryLesson ? (
                          <p className="map-cta-sub map-cta-sub-good">
                            {`▶ ready · ${primaryLesson.estimatedMinutes} min`}
                          </p>
                        ) : null}
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary map-cta-btn"
                    data-testid="start-lesson-cta"
                    disabled={activeLane.isUpcoming || lessonBlocked}
                    onClick={() => {
                      if (activeLane.isUpcoming) return;
                      navigate({
                        name: 'lesson',
                        lessonId: primaryLesson?.id ?? 'u1-pulse-and-grid',
                      });
                    }}
                  >
                    {activeLane.isUpcoming
                      ? 'soon'
                      : homeSelection?.completed
                        ? '↺ replay'
                        : homeSelection && !homeSelection.unlocked
                          ? '! locked'
                          : homeSelection?.blockedByZeroHearts
                            ? '× 0♥'
                            : '▶ start'}
                  </button>
                </div>

                {!activeLane.isUpcoming &&
                  homeSelection &&
                  !homeSelection.unlocked &&
                  missingPrereqs.length > 0 && (
                    <ul className="map-dock-prereqs" data-testid="home-prereq-list">
                      {missingPrereqs.map((prereq) => (
                        <li className="map-dock-prereq-item" key={prereq.conceptId}>
                          <span className="map-dock-prereq-name">{prereq.title.toLowerCase()}</span>
                          <span className="map-dock-prereq-meta">
                            <span
                              className={
                                prereq.isDueNow
                                  ? 'map-dock-prereq-good'
                                  : prereq.dueAt !== undefined
                                    ? 'map-dock-prereq-warn'
                                    : ''
                              }
                            >
                              {`box ${prereq.box}/${prereq.requiredBox} · ${
                                prereq.isDueNow
                                  ? '● due now'
                                  : prereq.dueAt !== undefined
                                    ? `◷ ${formatReviewDueLabel(prereq.dueAt, clockNow)}`
                                    : '○ not started'
                              }`}
                            </span>
                            {prereq.practicedToday && (
                              <span className="map-dock-prereq-good">✓ drilled today</span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
              </section>
            );

            const returnTicketReady = Boolean(
              returnTicket?.prereqConceptId &&
                (progress.concepts[returnTicket.prereqConceptId]?.box ?? 0) >= UNLOCK_MIN_BOX,
            );
            const showRecenter =
              Boolean(showRecenterByCourse[activeLane.courseId]) &&
              !activeLane.isUpcoming &&
              !metroDagOpen &&
              !inspectedNode;
            const isRestingSplitBar = !metroDagOpen && !returnTicket && !showRecenter;

            return (
              <div className="course-map-stage">
                <div
                  ref={trackRef}
                  className="city-lanes-track"
                  data-testid="multi-course-track"
                  onScroll={() => {
                    if (suppressTrackScrollRef.current || metroDagOpen) return;
                    const track = trackRef.current;
                    if (!track || track.clientWidth === 0) return;
                    const idx = Math.max(
                      0,
                      Math.min(
                        laneEntries.length - 1,
                        Math.round(track.scrollLeft / track.clientWidth),
                      ),
                    );
                    const nextLane = laneEntries[idx];
                    if (nextLane && nextLane.courseId !== activeCourseId) {
                      persistActiveCourse(nextLane.courseId);
                      setInspectedLessonId(null);
                      if (returnTicket?.fromCourseId === nextLane.courseId) {
                        setReturnTicket(null);
                      }
                    }
                  }}
                >
                  {laneEntries.map((lane) => (
                    <CourseMapLane
                      key={lane.courseId}
                      model={lane.model}
                      cityTheme={lane.cityTheme}
                      motif={lane.motif}
                      resolvedTheme={resolvedTheme}
                      isActive={lane.courseId === activeLane.courseId}
                      inspectedLessonId={inspectedLessonId}
                      hydrated={hydrated}
                      hasTopOverlay
                      scrollRequest={mapScrollRequest}
                      sectorJumpRequest={sectorJumpRequest}
                      onSelectTower={(lessonId) => {
                        persistActiveCourse(lane.courseId);
                        setInspectedLessonId(lessonId);
                        setStatsOpen(false);
                        setMetroDagOpen(false);
                        setReviewPopoverOpen(false);
                      }}
                      onSelectPortalGate={(gate: MapArrivalGate, targetLessonId: string) => {
                        handleCrossCourseJump(
                          gate.sourceCourseId,
                          gate.sourceLessonId,
                          lane.courseId,
                          targetLessonId,
                          gate.conceptId,
                        );
                      }}
                      onDismissInspect={() => setInspectedLessonId(null)}
                      onMapBackgroundTap={() => {
                        setStatsOpen(false);
                        setReviewPopoverOpen(false);
                        setMetroDagOpen(false);
                      }}
                      onScrollStateChange={handleLaneScrollStateChange}
                    />
                  ))}
                </div>

                <div className="map-edge-vignette-top" aria-hidden="true" />
                <div className="map-edge-vignette-bottom" aria-hidden="true" />
                {topOverlay}

                <SectorVerticalRail
                  items={activeSectorItems}
                  activeSectorId={
                    activeSectorByCourse[activeLane.courseId] ??
                    activeSectorItems[0]?.unitId ??
                    ''
                  }
                  hidden={Boolean(inspectedNode) || metroDagOpen}
                  onJumpSector={(sec) => {
                    sectorJumpSeqRef.current += 1;
                    setActiveSectorByCourse((prev) => ({
                      ...prev,
                      [activeLane.courseId]: sec.unitId,
                    }));
                    setSectorJumpRequest({
                      unitId: sec.unitId,
                      y: sec.y,
                      courseId: activeLane.courseId,
                      seq: sectorJumpSeqRef.current,
                    });
                  }}
                />

                <div className="map-thumb-dock">
                  {showRecenter && courseMapModel.focusLessonId && (
                    <div className="floating-util-row">
                      <button
                        type="button"
                        className="map-recenter-btn map-glass-strong"
                        data-testid="map-recenter-btn"
                        onClick={() => {
                          mapScrollSeqRef.current += 1;
                          setMapScrollRequest({
                            lessonId: courseMapModel.focusLessonId,
                            courseId: activeLane.courseId,
                            seq: mapScrollSeqRef.current,
                          });
                        }}
                      >
                        ◎ active
                      </button>
                    </div>
                  )}

                  {returnTicket && (
                    <ReturnTicketPill
                      fromCourseShort={returnTicket.fromCourseShort}
                      fromLessonTitle={returnTicket.fromLessonTitle}
                      isReady={returnTicketReady}
                      onReturn={() => {
                        const target = returnTicket;
                        setReturnTicket(null);
                        persistActiveCourse(target.fromCourseId);
                        scrollTrackToCourse(target.fromCourseId, true);
                        setInspectedLessonId(target.fromLessonId);
                        mapScrollSeqRef.current += 1;
                        setMapScrollRequest({
                          lessonId: target.fromLessonId,
                          courseId: target.fromCourseId,
                          seq: mapScrollSeqRef.current,
                        });
                      }}
                      onDismiss={() => setReturnTicket(null)}
                    />
                  )}

                  {inspectedNode ? (
                    <NodeInspectorSheet
                      node={inspectedNode.node}
                      allNodes={inspectedNode.allNodes}
                      dueReviewCount={dueReviewCount}
                      onClose={() => setInspectedLessonId(null)}
                      onJumpToTower={(lessonId) => {
                        setInspectedLessonId(lessonId);
                        mapScrollSeqRef.current += 1;
                        setMapScrollRequest({
                          lessonId,
                          courseId: inspectedNode.courseId,
                          seq: mapScrollSeqRef.current,
                        });
                      }}
                      onCrossCourseJump={(prereq: MapCrossCoursePrereq, originLessonId: string) => {
                        handleCrossCourseJump(
                          prereq.sourceCourseId,
                          prereq.sourceLessonId,
                          inspectedNode.courseId,
                          originLessonId,
                          prereq.conceptId,
                        );
                      }}
                      onNavigate={navigate}
                    />
                  ) : (
                    <>
                      {metroDagOpen && (
                        <MetroDagDrawer
                          model={metroDagModel}
                          activeCourseId={activeLane.courseId}
                          onSelectStation={(courseId) => switchToCourse(courseId, true)}
                          onSelectBlocker={(blocker: MetroDagBlocker) => {
                            handleCrossCourseJump(
                              blocker.targetCourseId,
                              blocker.targetLessonId,
                              blocker.originCourseId,
                              blocker.originLessonId,
                              blocker.conceptId,
                            );
                          }}
                          onClose={() => setMetroDagOpen(false)}
                        />
                      )}

                      <CitySplitBar
                        lanes={splitBarLanes}
                        activeCourseId={activeLane.courseId}
                        metroDagOpen={metroDagOpen}
                        isResting={isRestingSplitBar}
                        onSelectLane={(courseId) => switchToCourse(courseId, true)}
                        onToggleMetroDag={() => {
                          setMetroDagOpen((open) => !open);
                          setStatsOpen(false);
                          setReviewPopoverOpen(false);
                        }}
                      />

                      {!metroDagOpen && restingDock}
                    </>
                  )}
                </div>
              </div>
            );
          })()}
        </main>
      ) : null}

      {route.name === 'lesson' ? (
        <main className="screen" data-testid="lesson-screen">
          {!activeLessonInfo ? (
            <>
              <header className="lesson-topbar">
                <button
                  type="button"
                  className="btn btn-ghost"
                  data-testid="lesson-exit-button"
                  onClick={() => navigate({ name: 'home' })}
                >
                  × back
                </button>
              </header>
              <section className="card card-warn">
                <h1 className="card-title">! lesson not found</h1>
                <p className="card-subtitle">{`could not find lesson "${route.lessonId}".`}</p>
              </section>
              <div className="bottom-cta-wrap">
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={() => navigate({ name: 'home' })}
                >
                  back to home
                </button>
              </div>
            </>
          ) : !lessonSession ? (
            <p className="card-subtitle">loading lesson...</p>
          ) : lessonSession.completed ? (
            (() => {
              const primaryTaughtId = activeLessonInfo.lesson.teaches[0];
              const taughtProgress = primaryTaughtId
                ? progress.concepts[primaryTaughtId]
                : undefined;
              const resultingBox =
                taughtProgress?.box ?? (lessonSession.hadFailures ? 1 : UNLOCK_MIN_BOX);
              const resultingDueLabel = taughtProgress
                ? formatReviewDueLabel(taughtProgress.dueAt, clockNow)
                : '';
              return (
                <section
                  className="screen"
                  style={{ padding: 0 }}
                  data-testid="lesson-complete-screen"
                >
                  <header className="lesson-topbar">
                    <span className="badge badge-good">✓ done</span>
                    <FeedbackFlagButton
                      onOpen={openFlagFeedback}
                      pendingCount={pendingFeedbackCount}
                    />
                  </header>
                  <div className="card card-highlight">
                    <h1 className="card-title">lesson complete</h1>
                    <p className="card-subtitle">{activeLessonInfo.lesson.title.toLowerCase()}</p>
                  </div>
                  <div className="stats-row">
                    <div className="stat-card">
                      <span className="stat-value stat-value-good">{`+${LESSON_COMPLETION_XP}`}</span>
                      <span className="stat-label">xp earned</span>
                    </div>
                    <div className="stat-card">
                      <span
                        className={`stat-value ${resultingBox < UNLOCK_MIN_BOX ? 'stat-value-bad' : 'stat-value-good'}`}
                      >
                        {`box ${resultingBox}`}
                      </span>
                      <span className="stat-label">
                        {resultingDueLabel || 'next review'}
                      </span>
                    </div>
                    <div className="stat-card">
                      <span
                        className={`stat-value ${progress.hearts > 0 ? 'stat-value-good' : 'stat-value-bad'}`}
                      >
                        {`♥ ${progress.hearts}`}
                      </span>
                      <span className="stat-label">hearts left</span>
                    </div>
                  </div>
                  {resultingBox < UNLOCK_MIN_BOX && (
                    <p className="status-message status-message-warn">
                      {lessonSession.hadFailures
                        ? resultingDueLabel
                          ? `! missed a step — starts in box 1 · spaced review opens ${resultingDueLabel}`
                          : '! missed a step — concept starts in box 1 for earlier review'
                        : resultingDueLabel
                          ? `! still in box 1 — spaced review opens ${resultingDueLabel} to unlock box 2`
                          : '! still in box 1 — wait for spaced review to unlock box 2'}
                    </p>
                  )}
                  <div className="bottom-cta-wrap">
                    <button
                      type="button"
                      className="btn btn-primary btn-block"
                      data-testid="lesson-complete-home-cta"
                      onClick={() => navigate({ name: 'home' })}
                    >
                      back to home
                    </button>
                  </div>
                </section>
              );
            })()
          ) : (
            <>
              <header className="lesson-topbar">
                <button
                  type="button"
                  className="btn btn-ghost"
                  data-testid="lesson-exit-button"
                  aria-label="exit lesson"
                  onClick={() => navigate({ name: 'home' })}
                >
                  × exit
                </button>
                <div className="lesson-progress-meta">
                  <span className="lesson-step-label">
                    {`step ${lessonSession.stepIndex + 1} of ${lessonSession.steps.length}`}
                  </span>
                  <span className="lesson-hearts-label">
                    {`♥ ${progress.hearts}/${MAX_HEARTS}`}
                  </span>
                </div>
                <FeedbackFlagButton
                  onOpen={openFlagFeedback}
                  pendingCount={pendingFeedbackCount}
                />
              </header>

              <div className="lesson-progress-bar" aria-hidden="true">
                <div
                  className="lesson-progress-fill"
                  style={{
                    width: `${Math.round(
                      ((lessonSession.stepIndex + 1) / Math.max(1, lessonSession.steps.length)) *
                        100,
                    )}%`,
                  }}
                />
              </div>

              {!isLessonUnlocked(activeLessonInfo.lesson, progress) && (
                <p className="status-message status-message-warn">
                  ! prerequisite concept is below box 2
                </p>
              )}

              <div className="lesson-body">
                {activeStep && (
                  <BlockRenderer
                    key={activeStep.id}
                    step={activeStep}
                    onComplete={handleLessonStepComplete}
                    onStepPassed={handleStepPassed}
                    playAudio={playPatternAudio}
                    stopAudio={stopPatternAudio}
                  />
                )}
              </div>
            </>
          )}
        </main>
      ) : null}

      {route.name === 'review' || route.name === 'practice' ? (
        !hydrated ? (
          <main className="screen" data-testid="review-screen">
            <p className="card-subtitle">
              {route.name === 'practice' ? 'loading practice...' : 'loading reviews...'}
            </p>
          </main>
        ) : reviewSession && reviewSession.items.length > 0 ? (
          <ReviewScreen
            session={reviewSession}
            progress={progress}
            course={activeCourse ?? primaryCourse}
            courses={allCourses}
            now={clockNow}
            pendingFeedbackCount={pendingFeedbackCount}
            onStepComplete={handleReviewStepComplete}
            onStepPassed={handleStepPassed}
            onExit={() => navigate({ name: 'home' })}
            onOpenFeedback={openFlagFeedback}
            playAudio={playPatternAudio}
            stopAudio={stopPatternAudio}
          />
        ) : (
          (() => {
            const scopedReviewIds =
              route.name === 'review' && route.conceptIds && route.conceptIds.length > 0
                ? route.conceptIds
                : undefined;
            const conceptTitles = new Map(
              allCourses.flatMap((course) =>
                course.concepts.map((c) => [c.id, c.title.toLowerCase()] as const),
              ),
            );
            const scopedNames = scopedReviewIds
              ? scopedReviewIds.map((id) => conceptTitles.get(id) ?? id).join(', ')
              : '';
            const scopedDueDates = scopedReviewIds
              ? scopedReviewIds
                  .map((id) => progress.concepts[id]?.dueAt)
                  .filter((dueAt): dueAt is string => dueAt !== undefined)
                  .sort()
              : [];
            const scopedPracticeIds = scopedReviewIds?.filter(
              (id) => allCourses.some((course) => (course.pools[id]?.items.length ?? 0) > 0),
            );
            const emptyPracticeTargetIds =
              scopedPracticeIds && scopedPracticeIds.length > 0
                ? scopedPracticeIds
                : practiceTargetIds;
            return (
              <main className="screen" data-testid="review-screen">
                <header className="lesson-topbar">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    data-testid="review-exit-button"
                    onClick={() => navigate({ name: 'home' })}
                  >
                    × back
                  </button>
                </header>
                <section className="card">
                  <h1 className="card-title">
                    {route.name === 'practice' ? 'extra practice' : 'reviews due (0)'}
                  </h1>
                  <p className="card-subtitle">
                    {route.name === 'practice'
                      ? 'complete your first lesson to unlock extra practice.'
                      : scopedReviewIds
                        ? scopedDueDates[0]
                          ? `${scopedNames} is not due yet — next review ${formatReviewDueLabel(scopedDueDates[0], clockNow)}.`
                          : `no review is due right now for ${scopedNames}.`
                        : nextUpcoming
                          ? `all caught up — next review (${nextUpcoming.title.toLowerCase()}) ${formatReviewDueLabel(nextUpcoming.dueAt, clockNow)}.`
                          : 'all caught up — no reviews due right now.'}
                  </p>
                </section>
                <div className="bottom-cta-wrap">
                  {route.name === 'review' && canPractice && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-block"
                      data-testid="empty-review-practice-cta"
                      onClick={() =>
                        navigate({
                          name: 'practice',
                          ...(emptyPracticeTargetIds ? { conceptIds: emptyPracticeTargetIds } : {}),
                        })
                      }
                    >
                      ◇ start extra practice
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary btn-block"
                    onClick={() => navigate({ name: 'home' })}
                  >
                    back to home
                  </button>
                </div>
              </main>
            );
          })()
        )
      ) : null}

      {route.name === 'settings' ? (
        <main className="screen screen-with-nav" data-testid="settings-screen">
          <header className="app-header">
            <h1 className="app-title">settings</h1>
            <span className={`badge ${persistedStorage ? 'badge-good' : 'badge-warn'}`}>
              {persistedStorage ? '✓ storage persistent' : '! storage best effort'}
            </span>
          </header>

          <section className="card card-highlight" aria-label="feedback">
            <h2 className="card-title">feedback</h2>
            <p className="card-subtitle">
              report a bug or suggest a new feature, course idea, or sandbox improvement.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-block"
              data-testid="settings-send-feedback-button"
              onClick={openSettingsFeedback}
            >
              send feedback / request feature
            </button>
            <button
              type="button"
              className={`card-action-link${pendingFeedbackCount > 0 ? ' card-action-link-warn' : ''}`}
              data-testid="settings-open-feedback"
              onClick={() => navigate({ name: 'settings-feedback' })}
            >
              <span>
                {pendingFeedbackCount > 0
                  ? `! feedback outbox & settings (${pendingFeedbackCount} queued)`
                  : outbox.length > 0
                    ? `feedback outbox & settings (${outbox.length})`
                    : 'feedback outbox & settings'}
              </span>
              <span aria-hidden="true">›</span>
            </button>
          </section>

          <AudioLatencyCalibrator
            mode={settings.audioLatencyMode}
            manualLatencyMs={settings.manualAudioLatencyMs}
            onChangeConfig={handleChangeAudioLatency}
            statusMessage={audioSyncStatus}
            errorMessage={audioSyncError}
          />

          <section className="card" aria-label="appearance">
            <h2 className="card-title">appearance</h2>
            <p className="card-subtitle" data-testid="settings-theme-status">
              {settings.themeMode === 'system'
                ? `following system (${resolvedTheme})`
                : settings.themeMode === 'light'
                  ? 'light theme active'
                  : 'oled dark active'}
            </p>
            <div className="theme-pill-row" role="group" aria-label="theme mode">
              {(['dark', 'light', 'system'] as const).map((mode) => {
                const active = settings.themeMode === mode;
                const inactiveGlyph = mode === 'dark' ? '●' : mode === 'light' ? '○' : '◐';
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    data-testid={`settings-theme-${mode}`}
                    className={`theme-pill ${active ? 'theme-pill-active' : ''}`}
                    onClick={() => void handleChangeThemeMode(mode)}
                  >
                    <span aria-hidden="true">{active ? '✓' : inactiveGlyph}</span>
                    <span>{mode}</span>
                  </button>
                );
              })}
            </div>
            {appearanceStatus && (
              <p className="status-message">{`✓ ${appearanceStatus}`}</p>
            )}
            {appearanceError && (
              <p className="status-message status-message-bad">{`× ${appearanceError}`}</p>
            )}
          </section>

          <section className="card" aria-label="daily practice goal">
            <h2 className="card-title">daily goal</h2>
            <p className="card-subtitle">{`${settings.dailyGoalXp} xp per day`}</p>
            <div className="goal-pill-row" role="group" aria-label="daily xp goal options">
              {DAILY_GOAL_OPTIONS.map((goalXp) => {
                const active = settings.dailyGoalXp === goalXp;
                return (
                  <button
                    key={goalXp}
                    type="button"
                    aria-pressed={active}
                    data-testid={`settings-goal-${goalXp}`}
                    className={`goal-pill ${active ? 'goal-pill-active' : ''}`}
                    onClick={() => void handleChangeDailyGoalXp(goalXp)}
                  >
                    {active ? `✓ ${goalXp} xp` : `${goalXp} xp`}
                  </button>
                );
              })}
            </div>
            {dailyGoalStatus && (
              <p className="status-message">{`✓ ${dailyGoalStatus}`}</p>
            )}
            {dailyGoalError && (
              <p className="status-message status-message-bad">{`× ${dailyGoalError}`}</p>
            )}
          </section>

          <section className="card" aria-label="progress backup">
            <h2 className="card-title">backup & tools</h2>
            <p className="card-subtitle" data-testid="settings-last-exported">
              {settings.lastExportedAt
                ? `last exported: ${settings.lastExportedAt.slice(0, 10)}`
                : 'no export recorded yet'}
            </p>
            <div className="row-actions">
              <button
                type="button"
                className="btn btn-secondary"
                data-testid="settings-export-json"
                onClick={() => void handleExportProgress()}
              >
                export json
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                data-testid="settings-import-json"
                onClick={() => importFileInputRef.current?.click()}
              >
                import json
              </button>
              <input
                ref={importFileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden-file-input"
                data-testid="settings-import-input"
                onChange={(e) => void handleImportProgress(e)}
              />
            </div>
            {backupStatus && (
              <p className="status-message" data-testid="settings-backup-status">
                {`✓ ${backupStatus}`}
              </p>
            )}
            {backupError && (
              <p
                className="status-message status-message-bad"
                data-testid="settings-backup-status"
              >
                {`× ${backupError}`}
              </p>
            )}
            <a
              href="./playbook.html"
              target="_blank"
              rel="noreferrer"
              className="card-action-link"
              data-testid="settings-open-playbook"
            >
              <span>open dev playbook &amp; q&amp;a</span>
              <span aria-hidden="true">↗</span>
            </a>
            <button
              type="button"
              className="card-action-link"
              data-testid="settings-open-dev-hub"
              onClick={() => navigate({ name: 'dev' })}
            >
              <span>dev tools</span>
              <span aria-hidden="true">›</span>
            </button>
            <button
              type="button"
              className="card-action-link"
              onClick={() => navigate({ name: 'playground' })}
            >
              <span>open block playground</span>
              <span aria-hidden="true">›</span>
            </button>
          </section>
        </main>
      ) : null}

      {route.name === 'settings-feedback' ? (
        <FeedbackSettingsScreen
          store={store}
          whatsNew={WHATS_NEW}
          draftPat={draftPat}
          draftOwner={draftOwner}
          draftRepo={draftRepo}
          draftCropDefault={draftCropDefault}
          hasSavedPat={Boolean(settings.githubPat?.trim())}
          pendingFeedbackCount={pendingFeedbackCount}
          statusMessage={feedbackUploadStatus}
          errorMessage={feedbackUploadError}
          onDraftPatChange={setDraftPat}
          onDraftOwnerChange={setDraftOwner}
          onDraftRepoChange={setDraftRepo}
          onToggleCropDefault={() => setDraftCropDefault((prev) => !prev)}
          onSave={() => void handleSaveSettings()}
          onBack={() => navigate({ name: 'settings' })}
        />
      ) : null}

      {route.name === 'whats-new' ? (
        <main className="screen screen-with-nav" data-testid="whats-new-screen">
          <header className="app-header">
            <h1 className="app-title">{"what's new"}</h1>
            <span className="badge badge-good">{`v${WHATS_NEW.appVersion}`}</span>
          </header>

          <div className="change-list">
            {WHATS_NEW.entries.map((entry) => (
              <article className="card" key={entry.slug}>
                <div className="change-meta">
                  <span className="badge badge-good">
                    {`v${entry.version ?? WHATS_NEW.appVersion}`}
                  </span>
                  <time
                    className="badge"
                    dateTime={entry.timestamp ?? entry.date}
                    title={entry.timestamp ?? entry.date}
                    data-testid="whats-new-timestamp"
                  >
                    {formatWhatsNewTimestamp(entry)}
                  </time>
                </div>
                <p className="card-title">{entry.summary.toLowerCase()}</p>

                {entry.feedbackIds.length > 0 && (
                  <p className="status-message">
                    {`✓ feedback shipped: ${entry.feedbackIds.join(', ')}`}
                  </p>
                )}

                {entry.placeholders.length > 0 && (
                  <div className="field">
                    <span className="badge badge-warn">! placeholders</span>
                    <ul className="change-items">
                      {entry.placeholders.map((item) => (
                        <li key={item}>{item.toLowerCase()}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            ))}
          </div>
        </main>
      ) : null}

      {route.name === 'sandbox' ? (
        <main className="screen screen-with-nav" data-testid="sandbox-screen">
          <header className="app-header">
            <h1 className="app-title">sandbox</h1>
            <FeedbackFlagButton onOpen={openFlagFeedback} pendingCount={pendingFeedbackCount} />
          </header>
          <SandboxView />
        </main>
      ) : null}

      {route.name === 'dev' ? (
        <DevHubScreen
          appVersion={WHATS_NEW.appVersion}
          persistedStorage={persistedStorage}
          dueReviewCount={dueReviewCount}
          pendingFeedbackCount={pendingFeedbackCount}
          onBack={() => navigate({ name: 'settings' })}
          backLabel="× back"
          headerRight={
            <FeedbackFlagButton onOpen={openFlagFeedback} pendingCount={pendingFeedbackCount} />
          }
          onNavigate={(target) => {
            stopPatternAudio();
            clearCelebration();
            if (target === 'audio-fixture') {
              window.location.hash = '#/dev/playground?fixture=audio-engine';
              return;
            }
            navigate({ name: target });
          }}
          onOpenFeedback={openSettingsFeedback}
        />
      ) : null}

      {route.name === 'dev-map' ? (
        <LessonMapFixture
          resolvedTheme={resolvedTheme}
          onBack={() => navigate({ name: 'dev' })}
        />
      ) : null}

      {route.name === 'playground' ? (
        <main className="screen" data-testid="playground-screen">
          <header className="lesson-topbar">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => navigate({ name: 'home' })}
            >
              × back
            </button>
            <h1 className="app-title" style={{ fontSize: '1.1rem' }}>
              playground
            </h1>
            <FeedbackFlagButton onOpen={openFlagFeedback} pendingCount={pendingFeedbackCount} />
          </header>
          <div className="playground-wrap">
            <PlaygroundView playAudio={playPatternAudio} stopAudio={stopPatternAudio} />
          </div>
        </main>
      ) : null}

      {showBottomNav && (
        <nav className="bottom-nav" aria-label="primary navigation" data-testid="bottom-nav">
          <button
            type="button"
            className={`nav-btn ${activeNavTab === 'home' ? 'nav-btn-active' : ''}`}
            data-testid="nav-home"
            aria-current={activeNavTab === 'home' ? 'page' : undefined}
            onClick={() => {
              if (activeNavTab === 'home' && route.name === 'home') {
                setInspectedLessonId(null);
                setStatsOpen(false);
                setMetroDagOpen(false);
                setReviewPopoverOpen(false);
                if (courseMapModel && courseMapModel.focusLessonId) {
                  mapScrollSeqRef.current += 1;
                  setMapScrollRequest({
                    lessonId: courseMapModel.focusLessonId,
                    courseId: activeLane.courseId,
                    seq: mapScrollSeqRef.current,
                  });
                }
                return;
              }
              navigate({ name: 'home' });
            }}
          >
            <span aria-hidden="true">{activeNavTab === 'home' ? '●' : '○'}</span>
            <span>home</span>
          </button>
          <button
            type="button"
            className={`nav-btn ${activeNavTab === 'sandbox' ? 'nav-btn-active' : ''}`}
            data-testid="nav-sandbox"
            aria-current={activeNavTab === 'sandbox' ? 'page' : undefined}
            onClick={() => navigate({ name: 'sandbox' })}
          >
            <span aria-hidden="true">{activeNavTab === 'sandbox' ? '◈' : '◇'}</span>
            <span>sandbox</span>
          </button>
          <button
            type="button"
            className={`nav-btn ${activeNavTab === 'whats-new' ? 'nav-btn-active' : ''}`}
            data-testid="nav-whats-new"
            aria-current={activeNavTab === 'whats-new' ? 'page' : undefined}
            onClick={() => navigate({ name: 'whats-new' })}
          >
            <span aria-hidden="true">{hasUnreadWhatsNew ? '!' : '◇'}</span>
            <span>{"what's new"}</span>
          </button>
          <button
            type="button"
            className={`nav-btn ${activeNavTab === 'settings' ? 'nav-btn-active' : ''}`}
            data-testid="nav-settings"
            aria-current={activeNavTab === 'settings' ? 'page' : undefined}
            onClick={() => navigate({ name: 'settings' })}
          >
            <span aria-hidden="true">{pendingFeedbackCount > 0 ? `!` : '⚙'}</span>
            <span>settings</span>
          </button>
        </nav>
      )}

      <FeedbackSheet
        open={feedbackOpen}
        initialSource={feedbackSource}
        initialKind={feedbackKind}
        initialFiles={sharedFiles}
        onClose={() => {
          setFeedbackOpen(false);
          setSharedFiles([]);
          if (route.name === 'feedback-share') {
            navigate({ name: 'home' });
          }
        }}
        diagnosticsContext={diagnosticsContext}
        store={store}
        onSubmitted={() => {
          void refreshOutbox();
        }}
      />

      {celebration && <CelebrationOverlay key={celebration.id} kind={celebration.kind} />}
    </div>
  );
}
