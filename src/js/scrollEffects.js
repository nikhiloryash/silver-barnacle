const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const DEFAULT_FLOATING_MOTIFS = ['❤️', '✿', '🌸', '♡'];
const MAX_FLOATING_COUNT = 26;

/**
 * Spawns soft rising background motifs matching the translucent pink/rose theme.
 * @param {HTMLElement | null} container
 * @param {string[] | null} [customMotifs]
 * @returns {() => void}
 */
export function initFloatingMotifs(container, customMotifs = null) {
  if (!container || typeof document === 'undefined') return () => {};

  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches;

  if (prefersReduced) return () => {};

  const motifs =
    Array.isArray(customMotifs) && customMotifs.length > 0
      ? customMotifs
      : DEFAULT_FLOATING_MOTIFS;

  const spawn = () => {
    if (document.hidden || container.children.length >= MAX_FLOATING_COUNT) return;

    const el = document.createElement('div');
    el.className = 'floating-element';
    el.textContent = motifs[Math.floor(Math.random() * motifs.length)];

    const sizeRem = Math.random() * 1.4 + 0.85;
    const leftVw = Math.random() * 100;
    const durationSec = Math.random() * 15 + 10;
    const delaySec = Math.random() * 4;

    el.style.fontSize = `${sizeRem.toFixed(2)}rem`;
    el.style.left = `${leftVw.toFixed(2)}vw`;
    el.style.animationDuration = `${durationSec.toFixed(2)}s`;
    el.style.animationDelay = `${delaySec.toFixed(2)}s`;

    container.appendChild(el);
    window.setTimeout(() => {
      if (el.parentNode) el.remove();
    }, (durationSec + delaySec) * 1000);
  };

  const timers = [];
  for (let i = 0; i < 12; i += 1) {
    timers.push(window.setTimeout(spawn, Math.random() * 2600));
  }
  const intervalId = window.setInterval(spawn, 1600);

  return () => {
    timers.forEach((id) => window.clearTimeout(id));
    window.clearInterval(intervalId);
    container.innerHTML = '';
  };
}

/**
 * Initializes scroll-triggered fade-in-up reveals, frame parallax, and scroll progress.
 * @param {{ gridEl?: HTMLElement | null, headerEl?: HTMLElement | null, progressEl?: HTMLElement | null }} options
 * @returns {{ refresh: () => void, destroy: () => void }}
 */
export function initScrollAnimations({ gridEl, headerEl, progressEl }) {
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches;

  const revealTargets = Array.from(document.querySelectorAll('.fade-in-up'));
  const cards = gridEl ? Array.from(gridEl.querySelectorAll('.photo-card')) : [];
  const allTargets = Array.from(new Set([...revealTargets, ...cards]));

  if (prefersReduced || typeof IntersectionObserver === 'undefined') {
    allTargets.forEach((el) => el.classList.add('visible'));
    return { refresh() {}, destroy() {} };
  }

  document.documentElement.classList.add('has-scroll-anim');

  let observer = null;
  let rafId = 0;

  const observeRemaining = () => {
    if (!observer) return;
    observer.disconnect();
    allTargets
      .filter((el) => !el.classList.contains('visible'))
      .forEach((el) => observer.observe(el));
  };

  observer = new IntersectionObserver(
    (entries) => {
      const incoming = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => {
          const dy = a.boundingClientRect.top - b.boundingClientRect.top;
          return Math.abs(dy) > 8 ? dy : a.boundingClientRect.left - b.boundingClientRect.left;
        });

      incoming.forEach((entry, index) => {
        const el = entry.target;
        el.style.setProperty('--reveal-delay', `${Math.min(index, 5) * 85}ms`);
        el.classList.add('visible');
        observer.unobserve(el);
      });
    },
    {
      rootMargin: '0px 0px -6% 0px',
      threshold: 0.08,
    }
  );

  const updateScrollEffects = () => {
    rafId = 0;
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 800;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - viewportHeight);
    const scrollY = window.scrollY || window.pageYOffset || 0;

    if (progressEl) {
      const isScrollable = maxScroll > 12;
      const progress = isScrollable ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;
      progressEl.classList.toggle('is-active', isScrollable && scrollY > 4);
      progressEl.style.setProperty('--scroll-progress', progress.toFixed(4));
    }

    if (headerEl && headerEl.classList.contains('fade-in-up') && !headerEl.classList.contains('visible')) {
      const hRect = headerEl.getBoundingClientRect();
      if (hRect.bottom < 0) {
        headerEl.style.setProperty('--reveal-delay', '0ms');
        headerEl.classList.add('visible');
        observer?.unobserve(headerEl);
      }
    }

    for (const card of cards) {
      const rect = card.getBoundingClientRect();
      if (rect.bottom < 0 && !card.classList.contains('visible')) {
        card.style.setProperty('--reveal-delay', '0ms');
        card.classList.add('visible');
        observer?.unobserve(card);
        continue;
      }
      if (rect.bottom < -120 || rect.top > viewportHeight + 120) continue;

      const cardCenter = rect.top + rect.height / 2;
      const halfSpan = viewportHeight / 2 + rect.height / 2;
      const normalized = halfSpan > 0 ? (cardCenter - viewportHeight / 2) / halfSpan : 0;
      const clamped = Math.max(-1, Math.min(1, normalized));
      const shiftPx = (-clamped * 6).toFixed(2);
      card.style.setProperty('--parallax-y', `${shiftPx}px`);
    }
  };

  const scheduleUpdate = () => {
    if (rafId) return;
    rafId = window.requestAnimationFrame(updateScrollEffects);
  };

  window.requestAnimationFrame(() => {
    observeRemaining();
    updateScrollEffects();
  });

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate, { passive: true });

  return {
    refresh: scheduleUpdate,
    destroy() {
      observer?.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    },
  };
}
