export type AppRoute =
  | { name: 'home' }
  | { name: 'lesson'; lessonId: string }
  | { name: 'review' }
  | { name: 'practice'; conceptIds?: string[] }
  | { name: 'sandbox' }
  | { name: 'settings' }
  | { name: 'whats-new' }
  | { name: 'dev' }
  | { name: 'playground' }
  | { name: 'feedback-share' };

const CONCEPT_SLUG_RE = /^[a-z0-9][a-z0-9-_]{1,63}$/;

export function parseHashRoute(hash: string): AppRoute {
  const normalized = hash.startsWith('#') ? hash.slice(1) : hash;
  const [rawPath, rawQuery = ''] = normalized.split('?');
  const cleanPath = (rawPath ?? '/').trim();

  if (cleanPath === '' || cleanPath === '/') {
    return { name: 'home' };
  }
  if (cleanPath === '/review') {
    return { name: 'review' };
  }
  if (cleanPath === '/practice') {
    const params = new URLSearchParams(rawQuery);
    const conceptsParam = params.get('concepts') ?? '';
    const conceptIds = conceptsParam
      .split(',')
      .map((part) => part.trim())
      .filter((part) => CONCEPT_SLUG_RE.test(part));
    return conceptIds.length > 0 ? { name: 'practice', conceptIds } : { name: 'practice' };
  }
  if (cleanPath === '/sandbox') {
    return { name: 'sandbox' };
  }
  if (cleanPath === '/settings') {
    return { name: 'settings' };
  }
  if (cleanPath === '/whats-new') {
    return { name: 'whats-new' };
  }
  if (cleanPath === '/dev') {
    return { name: 'dev' };
  }
  if (cleanPath === '/dev/playground') {
    return { name: 'playground' };
  }
  if (cleanPath === '/feedback-share') {
    return { name: 'feedback-share' };
  }

  const lessonMatch = /^\/lesson\/([a-z0-9][a-z0-9-_]{1,63})$/.exec(cleanPath);
  if (lessonMatch?.[1]) {
    return { name: 'lesson', lessonId: lessonMatch[1] };
  }

  return { name: 'home' };
}

export function routeToHash(route: AppRoute): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'lesson':
      return `#/lesson/${route.lessonId}`;
    case 'review':
      return '#/review';
    case 'practice':
      return route.conceptIds && route.conceptIds.length > 0
        ? `#/practice?concepts=${route.conceptIds.map(encodeURIComponent).join(',')}`
        : '#/practice';
    case 'sandbox':
      return '#/sandbox';
    case 'settings':
      return '#/settings';
    case 'whats-new':
      return '#/whats-new';
    case 'dev':
      return '#/dev';
    case 'playground':
      return '#/dev/playground';
    case 'feedback-share':
      return '#/feedback-share';
  }
}
