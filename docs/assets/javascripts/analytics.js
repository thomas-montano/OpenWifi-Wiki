// GoatCounter's /count endpoint accepts page views and named events without its hosted script.
// Material's document$ emits for the first page and every instant navigation.
(function () {
  const endpoint = 'https://thomasmontano.goatcounter.com/count';
  const siteHost = 'thomas-montano.github.io';
  let lastPath;
  let firstPage = true;
  let agent = false;

  function isAgent() {
    const url = new URL(location.href);
    if (url.searchParams.get('gc') === 'agent') {
      agent = true;
      // Copied or shared addresses must not mark the people who open them.
      url.searchParams.delete('gc');
      history.replaceState(history.state, '', url);
    }
    return agent;
  }

  function send(fields) {
    // Keep local previews and copies of the generated site out of the reports.
    if (location.hostname !== siteHost) return;

    const payload = { ...fields };
    if (isAgent()) {
      payload.p = (fields.e ? 'agent:' : '/__agent__') + fields.p;
      if (fields.t) payload.t = 'Agent: ' + fields.t;
    } else if (navigator.webdriver) {
      // Marked agents skip the flag so GoatCounter keeps them in the agent paths.
      payload.b = '153';
    }

    fetch(endpoint + '?' + new URLSearchParams(payload), {
      method: 'POST',
      mode: 'no-cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true
    }).catch(function () {
      // A blocked analytics request must not affect wiki navigation.
    });
  }

  function event(name, title, inSession) {
    // ns=1 stores the event without a session, so every click counts as a visit.
    // Without it the event joins the reader's session (UA + IP, 8 hours) and can be
    // read next to their page views in the export, but a repeat in the same session
    // is stored without counting as a new visit.
    const fields = { p: name, t: title || name, e: '1' };
    if (!inSession) fields.ns = '1';
    send(fields);
  }

  function referringHost() {
    try {
      const source = new URL(document.referrer);
      if (!['http:', 'https:'].includes(source.protocol)) return;
      if (source.hostname === location.hostname) return;
      return source.hostname.toLowerCase();
    } catch (_) {
      return;
    }
  }

  function sourceTag() {
    // Sites and AI assistants such as ChatGPT tag their links with utm_source. Only that value is sent, and
    // only when it is a short name, so other query parameters and personal data stay in the browser.
    const value = (new URLSearchParams(location.search).get('utm_source') || '').trim().toLowerCase();
    if (/^[a-z0-9][a-z0-9._-]{0,63}$/.test(value)) return value;
  }

  function outboundCategory(url) {
    const path = url.pathname.toLowerCase();
    if (/\.(img|zip|xz|gz|tgz|bit|xsa)$/.test(path) || path.includes('/releases/download/')) return 'download';
    if (url.hostname === 'github.com' && (path.startsWith('/open-sdr/openwifi-hw-img') || url.hash.toLowerCase().startsWith('#download'))) return 'download';
    if (/\/releases(?:\/|$)/.test(path)) return 'releases';
    if (url.hostname === 'github.com' && (path.startsWith('/open-sdr/') || path.startsWith('/thomas-montano/openwifi-wiki/'))) return 'source';
    return 'other';
  }

  function outboundDestination(url) {
    // The query string can carry personal data, so only the host and path are recorded.
    return (url.hostname + url.pathname).replace(/\/+$/, '').slice(0, 250);
  }

  function trackOutbound(click) {
    if (click.type === 'auxclick' && click.button !== 1) return;
    const link = click.target.closest('a[href]');
    if (!link) return;

    const target = new URL(link.href);
    if (!['http:', 'https:'].includes(target.protocol)) return;
    if (target.hostname === location.hostname) return;
    const category = 'outbound:' + outboundCategory(target);
    event(category + ':' + outboundDestination(target), category);
  }

  function searchTerm(text) {
    // Queries can carry personal data, so email and IPv4 addresses are masked and the length is capped.
    return text.trim().toLowerCase()
      .replace(/\S+@\S+/g, '<email>')
      .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '<ip>')
      .replace(/\s+/g, ' ')
      .slice(0, 50);
  }

  function setUpSearch() {
    const form = document.forms.search;
    if (!form) return;
    const input = form.querySelector('[data-md-component="search-query"]');
    const result = document.querySelector('.md-search-result__meta');
    if (!input || !result) return;

    let used = false;
    const reported = new Set();

    function reportOnce(kind, target) {
      const term = searchTerm(input.value);
      const key = kind + term + (target || '');
      if (!term || reported.has(key)) return;
      // Search events stay in the session so a search can be matched to the pages around it.
      event('search:' + kind + ':' + term + (target ? ' > ' + target : ''), 'search:' + kind, true);
      reported.add(key);
    }

    function resultTarget(link) {
      // Page and section only: the ?h= highlight query repeats the search term.
      const url = new URL(link.href, location.href);
      return (url.pathname.replace(/^\/OpenWifi-Wiki/, '') + url.hash).slice(0, 150);
    }

    function reportOutcome() {
      // Checked when the reader leaves the search box, so the prefixes typed on the way to a term are not reported.
      const meta = result.textContent.trim();
      if (meta === 'No matching documents') reportOnce('miss');
      else if (/^\d+ matching documents?$/.test(meta)) reportOnce('hit');
    }

    input.addEventListener('input', function () {
      if (!input.value.trim()) {
        used = false;
        reported.clear();
        return;
      }
      if (!used) {
        event('search:used', null, true);
        used = true;
      }
    });

    input.addEventListener('blur', reportOutcome);
    input.addEventListener('keydown', function (key) {
      if (key.key === 'Enter') reportOutcome();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') reportOutcome();
    });
    // Material opens the top result on Enter by clicking it, so this also counts keyboard selections.
    document.addEventListener('click', function (click) {
      const link = click.target instanceof Element && click.target.closest('.md-search-result a[href]');
      if (link) reportOnce('click', resultTarget(link));
    });
  }

  document$.subscribe(function () {
    const path = location.pathname;
    const pageKey = (isAgent() ? '/__agent__' : '') + path;
    if (pageKey !== lastPath) {
      const fields = { p: path, t: document.title, s: screen.width };
      if (firstPage) {
        const source = referringHost();
        if (source) fields.r = 'https://' + source;
        // GoatCounter lists the utm_source value as the referrer, which credits visits whose browser sent no referrer.
        const tag = sourceTag();
        if (tag) fields.q = 'utm_source=' + tag;
        firstPage = false;
      }
      send(fields);
      lastPath = pageKey;
    }

    const form = document.forms.feedback;
    if (!form || form.dataset.analyticsBound) return;
    form.dataset.analyticsBound = 'true';
    form.addEventListener('submit', function (submit) {
      submit.preventDefault();
      const rating = submit.submitter && submit.submitter.getAttribute('data-md-value');
      if (rating !== 'yes' && rating !== 'no') return;
      event('feedback:' + rating + ':' + location.pathname);
      form.querySelector('fieldset').disabled = true;
      const note = form.querySelector('.md-feedback__note [data-md-value="' + rating + '"]');
      if (note) note.hidden = false;
    });
    form.hidden = false;
  });

  document.addEventListener('click', trackOutbound);
  document.addEventListener('auxclick', trackOutbound);
  setUpSearch();
})();
