import {
  buildMediaPath,
  computeSnapshotDiff,
  escapeHtml,
  formatFieldValue,
  formatRevisionCode,
  formatTimestamp,
} from './auditEngine.js';

const EVENT_TYPE_LABELS = {
  all: 'All Events',
  account_created: 'Account Created',
  identity_update: 'Identity Update',
  verification: 'Verification',
  media_replacement: 'Media Replacement',
  security_audit: 'Security Audit',
  handle_migration: 'Handle Migration',
};

const MEDIA_CATEGORIES = {
  all: 'All Categories',
  avatar: 'Avatars',
  banner: 'Banners',
  credential: 'Credentials & Manifests',
};

const MEDIA_STATUSES = {
  all: 'All Statuses',
  active: 'Active',
  superseded: 'Superseded',
  archived: 'Archived',
};

const SNAPSHOT_FIELD_LABELS = {
  displayName: 'Display Name',
  handle: 'Account Handle',
  email: 'Primary Email',
  role: 'Assigned Role',
  location: 'Base Location',
  website: 'External URL',
  visibility: 'Directory Visibility',
  verificationStatus: 'Verification Tier',
  mfaMethod: 'MFA Enforcement',
  avatarAssetId: 'Avatar Plate ID',
  bannerAssetId: 'Banner Plate ID',
};

/**
 * Renders the top account masthead dossier and KPI summary cells.
 */
export function renderMasthead(container, data, mediaById) {
  const account = data?.account || {};
  const revisions = Array.isArray(data?.revisions) ? data.revisions : [];
  const mediaArchive = Array.isArray(data?.mediaArchive) ? data.mediaArchive : [];
  const sortedRevisions = [...revisions].sort((a, b) => a.revisionNumber - b.revisionNumber);
  const latestRevision = sortedRevisions[sortedRevisions.length - 1];
  const latestSnapshot = latestRevision?.snapshot || {};
  const activeAvatar = mediaById.get(latestSnapshot.avatarAssetId);
  const totalChanges = revisions.reduce((sum, rev) => sum + (rev.changes?.length || 0), 0);
  const createdYear = account.createdAt ? new Date(account.createdAt).getUTCFullYear() : NaN;
  const exportedYear = account.archiveExportedAt
    ? new Date(account.archiveExportedAt).getUTCFullYear()
    : NaN;
  const custodySpan =
    Number.isFinite(createdYear) && Number.isFinite(exportedYear)
      ? `${createdYear}–${exportedYear}`
      : '—';

  const avatarMarkup = activeAvatar
    ? `<img src="${escapeHtml(buildMediaPath(activeAvatar))}" alt="${escapeHtml(activeAvatar.title)}" />`
    : `<div class="loading-skeleton">No avatar</div>`;

  container.innerHTML = `
    <div class="masthead__avatar-frame">${avatarMarkup}</div>
    <div>
      <div class="masthead__identity-kicker">
        <span class="mono-meta">ACCOUNT ID: ${escapeHtml(account.accountId)}</span>
        <span class="status-pill status-pill--active">${escapeHtml(latestSnapshot.verificationStatus || 'verified')}</span>
        <span class="status-pill">${escapeHtml(latestSnapshot.mfaMethod || 'mfa')}</span>
      </div>
      <h1 class="masthead__title">
        ${escapeHtml(account.subjectName)}
        <span class="masthead__handle">${escapeHtml(account.currentHandle)}</span>
      </h1>
      <p class="masthead__notes">${escapeHtml(account.archiveNotes)}</p>
    </div>
    <div class="masthead__stats" aria-label="Archive summary metrics">
      <div class="stat-cell">
        <span class="stat-cell__value">${revisions.length}</span>
        <span class="stat-cell__label">Revisions</span>
      </div>
      <div class="stat-cell">
        <span class="stat-cell__value">${totalChanges}</span>
        <span class="stat-cell__label">Field Events</span>
      </div>
      <div class="stat-cell">
        <span class="stat-cell__value">${mediaArchive.length}</span>
        <span class="stat-cell__label">Media Plates</span>
      </div>
      <div class="stat-cell">
        <span class="stat-cell__value">${escapeHtml(custodySpan)}</span>
        <span class="stat-cell__label">Custody Span</span>
      </div>
    </div>
  `;
}

/**
 * Renders event category filter chips for the audit ledger.
 */
