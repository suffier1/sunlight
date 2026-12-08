// The demo loop: name the scene that is playing, jump to a scene, pause. Reduced motion: a still frame.
(() => {
  const video = document.getElementById('demo');
  const steps = document.getElementById('demo-steps');
  const toggle = document.getElementById('demo-toggle');
  if (!video || !steps || !toggle) return;
  const buttons = [...steps.querySelectorAll('button[data-at]')];
  const at = buttons.map(b => Number(b.dataset.at));
  const show = () => {
    let i = 0;
    while (i + 1 < at.length && video.currentTime >= at[i + 1]) i++;
    buttons.forEach((b, j) => j === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
  };
  const label = () => {
    toggle.classList.toggle('paused', video.paused);
    toggle.setAttribute('aria-label', video.paused ? '영상 재생' : '영상 일시정지');
  };
  video.addEventListener('timeupdate', show);
  video.addEventListener('seeked', show);
  video.addEventListener('play', label);
  video.addEventListener('pause', label);
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    video.currentTime = at[i] + 0.05; show();
    if (video.paused && !still) video.play().catch(() => {});
  }));
  toggle.addEventListener('click', () => { video.paused ? video.play().catch(() => {}) : video.pause(); });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!still) { video.preload = 'auto'; video.play().catch(() => {}); }
  if (still) {
    video.pause();
    const rest = () => { video.currentTime = 17; };  // the 번역 scene
    video.readyState >= 1 ? rest() : video.addEventListener('loadedmetadata', rest, { once: true });
  }
  steps.hidden = false; toggle.hidden = false; label(); show();
})();

// Feature clips: play while on screen, pause when scrolled away. Reduced motion or no script: the poster stays.
(() => {
  const clips = [...document.querySelectorAll("video.clip")];
  if (!clips.length) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mark = v => v.parentElement.classList.toggle("playing", !v.paused);
  const play = v => { v.preload = "auto"; v.play().catch(() => {}); };
  clips.forEach(v => {
    v.addEventListener("play", () => mark(v));
    v.addEventListener("pause", () => mark(v));
    const flip = () => { v.paused ? play(v) : v.pause(); v.dataset.held = v.paused ? "1" : ""; };
    v.addEventListener("click", flip);
    // keyboard: the clip is focusable and Enter/Space plays or pauses it
    v.tabIndex = 0;
    v.setAttribute("aria-description", "Enter로 재생·일시정지");
    v.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
  });
  if (still || !("IntersectionObserver" in window)) return;
  const seen = new IntersectionObserver(entries => entries.forEach(({ target: v, isIntersecting }) => {
    if (isIntersecting && !v.dataset.held) play(v);
    else if (!isIntersecting) v.pause();
  }), { threshold: 0.4 });
  clips.forEach(v => seen.observe(v));
})();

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
    if (file.size > maxBytes) { result.textContent = '파일이 너무 커서 이 브라우저에서 비교하지 않습니다. PowerShell로 확인하세요.'; return; }
    result.textContent = '확인하는 중…';
    try {
      const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
      if (mine !== run) return;
      const sha = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      const match = published.find(p => p.sha === sha);
      if (match) {
        result.textContent = match.file === file.name
          ? `${match.file}의 값과 같습니다.`
          : `${match.file}의 값과 같습니다. 파일 이름만 다릅니다.`;
      } else {
        result.textContent = '이 페이지의 값과 다릅니다. 받은 파일을 지우고 다시 받으세요.';
      }
    } catch {
      if (mine === run) result.textContent = '파일을 읽지 못했습니다. 다시 선택하거나 PowerShell로 확인하세요.';
    }
  });
  form.hidden = false;
})();

// A link to a folded help item (#linux, #mac-help, from the buttons or the apps' "새 버전") opens it.
(() => {
  const open = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const target = id && document.getElementById(id);
    if (target instanceof HTMLDetailsElement && !target.open) { target.open = true; target.scrollIntoView(); }
  };
  addEventListener('hashchange', open);
  open();
})();
