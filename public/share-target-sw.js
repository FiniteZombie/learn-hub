const SHARE_CACHE_NAME = 'learn-hub-share-target-v1';
const SHARE_META_PATH = '/__learn_hub_share__/meta.json';

function isImageBlob(value) {
  return (
    value &&
    typeof value === 'object' &&
    typeof value.arrayBuffer === 'function' &&
    typeof value.size === 'number' &&
    (typeof value.type !== 'string' ||
      value.type.length === 0 ||
      value.type.startsWith('image/'))
  );
}

async function clearPreviousShare(cache) {
  const keys = await cache.keys();
  await Promise.all(
    keys
      .filter((req) => new URL(req.url).pathname.startsWith('/__learn_hub_share__/'))
      .map((req) => cache.delete(req)),
  );
}

async function handleShareTargetPost(request) {
  try {
    const formData = await request.formData();
    const collected = [];
    const seen = new Set();

    const addIfImage = (entry) => {
      if (isImageBlob(entry) && !seen.has(entry)) {
        seen.add(entry);
        collected.push(entry);
      }
    };

    for (const item of formData.getAll('images')) {
      addIfImage(item);
    }
    for (const [, value] of formData.entries()) {
      addIfImage(value);
    }

    const cache = await caches.open(SHARE_CACHE_NAME);
    await clearPreviousShare(cache);

    const files = [];
    for (let i = 0; i < collected.length; i += 1) {
      const file = collected[i];
      const key = `/__learn_hub_share__/img-${i}`;
      const type = file.type || 'image/png';
      const name = typeof file.name === 'string' && file.name.length > 0 ? file.name : `shared-${i + 1}.png`;
      await cache.put(
        key,
        new Response(file, {
          headers: { 'Content-Type': type },
        }),
      );
      files.push({ key, name, type });
    }

    await cache.put(
      SHARE_META_PATH,
      new Response(JSON.stringify({ files }), {
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  } catch {
    // Always complete redirect so Android share sheet does not hang on storage errors.
  }

  return Response.redirect(new URL('./?shared=1#/feedback-share', self.location.href).href, 303);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'POST') return;
  const url = new URL(request.url);
  if (!url.searchParams.has('share-target')) return;
  event.respondWith(handleShareTargetPost(request));
});
