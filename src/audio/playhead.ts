import { PLAYHEAD_RING_CAPACITY } from './types.ts';
import type {
  PlayheadDomTargets,
  PlayheadElementLike,
  ScheduledStepEvent,
} from './types.ts';

export class StepRingBuffer {
  private readonly buffer: Array<ScheduledStepEvent | undefined>;
  private readonly capacity: number;
  private head = 0;
  private tail = 0;
  private count = 0;

  constructor(capacity = PLAYHEAD_RING_CAPACITY) {
    this.capacity = Math.max(1, capacity);
    this.buffer = new Array<ScheduledStepEvent | undefined>(this.capacity);
  }

  push(event: ScheduledStepEvent): void {
    this.buffer[this.tail] = event;
    this.tail = (this.tail + 1) % this.capacity;
    if (this.count === this.capacity) {
      this.head = (this.head + 1) % this.capacity;
    } else {
      this.count += 1;
    }
  }

  drainUpTo(currentTime: number): ScheduledStepEvent | null {
    let latest: ScheduledStepEvent | null = null;
    while (this.count > 0) {
      const candidate = this.buffer[this.head];
      if (!candidate || candidate.time > currentTime) {
        break;
      }
      this.buffer[this.head] = undefined;
      this.head = (this.head + 1) % this.capacity;
      this.count -= 1;
      latest = candidate;
    }
    return latest;
  }

  clear(): void {
    this.buffer.fill(undefined);
    this.head = 0;
    this.tail = 0;
    this.count = 0;
  }

  size(): number {
    return this.count;
  }
}

export interface PlayheadSchedulerHooks {
  requestAnimationFrame: (cb: (timestamp: number) => void) => number;
  cancelAnimationFrame: (id: number) => void;
}

export class PlayheadTracker {
  private readonly ringBuffer: StepRingBuffer;
  private readonly getCurrentTime: () => number | null;
  private readonly hooks: PlayheadSchedulerHooks;
  private readonly targets = new Set<PlayheadDomTargets>();
  private readonly activeStepElements = new Set<PlayheadElementLike>();
  private rafId: number | null = null;
  private lastGlobalStep = -1;
  private lastBarIndex: 0 | 1 | null = null;

  constructor(
    ringBuffer: StepRingBuffer,
    getCurrentTime: () => number | null,
    hooks?: Partial<PlayheadSchedulerHooks>,
  ) {
    this.ringBuffer = ringBuffer;
    this.getCurrentTime = getCurrentTime;
    this.hooks = {
      requestAnimationFrame:
        hooks?.requestAnimationFrame ??
        ((cb) => (typeof window !== 'undefined' ? window.requestAnimationFrame(cb) : 0)),
      cancelAnimationFrame:
        hooks?.cancelAnimationFrame ??
        ((id) => {
          if (typeof window !== 'undefined') {
            window.cancelAnimationFrame(id);
          }
        }),
    };
  }

  attach(target: PlayheadDomTargets): () => void {
    this.targets.add(target);
    return () => {
      this.clearTargetClasses(target);
      this.targets.delete(target);
    };
  }

  start(): void {
    if (this.rafId !== null) {
      return;
    }
    const tick = (): void => {
      this.rafId = null;
      this.flushFrame();
      this.rafId = this.hooks.requestAnimationFrame(tick);
    };
    this.rafId = this.hooks.requestAnimationFrame(tick);
  }

  // Exposed for deterministic frame stepping in unit tests.
  flushFrame(): ScheduledStepEvent | null {
    const now = this.getCurrentTime();
    if (now === null) {
      return null;
    }
    const due = this.ringBuffer.drainUpTo(now);
    if (!due || due.globalStep === this.lastGlobalStep) {
      return null;
    }
    this.applyStep(due);
    return due;
  }

  stop(): void {
    if (this.rafId !== null) {
      this.hooks.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.ringBuffer.clear();
    const wasActive = this.lastGlobalStep !== -1 || this.lastBarIndex !== null;
    this.lastGlobalStep = -1;
    this.lastBarIndex = null;

    for (const el of this.activeStepElements) {
      el.classList.remove('is-playhead');
    }
    this.activeStepElements.clear();

    for (const target of this.targets) {
      this.clearTargetClasses(target);
      if (wasActive) {
        target.onStepChange?.(null);
      }
    }
  }

  private applyStep(event: ScheduledStepEvent): void {
    this.lastGlobalStep = event.globalStep;
    this.lastBarIndex = event.barIndex;

    for (const el of this.activeStepElements) {
      el.classList.remove('is-playhead');
    }
    this.activeStepElements.clear();

    for (const target of this.targets) {
      if (target.getStepElements) {
        for (const el of target.getStepElements(event.stepInBar, event.barIndex)) {
          if (el) {
            el.classList.add('is-playhead');
            this.activeStepElements.add(el);
          }
        }
      }
      if (target.rootElement) {
        target.rootElement.classList.remove('is-bar1', 'is-bar2');
        target.rootElement.classList.add(event.barIndex === 1 ? 'is-bar2' : 'is-bar1');
      }
      if (target.bar1Element) {
        if (event.barIndex === 0) {
          target.bar1Element.classList.add('is-playhead');
        } else {
          target.bar1Element.classList.remove('is-playhead');
        }
      }
      if (target.bar2Element) {
        if (event.barIndex === 1) {
          target.bar2Element.classList.add('is-playhead');
        } else {
          target.bar2Element.classList.remove('is-playhead');
        }
      }
      target.onStepChange?.(event);
    }
  }

  private clearTargetClasses(target: PlayheadDomTargets): void {
    if (target.rootElement) {
      target.rootElement.classList.remove('is-bar1', 'is-bar2');
    }
    if (target.bar1Element) {
      target.bar1Element.classList.remove('is-playhead');
    }
    if (target.bar2Element) {
      target.bar2Element.classList.remove('is-playhead');
    }
  }
}