export function renderEventFilterBar(container, revisions = [], activeEventType) {
  const list = Array.isArray(revisions) ? revisions : [];
  const counts = list.reduce(
    (acc, rev) => {
      acc.all += 1;
      acc[rev.eventType] = (acc[rev.eventType] || 0) + 1;
      return acc;
    },
    { all: 0 }
  );

  const types = Object.keys(EVENT_TYPE_LABELS).filter(
    (type) => type === 'all' || counts[type] > 0
  );

  container.innerHTML = types
    .map((type) => {
      const pressed = type === activeEventType ? 'true' : 'false';
      const label = EVENT_TYPE_LABELS[type] || type;
      return `
        <button
          type="button"
          class="filter-chip"
          data-event-filter="${escapeHtml(type)}"
          aria-pressed="${pressed}"
        >
          ${escapeHtml(label)} (${counts[type] || 0})
        </button>
      `;
    })
    .join('');
}

/**
 * Renders the left chronological revision rail.
 */
export function renderTimelineRail(listEl, countLabelEl, revisions, selectedRevisionId) {
  countLabelEl.textContent = `${revisions.length} ${revisions.length === 1 ? 'ENTRY' : 'ENTRIES'}`;

  if (revisions.length === 0) {
    listEl.innerHTML = `
      <li class="empty-state">
        No revisions match your active search or category filter.
      </li>
    `;
    return;
  }

  listEl.innerHTML = revisions
    .map((rev) => {
      const isSelected = rev.id === selectedRevisionId;
      const { shortDate } = formatTimestamp(rev.timestamp);
      const changeCount = rev.changes?.length || 0;
      const mediaCount = rev.attachedMediaIds?.length || 0;

      return `
        <li class="revision-item">
          <button
            type="button"
            class="revision-btn ${isSelected ? 'revision-btn--active' : ''}"
            data-revision-id="${escapeHtml(rev.id)}"
            aria-current="${isSelected ? 'step' : 'false'}"
          >
            <span class="revision-btn__top">
              <span class="revision-btn__rev">${formatRevisionCode(rev.revisionNumber)}</span>
              <span class="revision-btn__date">${escapeHtml(shortDate)}</span>
            </span>
            <span class="revision-btn__title">${escapeHtml(rev.eventLabel)}</span>
            <span class="revision-btn__summary">${escapeHtml(rev.summary)}</span>
            <span class="revision-btn__meta">
              <span class="status-pill">${changeCount} ${changeCount === 1 ? 'field' : 'fields'}</span>
              ${mediaCount > 0 ? `<span class="seal-tag">${mediaCount} plate${mediaCount > 1 ? 's' : ''}</span>` : ''}
            </span>
          </button>
        </li>
      `;
    })
    .join('');
}

function renderMediaInlineRef(assetId, mediaById) {
  if (!assetId || !mediaById.has(assetId)) return '';
  const item = mediaById.get(assetId);
  return `
    <button type="button" class="inline-media-ref" data-plate-id="${escapeHtml(item.id)}">
      <img src="${escapeHtml(buildMediaPath(item))}" alt="${escapeHtml(item.title)}" />
      <span class="mono-meta">${escapeHtml(item.plateCode)} · ${escapeHtml(item.filename)}</span>
    </button>
  `;
}

function renderChangeCard(change, mediaById, includeReason = true) {
  const isMediaField = change.field === 'avatarAssetId' || change.field === 'bannerAssetId';
  const prevNullClass = change.previousValue === null ? 'diff-pane__val--null' : '';
  const nextNullClass = change.newValue === null ? 'diff-pane__val--null' : '';

  return `
    <article class="change-card">
      <div class="change-card__header">
        <span class="change-card__field">${escapeHtml(change.field)}</span>
        <span class="status-pill status-pill--${escapeHtml(change.action)}">${escapeHtml(change.action)}</span>
      </div>
      <div class="change-card__diff">
        <div class="diff-pane diff-pane--prev">
          <span class="diff-pane__label">Previous Value</span>
          <div class="diff-pane__val ${prevNullClass}">${escapeHtml(formatFieldValue(change.previousValue))}</div>
          ${isMediaField ? renderMediaInlineRef(change.previousValue, mediaById) : ''}
        </div>
        <div class="diff-pane diff-pane--next">
          <span class="diff-pane__label">Updated Value</span>
          <div class="diff-pane__val ${nextNullClass}">${escapeHtml(formatFieldValue(change.newValue))}</div>
          ${isMediaField ? renderMediaInlineRef(change.newValue, mediaById) : ''}
        </div>
      </div>
      ${includeReason && change.reason ? `<p class="change-card__reason"><strong>Audit Note:</strong> ${escapeHtml(change.reason)}</p>` : ''}
    </article>
  `;
}

