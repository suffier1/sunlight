// Only measure the published site. Download links never depend on this script.
(() => {
  const root = 'https://suffier1.github.io/sunlight/';
  if (![root, root + 'index.html'].includes(location.origin + location.pathname)) return;
  const id = 'G-F02FD1EZGZ';
  const lifetime = 180 * 86400;
  const stop = document.getElementById('stop-stats');
  const status = document.getElementById('stats-status');
  const optedOut = () => {
    try {
      return navigator.globalPrivacyControl || navigator.doNotTrack === '1' ||
        /(?:^|;\s*)sunlight_choice=essential(?:;|$)/.test(document.cookie);
    } catch { return true; }
  };

  function showDisabled() {
    stop.hidden = true;
    status.textContent = '이 브라우저에서는 방문 통계가 꺼져 있습니다.';
    status.hidden = false;
  }

  if (optedOut()) { showDisabled(); return; }
  let active = false;
  let loaded = false;
  stop.hidden = false;
  stop.onclick = () => {
    try {
      document.cookie = 'sunlight_choice=essential; Path=/sunlight/; Max-Age=' + lifetime + '; Secure; SameSite=Lax';
    } catch { /* Disable for this page even if preferences cannot be stored. */ }
    disable();
    if (!optedOut()) status.textContent = '선택을 저장할 수 없어 이 페이지에서만 방문 통계를 껐습니다.';
  };

  function disable() {
    active = false;
    window['ga-disable-' + id] = true;
    showDisabled();
    try { clearAnalyticsCookies(); } catch { /* Cookie access can be disabled. */ }
  }
  function syncChoice() {
    if (active && optedOut()) disable();
  }
  window.addEventListener('pageshow', syncChoice);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncChoice(); });

  function clearAnalyticsCookies() {
    // gtag may use defaults in addition to the path-specific cookies.
    const suffix = id.slice(2);
    const names = ['sunlight_ga', 'sunlight_ga_' + suffix, '_ga_' + suffix];
    if (!document.cookie.split('; ').some(c => c.startsWith('_ga_') && !c.startsWith('_ga_' + suffix + '='))) names.push('_ga');
    for (const name of names) {
      for (const path of ['/sunlight/', '/']) {
        const expired = name + '=; Max-Age=0; Path=' + path + '; Secure; SameSite=Lax';
        document.cookie = expired;
        document.cookie = expired + '; Domain=' + location.hostname;
      }
    }
  }

  enable();

  function gtag() { window.dataLayer.push(arguments); }

  function enable() {
    active = true;
    // This static page uses fragments, never query parameters. Keep private URL
    // parameters out of automated collection as well as the initial page_view.
    if (location.search) {
      try { history.replaceState(history.state, '', location.pathname + location.hash); }
      catch { active = false; return; }
    }
    window.dataLayer = window.dataLayer || [];
    window.gtag = gtag;
    gtag('consent', 'default', {
      ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
    });
    // Leave ordinary GA4 defaults elsewhere. No consent is inferred from a visit.
    gtag('consent', 'default', {
      analytics_storage: 'denied',
      region: ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT',
        'LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH']
    });
    gtag('js', new Date());
    let referrer = '';
    try { referrer = new URL(document.referrer).origin; } catch { /* Direct visit. */ }
    gtag('set', {
      cookie_domain: 'none', cookie_path: '/sunlight/', cookie_prefix: 'sunlight',
      cookie_expires: lifetime, cookie_update: false, cookie_flags: 'SameSite=Lax;Secure'
    });
    gtag('config', id, {
      page_location: root, page_referrer: referrer,
      allow_google_signals: false, allow_ad_personalization_signals: false
    });
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    tag.onload = () => { loaded = true; };
    document.head.append(tag);
    observePage();
  }

  function observePage() {
    const send = (name, params) => { if (active) gtag('event', name, params); };
    // A visitor can click before Google's automatic file listener is available.
    document.addEventListener('click', e => {
      if (loaded || e.defaultPrevented) return;
      const link = e.target.closest('a[download]');
      if (!link || !link.href.startsWith(root)) return;
      const file = new URL(link.href);
      send('file_download', { file_name: file.pathname, file_extension: file.pathname.split('.').pop(), link_url: file.href });
    });
    // Linux has a copy button, not a download link. Never send clipboard contents.
    document.addEventListener('sunlight:linux-copied', () => send('copy_linux_command', {}));
    document.addEventListener('toggle', e => {
      const el = e.target;
      if (!el.matches('details[open]')) return;
      if (el.matches('#usage details[id]')) send('view_feature', { feature: el.id });
      if (el.matches('#install > div > details')) {
        send('view_install_guide', { guide: el.id || el.querySelector(':scope > .answer')?.id || 'other' });
      }
      if (el.matches('#update, #updates .older, #previous')) {
        send('view_release_notes', { section: el.id || 'history' });
      }
    }, true);

    // Autoplay loops must not count as repeated views. Count a demo once after
    // three seconds of visible playback, excluding background tabs and seeks.
    if (!('IntersectionObserver' in window)) return;
    const videos = new Map();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const state = videos.get(entry.target);
        if (state) {
          state.visible = entry.intersectionRatio >= 0.5;
          state.last = performance.now();
        }
      }
    }, { threshold: 0.5 });
    for (const video of document.querySelectorAll('.film video')) {
      const state = { visible: false, time: 0, last: 0 };
      videos.set(video, state);
      observer.observe(video);
      video.addEventListener('timeupdate', function count() {
        const now = performance.now();
        const delta = now - state.last;
        state.last = now;
        if (!state.visible || document.hidden || video.paused || video.seeking || delta > 500) return;
        state.time += delta;
        if (state.time < 3000) return;
        const demo = new URL(video.src).pathname.split('/').pop().replace('.mp4', '');
        send('video_engagement', { demo });
        observer.unobserve(video);
        videos.delete(video);
        video.removeEventListener('timeupdate', count);
      });
    }
  }
})();
