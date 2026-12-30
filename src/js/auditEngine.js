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

const REVISION_COLLECTION_KEYS = [
  'revisions',
  'history',
  'versions',
  'snapshots',
  'entries',
  'events',
  'logs',
  'auditLog',
  'records',
  'items',
];

const MEDIA_COLLECTION_KEYS = [
  'mediaArchive',
  'media',
  'assets',
  'archive',
  'plates',
  'files',
];

const META_FIELDS = new Set([
  'id',
  'revisionId',
  'revisionNumber',
  'timestamp',
  'date',
  'updatedAt',
  'createdAt',
  'capturedAt',
  'eventType',
  'type',
  'eventLabel',
  'label',
  'title',
  'summary',
  'description',
  'note',
  'reason',
  'checksum',
  'actor',
  'changes',
  'attachedMediaIds',
  'mediaIds',
  'media',
  'attachments',
  'snapshot',
  'profile',
  'data',
]);

function coerceCollection(candidate) {
  if (Array.isArray(candidate)) return candidate;
  if (candidate && typeof candidate === 'object') {
    return Object.entries(candidate)
      .map(([key, value]) =>
        value && typeof value === 'object' ? { id: value.id || key, ...value } : null
      )
      .filter(Boolean);
  }
  return null;
}

function extractRawRevisions(rawData) {
  if (Array.isArray(rawData)) return rawData;
  if (!rawData || typeof rawData !== 'object') {
    throw new Error('JSON root must be an object or array of revisions.');
  }

  for (const key of REVISION_COLLECTION_KEYS) {
    if (key in rawData && rawData[key] !== undefined && rawData[key] !== null) {
      const collection = coerceCollection(rawData[key]);
      if (collection) return collection;
    }
  }

  if (
    rawData.displayName ||
    rawData.name ||
    rawData.handle ||
    rawData.username ||
    rawData.email ||
    rawData.bio
  ) {
    return [rawData];
  }

  return [];
}

function extractSnapshot(entry) {
  if (entry.snapshot && typeof entry.snapshot === 'object' && !Array.isArray(entry.snapshot)) {
    return { ...entry.snapshot };
  }
  if (entry.profile && typeof entry.profile === 'object' && !Array.isArray(entry.profile)) {
    return { ...entry.profile };
  }
  if (entry.data && typeof entry.data === 'object' && !Array.isArray(entry.data)) {
    return { ...entry.data };
  }
  const snapshot = {};
  for (const [key, value] of Object.entries(entry)) {
    if (!META_FIELDS.has(key)) {
      snapshot[key] = value;
    }
  }
  return snapshot;
}

/**
 * Normalizes standard or custom profile-history JSON payloads into the expected ledger shape.
 * @param {unknown} rawData
 * @returns {{ schemaVersion: string, account: object, revisions: Array<object>, mediaArchive: Array<object> }}
 */
