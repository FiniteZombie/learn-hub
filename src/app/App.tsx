import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { registerSW } from 'virtual:pwa-register';
import {
  playCelebrationFanfare,
  playPatternAudio,
  stopCelebrationFanfare,
  stopPatternAudio,
} from '../audio/index.ts';
import type { FanfareKind } from '../audio/index.ts';
import { BlockRenderer, PlaygroundView } from '../blocks/index.ts';
import {
  FeedbackFlagButton,
  FeedbackOutboxPanel,
  FeedbackSheet,
  consumeSharedImages,
  flushFeedbackOutbox,
} from '../feedback/index.ts';
import type {
  BlockResult,
  FeedbackKind,
  FeedbackOutboxEntry,
  FeedbackSource,
  ProgressState,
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
  UNLOCK_MIN_BOX,
  advanceLessonSession,
  advanceReviewSession,
  buildCourseMapModel,
  buildItemAttemptsMap,
  countDueReviews,
  createDefaultSettings,
  createInitialProgress,
  createLessonSession,
  createPracticeSession,
  createReviewSession,
  formatReviewDueLabel,
  getDailyGoalProgress,
  getMissingPrereqDetails,
  getNextUpcomingReview,
  hasPracticeableConcepts,
  isLessonUnlocked,
  refillDailyHearts,
  selectHomeLesson,
  shouldNudgeExport,
  skipCurrentLessonStep,
  skipCurrentReviewItem,
  toLocalDateString,
} from '../engine/index.ts';
import type { LessonSession, ReviewSession } from '../engine/index.ts';
import {
  CURRICULUM_BUNDLE,
  ITEM_CONTENT_HASHES,
  WHATS_NEW,
  findLesson,
  getPrimaryCourse,
} from './curriculumData.ts';
import { SandboxView } from '../sandbox/index.ts';
import { CELEBRATION_DURATION_MS, CelebrationOverlay } from './CelebrationOverlay.tsx';
import { CourseMapView } from './CourseMapView.tsx';
import type { CourseMapScrollRequest } from './CourseMapView.tsx';
import { DevHubScreen } from './DevHubScreen.tsx';
import { LessonMapFixture } from './LessonMapFixture.tsx';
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
  const [mapScrollRequest, setMapScrollRequest] = useState<CourseMapScrollRequest | null>(null);
  const mapScrollSeqRef = useRef(0);

  const routeRef = useRef<AppRoute>(route);
  routeRef.current = route;
  const progressRef = useRef<ProgressState>(progress);
  progressRef.current = progress;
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
  const [settingsStatus, setSettingsStatus] = useState<string>('');
  const [settingsError, setSettingsError] = useState<string>('');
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
        setSettings(loadedSettings);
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
      clearCelebration();
      const next = parseHashRoute(window.location.hash);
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
  }, [route.name]);

  useEffect(() => {
    if (!statsOpen || inspectedLessonId) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setStatsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [inspectedLessonId, statsOpen]);

  useEffect(() => {
    if (route.name !== 'review' && route.name !== 'practice') {
      reviewSessionKeyRef.current = null;
      setReviewSession(null);
      return;
    }
    if (!hydrated) {
      return;
    }
    const course = getPrimaryCourse();
    if (!course) {
      reviewSessionKeyRef.current = null;
      setReviewSession(null);
      return;
    }
    const routeKey =
      route.name === 'practice'
        ? `practice:${(route.conceptIds ?? []).join(',')}`
        : `review:${(route.conceptIds ?? []).join(',')}`;
    if (reviewSessionKeyRef.current === routeKey) {
      return;
    }
    reviewSessionKeyRef.current = routeKey;
    const nowIso = new Date().toISOString();
    setReviewSession(
      route.name === 'practice'
        ? createPracticeSession(course, progress, {
            ...(route.conceptIds ? { conceptIds: route.conceptIds } : {}),
            nowIso,
          })
        : createReviewSession(course, progress, {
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
    setSettingsError('');
    setSettingsStatus('');
    const owner = draftOwner.trim();
    const repo = draftRepo.trim();
    if (!owner || !repo) {
      setSettingsError('owner and repo are required');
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
      setSettingsStatus('saved');
      void triggerOutboxFlush();
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message.toLowerCase() : 'failed to save settings');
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
      setSettingsError('');
      const nextSettings: Settings = {
        ...settings,
        dailyGoalXp,
      };
      setSettings(nextSettings);
      try {
        await saveSettings(nextSettings);
        setSettingsStatus(`daily goal set to ${dailyGoalXp} xp`);
      } catch {
        setSettingsError('failed to save daily goal');
      }
    },
    [settings],
  );

  const handleChangeThemeMode = useCallback(
    async (themeMode: ThemeMode) => {
      setSettingsError('');
      setResolvedTheme(applyThemeToDocument(themeMode));
      const nextSettings: Settings = {
        ...settings,
        themeMode,
      };
      setSettings(nextSettings);
      try {
        await saveSettings(nextSettings);
        setSettingsStatus(`theme set to ${themeMode}`);
      } catch {
        setSettingsError('failed to save theme');
      }
    },
    [settings],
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

  const primaryCourse = getPrimaryCourse();
  const homeSelection = useMemo(
    () => (primaryCourse ? selectHomeLesson(primaryCourse, progress) : undefined),
    [primaryCourse, progress],
  );
  const primaryLesson = homeSelection?.lesson;
  const nowIso = clockNow.toISOString();
  const dueReviewCount = countDueReviews(progress, nowIso, primaryCourse);
  const dailyGoal = getDailyGoalProgress(progress, settings, toLocalDateString(clockNow));
  const hasUnreadWhatsNew = settings.lastSeenWhatsNewVersion !== WHATS_NEW.appVersion;
  const exportNudge = shouldNudgeExport(settings, clockNow, progress);
  const missingPrereqs = useMemo(
    () =>
      primaryCourse && primaryLesson && homeSelection && !homeSelection.unlocked
        ? getMissingPrereqDetails(primaryCourse, progress, primaryLesson, clockNow)
        : [],
    [clockNow, homeSelection, primaryCourse, primaryLesson, progress],
  );
  const blockingDuePrereqs = missingPrereqs.filter((entry) => entry.isDueNow);
  const blockingWaitingPrereqs = missingPrereqs.filter(
    (entry) => !entry.isDueNow && entry.dueAt !== undefined,
  );
  const nextUpcoming = useMemo(
    () => getNextUpcomingReview(progress, primaryCourse, nowIso),
    [nowIso, primaryCourse, progress],
  );
  const canPractice = useMemo(
    () => Boolean(primaryCourse && hasPracticeableConcepts(progress, primaryCourse)),
    [primaryCourse, progress],
  );
  const practiceTargetIds =
    blockingWaitingPrereqs.length > 0
      ? blockingWaitingPrereqs.map((entry) => entry.conceptId)
      : undefined;
  const lessonBlocked = Boolean(
    homeSelection && (!homeSelection.unlocked || homeSelection.blockedByZeroHearts),
  );
  const courseMapModel = useMemo(
    () =>
      primaryCourse
        ? buildCourseMapModel(primaryCourse, progress, { now: clockNow })
        : undefined,
    [clockNow, primaryCourse, progress],
  );
  const inspectedNode = useMemo(
    () =>
      inspectedLessonId && courseMapModel
        ? (courseMapModel.nodes.find((node) => node.lessonId === inspectedLessonId) ?? null)
        : null,
    [courseMapModel, inspectedLessonId],
  );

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
                    onClick={() => setStatsOpen((open) => !open)}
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
                        data-testid="start-review-cta"
                        onClick={() => navigate({ name: 'review' })}
                      >
                        {`● ${dueReviewCount} due`}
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
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary map-cta-btn"
                    data-testid="start-lesson-cta"
                    disabled={lessonBlocked}
                    onClick={() =>
                      navigate({
                        name: 'lesson',
                        lessonId: primaryLesson?.id ?? 'u1-pulse-and-grid',
                      })
                    }
                  >
                    {homeSelection?.completed
                      ? '↺ replay'
                      : homeSelection && !homeSelection.unlocked
                        ? '! locked'
                        : homeSelection?.blockedByZeroHearts
                          ? '× 0♥'
                          : '▶ start'}
                  </button>
                </div>

                {homeSelection && !homeSelection.unlocked && missingPrereqs.length > 0 && (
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

            const bottomOverlay = inspectedNode ? (
              <NodeInspectorSheet
                node={inspectedNode}
                allNodes={courseMapModel.nodes}
                dueReviewCount={dueReviewCount}
                onClose={() => setInspectedLessonId(null)}
                onJumpToTower={(lessonId) => {
                  setInspectedLessonId(lessonId);
                  mapScrollSeqRef.current += 1;
                  setMapScrollRequest({ lessonId, seq: mapScrollSeqRef.current });
                }}
                onNavigate={navigate}
              />
            ) : (
              restingDock
            );

            return (
              <CourseMapView
                model={courseMapModel}
                resolvedTheme={resolvedTheme}
                inspectedLessonId={inspectedLessonId}
                hydrated={hydrated}
                onSelectTower={(lessonId) => {
                  setInspectedLessonId(lessonId);
                  setStatsOpen(false);
                }}
                onDismissInspect={() => setInspectedLessonId(null)}
                onMapBackgroundTap={() => setStatsOpen(false)}
                topOverlay={topOverlay}
                bottomOverlay={bottomOverlay}
                scrollRequest={mapScrollRequest}
              />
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
            course={primaryCourse}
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
              primaryCourse?.concepts.map((c) => [c.id, c.title.toLowerCase()]) ?? [],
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
              (id) => (primaryCourse?.pools[id]?.items.length ?? 0) > 0,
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

          <section className="card card-highlight" aria-label="send feedback">
            <h2 className="card-title">send feedback</h2>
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
          </section>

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
          </section>

          <section className="card" aria-label="feedback github settings">
            <h2 className="card-title">feedback upload</h2>
            <p className="card-subtitle">
              stored locally in indexeddb. use a fine-grained pat with contents: write on this repo
              only.
            </p>

            <label className="field">
              <span className="field-label">github pat</span>
              <input
                type="password"
                className="text-input"
                data-testid="settings-pat-input"
                value={draftPat}
                placeholder="github_pat_..."
                autoComplete="off"
                onChange={(e) => setDraftPat(e.target.value)}
              />
            </label>

            <label className="field">
              <span className="field-label">github owner</span>
              <input
                type="text"
                className="text-input"
                value={draftOwner}
                autoComplete="off"
                onChange={(e) => setDraftOwner(e.target.value)}
              />
            </label>

            <label className="field">
              <span className="field-label">github repo</span>
              <input
                type="text"
                className="text-input"
                value={draftRepo}
                autoComplete="off"
                onChange={(e) => setDraftRepo(e.target.value)}
              />
            </label>

            <button
              type="button"
              role="switch"
              aria-checked={draftCropDefault}
              data-testid="settings-crop-toggle"
              className={`toggle-btn ${draftCropDefault ? 'toggle-btn-on' : ''}`}
              onClick={() => setDraftCropDefault((prev) => !prev)}
            >
              <span>crop status bar by default</span>
              <span>{draftCropDefault ? '✓ on' : '○ off'}</span>
            </button>

            <button
              type="button"
              className="btn btn-primary btn-block"
              data-testid="settings-save-button"
              onClick={() => void handleSaveSettings()}
            >
              save settings
            </button>

            {settingsStatus && (
              <p className="status-message">{`✓ ${settingsStatus}`}</p>
            )}
            {settingsError && (
              <p className="status-message status-message-bad">{`× ${settingsError}`}</p>
            )}
          </section>

          <section className="card" aria-label="feedback outbox">
            <FeedbackOutboxPanel store={store} whatsNew={WHATS_NEW} />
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
                if (courseMapModel) {
                  mapScrollSeqRef.current += 1;
                  setMapScrollRequest({
                    lessonId: courseMapModel.focusLessonId,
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
