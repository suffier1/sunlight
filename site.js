// At large text sizes a wrapped navigation bar should scroll away with the page.
const masthead = document.querySelector('.masthead');
const nav = masthead.querySelector('nav');
const brand = masthead.querySelector('.brand');
if ('ResizeObserver' in window) {
  new ResizeObserver(() => {
    masthead.classList.toggle('multiline', nav.getBoundingClientRect().top >= brand.getBoundingClientRect().bottom);
  }).observe(masthead);
}

// The release template lists platform links first. Match the visible order when tabbing.
const linuxLink = document.querySelector('#linux-download');
if (linuxLink) document.querySelector('.alt-download')?.after(linuxLink);

// In-view demonstrations loop independently. Windows animation settings also
// affect Chrome's reduced-motion query, so use a separate playback preference.
const films = [...document.querySelectorAll('.film video')];
const template = document.querySelector('#film-controls');
const autoplay = document.querySelector('#auto-video');
const preferenceKey = 'sunlight.videoAutoplay';
const paused = new Set();
const manual = new Set();
const requested = new Set();
const viewport = window.visualViewport;
let fullscreen;
let resumeFullscreen;

let preference;
try { preference = localStorage.getItem(preferenceKey); } catch { /* Storage is optional. */ }
function syncAutoplay() {
  autoplay.checked = preference == null ? !navigator.connection?.saveData : preference === 'on';
  updatePlayback();
}
autoplay.addEventListener('change', () => {
  preference = autoplay.checked ? 'on' : 'off';
  try { localStorage.setItem(preferenceKey, preference); } catch { /* Keep it for this page. */ }
  manual.clear();
  syncAutoplay();
});
autoplay.parentElement.hidden = false;

function visibleFilms() {
  const left = viewport?.offsetLeft ?? 0;
  const right = left + (viewport?.width ?? innerWidth);
  const top = Math.max(viewport?.offsetTop ?? 0, masthead.getBoundingClientRect().bottom);
  const bottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? innerHeight);
  return films.filter(video => {
    if (paused.has(video) || video.error || (!autoplay.checked && !manual.has(video))) return false;
    const rect = video.getBoundingClientRect();
    return rect.right > left && rect.left < right && rect.bottom > top && rect.top < bottom;
  });
}

function startVideo(video) {
  requested.add(video);
  video.muted = true;
  video.loop = true;
  if (video.ended) video.currentTime = 0;
  // Try once per visit to the viewport. A blocked play is not a user pause.
  video.play().catch(() => { /* The play button remains available. */ });
}

function updatePlayback() {
  if (fullscreen) return; // Leave native controls in charge until exit.
  const visible = document.hidden ? [] : visibleFilms();
  for (const video of requested) {
    if (!visible.includes(video)) {
      requested.delete(video);
      video.pause();
    }
  }
  for (const video of visible) {
    if (!requested.has(video)) startVideo(video);
  }
}

let frame;
function schedulePlayback() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = null;
    updatePlayback();
  });
}

for (const video of films) {
  const film = video.parentElement;
  film.append(template.content.cloneNode(true));
  const toggle = film.querySelector('.toggle');
  const enlarge = film.querySelector('.enlarge');
  const label = video.getAttribute('aria-label');
  enlarge.setAttribute('aria-label', label + ' 크게 보기');
  enlarge.href = film.querySelector('.media-error a').href = video.src;
  function sync() {
    toggle.classList.toggle('playing', !video.paused);
    toggle.setAttribute('aria-label', label + (video.paused ? ' 재생' : ' 일시정지'));
  }
  function flip() {
    // A browser or a hardware media key may have paused the video independently.
    requested.delete(video);
    if (video.paused) {
      paused.delete(video);
      manual.add(video);
    } else {
      paused.add(video);
      manual.delete(video);
      video.pause();
    }
    updatePlayback();
  }
  function failed() {
    requested.delete(video);
    film.querySelector('.media-error').hidden = false;
    film.querySelector('.film-tools').hidden = true;
  }
  video.addEventListener('play', sync);
  video.addEventListener('pause', sync);
  video.addEventListener('ended', () => {
    // Native looping normally skips ended. Recover if playback reached the end.
    if (!video.ended || fullscreen || !requested.delete(video)) return;
    updatePlayback();
  });
  video.addEventListener('click', () => { if (!video.controls) flip(); });
  toggle.addEventListener('click', flip);
  video.addEventListener('error', failed);
  if (video.error) failed();
  enlarge.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (document.fullscreenEnabled && video.requestFullscreen) {
      event.preventDefault();
      video.requestFullscreen().catch(() => window.open(enlarge.href, '_blank', 'noopener'));
    } else if (video.webkitEnterFullscreen && video.readyState) {
      event.preventDefault();
      video.webkitEnterFullscreen();
    }
  });
  function expand() {
    fullscreen = video;
    video.controls = true;
    for (const other of requested) if (other !== video) other.pause();
    requested.clear();
  }
  function collapse() {
    if (video !== fullscreen) return;
    fullscreen = null;
    video.controls = false;
    if (video.paused && !resumeFullscreen) paused.add(video);
    else {
      paused.delete(video);
      manual.add(video);
      if (!video.paused) requested.add(video);
    }
    resumeFullscreen = false;
    updatePlayback();
  }
  video.addEventListener('fullscreenchange', () => document.fullscreenElement === video ? expand() : collapse());
  video.addEventListener('webkitbeginfullscreen', expand);
  video.addEventListener('webkitendfullscreen', collapse);
  video.controls = false;
  sync();
}

