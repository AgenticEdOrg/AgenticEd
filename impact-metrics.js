/* Public aggregate metrics; missing data is never replaced with invented totals. */
(() => {
  'use strict';
  const cfg = window.AGENTICED_SUPABASE;
  if (!cfg || !cfg.url || !cfg.key) return;
  function show(id, value) {
    if (value === null || value === undefined || value === '') return false;
    const count = Number(value);
    const element = document.getElementById(id);
    if (!element || !Number.isSafeInteger(count) || count < 0) return false;
    element.textContent = new Intl.NumberFormat().format(count);
    return true;
  }
  async function read(name, render) {
    try {
      const response = await fetch(cfg.url.replace(/\/$/, '') + '/rest/v1/rpc/' + name, {
        method: 'POST',
        headers: { apikey: cfg.key, Authorization: 'Bearer ' + cfg.key, 'Content-Type': 'application/json' },
        body: '{}', signal: AbortSignal.timeout(8000)
      });
      if (!response.ok) return;
      const rows = await response.json();
      if (Array.isArray(rows) && rows[0]) render(rows[0]);
    } catch (_) { /* Leave unavailable metrics as a dash, or hidden. */ }
  }
  read('get_visit_stats', row => {
    show('impact-sessions', row.learner_sessions);
    show('impact-visits', row.total_visits);
  });
  read('get_certification_stats', row => show('impact-certified', row.certificates_issued));
  Promise.resolve(window.agenticedCountryReady).then(() => read('get_learning_reach_stats', row => {
    if (Number(row.countries) > 0 && show('impact-countries', row.countries)) {
      document.getElementById('impact-countries-stat').hidden = false;
    }
  }));
})();