export function normalizeProfileHistory(rawData) {
  const unwrapped =
    rawData &&
    typeof rawData === 'object' &&
    !Array.isArray(rawData) &&
    rawData.data &&
    typeof rawData.data === 'object' &&
    !rawData.revisions &&
    !rawData.history &&
    !rawData.versions &&
    !rawData.snapshots
      ? rawData.data
      : rawData;

  const rawRevisions = extractRawRevisions(unwrapped);
  const baseObj =
    unwrapped && typeof unwrapped === 'object' && !Array.isArray(unwrapped) ? unwrapped : {};

  let rawMedia = [];
  for (const key of MEDIA_COLLECTION_KEYS) {
    if (key in baseObj && baseObj[key] !== undefined && baseObj[key] !== null) {
      const collection = coerceCollection(baseObj[key]);
      if (collection) {
        rawMedia = collection;
        break;
      }
    }
  }

  const normalizedRevisions = rawRevisions
    .filter((entry) => entry && typeof entry === 'object')
    .map((entry, idx) => {
      const revNum = Number.isFinite(Number(entry.revisionNumber))
        ? Number(entry.revisionNumber)
        : idx + 1;
      const timestamp =
        entry.timestamp || entry.updatedAt || entry.createdAt || entry.date || entry.capturedAt || '';
      const actor =
        typeof entry.actor === 'string'
          ? { type: 'user', label: entry.actor, sessionIp: '—', client: '—' }
          : entry.actor && typeof entry.actor === 'object'
            ? entry.actor
            : { type: 'system', label: 'Archive Record', sessionIp: '—', client: '—' };

      return {
        id: entry.id || entry.revisionId || `rev-${String(revNum).padStart(3, '0')}`,
        revisionNumber: revNum,
        timestamp,
        eventType: entry.eventType || entry.type || (idx === 0 ? 'account_created' : 'identity_update'),
        eventLabel:
          entry.eventLabel || entry.label || entry.title || entry.eventType || `Revision ${revNum}`,
        summary:
          entry.summary || entry.description || entry.note || entry.reason || 'Recorded profile snapshot.',
        checksum: entry.checksum || '—',
        actor,
        snapshot: extractSnapshot(entry),
        changes: Array.isArray(entry.changes) ? entry.changes : null,
        attachedMediaIds: Array.isArray(entry.attachedMediaIds)
          ? entry.attachedMediaIds
          : Array.isArray(entry.mediaIds)
            ? entry.mediaIds
            : [],
      };
    })
    .sort((a, b) => a.revisionNumber - b.revisionNumber);

  for (let i = 0; i < normalizedRevisions.length; i += 1) {
    const rev = normalizedRevisions[i];
    if (!rev.changes) {
      if (i === 0) {
        rev.changes = Object.entries(rev.snapshot)
          .filter(([, value]) => value !== null && value !== undefined)
          .map(([field, newValue]) => ({
            field,
            action: 'added',
            previousValue: null,
            newValue,
            reason: 'Initial recorded state',
          }));
      } else {
        rev.changes = computeSnapshotDiff(normalizedRevisions[i - 1], rev);
      }
    }
  }

  const mediaArchive = rawMedia
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => {
      const filename =
        item.filename || item.file || (item.path ? String(item.path).split('/').pop() : '');
      return {
        id: item.id || item.assetId || `plate-${String(idx + 1).padStart(2, '0')}`,
        plateCode: item.plateCode || `PLATE ${String(idx + 1).padStart(2, '0')}`,
        filename,
        path: item.path || undefined,
        title: item.title || item.name || filename || `Archived Plate ${idx + 1}`,
        category: item.category || item.type || 'avatar',
        status: item.status || 'archived',
        capturedAt: item.capturedAt || item.timestamp || item.date || '',
        revisionId: item.revisionId || '',
        dimensions: item.dimensions || '—',
        mimeType: item.mimeType || 'image/*',
        sha256: item.sha256 || '—',
        caption: item.caption || item.description || '',
      };
    });

  const latestSnap = normalizedRevisions[normalizedRevisions.length - 1]?.snapshot || {};
  const earliestTs = normalizedRevisions[0]?.timestamp || '';
  const latestTs = normalizedRevisions[normalizedRevisions.length - 1]?.timestamp || earliestTs;
  const rawAccount =
    (baseObj.account && typeof baseObj.account === 'object' && baseObj.account) ||
    (baseObj.profile && typeof baseObj.profile === 'object' && baseObj.profile) ||
    (baseObj.user && typeof baseObj.user === 'object' && baseObj.user) ||
    {};

  const account = {
    accountId: rawAccount.accountId || rawAccount.id || 'acct_archive',
    subjectName:
      rawAccount.subjectName ||
      rawAccount.displayName ||
      rawAccount.name ||
      latestSnap.displayName ||
      latestSnap.name ||
      'Profile Archive',
    currentHandle:
      rawAccount.currentHandle || rawAccount.handle || rawAccount.username || latestSnap.handle || '',
    createdAt: rawAccount.createdAt || earliestTs,
    archiveExportedAt: rawAccount.archiveExportedAt || rawAccount.exportedAt || latestTs,
    archiveRoot: rawAccount.archiveRoot || 'public/profile-archive',
    archiveNotes:
      rawAccount.archiveNotes ||
      rawAccount.notes ||
      'Account audit ledger and archived media contact sheet.',
  };

  return {
    schemaVersion: baseObj.schemaVersion || '1.0.0',
    account,
    revisions: normalizedRevisions,
    mediaArchive,
  };
}
