import {
  FeedbackDiagnosticsSchema,
  type FeedbackDiagnostics,
  type FeedbackOutboxAttachment,
  type SafeAreaInsets,
} from '../contract/index.ts';
import {
  bytesToBase64,
  computeStatusBarCropHeight,
  sanitizeAttachmentFilename,
} from './helpers.ts';
import type { FeedbackDiagnosticsContext } from './types.ts';

function parsePx(value: string): number {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function measureSafeAreaInsets(): SafeAreaInsets {
  if (typeof document === 'undefined' || !document.body) {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.position = 'fixed';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  probe.style.top = '0';
  probe.style.left = '0';
  probe.style.width = '0';
  probe.style.height = '0';
  probe.style.paddingTop = 'env(safe-area-inset-top, 0px)';
  probe.style.paddingRight = 'env(safe-area-inset-right, 0px)';
  probe.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)';
  probe.style.paddingLeft = 'env(safe-area-inset-left, 0px)';
  document.body.appendChild(probe);
  try {
    const style = window.getComputedStyle(probe);
    return {
      top: parsePx(style.paddingTop),
      right: parsePx(style.paddingRight),
      bottom: parsePx(style.paddingBottom),
      left: parsePx(style.paddingLeft),
    };
  } finally {
    probe.remove();
  }
}

export function collectFeedbackDiagnostics(
  context: FeedbackDiagnosticsContext,
): FeedbackDiagnostics {
  const hasWindow = typeof window !== 'undefined';
  const hasNavigator = typeof navigator !== 'undefined';
  const route =
    context.route.trim().length > 0
      ? context.route
      : hasWindow && window.location.hash.length > 0
        ? window.location.hash
        : '#/';
  const viewportWidth = hasWindow && window.innerWidth > 0 ? window.innerWidth : 410;
  const viewportHeight = hasWindow && window.innerHeight > 0 ? window.innerHeight : 914;
  const dpr = hasWindow && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
  const standalone =
    hasWindow && typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)').matches
      : false;
  const userAgent =
    hasNavigator && navigator.userAgent.trim().length > 0 ? navigator.userAgent : undefined;

  return FeedbackDiagnosticsSchema.parse({
    appVersion: context.appVersion || '0.0.0',
    route,
    courseId: context.courseId,
    lessonId: context.lessonId,
    stepId: context.stepId,
    itemContentHash: context.itemContentHash,
    itemAttempts: context.itemAttempts ?? {},
    viewport: { width: viewportWidth, height: viewportHeight },
    dpr,
    safeAreaInsets: measureSafeAreaInsets(),
    userAgent,
    standalone,
  });
}

function chooseCanvasMimeType(originalType: string): string {
  const normalized = originalType.toLowerCase();
  if (normalized === 'image/jpeg' || normalized === 'image/jpg') return 'image/jpeg';
  if (normalized === 'image/webp') return 'image/webp';
  return 'image/png';
}

function stripDataUrlPrefix(dataUrl: string): string {
  const commaIndex = dataUrl.indexOf(',');
  return commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : dataUrl;
}

async function decodeImage(
  file: File,
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, cropY: number) => void; dispose: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, cropY) => {
          ctx.drawImage(
            bitmap,
            0,
            cropY,
            bitmap.width,
            bitmap.height - cropY,
            0,
            0,
            bitmap.width,
            bitmap.height - cropY,
          );
        },
        dispose: () => {
          bitmap.close();
        },
      };
    } catch {
      // Fall through to HTMLImageElement for formats/environments where createImageBitmap rejects.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image attachment.'));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, cropY) => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        ctx.drawImage(img, 0, cropY, w, h - cropY, 0, 0, w, h - cropY);
      },
      dispose: () => {
        URL.revokeObjectURL(objectUrl);
      },
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export async function processImageFile(
  file: File,
  index: number,
  cropStatusBar: boolean,
): Promise<FeedbackOutboxAttachment> {
  const mimeType = file.type && file.type.length > 0 ? file.type : 'image/png';
  const filename = sanitizeAttachmentFilename(file.name, index, mimeType);

  if (cropStatusBar && typeof document !== 'undefined') {
    try {
      const decoded = await decodeImage(file);
      try {
        const dpr = typeof window !== 'undefined' && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
        const cropY = computeStatusBarCropHeight(decoded.height, dpr);
        if (cropY > 0 && decoded.width > 0 && decoded.height > cropY) {
          const canvas = document.createElement('canvas');
          canvas.width = decoded.width;
          canvas.height = decoded.height - cropY;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            decoded.draw(ctx, cropY);
            const outputMime = chooseCanvasMimeType(mimeType);
            const quality = outputMime === 'image/jpeg' || outputMime === 'image/webp' ? 0.92 : undefined;
            const dataUrl = canvas.toDataURL(outputMime, quality);
            const base64Data = stripDataUrlPrefix(dataUrl);
            if (base64Data.length > 0) {
              return {
                filename: sanitizeAttachmentFilename(file.name, index, outputMime),
                mimeType: outputMime,
                croppedStatusBar: true,
                base64Data,
              };
            }
          }
        }
      } finally {
        decoded.dispose();
      }
    } catch {
      // Keep original image bytes honestly marked uncropped if canvas cropping is unavailable.
    }
  }

  const buffer = await file.arrayBuffer();
  return {
    filename,
    mimeType,
    croppedStatusBar: false,
    base64Data: bytesToBase64(new Uint8Array(buffer)),
  };
}
