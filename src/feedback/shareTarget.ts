import { SHARE_TARGET_CACHE_NAME, SHARE_TARGET_META_PATH } from './helpers.ts';

interface SharedMeta {
  files?: Array<{
    key: string;
    name: string;
    type: string;
  }>;
}

export async function consumeSharedImages(): Promise<File[]> {
  if (typeof window === 'undefined' || !('caches' in window) || !window.caches) {
    return [];
  }

  try {
    const cache = await window.caches.open(SHARE_TARGET_CACHE_NAME);
    const metaResponse = await cache.match(SHARE_TARGET_META_PATH);
    if (!metaResponse) {
      return [];
    }

    const meta = (await metaResponse.json()) as SharedMeta;
    const descriptors = Array.isArray(meta.files) ? meta.files : [];
    const files: File[] = [];

    for (let i = 0; i < descriptors.length; i += 1) {
      const descriptor = descriptors[i];
      if (!descriptor) continue;
      const imageResponse = await cache.match(descriptor.key);
      if (imageResponse) {
        const blob = await imageResponse.blob();
        const type = descriptor.type || blob.type || 'image/png';
        const name = descriptor.name || `shared-${i + 1}.png`;
        files.push(new File([blob], name, { type }));
      }
      await cache.delete(descriptor.key);
    }

    await cache.delete(SHARE_TARGET_META_PATH);
    return files;
  } catch {
    return [];
  }
}
