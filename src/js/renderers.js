import {
  buildFallbackMediaPath,
  buildMediaPath,
  escapeHtml,
  formatShortDate,
} from './auditEngine.js';

/**
 * Renders the centered script gallery header with profile handle and minimal photo count.
 */
export function renderGalleryHeader(container, data) {
  const account = data?.account || {};
  const count = Array.isArray(data?.mediaArchive) ? data.mediaArchive.length : 0;
  const heading = account.currentHandle || account.subjectName || 'Gallery';
  const countLabel = `${count} ${count === 1 ? 'photo' : 'photos'}`;

  container.innerHTML = `
    <div class="container gallery-header__inner">
      <h1 class="gallery-title">${escapeHtml(heading)}</h1>
      <div class="gallery-title-bar" aria-hidden="true"></div>
      <span class="gallery-count">${escapeHtml(countLabel)}</span>
    </div>
  `;
}

/**
 * Renders an active celebration banner (5 days prior through the event day).
 */
export function renderCelebrationBanner(container, celebration) {
  if (!container) return;
  if (!celebration) {
    container.hidden = true;
    container.innerHTML = '';
    delete container.dataset.celebration;
    return;
  }

  container.hidden = false;
  container.dataset.celebration = celebration.id;
  container.innerHTML = `
    <div class="celebration-card celebration-card--${escapeHtml(celebration.id)}">
      <span class="celebration-card__icon" aria-hidden="true">${escapeHtml(celebration.icon)}</span>
      <div class="celebration-card__content">
        <p class="celebration-card__title">${escapeHtml(celebration.title)}</p>
        <span class="celebration-card__badge">${escapeHtml(celebration.badge)}</span>
      </div>
    </div>
  `;
}

/**
 * Renders the frosted glass photo gallery grid with minimal date labels.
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
      const badge = item.badge ? String(item.badge).trim() : '';
      const altText = shortDate ? `Photo added ${shortDate}` : item.title;
      const ariaLabel = shortDate ? `View photo from ${shortDate}` : 'View photo';

      return `
        <figure class="photo-card fade-in-up">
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
              ${badge ? `<span class="photo-card__badge" aria-hidden="true">${escapeHtml(badge)}</span>` : ''}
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
 * Renders the selected photo inside the glass lightbox dialog.
 */
export function renderLightboxBody(container, dateEl, item) {
  const src = buildMediaPath(item);
  const fallbackSrc = buildFallbackMediaPath(item);
  const { shortDate, isoDate } = formatShortDate(item.capturedAt);
  const badge = item.badge ? String(item.badge).trim() : '';
  const altText = shortDate ? `Photo added ${shortDate}` : item.title;

  container.innerHTML = `
    <div class="lightbox__stage">
      <img
        class="lightbox__image"
        src="${escapeHtml(src)}"
        ${fallbackSrc ? `data-fallback-src="${escapeHtml(fallbackSrc)}"` : ''}
        alt="${escapeHtml(altText)}"
      />
      ${badge ? `<span class="photo-card__badge photo-card__badge--lightbox" aria-hidden="true">${escapeHtml(badge)}</span>` : ''}
    </div>
  `;

  if (shortDate) {
    dateEl.innerHTML = `<time datetime="${escapeHtml(isoDate)}">${escapeHtml(shortDate)}</time>`;
  } else {
    dateEl.textContent = '';
  }
}