function renderSnapshotView(revision, mediaById) {
  const snap = revision.snapshot || {};
  const avatar = mediaById.get(snap.avatarAssetId);
  const banner = mediaById.get(snap.bannerAssetId);

  const bannerMarkup = banner
    ? `<button type="button" class="snapshot-banner snapshot-banner--interactive" data-plate-id="${escapeHtml(banner.id)}" aria-label="Inspect banner ${escapeHtml(banner.title)}">
        <img src="${escapeHtml(buildMediaPath(banner))}" alt="${escapeHtml(banner.title)}" />
      </button>`
    : `<div class="snapshot-banner snapshot-banner--empty">No active header banner in this revision</div>`;

  const avatarMarkup = avatar
    ? `<button type="button" class="snapshot-avatar snapshot-avatar--interactive" data-plate-id="${escapeHtml(avatar.id)}" aria-label="Inspect avatar ${escapeHtml(avatar.title)}">
        <img src="${escapeHtml(buildMediaPath(avatar))}" alt="${escapeHtml(avatar.title)}" />
      </button>`
    : `<div class="snapshot-avatar snapshot-banner--empty">None</div>`;

  const fieldsHtml = Object.entries(SNAPSHOT_FIELD_LABELS)
    .map(([key, label]) => {
      const value = formatFieldValue(snap[key]);
      return `
        <div class="snapshot-field">
          <span class="provenance-cell__label">${escapeHtml(label)}</span>
          <span class="provenance-cell__value">${escapeHtml(value)}</span>
        </div>
      `;
    })
    .join('');

  return `
    <div class="snapshot-card">
      ${bannerMarkup}
      <div class="snapshot-body">
        <div class="snapshot-identity">
          ${avatarMarkup}
          <div>
            <h4 class="snapshot-name">${escapeHtml(snap.displayName)}</h4>
            <div class="mono-meta">${escapeHtml(snap.handle)} · ${escapeHtml(snap.role)}</div>
          </div>
        </div>
        <blockquote class="snapshot-bio">${escapeHtml(snap.bio || 'No biography recorded.')}</blockquote>
        <div class="snapshot-fields">${fieldsHtml}</div>
      </div>
    </div>
  `;
}

function renderCompareView(allRevisions, baseId, targetId, mediaById) {
  const ordered = [...allRevisions].sort((a, b) => a.revisionNumber - b.revisionNumber);
  const baseRev = ordered.find((r) => r.id === baseId) || ordered[0];
  const targetRev = ordered.find((r) => r.id === targetId) || ordered[ordered.length - 1];
  const diffs = computeSnapshotDiff(baseRev, targetRev);

  const optionsHtml = (selectedId) =>
    ordered
      .map(
        (rev) =>
          `<option value="${escapeHtml(rev.id)}" ${rev.id === selectedId ? 'selected' : ''}>
            ${formatRevisionCode(rev.revisionNumber)} · ${escapeHtml(rev.eventLabel)} (${escapeHtml(formatTimestamp(rev.timestamp).shortDate)})
          </option>`
      )
      .join('');

  const diffBody =
    diffs.length > 0
      ? `<div class="changes-list">${diffs.map((d) => renderChangeCard(d, mediaById, false)).join('')}</div>`
      : `<div class="empty-state">No profile fields differ between ${formatRevisionCode(baseRev.revisionNumber)} and ${formatRevisionCode(targetRev.revisionNumber)}.</div>`;

  return `
    <div class="compare-toolbar">
      <label class="compare-select-label">
        Baseline Revision
        <select id="compare-base-select">${optionsHtml(baseRev.id)}</select>
      </label>
      <label class="compare-select-label">
        Target Revision
        <select id="compare-target-select">${optionsHtml(targetRev.id)}</select>
      </label>
      <button type="button" id="compare-swap-btn" class="control-btn">Swap ⇄</button>
    </div>
    ${diffBody}
  `;
}

/**
 * Renders the right-hand detailed revision dossier panel.
 */
