import type {
  CompiledWhatsNew,
  FeedbackOutboxEntry,
  FeedbackOutboxStatus,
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
  initialSource?: 'flag_button' | 'share_target';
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
  state: FeedbackOutboxStatus | 'shipped';
  shippedInVersion?: string;
}
