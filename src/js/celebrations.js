const MS_PER_DAY = 86400000;

export const CELEBRATIONS = [
  {
    id: 'new-year',
    month: 1,
    day: 1,
    leadDays: 5,
    icon: '🎆',
    motifs: ['✨', '🎆', '🥂', '🎉', '♡'],
    buildTitle: (targetYear, daysUntil) =>
      daysUntil === 0 ? `Happy New Year ${targetYear}!` : `Happy New Year ${targetYear}`,
    dateLabel: 'Jan 1',
  },
  {
    id: 'birthday',
    month: 3,
    day: 12,
    leadDays: 5,
    icon: '🎂',
    motifs: ['🎂', '🌸', '🎈', '✨', '♡'],
    buildTitle: (_targetYear, daysUntil) =>
      daysUntil === 0 ? 'Happy Birthday!' : 'Happy Birthday in Advance',
    dateLabel: 'Mar 12',
  },
  {
    id: 'christmas',
    month: 12,
    day: 25,
    leadDays: 5,
    icon: '🎄',
    motifs: ['🎄', '❄️', '✨', '🎁', '♡'],
    buildTitle: (_targetYear, daysUntil) =>
      daysUntil === 0 ? 'Merry Christmas!' : 'Merry Christmas',
    dateLabel: 'Dec 25',
  },
];

function formatCountdown(daysUntil, dateLabel) {
  if (daysUntil === 0) return `Today · ${dateLabel}`;
  if (daysUntil === 1) return `Tomorrow · ${dateLabel}`;
  return `In ${daysUntil} days · ${dateLabel}`;
}

/**
 * Returns the active celebration if today is within `leadDays` before (or on) an event date.
 * Supports optional `?celebrate=new-year|birthday|christmas` preview query parameter.
 * @param {Date} [now]
 * @param {string} [search]
 * @returns {{ id: string, icon: string, title: string, badge: string, daysUntil: number, motifs: string[] } | null}
 */
export function getActiveCelebration(now = new Date(), search = '') {
  if (search) {
    const params = new URLSearchParams(search);
    const previewId = params.get('celebrate');
    if (previewId) {
      const match = CELEBRATIONS.find((c) => c.id === previewId);
      if (match) {
        const targetYear = now.getFullYear() + (match.month === 1 && now.getMonth() === 11 ? 1 : 0);
        return {
          id: match.id,
          icon: match.icon,
          title: match.buildTitle(targetYear, 0),
          badge: `Today · ${match.dateLabel}`,
          daysUntil: 0,
          motifs: match.motifs,
        };
      }
    }
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  for (const item of CELEBRATIONS) {
    let targetYear = today.getFullYear();
    let target = new Date(targetYear, item.month - 1, item.day);
    if (target < today) {
      targetYear += 1;
      target = new Date(targetYear, item.month - 1, item.day);
    }

    const daysUntil = Math.round((target - today) / MS_PER_DAY);
    if (daysUntil >= 0 && daysUntil <= item.leadDays) {
      return {
        id: item.id,
        icon: item.icon,
        title: item.buildTitle(targetYear, daysUntil),
        badge: formatCountdown(daysUntil, item.dateLabel),
        daysUntil,
        motifs: item.motifs,
      };
    }
  }

  return null;
}