export function renderDossierPanel(
  container,
  { revision, allRevisions, mediaById, activeTab, compareBaseId, compareTargetId }
) {
  if (!revision) {
    container.innerHTML = `<div class="empty-state">Select a revision from the timeline to inspect its audit dossier.</div>`;
    return;
  }

  const { fullDate, utcTime } = formatTimestamp(revision.timestamp);
  const attachedMedia = (revision.attachedMediaIds || [])
    .map((id) => mediaById.get(id))
    .filter(Boolean);

  let tabContent = '';
  if (activeTab === 'snapshot') {
    tabContent = renderSnapshotView(revision, mediaById);
  } else if (activeTab === 'compare') {
    tabContent = renderCompareView(allRevisions, compareBaseId, compareTargetId, mediaById);
  } else {
    const changes = revision.changes || [];
    tabContent =
      changes.length > 0
        ? `<div class="changes-list">${changes.map((c) => renderChangeCard(c, mediaById)).join('')}</div>`
        : `<div class="empty-state">No field mutations recorded in this revision.</div>`;
  }

  const attachedStrip =
    attachedMedia.length > 0
      ? `
      <div class="attached-media-strip">
        <span class="mono-meta">ARCHIVED PLATES INTRODUCED IN ${formatRevisionCode(revision.revisionNumber)}</span>
        <div class="attached-media-grid">
          ${attachedMedia
            .map(
              (item) => `
              <button type="button" class="mini-plate-card" data-plate-id="${escapeHtml(item.id)}">
                <div class="mini-plate-card__thumb">
                  <img src="${escapeHtml(buildMediaPath(item))}" alt="${escapeHtml(item.title)}" />
                </div>
                <div class="mini-plate-card__info">
                  <span class="mono-meta">${escapeHtml(item.plateCode)}</span>
                  <span class="mini-plate-card__title">${escapeHtml(item.title)}</span>
                  <span class="mono-meta">${escapeHtml(item.dimensions)}</span>
                </div>
              </button>
            `
            )
            .join('')}
        </div>
      </div>
    `
      : '';

  container.innerHTML = `
    <div class="dossier-head">
      <div class="dossier-head__top">
        <div class="dossier-head__badges">
          <span class="seal-tag">${formatRevisionCode(revision.revisionNumber)}</span>
          <span class="status-pill">${escapeHtml(EVENT_TYPE_LABELS[revision.eventType] || revision.eventType)}</span>
        </div>
        <span class="mono-meta">${escapeHtml(utcTime)}</span>
      </div>
      <h3 class="dossier-head__title">${escapeHtml(revision.eventLabel)}</h3>
      <p class="dossier-head__summary">${escapeHtml(revision.summary)}</p>

      <div class="provenance-grid">
        <div>
          <span class="provenance-cell__label">Recorded Date</span>
          <span class="provenance-cell__value">${escapeHtml(fullDate)}</span>
        </div>
        <div>
          <span class="provenance-cell__label">Actor / Authority</span>
          <span class="provenance-cell__value">${escapeHtml(revision.actor?.label || 'Unknown')}</span>
        </div>
        <div>
          <span class="provenance-cell__label">Origin IP · Client</span>
          <span class="provenance-cell__value">${escapeHtml(revision.actor?.sessionIp || '—')} · ${escapeHtml(revision.actor?.client || '—')}</span>
        </div>
        <div>
          <span class="provenance-cell__label">Audit Checksum</span>
          <span class="provenance-cell__value"><code>${escapeHtml(revision.checksum || 'n/a')}</code></span>
        </div>
      </div>
    </div>

    <div class="dossier-tabs" role="tablist" aria-label="Revision inspection views">
      <button
        type="button"
        role="tab"
        class="dossier-tab"
        data-dossier-tab="changes"
        aria-selected="${activeTab === 'changes' ? 'true' : 'false'}"
      >
        Field Audit Log (${revision.changes?.length || 0})
      </button>
      <button
        type="button"
        role="tab"
        class="dossier-tab"
        data-dossier-tab="snapshot"
        aria-selected="${activeTab === 'snapshot' ? 'true' : 'false'}"
      >
        Profile Snapshot
      </button>
      <button
        type="button"
        role="tab"
        class="dossier-tab"
        data-dossier-tab="compare"
        aria-selected="${activeTab === 'compare' ? 'true' : 'false'}"
      >
        Compare Revisions
      </button>
    </div>

    <div>${tabContent}</div>
    ${attachedStrip}
  `;
}

/**
 * Renders category and status filter chips for the media contact sheet.
 */
export function renderMediaFilterBars(categoryEl, statusEl, mediaArchive, activeCategory, activeStatus) {
  categoryEl.innerHTML = Object.entries(MEDIA_CATEGORIES)
    .map(([key, label]) => {
      const count =
        key === 'all'
          ? mediaArchive.length
          : mediaArchive.filter((item) => item.category === key).length;
      return `
        <button
          type="button"
          class="filter-chip"
          data-media-category="${escapeHtml(key)}"
          aria-pressed="${key === activeCategory ? 'true' : 'false'}"
        >
          ${escapeHtml(label)} (${count})
        </button>
      `;
    })
    .join('');

  statusEl.innerHTML = Object.entries(MEDIA_STATUSES)
    .map(([key, label]) => {
      return `
        <button
          type="button"
          class="filter-chip"
          data-media-status="${escapeHtml(key)}"
          aria-pressed="${key === activeStatus ? 'true' : 'false'}"
        >
          ${escapeHtml(label)}
        </button>
      `;
    })
    .join('');
}

