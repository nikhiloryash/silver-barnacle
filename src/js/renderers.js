import {
  buildFallbackMediaPath,
  buildMediaPath,
  escapeHtml,
  formatShortDate,
} from './auditEngine.js';

/**
 * Renders the minimal gallery header with profile handle and photo count.
 */
export function renderGalleryHeader(container, data) {
  const account = data?.account || {};
  const count = Array.isArray(data?.mediaArchive) ? data.mediaArchive.length : 0;
  const heading = account.currentHandle || account.subjectName || 'Gallery';
  const countLabel = `${count} ${count === 1 ? 'photo' : 'photos'}`;

  container.innerHTML = `
    <div class="container gallery-header__inner">
      <h1 class="gallery-title">${escapeHtml(heading)}</h1>
      <span class="gallery-count">${escapeHtml(countLabel)}</span>
    </div>
  `;
}

/**
 * Renders the simple photo gallery grid with minimal date labels.
 */
export function renderMediaGrid(gridEl, mediaItems) {
  gridEl.dataset.count = String(mediaItems.length);

  if (mediaItems.length === 0) {
    gridEl.innerHTML = `<div class="empty-state">No photos archived yet.</div>`;
    return;
  }

  gridEl.innerHTML = mediaItems
    .map((item) => {
      const src = buildMediaPath(item);
      const fallbackSrc = buildFallbackMediaPath(item);
      const { shortDate, isoDate } = formatShortDate(item.capturedAt);
      const altText = shortDate ? `Photo added ${shortDate}` : item.title;
      const ariaLabel = shortDate ? `View photo from ${shortDate}` : 'View photo';

      return `
        <figure class="photo-card">
          <button
            type="button"
            class="photo-card__trigger"
            data-plate-id="${escapeHtml(item.id)}"
            aria-label="${escapeHtml(ariaLabel)}"
          >
            <div class="photo-card__frame">
              <div class="photo-card__parallax">
                <img
                  src="${escapeHtml(src)}"
                  ${fallbackSrc ? `data-fallback-src="${escapeHtml(fallbackSrc)}"` : ''}
                  alt="${escapeHtml(altText)}"
                  loading="lazy"
                />
              </div>
            </div>
          </button>
          ${
            shortDate
              ? `<figcaption class="photo-card__meta"><time datetime="${escapeHtml(isoDate)}">${escapeHtml(shortDate)}</time></figcaption>`
              : ''
          }
        </figure>
      `;
    })
    .join('');
}

/**
 * Renders the selected photo inside the lightbox dialog.
 */
export function renderLightboxBody(container, dateEl, item) {
  const src = buildMediaPath(item);
  const fallbackSrc = buildFallbackMediaPath(item);
  const { shortDate, isoDate } = formatShortDate(item.capturedAt);
  const altText = shortDate ? `Photo added ${shortDate}` : item.title;

  container.innerHTML = `
    <img
      class="lightbox__image"
      src="${escapeHtml(src)}"
      ${fallbackSrc ? `data-fallback-src="${escapeHtml(fallbackSrc)}"` : ''}
      alt="${escapeHtml(altText)}"
    />
  `;

  if (shortDate) {
    dateEl.innerHTML = `<time datetime="${escapeHtml(isoDate)}">${escapeHtml(shortDate)}</time>`;
  } else {
    dateEl.textContent = '';
  }
}