document.addEventListener('visibilitychange', () => {
  if (!fullscreen) return updatePlayback();
  if (document.hidden) {
    resumeFullscreen = !fullscreen.paused;
    fullscreen.pause();
  } else if (resumeFullscreen) {
    resumeFullscreen = false;
    fullscreen.play().catch(() => {});
  }
});
window.addEventListener('scroll', schedulePlayback, { passive: true });
window.addEventListener('resize', schedulePlayback);
viewport?.addEventListener('scroll', schedulePlayback);
viewport?.addEventListener('resize', schedulePlayback);
window.addEventListener('pageshow', schedulePlayback);
document.addEventListener('toggle', schedulePlayback, true);
navigator.connection?.addEventListener?.('change', syncAutoplay);
document.fonts.ready.then(schedulePlayback);
syncAutoplay();

// Commands are regenerated for each release. Copy exactly what the visitor sees.
for (const block of document.querySelectorAll('pre.command')) block.tabIndex = 0;
const command = document.querySelector('#linux > pre.command code');
const copy = document.querySelector('.copy-command');
if (command && copy && navigator.clipboard?.writeText) {
  const status = copy.querySelector('[role=status]');
  copy.querySelector('button').addEventListener('click', async () => {
    status.textContent = '';
    try {
      await navigator.clipboard.writeText(command.textContent);
      status.textContent = '복사했습니다.';
      document.dispatchEvent(new Event('sunlight:linux-copied'));
    } catch {
      status.textContent = '위 명령을 직접 선택해 복사하세요.';
    }
  });
  copy.hidden = false;
}

// Optional: compare a downloaded file with the SHA-256 values printed on this page.
// The page works without this script; the form stays hidden when the browser cannot hash files.
(() => {
  const form = document.getElementById('compare');
  const published = [...document.querySelectorAll('[data-sha256][data-file]')]
    .map(el => ({ file: el.dataset.file, sha: el.dataset.sha256.toLowerCase() }));
  if (!form || !published.length || !window.crypto?.subtle || !window.isSecureContext || !Blob.prototype.arrayBuffer) return;

  const input = document.getElementById('compare-file');
  const result = document.getElementById('compare-result');
  const maxBytes = 300_000_000;
  let run = 0;

  form.addEventListener('submit', event => event.preventDefault());
  input.addEventListener('change', async () => {
    const file = input.files[0];
    const mine = ++run;
    result.textContent = '';
    if (!file) return;
    if (file.size > maxBytes) { result.textContent = '300 MB 이하의 파일을 선택하세요.'; return; }
    result.textContent = '확인하는 중…';
    try {
      const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
      if (mine !== run) return;
      const sha = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      const match = published.find(p => p.sha === sha);
      if (match) {
        result.textContent = match.file === file.name
          ? `${match.file} 파일의 확인값과 일치합니다.`
          : `이름은 다르지만 ${match.file} 파일의 확인값과 일치합니다.`;
      } else {
        result.textContent = '이 페이지에 일치하는 파일이 없습니다. 실행하지 말고 다시 받으세요.';
      }
    } catch {
      if (mine === run) result.textContent = '파일을 읽지 못했습니다. 다시 선택하세요.';
    }
  });
  form.hidden = false;
})();

// The apps link directly to sections including #mac, #linux and #phone-title.
function reveal(hash) {
  if (!hash) return;
  let id;
  try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
  const target = document.getElementById(id);
  if (!target) return;
  for (let el = target; el; el = el.parentElement) {
    if (el instanceof HTMLDetailsElement) el.open = true;
  }
  const section = target.matches('.answer, #mac-check') ? target.closest('details') : target;
  if (section.matches('details')) section.querySelector('summary')?.focus({ preventScroll: true });
  section.scrollIntoView({ block: 'start' });
}
window.addEventListener('hashchange', () => reveal(location.hash));
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a');
  if (!link) return;
  if (link.hash && link.hash === location.hash && document.getElementById(link.hash.slice(1))?.closest('details')) {
    event.preventDefault();
    reveal(link.hash);
  }
});
if (location.hash) {
  reveal(location.hash);
  window.addEventListener('load', () => reveal(location.hash), { once: true });
}
