import { filterMedia, filterRevisions, normalizeProfileHistory } from './auditEngine.js';
import {
  renderDossierPanel,
  renderEventFilterBar,
  renderMasthead,
  renderMediaFilterBars,
  renderMediaGrid,
  renderPlateModalBody,
  renderTimelineRail,
} from './renderers.js';

const DATA_URL = './src/data/profile-history.json';

const state = {
  data: null,
  mediaById: new Map(),
  revisionsById: new Map(),
  selectedRevisionId: null,
  activeDossierTab: 'changes',
  eventType: 'all',
  searchQuery: '',
  newestFirst: true,
  compareBaseId: null,
  compareTargetId: null,
  mediaCategory: 'all',
  mediaStatus: 'all',
  activePlateId: null,
};

const els = {
  mastheadDossier: document.getElementById('masthead-dossier'),
  appError: document.getElementById('app-error'),
  auditSearch: document.getElementById('audit-search'),
  sortToggle: document.getElementById('sort-toggle'),
  eventFilterBar: document.getElementById('event-filter-bar'),
  revisionCountLabel: document.getElementById('revision-count-label'),
  revisionList: document.getElementById('revision-list'),
  dossierPanel: document.getElementById('dossier-panel'),
  mediaCategoryBar: document.getElementById('media-category-bar'),
  mediaStatusBar: document.getElementById('media-status-bar'),
  galleryCountLabel: document.getElementById('gallery-count-label'),
  mediaGrid: document.getElementById('media-grid'),
  footerAccountMeta: document.getElementById('footer-account-meta'),
  plateModal: document.getElementById('plate-modal'),
  plateModalCode: document.getElementById('plate-modal-code'),
  plateModalTitle: document.getElementById('plate-modal-title'),
  plateModalBody: document.getElementById('plate-modal-body'),
  platePrevBtn: document.getElementById('plate-prev-btn'),
  plateNextBtn: document.getElementById('plate-next-btn'),
  plateCloseBtn: document.getElementById('plate-close-btn'),
  jsonModal: document.getElementById('json-modal'),
  openJsonBtn: document.getElementById('open-json-btn'),
  jsonCodeView: document.getElementById('json-code-view'),
  copyJsonBtn: document.getElementById('copy-json-btn'),
  downloadJsonBtn: document.getElementById('download-json-btn'),
  jsonCloseBtn: document.getElementById('json-close-btn'),
};

function getFilteredRevisions() {
  return filterRevisions(state.data.revisions, {
    eventType: state.eventType,
    query: state.searchQuery,
    newestFirst: state.newestFirst,
  });
}

function getFilteredMedia() {
  return filterMedia(state.data.mediaArchive, {
    category: state.mediaCategory,
    status: state.mediaStatus,
  });
}

function renderAuditSection() {
  const filtered = getFilteredRevisions();
  if (filtered.length > 0 && !filtered.some((rev) => rev.id === state.selectedRevisionId)) {
    state.selectedRevisionId = filtered[0].id;
  }

  renderEventFilterBar(els.eventFilterBar, state.data.revisions, state.eventType);
  renderTimelineRail(els.revisionList, els.revisionCountLabel, filtered, state.selectedRevisionId);

  const selectedRevision =
    filtered.find((rev) => rev.id === state.selectedRevisionId) || null;

  renderDossierPanel(els.dossierPanel, {
    revision: selectedRevision,
    allRevisions: state.data.revisions,
    mediaById: state.mediaById,
    activeTab: state.activeDossierTab,
    compareBaseId: state.compareBaseId,
    compareTargetId: state.compareTargetId,
  });
}

function renderGallerySection() {
  const filteredMedia = getFilteredMedia();
  renderMediaFilterBars(
    els.mediaCategoryBar,
    els.mediaStatusBar,
    state.data.mediaArchive,
    state.mediaCategory,
    state.mediaStatus
  );
  renderMediaGrid(els.mediaGrid, els.galleryCountLabel, filteredMedia, state.revisionsById);
}

function openPlateInspector(plateId) {
  const item = state.mediaById.get(plateId);
  if (!item) return;

  state.activePlateId = plateId;
  const revision = state.revisionsById.get(item.revisionId) || null;

  els.plateModalCode.textContent = item.plateCode;
  els.plateModalTitle.textContent = item.title;
  renderPlateModalBody(els.plateModalBody, item, revision);

  if (!els.plateModal.open) {
    els.plateModal.showModal();
  }
}

function stepPlateInspector(delta) {
  const list = state.data.mediaArchive;
  if (!list.length) return;
  const idx = list.findIndex((item) => item.id === state.activePlateId);
  const nextIdx = (idx + delta + list.length) % list.length;
  openPlateInspector(list[nextIdx].id);
}

