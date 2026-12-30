const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Initializes scroll-triggered card reveals, subtle frame parallax, and header scroll progress.
 * Falls back cleanly with all items immediately visible when reduced motion is preferred.
 * @param {{ gridEl: HTMLElement | null, headerEl: HTMLElement | null }} options
 * @returns {{ refresh: () => void, destroy: () => void }}
 */
export function initScrollAnimations({ gridEl, headerEl }) {
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches;

  const cards = gridEl ? Array.from(gridEl.querySelectorAll('.photo-card')) : [];

  if (prefersReduced || typeof IntersectionObserver === 'undefined') {
    cards.forEach((card) => card.classList.add('is-visible'));
    return { refresh() {}, destroy() {} };
  }

  document.documentElement.classList.add('has-scroll-anim');

  let observer = null;
  let rafId = 0;

  const revealInView = () => {
    if (!observer) return;

    observer.disconnect();
    const unrevealed = cards.filter((card) => !card.classList.contains('is-visible'));
    unrevealed.forEach((card) => observer.observe(card));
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
        const card = entry.target;
        // Cap batch stagger so deep rows remain responsive when scrolling fast.
        card.style.setProperty('--reveal-delay', `${Math.min(index, 5) * 70}ms`);
        card.classList.add('is-visible');
        observer.unobserve(card);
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

    if (headerEl) {
      const isScrollable = maxScroll > 12;
      const progress = isScrollable ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;
      headerEl.classList.toggle('gallery-header--scrollable', isScrollable);
      headerEl.classList.toggle('gallery-header--scrolled', scrollY > 8);
      headerEl.style.setProperty('--scroll-progress', progress.toFixed(4));
    }

    for (const card of cards) {
      const rect = card.getBoundingClientRect();
      // Reveal cards immediately if a fast scroll jump skipped past them above the fold.
      if (rect.bottom < 0 && !card.classList.contains('is-visible')) {
        card.style.setProperty('--reveal-delay', '0ms');
        card.classList.add('is-visible');
        observer?.unobserve(card);
        continue;
      }
      if (rect.bottom < -120 || rect.top > viewportHeight + 120) continue;

      const cardCenter = rect.top + rect.height / 2;
      const halfSpan = viewportHeight / 2 + rect.height / 2;
      const normalized = halfSpan > 0 ? (cardCenter - viewportHeight / 2) / halfSpan : 0;
      const clamped = Math.max(-1, Math.min(1, normalized));
      // Subtle counter-drift inside the cropped mat frame stays within image scale bleed.
      const shiftPx = (-clamped * 6).toFixed(2);
      card.style.setProperty('--parallax-y', `${shiftPx}px`);
    }
  };

  const scheduleUpdate = () => {
    if (rafId) return;
    rafId = window.requestAnimationFrame(updateScrollEffects);
  };

  // Defer one frame so the pre-reveal CSS state commits before .is-visible transitions run.
  window.requestAnimationFrame(() => {
    revealInView();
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
