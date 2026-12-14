// Only this public page loads GA. Never block a download on a response from Google.
(() => {
  const root = 'https://suffier1.github.io/sunlight/';
  const id = 'G-F02FD1EZGZ';
  const lifetime = 180 * 86400;
  const published = [root, root + 'index.html'].includes(location.origin + location.pathname);
  const bar = document.getElementById('stats');
  const settings = document.getElementById('cookie-choice');
  const linux = document.getElementById('show-command');
  const links = [...document.querySelectorAll('a[download]')].map(a => [a, a.getAttribute('href')]);
  const required = document.getElementById('essential');
  const analytics = document.getElementById('analytics');
  const confirm = document.getElementById('cookie-confirm');
  const back = document.getElementById('cookie-return');
  let pending, choice, active = false, loaded = false;

  function readChoice() {
    try { return document.cookie.match(/(?:^|; )sunlight_choice=(essential|all)(?:;|$)/)?.[1]; }
    catch { return undefined; }
  }

  function ask(link) {
    pending = link;
    const file = links.find(([a]) => a === link)?.[1];
    const name = document.getElementById('download-name');
    name.hidden = !file;
    name.textContent = file?.split('/').pop() || '';
    const platform = name.textContent.startsWith('Sunlight-Mac-') ? 'Mac' : 'Windows';
    document.getElementById('cookie-title').textContent = file
      ? platform + '용 Sunlight를 다운로드할까요?' : link === linux ? 'Linux 설치 명령' : '쿠키 선택';
    document.getElementById('download-intro').hidden = !link;
    confirm.textContent = file ? '다운로드' : link === linux ? '명령 보기' : '저장';
    required.checked = !!choice;
    analytics.checked = choice === 'all';
    confirm.disabled = !required.checked;
    back.hidden = true;
    if (bar.open) bar.close();
    bar.showModal();
  }

  // Remove the href while undecided, including the context-menu download action.
  for (const [link] of links) {
    link.addEventListener('keydown', e => {
      if (!choice && ['Enter', ' '].includes(e.key)) {
        e.preventDefault();
        ask(link);
      }
    });
    link.addEventListener('click', e => {
      if (!choice) {
        e.preventDefault();
        ask(link);
      } else if (active && !loaded) {
        // Once gtag loads, GA4 enhanced measurement handles file_download itself.
        // Handle a download before the asynchronous tag finishes loading.
        const file = new URL(link.href);
        gtag('event', 'file_download', {
          file_name: file.pathname, file_extension: file.pathname.split('.').pop(), link_url: file.href
        });
      }
    });
  }
  settings.onclick = () => ask();
  linux.onclick = () => ask(linux);
  settings.hidden = false;
  bar.oncancel = () => { pending = null; };
  document.getElementById('cookie-cancel').onclick = () => {
    pending = null;
    bar.close();
  };
  required.onchange = () => { confirm.disabled = !required.checked; };
  bar.querySelector('a').onclick = () => {
    back.hidden = false;
    back.textContent = pending && pending !== linux ? '다운로드로 돌아가기' : '쿠키 선택으로 돌아가기';
    bar.close();
  };
  back.onclick = () => {
    back.hidden = true;
    (pending || settings).focus();
    bar.showModal();
  };

  function update(value) {
    const previous = choice;
    choice = value;
    if (bar.open) bar.close();
    linux.hidden = !!choice;
    back.hidden = true;
    for (const [link, href] of links) {
      if (choice) {
        link.setAttribute('href', href);
        link.removeAttribute('role');
        link.removeAttribute('tabindex');
      } else {
        link.removeAttribute('href');
        link.setAttribute('role', 'button');
        link.tabIndex = 0;
      }
    }
    document.documentElement.classList.toggle('download-allowed', !!choice);
    document.documentElement.classList.add('download-ready');
    if (!published) return;
    if (!active) {
      if (!navigator.globalPrivacyControl && navigator.doNotTrack !== '1') enable();
    } else if (previous !== 'all' && choice === 'all') {
      gtag('consent', 'update', { analytics_storage: 'granted' });
      observePage();
    } else if (previous === 'all' && choice !== 'all') {
      window['ga-disable-' + id] = true;
      clearAnalyticsCookies();
      location.reload();
    }
  }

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

  confirm.onclick = () => {
    if (!required.checked) return;
    const value = analytics.checked ? 'all' : 'essential';
    const link = pending;
    pending = null;
    try {
      document.cookie = 'sunlight_choice=' + value + '; Path=/sunlight/; Max-Age=' + lifetime + '; Secure; SameSite=Lax';
    } catch { /* If cookies are blocked, keep the choice for this page only. */ }
    previousSaved = !!readChoice();
    update(value);
    if (link === linux) document.querySelector('#linux pre.command')?.focus();
    else if (link) { link.focus({ preventScroll: true }); link.click(); }
  };
  const initialChoice = readChoice();
  let previousSaved = !!initialChoice;
  update(initialChoice);
  function syncChoice() {
    const value = readChoice();
    if (value !== choice && (value || previousSaved)) {
      previousSaved = !!value;
      update(value);
    }
  }
  window.addEventListener('pageshow', e => { if (e.persisted) syncChoice(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncChoice(); });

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
      analytics_storage: choice === 'all' ? 'granted' : 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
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
    if (choice === 'all') observePage();
  }

  function observePage() {
    const send = (name, params) => { if (active) gtag('event', name, params); };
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
