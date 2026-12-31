import { normalizeProfileHistory } from './auditEngine.js';
import { getActiveCelebration } from './celebrations.js';
import {
  renderCelebrationBanner,
  renderGalleryHeader,
  renderLightboxBody,
  renderMediaGrid,
} from './renderers.js';
import { initFloatingMotifs, initScrollAnimations } from './scrollEffects.js';

const DATA_URL = './src/data/profile-history.json';

const state = {
  data: null,
  mediaById: new Map(),
  activePlateId: null,
};

const els = {
  galleryHeader: document.getElementById('gallery-header'),
  celebrationBanner: document.getElementById('celebration-banner'),
  scrollProgress: document.getElementById('scroll-progress'),
  floatingContainer: document.getElementById('floating-container'),
  appError: document.getElementById('app-error'),
  mediaGrid: document.getElementById('media-grid'),
  plateModal: document.getElementById('plate-modal'),
  plateModalBody: document.getElementById('plate-modal-body'),
  plateModalDate: document.getElementById('plate-modal-date'),
  platePrevBtn: document.getElementById('plate-prev-btn'),
  plateNextBtn: document.getElementById('plate-next-btn'),
  plateCloseBtn: document.getElementById('plate-close-btn'),
};

function openLightbox(plateId) {
  const item = state.mediaById.get(plateId);
  if (!item) return;

  state.activePlateId = plateId;
  const hasMultiple = (state.data?.mediaArchive?.length || 0) > 1;
  els.platePrevBtn.hidden = !hasMultiple;
  els.plateNextBtn.hidden = !hasMultiple;

  renderLightboxBody(els.plateModalBody, els.plateModalDate, item);

  if (!els.plateModal.open) {
    els.plateModal.showModal();
  }
}

function stepLightbox(delta) {
  const list = state.data?.mediaArchive || [];
  if (list.length <= 1) return;
  const idx = list.findIndex((item) => item.id === state.activePlateId);
  const nextIdx = (idx + delta + list.length) % list.length;
  openLightbox(list[nextIdx].id);
}

function setupEventListeners() {
  document.addEventListener(
    'error',
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLImageElement)) return;
      const fallback = target.dataset.fallbackSrc;
      if (!fallback) return;
      delete target.dataset.fallbackSrc;
      target.src = fallback;
    },
    true
  );

  els.mediaGrid.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-plate-id]');
    if (!trigger) return;
    openLightbox(trigger.dataset.plateId);
  });

  els.platePrevBtn.addEventListener('click', () => stepLightbox(-1));
  els.plateNextBtn.addEventListener('click', () => stepLightbox(1));
  els.plateCloseBtn.addEventListener('click', () => els.plateModal.close());

  els.plateModal.addEventListener('click', (event) => {
    if (event.target === els.plateModal) {
      els.plateModal.close();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (!els.plateModal.open) return;
    if (event.key === 'ArrowLeft') {
      stepLightbox(-1);
    } else if (event.key === 'ArrowRight') {
      stepLightbox(1);
    }
  });
}

async function init() {
  const celebration = getActiveCelebration(new Date(), window.location.search);
  initFloatingMotifs(els.floatingContainer, celebration?.motifs);
  renderCelebrationBanner(els.celebrationBanner, celebration);

  try {
    const response = await fetch(DATA_URL, { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} while loading ${DATA_URL}`);
    }

    const rawData = await response.json();
    const data = normalizeProfileHistory(rawData);
    state.data = data;

    for (const media of data.mediaArchive) {
      state.mediaById.set(media.id, media);
    }

    const titleHandle = data.account.currentHandle || data.account.subjectName;
    if (titleHandle && titleHandle !== 'Gallery') {
      document.title = `${titleHandle} — Gallery`;
    }

    renderGalleryHeader(els.galleryHeader, data);
    renderMediaGrid(els.mediaGrid, data.mediaArchive);
    initScrollAnimations({
      gridEl: els.mediaGrid,
      headerEl: els.galleryHeader,
      progressEl: els.scrollProgress,
    });
    setupEventListeners();
  } catch (error) {
    els.appError.hidden = false;
    els.mediaGrid.innerHTML = '';
    const isNetworkOrFileIssue =
      window.location.protocol === 'file:' ||
      error.name === 'TypeError' ||
      String(error.message).startsWith('HTTP ');
    els.appError.textContent = isNetworkOrFileIssue
      ? `Unable to load src/data/profile-history.json (${error.message}). Serve this folder over HTTP.`
      : `Unable to parse src/data/profile-history.json (${error.message}).`;
  }
}

init();