function jumpToRevision(revisionId) {
  if (!state.revisionsById.has(revisionId)) return;
  if (els.plateModal.open) {
    els.plateModal.close();
  }

  state.eventType = 'all';
  state.searchQuery = '';
  els.auditSearch.value = '';
  state.selectedRevisionId = revisionId;
  state.activeDossierTab = 'changes';

  renderAuditSection();
  document.getElementById('audit-ledger')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setupEventListeners() {
  els.auditSearch.addEventListener('input', (event) => {
    state.searchQuery = event.target.value;
    renderAuditSection();
  });

  els.sortToggle.addEventListener('click', () => {
    state.newestFirst = !state.newestFirst;
    els.sortToggle.setAttribute('aria-pressed', String(state.newestFirst));
    els.sortToggle.textContent = state.newestFirst ? 'Newest First ↓' : 'Chronological ↑';
    renderAuditSection();
  });

  els.eventFilterBar.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-event-filter]');
    if (!btn) return;
    state.eventType = btn.dataset.eventFilter;
    renderAuditSection();
  });

  els.revisionList.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-revision-id]');
    if (!btn) return;
    state.selectedRevisionId = btn.dataset.revisionId;
    if (state.activeDossierTab === 'compare') {
      state.activeDossierTab = 'changes';
    }
    renderAuditSection();
  });

  els.dossierPanel.addEventListener('click', (event) => {
    const tabBtn = event.target.closest('[data-dossier-tab]');
    if (tabBtn) {
      state.activeDossierTab = tabBtn.dataset.dossierTab;
      renderAuditSection();
      return;
    }

    const swapBtn = event.target.closest('#compare-swap-btn');
    if (swapBtn) {
      const prevBase = state.compareBaseId;
      state.compareBaseId = state.compareTargetId;
      state.compareTargetId = prevBase;
      renderAuditSection();
      return;
    }

    const plateBtn = event.target.closest('[data-plate-id]');
    if (plateBtn) {
      openPlateInspector(plateBtn.dataset.plateId);
    }
  });

  els.dossierPanel.addEventListener('change', (event) => {
    if (event.target.id === 'compare-base-select') {
      state.compareBaseId = event.target.value;
      renderAuditSection();
    } else if (event.target.id === 'compare-target-select') {
      state.compareTargetId = event.target.value;
      renderAuditSection();
    }
  });

  els.mediaCategoryBar.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-media-category]');
    if (!btn) return;
    state.mediaCategory = btn.dataset.mediaCategory;
    renderGallerySection();
  });

  els.mediaStatusBar.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-media-status]');
    if (!btn) return;
    state.mediaStatus = btn.dataset.mediaStatus;
    renderGallerySection();
  });

  els.mediaGrid.addEventListener('click', (event) => {
    const plateTrigger = event.target.closest('[data-plate-id]');
    if (plateTrigger) {
      openPlateInspector(plateTrigger.dataset.plateId);
      return;
    }

    const revLink = event.target.closest('[data-jump-revision]');
    if (revLink) {
      jumpToRevision(revLink.dataset.jumpRevision);
    }
  });

  els.plateModalBody.addEventListener('click', (event) => {
    const revLink = event.target.closest('[data-jump-revision]');
    if (revLink) {
      jumpToRevision(revLink.dataset.jumpRevision);
    }
  });

  els.platePrevBtn.addEventListener('click', () => stepPlateInspector(-1));
  els.plateNextBtn.addEventListener('click', () => stepPlateInspector(1));
  els.plateCloseBtn.addEventListener('click', () => els.plateModal.close());

  els.plateModal.addEventListener('click', (event) => {
    if (event.target === els.plateModal) {
      els.plateModal.close();
    }
  });

  els.openJsonBtn.addEventListener('click', () => {
    els.jsonCodeView.textContent = JSON.stringify(state.data, null, 2);
    els.jsonModal.showModal();
  });

  els.jsonCloseBtn.addEventListener('click', () => els.jsonModal.close());
  els.jsonModal.addEventListener('click', (event) => {
    if (event.target === els.jsonModal) {
      els.jsonModal.close();
    }
  });

  els.copyJsonBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(state.data, null, 2));
      els.copyJsonBtn.textContent = 'Copied ✓';
      setTimeout(() => {
        els.copyJsonBtn.textContent = 'Copy JSON';
      }, 1800);
    } catch {
      els.copyJsonBtn.textContent = 'Copy failed';
    }
  });

  els.downloadJsonBtn.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state.data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'profile-history.json';
    link.click();
    URL.revokeObjectURL(url);
  });
}

async function init() {
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} while loading ${DATA_URL}`);
    }

    const rawData = await response.json();
    const data = normalizeProfileHistory(rawData);
    state.data = data;

    for (const media of data.mediaArchive) {
      state.mediaById.set(media.id, media);
    }
    for (const rev of data.revisions) {
      state.revisionsById.set(rev.id, rev);
    }

    const sortedChronological = [...data.revisions].sort(
      (a, b) => a.revisionNumber - b.revisionNumber
    );
    state.selectedRevisionId = sortedChronological[sortedChronological.length - 1]?.id || null;
    state.compareBaseId = sortedChronological[0]?.id || null;
    state.compareTargetId = sortedChronological[sortedChronological.length - 1]?.id || null;

    renderMasthead(els.mastheadDossier, data, state.mediaById);
    renderAuditSection();
    renderGallerySection();

    const exportedLabel = data.account.archiveExportedAt
      ? `EXPORTED ${data.account.archiveExportedAt} · `
      : '';
    els.footerAccountMeta.textContent = `${exportedLabel}SCHEMA ${data.schemaVersion}`;
    setupEventListeners();
  } catch (error) {
    els.appError.hidden = false;
    const isNetworkOrFileIssue =
      window.location.protocol === 'file:' ||
      error.name === 'TypeError' ||
      String(error.message).startsWith('HTTP ');
    els.appError.textContent = isNetworkOrFileIssue
      ? `Unable to load src/data/profile-history.json (${error.message}). Serve this folder over HTTP (for example: python -m http.server 8080).`
      : `Unable to parse src/data/profile-history.json (${error.message}).`;
  }
}

init();
