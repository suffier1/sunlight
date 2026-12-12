// A single page is easier to read on a phone. Subsequent mode changes are always manual.
if (matchMedia('(max-width: 36rem)').matches) {
  document.querySelector('.modes [value=translation]').checked = true;
}

// Keep the examples still until playback is requested. Load a poster only for an open example.
const samples = [...document.querySelectorAll('.sample')];
const demo = document.querySelector('#demo');
const steps = document.querySelector('#demo-steps');

function selectSample(sample) {
  const video = sample.querySelector('video');
  if (!sample.open) {
    video?.pause();
    return;
  }
  for (const other of samples) {
    if (other !== sample) other.open = false;
  }
  if (video?.dataset.poster && !video.poster) video.poster = video.dataset.poster;
}
for (const sample of samples) {
  sample.addEventListener('toggle', () => selectSample(sample));
  const heading = sample.querySelector('summary');
  heading.addEventListener('click', () => {
    // Closing the previous example can move this heading behind the sticky header.
    requestAnimationFrame(() => {
      if (sample.open && heading.getBoundingClientRect().top < document.querySelector('.masthead').getBoundingClientRect().bottom) {
        heading.scrollIntoView({ block: 'start' });
      }
    });
  });
}
if (demo && steps) {
  const buttons = [...steps.querySelectorAll('button[data-at]')];
  const positions = buttons.map(button => Number(button.dataset.at));
  const mark = () => {
    let current = 0;
    while (current + 1 < positions.length && demo.currentTime >= positions[current + 1]) current++;
    buttons.forEach((button, i) => {
      if (i === current) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
  };
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    demo.currentTime = positions[i];
    demo.play().catch(() => demo.focus());
  }));
  demo.addEventListener('timeupdate', mark);
  mark();
  steps.hidden = false;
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
  const link = event.target.closest('a[href^="#"]');
  if (link && link.hash === location.hash && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    reveal(link.hash);
  }
});
reveal(location.hash);
