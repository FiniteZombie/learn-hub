import type {
  CompiledWhatsNew,
  FeedbackKind,
  FeedbackOutboxEntry,
  FeedbackOutboxStatus,
  FeedbackSource,
  FeedbackTriageStatus,
  Settings,
} from '../contract/index.ts';

export interface FeedbackDiagnosticsContext {
  appVersion: string;
  route: string;
  courseId?: string;
  lessonId?: string;
  stepId?: string;
  itemContentHash?: string;
  itemAttempts?: Record<string, number>;
}

export interface FeedbackStoreAdapter {
  getSettings: () => Promise<Settings>;
  listOutbox: () => Promise<FeedbackOutboxEntry[]>;
  putOutbox: (entry: FeedbackOutboxEntry) => Promise<void>;
  onAnswerSeemsWrong?: (context: {
    lessonId?: string;
    stepId?: string;
    itemContentHash?: string;
  }) => void | Promise<void>;
}

export interface FeedbackFlagButtonProps {
  onOpen: () => void;
  pendingCount?: number;
}

export interface FeedbackSheetProps {
  open: boolean;
  initialKind?: FeedbackKind;
  initialSource?: FeedbackSource;
  initialFiles?: File[];
  onClose: () => void;
  diagnosticsContext: FeedbackDiagnosticsContext;
  store: FeedbackStoreAdapter;
  onSubmitted?: (entry: FeedbackOutboxEntry) => void;
}

export interface FeedbackOutboxPanelProps {
  store: FeedbackStoreAdapter;
  whatsNew: CompiledWhatsNew;
}

export interface DisplayFeedbackStatus {
  state: FeedbackOutboxStatus | FeedbackTriageStatus | 'shipped';
  shippedInVersion?: string;
}

export type AntigravityJobMode = 'triage' | 'dev' | 'both';

export interface SyncTriageStatusResult {
  entries: FeedbackOutboxEntry[];
  checked: boolean;
  error?: string;
}

export interface AntigravityJobSheetProps {
  open: boolean;
  onClose: () => void;
  entries: FeedbackOutboxEntry[];
  whatsNew: CompiledWhatsNew;
  store: FeedbackStoreAdapter;
  onOutboxSynced?: (entries: FeedbackOutboxEntry[]) => void;
  onLaunchDeepLink?: (url: string) => void;
}
