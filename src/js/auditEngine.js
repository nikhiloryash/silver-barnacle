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
    const raw = String(item.path).trim();
    if (/^https?:\/\//i.test(raw) || raw.startsWith('data:')) {
      return raw;
    }
    if (raw.startsWith('/profile-archive/')) {
      return `./public${raw}`;
    }
    if (raw.startsWith('profile-archive/')) {
      return `./public/${raw}`;
    }
    if (raw.startsWith('/public/')) {
      return `.${raw}`;
    }
    return raw.startsWith('./') || raw.startsWith('/') ? raw : `./${raw}`;
  }
  return `${ARCHIVE_BASE_PATH}/${encodeURIComponent(item.filename || '')}`;
}

/**
 * Returns an alternate media path if the host maps public/ to the web root.
 * @param {{ path?: string }} item
 * @returns {string}
 */
export function buildFallbackMediaPath(item) {
  if (!item?.path) return '';
  const raw = String(item.path).trim();
  const primary = buildMediaPath(item);
  return raw !== primary ? raw : '';
}

/**
 * Formats a date string into a concise display label (e.g., "Dec 30, 2026").
 * @param {string} dateInput
 * @returns {{ shortDate: string, isoDate: string }}
 */
export function formatShortDate(dateInput) {
  if (!dateInput) {
    return { shortDate: '', isoDate: '' };
  }
  const raw = String(dateInput).trim();
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00Z` : raw;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    return { shortDate: raw, isoDate: raw };
  }
  const shortDate = date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  return {
    shortDate,
    isoDate: date.toISOString().slice(0, 10),
  };
}

const MEDIA_COLLECTION_KEYS = [
  'images',
  'photos',
  'mediaArchive',
  'media',
  'assets',
  'archive',
  'plates',
  'files',
];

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

function parseDateMs(value) {
  if (!value) return NaN;
  const raw = String(value).trim();
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00Z` : raw;
  return Date.parse(normalized);
}

function compareMediaNewestFirst(a, b) {
  const timeA = parseDateMs(a.capturedAt);
  const timeB = parseDateMs(b.capturedAt);
  if (!Number.isNaN(timeA) && !Number.isNaN(timeB) && timeA !== timeB) {
    return timeB - timeA;
  }
  if (a.version !== null && b.version !== null && a.version !== b.version) {
    return b.version - a.version;
  }
  return b.orderIndex - a.orderIndex;
}

/**
 * Normalizes profile-history JSON payloads into a clean gallery structure.
 * @param {unknown} rawData
 * @returns {{ account: { currentHandle: string, subjectName: string }, mediaArchive: Array<object> }}
 */
export function normalizeProfileHistory(rawData) {
  const unwrapped =
    rawData &&
    typeof rawData === 'object' &&
    !Array.isArray(rawData) &&
    rawData.data &&
    typeof rawData.data === 'object' &&
    !rawData.images &&
    !rawData.mediaArchive
      ? rawData.data
      : rawData;

  if (!unwrapped || typeof unwrapped !== 'object') {
    throw new Error('JSON root must be an object or array.');
  }

  let rawMedia = [];
  if (Array.isArray(unwrapped)) {
    rawMedia = unwrapped;
  } else {
    for (const key of MEDIA_COLLECTION_KEYS) {
      if (key in unwrapped && unwrapped[key] !== undefined && unwrapped[key] !== null) {
        const collection = coerceCollection(unwrapped[key]);
        if (collection) {
          rawMedia = collection;
          break;
        }
      }
    }
  }

  const mediaArchive = rawMedia
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => {
      const filename =
        item.filename || item.file || (item.path ? String(item.path).split('/').pop() : '');
      const version = Number.isFinite(Number(item.version)) ? Number(item.version) : null;
      return {
        id:
          item.id ||
          item.assetId ||
          (version !== null ? `photo-v${version}` : `photo-${String(idx + 1).padStart(2, '0')}`),
        version,
        orderIndex: idx,
        filename,
        path: item.path || undefined,
        title:
          item.title ||
          item.name ||
          (version !== null ? `Photo v${version}` : filename || `Photo ${idx + 1}`),
        badge: item.badge || item.emoji || '',
        capturedAt: item.date || item.capturedAt || item.timestamp || item.createdAt || '',
      };
    })
    .filter((item) => item.path || item.filename)
    .sort(compareMediaNewestFirst);

  const rawAccount =
    (!Array.isArray(unwrapped) &&
      ((unwrapped.account && typeof unwrapped.account === 'object' && unwrapped.account) ||
        (unwrapped.profile && typeof unwrapped.profile === 'object' && unwrapped.profile) ||
        (unwrapped.user && typeof unwrapped.user === 'object' && unwrapped.user))) ||
    {};

  const rawHandle =
    rawAccount.currentHandle ||
    rawAccount.handle ||
    rawAccount.username ||
    (!Array.isArray(unwrapped) ? unwrapped.username || unwrapped.handle : '') ||
    '';
  const currentHandle =
    rawHandle && !String(rawHandle).startsWith('@') ? `@${rawHandle}` : String(rawHandle || '');

  const subjectName =
    rawAccount.subjectName ||
    rawAccount.displayName ||
    rawAccount.name ||
    currentHandle ||
    'Gallery';

  return {
    account: {
      currentHandle,
      subjectName,
    },
    mediaArchive,
  };
}
