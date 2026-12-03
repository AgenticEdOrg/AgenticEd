/* Public page-load counters. Local and preview hosts never increment totals. */
(() => {
  'use strict';
  const domain = 'agenticedacademy.com';
  const paths = new Set(Array.from({ length: 6 }, (_, i) => `/week${i + 1}.html`));
  const path = location.pathname;
  if ([domain, `www.${domain}`].includes(location.hostname) && paths.has(path)) {
    const pixel = new Image();
    pixel.referrerPolicy = 'no-referrer';
    pixel.src = `https://hits.sh/${domain}${path}.svg`;
  }

  const badges = [...document.querySelectorAll('[data-page-views]')];
  const validCount = count => Number.isSafeInteger(count) && count >= 0;
  function display(badge, count, title) {
    if (!validCount(count)) return;
    badge.textContent = `${new Intl.NumberFormat('en').format(count)} ${count === 1 ? 'view' : 'views'}`;
    badge.title = title;
    badge.hidden = false;
    badge.style.removeProperty('display');
  }
  async function refresh(badge) {
    const target = badge.dataset.pageViews;
    if (!paths.has(target)) return;
    const url = new URL('https://img.shields.io/badge/dynamic/json');
    url.search = new URLSearchParams({
      url: `https://hits.sh/api/urns/${domain}${target}`,
      query: '$.total', label: 'views', cacheSeconds: '300'
    });
    try {
      const response = await fetch(url, {
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000)
      });
      if (!response.ok) return;
      const svg = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
      const match = svg.documentElement.getAttribute('aria-label')?.match(/^views: (\d+)$/);
      if (match) display(badge, Number(match[1]), 'Production page loads since counting began. Repeat visits count; previews are excluded. Updates may be delayed.');
    } catch (_) { /* Retain the snapshot or keep the badge hidden. */ }
  }
  async function start() {
    if (!badges.length) return;
    try {
      const response = await fetch('/assets/data/page-views.json', {
        cache: 'no-cache', signal: AbortSignal.timeout(3000)
      });
      if (response.ok) {
        const data = await response.json();
        const updated = new Date(data.updatedAt);
        if (data.views && Number.isFinite(updated.getTime())) {
          badges.forEach(badge => {
            if (paths.has(badge.dataset.pageViews)) {
              display(badge, data.views[badge.dataset.pageViews], `Page-load snapshot updated ${updated.toLocaleString()}.`);
            }
          });
        }
      }
    } catch (_) { /* The live read can still succeed. */ }
    await Promise.allSettled(badges.map(refresh));
  }
  start();
})();
