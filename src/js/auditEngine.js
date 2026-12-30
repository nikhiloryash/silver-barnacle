export const ARCHIVE_BASE_PATH = './public/profile-archive';

/**
 * Escapes HTML special characters for safe template rendering.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Resolves an archived media entry to its static public/profile-archive URL.
 * @param {{ filename?: string, path?: string }} item
 * @returns {string}
 */
export function buildMediaPath(item) {
  if (!item) return '';
  if (item.path) {
    return item.path.startsWith('./') || item.path.startsWith('/')
      ? item.path
      : `./${item.path}`;
  }
  return `${ARCHIVE_BASE_PATH}/${encodeURIComponent(item.filename || '')}`;
}

/**
 * Formats a numeric revision number as REV-01, REV-02, etc.
 * @param {number} revisionNumber
 * @returns {string}
 */
export function formatRevisionCode(revisionNumber) {
  return `REV-${String(revisionNumber).padStart(2, '0')}`;
}

/**
 * Formats an ISO timestamp into readable date and UTC archival string.
 * @param {string} isoString
 * @returns {{ shortDate: string, fullDate: string, utcTime: string }}
 */
export function formatTimestamp(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return { shortDate: isoString, fullDate: isoString, utcTime: isoString };
  }
  const shortDate = date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    timeZone: 'UTC',
  });
  const fullDate = date.toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'long',
    day: '2-digit',
    timeZone: 'UTC',
  });
  const utcTime = `${date.toISOString().slice(0, 19).replace('T', ' ')} UTC`;
  return { shortDate, fullDate, utcTime };
}

/**
 * Formats a nullable profile field value for display.
 * @param {unknown} value
 * @returns {string}
 */
export function formatFieldValue(value) {
  if (value === null || value === undefined || value === '') {
    return '— (unset)';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

/**
 * Filters and sorts audit revisions by event category, search query, and order.
 * @param {Array<object>} revisions
 * @param {{ eventType: string, query: string, newestFirst: boolean }} criteria
 * @returns {Array<object>}
 */
export function filterRevisions(revisions, { eventType, query, newestFirst }) {
  const normalizedQuery = (query || '').trim().toLowerCase();

  const matches = revisions.filter((rev) => {
    if (eventType !== 'all' && rev.eventType !== eventType) {
      return false;
    }
    if (!normalizedQuery) return true;

    const searchableParts = [
      rev.id,
      formatRevisionCode(rev.revisionNumber),
      rev.eventType,
      rev.eventLabel,
      rev.summary,
      rev.checksum,
      rev.actor?.label,
      rev.actor?.sessionIp,
      rev.actor?.client,
      ...(rev.changes || []).flatMap((ch) => [
        ch.field,
        ch.action,
        ch.previousValue,
        ch.newValue,
        ch.reason,
      ]),
    ];

    return searchableParts
      .filter((part) => part !== null && part !== undefined)
      .some((part) => String(part).toLowerCase().includes(normalizedQuery));
  });

  return [...matches].sort((a, b) =>
    newestFirst ? b.revisionNumber - a.revisionNumber : a.revisionNumber - b.revisionNumber
  );
}

/**
 * Filters archived media plates by category and lifecycle status.
 * @param {Array<object>} mediaArchive
 * @param {{ category: string, status: string }} criteria
 * @returns {Array<object>}
 */
export function filterMedia(mediaArchive, { category, status }) {
  return mediaArchive.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (status !== 'all' && item.status !== status) return false;
    return true;
  });
}

/**
 * Computes field-level diffs between any two revision snapshots.
 * @param {object} baseRevision
 * @param {object} targetRevision
 * @returns {Array<{ field: string, action: string, previousValue: unknown, newValue: unknown }>}
 */
export function computeSnapshotDiff(baseRevision, targetRevision) {
  const baseSnap = baseRevision?.snapshot || {};
  const targetSnap = targetRevision?.snapshot || {};
  const orderedKeys = Array.from(
    new Set([...Object.keys(baseSnap), ...Object.keys(targetSnap)])
  );

  const diffs = [];
  for (const field of orderedKeys) {
    const prev = baseSnap[field] ?? null;
    const next = targetSnap[field] ?? null;
    if (JSON.stringify(prev) === JSON.stringify(next)) continue;

    let action = 'modified';
    if (prev === null && next !== null) action = 'added';
    else if (prev !== null && next === null) action = 'removed';

    diffs.push({
      field,
      action,
      previousValue: prev,
      newValue: next,
    });
  }
  return diffs;
}
