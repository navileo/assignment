/* 
  Interactions for sticky header, navigation, carousel, and zoom
  - Sticky header appears after scrolling past first viewport height
  - Carousel supports prev/next, thumbnail selection, and keyboard nav
  - Hover/touch zoom shows magnified preview next to the stage
*/

// Utility: qs/qsa
const qs = (s, el = document) => el.querySelector(s);
const qsa = (s, el = document) => Array.from(el.querySelectorAll(s));

// Smooth scroll for in-page CTAs
qsa('[data-scroll-to]').forEach(btn => {
  btn.addEventListener('click', e => {
    const target = btn.getAttribute('data-scroll-to');
    const el = qs(target);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

// Primary nav dropdown (accessible)
(function initNav(){
  const group = qs('.nav-group');
  if(!group) return;
  const button = qs('.nav-button', group);
  button.addEventListener('click', () => {
    const expanded = group.getAttribute('aria-expanded') === 'true';
    group.setAttribute('aria-expanded', String(!expanded));
  });
  document.addEventListener('click', (e) => {
    if(!group.contains(e.target)) group.setAttribute('aria-expanded', 'false');
  });
})();

// Sticky header behavior
(function initStickyHeader(){
  const sticky = qs('#sticky-header');
  if(!sticky) return;
  let lastState = false;
  const threshold = () => window.innerHeight * 0.9; // first fold
  const update = () => {
    const shouldShow = window.scrollY > threshold();
    if (shouldShow !== lastState){
      sticky.classList.toggle('show', shouldShow);
      sticky.setAttribute('aria-hidden', String(!shouldShow));
      lastState = shouldShow;
    }
  };
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();

// Carousel + Zoom
(function initCarousel(){
  const stage = qs('#galleryStage');
  const mainImage = qs('#mainImage');
  const prevBtn = qs('#prevBtn');
  const nextBtn = qs('#nextBtn');
  const thumbList = qs('#thumbList');
  const thumbs = qsa('.thumb', thumbList);
  const lens = qs('#zoomLens');
  const preview = qs('#zoomPreview');

  if(!stage || !mainImage || !thumbs.length) return;

  const PLACEHOLDER =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#f1f5f9"/><stop offset="100%" stop-color="#e2e8f0"/></linearGradient></defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <g fill="#64748b" font-family="Segoe UI, Arial" font-size="22" text-anchor="middle">
    <text x="400" y="300">Image unavailable</text>
  </g></svg>`);

  const broken = new Set();
  const sources = thumbs.map(t => t.getAttribute('data-src'));
  let index = 0;

  // Attach fallback on thumbnail images too
  qsa('img', thumbList).forEach(img => {
    img.addEventListener('error', () => {
      img.src = PLACEHOLDER;
    }, { once:true });
  });

  function preload(src){
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = resolve;
      img.onerror = reject;
      img.src = src;
    });
  }

  function setIndex(i){
    index = (i + sources.length) % sources.length;
    const src = sources[index];
    // Attempt to preload; if it fails, mark as broken and use placeholder
    preload(src).then(() => {
      broken.delete(src);
      mainImage.dataset.fallback = 'false';
      mainImage.src = src;
      preview.style.backgroundImage = `url("${src}")`;
      preview.removeAttribute('data-fallback');
    }).catch(() => {
      broken.add(src);
      mainImage.dataset.fallback = 'true';
      mainImage.src = PLACEHOLDER;
      preview.style.backgroundImage = `url("${PLACEHOLDER}")`;
      preview.setAttribute('data-fallback','true');
    });
    thumbs.forEach((t, k) => {
      const active = k === index;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
  }
  function prev(){ setIndex(index - 1); }
  function next(){ setIndex(index + 1); }

  // Wire controls
  prevBtn?.addEventListener('click', prev);
  nextBtn?.addEventListener('click', next);
  thumbList.addEventListener('click', (e) => {
    const btn = e.target.closest('.thumb');
    if(!btn) return;
    const idx = thumbs.indexOf(btn);
    if(idx >= 0) setIndex(idx);
  });
  // Keyboard navigation
  stage.addEventListener('keydown', (e) => {
    if(e.key === 'ArrowLeft'){ e.preventDefault(); prev(); }
    if(e.key === 'ArrowRight'){ e.preventDefault(); next(); }
  });

  // Hover / pointer zoom
  const state = { w:0, h:0, lens:120, scale:2 };
  function updateStageRect(){
    const r = stage.getBoundingClientRect();
    state.w = r.width; state.h = r.height;
  }
  function showZoom(){
    updateStageRect();
    // Disable zoom if current image is a fallback
    if (mainImage.dataset.fallback === 'true') return;
    lens.classList.add('show');
    preview.classList.add('show');
  }
  function hideZoom(){
    lens.classList.remove('show');
    preview.classList.remove('show');
  }
  function moveLens(clientX, clientY){
    const r = stage.getBoundingClientRect();
    let x = clientX - r.left - state.lens/2;
    let y = clientY - r.top - state.lens/2;
    x = Math.max(0, Math.min(x, state.w - state.lens));
    y = Math.max(0, Math.min(y, state.h - state.lens));
    lens.style.transform = `translate(${x}px, ${y}px)`;
    const px = (x / (state.w - state.lens)) * 100;
    const py = (y / (state.h - state.lens)) * 100;
    preview.style.backgroundPosition = `${px}% ${py}%`;
    preview.style.backgroundSize = `${state.scale * 100}% auto`;
  }
  // Respect reduced motion / small screens (zoom preview hidden by CSS at <=1024px)
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!prefersReduced){
    stage.addEventListener('pointerenter', (e) => { showZoom(); moveLens(e.clientX, e.clientY); });
    stage.addEventListener('pointermove', (e) => moveLens(e.clientX, e.clientY));
    stage.addEventListener('pointerleave', hideZoom);
    window.addEventListener('scroll', hideZoom, { passive: true });
    window.addEventListener('resize', updateStageRect);
  }

  // Initialize
  setIndex(0);
})();

// Basic form handler (demo)
qs('.contact-form')?.addEventListener('submit', (e) => {
  e.preventDefault();
  alert('Thanks! We have received your request and will contact you soon.');
});
