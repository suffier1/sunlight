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

// Only the recording in view plays. A deliberate pause survives scrolling and tab changes.
const films = [...document.querySelectorAll('.film')];
const clip = document.querySelector('dialog.clip');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const ratios = new Map();
const held = new Set();
let manual;
let showing;

function updatePlayback() {
  const fullscreen = document.fullscreenElement?.closest('.film');
  const auto = !motion.matches && !navigator.connection?.saveData;
  const visible = films.filter(f => ratios.get(f) >= .2 && !held.has(f));
  const preferred = visible.includes(manual) ? manual
    : auto && visible.sort((a, b) => ratios.get(b) - ratios.get(a))[0];
  // Enlarging a paused film must not start it or override reduced motion.
  const next = fullscreen ? (fullscreen === showing || fullscreen === manual) && fullscreen : preferred;
  const active = !document.hidden && !clip.open && next && !held.has(next) ? next : null;
  if (active === showing && (!active || !active.querySelector('video').paused)) return;
  showing?.querySelector('video').pause();
  showing = active;
  if (!active) return;
  const video = active.querySelector('video');
  video.muted = true;
  video.play().catch(reason => {
    // Autoplay can be disabled by the phone. Leave an explicit play control available.
    if (reason.name !== 'AbortError' && showing === active) {
      held.add(active);
      showing = null;
    }
  });
}

const observer = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
  for (const entry of entries) {
    ratios.set(entry.target, entry.intersectionRatio);
    if (!entry.isIntersecting && manual === entry.target) manual = null;
  }
  updatePlayback();
}, { threshold: [0, .2, .4, .6, .8, 1] });

for (const film of films) {
  const video = film.querySelector('video');
  const toggle = film.querySelector('.toggle');
  const enlarge = film.querySelector('.enlarge');
  const label = video.getAttribute('aria-label');
  function sync() {
    const playing = !video.paused;
    toggle.classList.toggle('playing', playing);
    toggle.setAttribute('aria-label', label + (playing ? ' 일시정지' : ' 재생'));
  }
  function flip() {
    if (video.paused) {
      held.delete(film);
      ratios.set(film, 1);
      manual = film;
    } else {
      held.add(film);
      manual = null;
      video.pause();
    }
    updatePlayback();
  }
  video.addEventListener('play', sync);
  video.addEventListener('pause', sync);
  video.addEventListener('click', () => { if (!video.controls) flip(); });
  toggle.addEventListener('click', flip);
  video.addEventListener('error', () => {
    held.add(film);
    film.querySelector('.media-error').hidden = false;
    film.querySelector('.film-tools').hidden = true;
    updatePlayback();
  });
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
  // Use the browser's seek bar in full screen, including on Safari.
  function fullscreenChanged(expanded) {
    video.controls = expanded;
    if (!expanded) {
      if (video.paused) held.add(film);
      else {
        held.delete(film);
        manual = film;
      }
    }
    updatePlayback();
  }
  video.addEventListener('fullscreenchange', () => fullscreenChanged(document.fullscreenElement === video));
  video.addEventListener('webkitendfullscreen', () => fullscreenChanged(false));
  video.controls = false;
  film.querySelector('.film-tools').hidden = false;
  if (observer) observer.observe(film);
}
document.addEventListener('visibilitychange', updatePlayback);
motion.addEventListener('change', updatePlayback);

// Detail clips stay ordinary links if dialogs are unavailable.
if (clip.showModal) {
  const video = clip.querySelector('video');
  const error = clip.querySelector('p');
  const title = clip.querySelector('strong');
  document.querySelectorAll('.answer a[href$=".mp4"]').forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      title.textContent = link.textContent.replace(/ 보기$/, '');
      video.setAttribute('aria-label', title.textContent);
      error.hidden = true;
      error.querySelector('a').href = link.href;
      video.src = link.href;
      clip.showModal();
      updatePlayback();
      video.play().catch(() => { /* Native controls allow manual playback. */ });
    });
  });
  video.addEventListener('error', () => { if (clip.open) error.hidden = false; });
  let resumeClip = false;
  document.addEventListener('visibilitychange', () => {
    if (!clip.open) return;
    if (document.hidden) {
      resumeClip = !video.paused;
      video.pause();
    } else if (resumeClip) {
      resumeClip = false;
      video.play().catch(() => {});
    }
  });
  clip.addEventListener('close', () => {
    resumeClip = false;
    video.pause();
    video.removeAttribute('src');
    video.load();
    updatePlayback();
  });
}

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
