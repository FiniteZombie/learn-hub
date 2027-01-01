export type AppRoute =
  | { name: 'home' }
  | { name: 'lesson'; lessonId: string }
  | { name: 'review'; conceptIds?: string[]; courseId?: string }
  | { name: 'practice'; conceptIds?: string[]; courseId?: string }
  | { name: 'sandbox' }
  | { name: 'settings' }
  | { name: 'settings-feedback' }
  | { name: 'whats-new' }
  | { name: 'dev' }
  | { name: 'dev-map' }
  | { name: 'playground' }
  | { name: 'feedback-share' };

const CONCEPT_SLUG_RE = /^[a-z0-9][a-z0-9-_]{1,63}$/;

function parseConceptIdsQuery(rawQuery: string): string[] {
  const params = new URLSearchParams(rawQuery);
  const conceptsParam = params.get('concepts') ?? '';
  const seen = new Set<string>();
  const conceptIds: string[] = [];
  for (const part of conceptsParam.split(',')) {
    const trimmed = part.trim();
    if (CONCEPT_SLUG_RE.test(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      conceptIds.push(trimmed);
    }
  }
  return conceptIds;
}

function parseCourseIdQuery(rawQuery: string): string | undefined {
  const params = new URLSearchParams(rawQuery);
  const raw = (params.get('course') ?? '').trim();
  return CONCEPT_SLUG_RE.test(raw) ? raw : undefined;
}

function buildReviewPracticeHash(
  basePath: '#/review' | '#/practice',
  conceptIds?: string[],
  courseId?: string,
): string {
  const params: string[] = [];
  if (courseId && CONCEPT_SLUG_RE.test(courseId)) {
    params.push(`course=${encodeURIComponent(courseId)}`);
  }
  if (conceptIds && conceptIds.length > 0) {
    params.push(`concepts=${conceptIds.map(encodeURIComponent).join(',')}`);
  }
  return params.length > 0 ? `${basePath}?${params.join('&')}` : basePath;
}

export function parseHashRoute(hash: string): AppRoute {
  const normalized = hash.startsWith('#') ? hash.slice(1) : hash;
  const [rawPath, rawQuery = ''] = normalized.split('?');
  const cleanPath = (rawPath ?? '/').trim();

  if (cleanPath === '' || cleanPath === '/') {
    return { name: 'home' };
  }
  if (cleanPath === '/review') {
    const conceptIds = parseConceptIdsQuery(rawQuery);
    const courseId = parseCourseIdQuery(rawQuery);
    return {
      name: 'review',
      ...(conceptIds.length > 0 ? { conceptIds } : {}),
      ...(courseId ? { courseId } : {}),
    };
  }
  if (cleanPath === '/practice') {
    const conceptIds = parseConceptIdsQuery(rawQuery);
    const courseId = parseCourseIdQuery(rawQuery);
    return {
      name: 'practice',
      ...(conceptIds.length > 0 ? { conceptIds } : {}),
      ...(courseId ? { courseId } : {}),
    };
  }
  if (cleanPath === '/sandbox') {
    return { name: 'sandbox' };
  }
  if (cleanPath === '/settings') {
    return { name: 'settings' };
  }
  if (cleanPath === '/settings/feedback') {
    return { name: 'settings-feedback' };
  }
  if (cleanPath === '/whats-new') {
    return { name: 'whats-new' };
  }
  if (cleanPath === '/dev') {
    return { name: 'dev' };
  }
  if (cleanPath === '/dev/map') {
    return { name: 'dev-map' };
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
      return buildReviewPracticeHash('#/review', route.conceptIds, route.courseId);
    case 'practice':
      return buildReviewPracticeHash('#/practice', route.conceptIds, route.courseId);
    case 'sandbox':
      return '#/sandbox';
    case 'settings':
      return '#/settings';
    case 'settings-feedback':
      return '#/settings/feedback';
    case 'whats-new':
      return '#/whats-new';
    case 'dev':
      return '#/dev';
    case 'dev-map':
      return '#/dev/map';
    case 'playground':
      return '#/dev/playground';
    case 'feedback-share':
      return '#/feedback-share';
  }
}