/**
 * Renders the public/profile-archive contact sheet gallery.
 */
export function renderMediaGrid(gridEl, countLabelEl, mediaItems, revisionsById) {
  countLabelEl.textContent = `${mediaItems.length} ${mediaItems.length === 1 ? 'PLATE' : 'PLATES'}`;

  if (mediaItems.length === 0) {
    gridEl.innerHTML = `<div class="empty-state">No archived plates match the selected category and status.</div>`;
    return;
  }

  gridEl.innerHTML = mediaItems
    .map((item) => {
      const rev = revisionsById.get(item.revisionId);
      const revCode = rev ? formatRevisionCode(rev.revisionNumber) : item.revisionId;
      const { shortDate } = formatTimestamp(item.capturedAt);

      return `
        <article class="plate-card">
          <div class="plate-card__head">
            <span class="mono-meta">${escapeHtml(item.plateCode)} · ${escapeHtml(item.category)}</span>
            <span class="status-pill status-pill--${escapeHtml(item.status)}">${escapeHtml(item.status)}</span>
          </div>
          <button
            type="button"
            class="plate-card__preview"
            data-plate-id="${escapeHtml(item.id)}"
            aria-label="Open archival plate ${escapeHtml(item.title)}"
          >
            <img src="${escapeHtml(buildMediaPath(item))}" alt="${escapeHtml(item.title)}" loading="lazy" />
          </button>
          <div class="plate-card__body">
            <h3 class="plate-card__title">${escapeHtml(item.title)}</h3>
            <p class="plate-card__caption">${escapeHtml(item.caption)}</p>
            <div class="mono-meta">${escapeHtml(item.filename)}</div>
            <div class="plate-card__foot">
              <span class="mono-meta">${escapeHtml(shortDate)} · ${escapeHtml(item.dimensions)}</span>
              <button
                type="button"
                class="plate-card__rev-link"
                data-jump-revision="${escapeHtml(item.revisionId)}"
              >
                ${escapeHtml(revCode)} →
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

/**
 * Renders full metadata and image preview inside the Plate Lightbox dialog.
 */
export function renderPlateModalBody(container, item, revision) {
  const { utcTime } = formatTimestamp(item.capturedAt);
  const revCode = revision ? formatRevisionCode(revision.revisionNumber) : item.revisionId;
  const assetPath = `public/profile-archive/${item.filename}`;

  container.innerHTML = `
    <div class="plate-stage">
      <img src="${escapeHtml(buildMediaPath(item))}" alt="${escapeHtml(item.title)}" />
    </div>
    <div class="plate-inspector-meta">
      <div class="plate-meta-row">
        <span class="provenance-cell__label">Custody Status</span>
        <span class="status-pill status-pill--${escapeHtml(item.status)}">${escapeHtml(item.status)}</span>
      </div>
      <div class="plate-meta-row">
        <span class="provenance-cell__label">Archive Path</span>
        <span class="provenance-cell__value"><code>${escapeHtml(assetPath)}</code></span>
      </div>
      <div class="plate-meta-row">
        <span class="provenance-cell__label">MIME Type &amp; Dimensions</span>
        <span class="provenance-cell__value">${escapeHtml(item.mimeType)} · ${escapeHtml(item.dimensions)}</span>
      </div>
      <div class="plate-meta-row">
        <span class="provenance-cell__label">Captured Timestamp</span>
        <span class="provenance-cell__value">${escapeHtml(utcTime)}</span>
      </div>
      <div class="plate-meta-row">
        <span class="provenance-cell__label">SHA-256 Digest</span>
        <span class="provenance-cell__value"><code>${escapeHtml(item.sha256)}</code></span>
      </div>
      <div class="plate-meta-row">
        <span class="provenance-cell__label">Archival Caption</span>
        <span class="provenance-cell__value">${escapeHtml(item.caption)}</span>
      </div>
      <div>
        <button
          type="button"
          class="control-btn"
          data-jump-revision="${escapeHtml(item.revisionId)}"
        >
          Jump to ${escapeHtml(revCode)} Audit Entry →
        </button>
      </div>
    </div>
  `;
}
