// মানবদেহ ৩ডি — অ্যাপ্লিকেশনের প্রবেশবিন্দু
import '@fontsource/hind-siliguri/400.css';
import '@fontsource/hind-siliguri/500.css';
import '@fontsource/hind-siliguri/600.css';
import '@fontsource/hind-siliguri/700.css';
import '@fontsource-variable/anek-bangla/index.css';
import './styles/main.css';

import { gsap } from 'gsap';
import { AnatomyApp } from './three/app.js';
import { SYSTEMS, SYSTEM_BY_ID } from './data/systems.js';
import { PARTS, PARTS_BY_SYSTEM } from './data/parts.js';
import { hydrateIcons, icon } from './ui/icons.js';
import { createSidebar } from './ui/sidebar.js';
import { createDetails } from './ui/details.js';
import { createSearch } from './ui/search.js';
import { createToolbar } from './ui/toolbar.js';
import { createTooltip } from './ui/tooltip.js';
import { createLabels } from './ui/labels.js';
import { createQuiz } from './ui/quiz.js';
import { createModal } from './ui/modal.js';
import { createLoader } from './ui/loader.js';
import { escapeHtml as e } from './utils/bn.js';

const $ = (s) => document.querySelector(s);
const appEl = $('#app');
const isMobile = () => window.matchMedia('(max-width: 900px)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const MODEL_URL = `${import.meta.env.BASE_URL}models/anatomy.glb`;
// keep animations in real time even on slow GPUs (only clamp genuinely long stalls, e.g. tab switches)
gsap.ticker.lagSmoothing(1200, 33);

hydrateIcons();
$('#menuBtn').innerHTML = icon('menu');
$('#closeDrawer').innerHTML = icon('close');

const loader = createLoader({ root: $('#loader'), fill: $('#loaderFill'), pct: $('#loaderPct'), text: $('#loaderText'), fact: $('#loaderFact') });

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch {
    return false;
  }
}

const state = { mode: 'overview', part: null };
let app;
let ui = {};

async function boot() {
  if (!webglOK()) {
    loader.error('দুঃখিত, আপনার ব্রাউজারে WebGL2 সমর্থিত নয়। সর্বশেষ Chrome, Edge, Firefox বা Safari ব্যবহার করুন।');
    return;
  }
  app = new AnatomyApp($('#viewport'), { lowPower: isMobile(), reducedMotion });
  window.__anatomy = app; // for debugging / automated tests
  try {
    await app.load(MODEL_URL, (p) => loader.progress(p));
  } catch (err) {
    console.error(err);
    loader.error('৩ডি মডেল লোড করা যায়নি। ইন্টারনেট সংযোগ দেখে পৃষ্ঠাটি আবার লোড করুন।');
    return;
  }
  buildUI();
  app.start();
  await loader.done();
  app.playIntro();
  introUI();
  window.__anatomyReady = true;
  setTimeout(() => routeFromHash(), reducedMotion ? 0 : 1800);
}

// ---------------------------------------------------------------- UI wiring
function buildUI() {
  ui.sidebar = createSidebar({
    nav: $('#nav'),
    systems: SYSTEMS,
    partsBySystem: PARTS_BY_SYSTEM,
    parts: PARTS,
    onSystem: (id) => goSystem(id),
    onPart: (id) => goPart(id),
    onPartHover: (id, on) => {
      if (!state.part) app.highlightPart(id, on);
    },
    reducedMotion,
  });
  ui.sidebar.setActive('overview');

  ui.details = createDetails({
    panel: $('#details'),
    card: $('#systemCard'),
    systems: SYSTEMS,
    parts: PARTS,
    onClose: () => closePart(),
    onNav: (d) => stepPart(d),
    onRelated: (id) => goPart(id),
    isMobile,
    reducedMotion,
  });

  ui.search = createSearch({ input: $('#search'), list: $('#searchResults'), parts: PARTS, systems: SYSTEMS, onPick: (id) => goPart(id), onSystem: (id) => goSystem(id) });
  ui.tooltip = createTooltip($('#tooltip'));
  ui.labels = createLabels({ layer: $('#labels'), app, parts: PARTS, systems: SYSTEMS, onPick: (id) => goPart(id) });
  ui.modal = createModal({ root: $('#modal'), card: $('#modalCard'), reducedMotion });
  ui.quiz = createQuiz({
    el: $('#quiz'),
    app,
    parts: PARTS,
    reducedMotion,
    onStart: () => {
      closeDrawer();
      if (state.part) closePart(true);
      if (state.mode !== 'overview') goSystem('overview');
      ui.details.hideSystem();
      ui.labels.clear();
      hideHint();
    },
    onEnd: () => {},
  });

  ui.toolbar = createToolbar($('#toolbar'), [
    { id: 'reset', icon: 'reset', label: 'রিসেট', title: 'দৃশ্য রিসেট করুন (R)', onClick: () => resetView() },
    { id: 'rotate', icon: 'rotate', label: 'ঘোরান', title: 'স্বয়ংক্রিয়ভাবে ঘোরান', toggle: true, value: false, onToggle: (v) => app.setAutoRotate(v) },
    '|',
    { id: 'skin', icon: 'skin', label: 'ত্বক', title: 'হলোগ্রাম ত্বক দেখান/লুকান (S)', toggle: true, value: true, onToggle: (v) => app.setSkinVisible(v) },
    { id: 'labels', icon: 'labels', label: 'লেবেল', title: 'নাম-লেবেল দেখান/লুকান (L)', toggle: true, value: true, onToggle: (v) => ui.labels.setEnabled(v, labelIds()) },
    { id: 'explode', icon: 'explode', label: 'বিচ্ছিন্ন দৃশ্য', title: 'সব অংশ আলাদা করে ছড়িয়ে দেখুন (E)', toggle: true, value: false, onToggle: (v) => toggleExplode(v) },
    '|',
    { id: 'fullscreen', icon: 'fullscreen', label: 'পূর্ণপর্দা', title: 'পূর্ণপর্দা (F)', onClick: () => toggleFullscreen() },
  ]);

  $('#quizBtn').addEventListener('click', () => ui.quiz.start());
  $('#helpBtn').addEventListener('click', () => {
    closeDrawer();
    ui.modal.show('help');
  });
  $('#aboutBtn').addEventListener('click', () => {
    closeDrawer();
    ui.modal.show('about');
  });
  $('#menuBtn').addEventListener('click', () => openDrawer());
  $('#closeDrawer').addEventListener('click', () => closeDrawer());
  appEl.addEventListener('click', (ev) => {
    if (appEl.classList.contains('drawer-open') && !ev.target.closest('#sidebar') && !ev.target.closest('#menuBtn')) closeDrawer();
  });
  $('#crumbs').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-go]');
    if (!b) return;
    const [kind, id] = b.dataset.go.split(':');
    if (kind === 'system') {
      if (state.part && state.mode === id) closePart();
      else goSystem(id);
    }
  });

  // 3D events
  app.addEventListener('select', (ev) => onSelected(ev.detail.id));
  app.addEventListener('deselect', (ev) => onDeselected(ev.detail));
  app.addEventListener('hover', (ev) => {
    const { id, x, y } = ev.detail;
    if (id && !state.part) {
      const p = PARTS[id];
      ui.tooltip.show(p.name, SYSTEM_BY_ID[p.system].name, SYSTEM_BY_ID[p.system].color, x, y);
      ui.sidebar.hoverPart(id, true);
    } else ui.tooltip.hide();
    if (!id) document.querySelectorAll('.part-link.hover').forEach((b) => b.classList.remove('hover'));
  });
  app.addEventListener('hovermove', (ev) => ui.tooltip.move(ev.detail.x, ev.detail.y));
  app.onFrame = () => ui.labels.update();

  window.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', routeFromHash);
  window.addEventListener('resize', () => updateViewShift());
  renderCrumbs();
  updateViewShift(false);
}

function introUI() {
  const D = reducedMotion ? 0.01 : 1;
  const tl = gsap.timeline({ delay: 0.2 * D });
  if (!isMobile()) tl.from('#sidebar', { x: -60, opacity: 0, duration: 0.9 * D, ease: 'expo.out', clearProps: 'transform' }, 0);
  tl.from('#nav .nav-item', { x: -24, opacity: 0, duration: 0.6 * D, stagger: 0.05, ease: 'power3.out', clearProps: 'transform' }, 0.25)
    .from('.sidebar-foot .foot-btn', { y: 12, opacity: 0, duration: 0.5 * D, stagger: 0.06 }, 0.5)
    .from('.topbar > *', { y: -24, opacity: 0, duration: 0.7 * D, stagger: 0.08, ease: 'expo.out', clearProps: 'transform' }, 0.2)
    .from('#toolbar', { y: 40, opacity: 0, duration: 0.8 * D, ease: 'expo.out', clearProps: 'transform' }, 0.5)
    .from('#toolbar .tool', { y: 10, opacity: 0, duration: 0.4 * D, stagger: 0.04 }, 0.7);
  showHint();
}

// ---------------------------------------------------------------- navigation
function goSystem(id) {
  closeDrawer();
  if (!SYSTEM_BY_ID[id]) id = 'overview';
  if (ui.quiz?.active && id !== 'overview') ui.quiz.stop();
  if (app.exploded) toggleExplode(false);
  state.mode = id;
  state.part = null;
  ui.details.hide();
  if (id === 'overview') ui.details.hideSystem();
  else ui.details.showSystem(id);
  updateViewShift();
  app.setMode(id);
  ui.sidebar.setActive(id);
  ui.sidebar.setActivePart(null);
  ui.labels.set(ui.labels.enabled ? labelIds() : []);
  renderCrumbs();
  writeHash();
}

function goPart(id) {
  const p = PARTS[id];
  if (!p || !app.parts.has(id)) return;
  closeDrawer();
  if (ui.quiz?.active) ui.quiz.stop();
  if (app.exploded) toggleExplode(false);
  let need = null;
  if (state.mode === 'overview') {
    if (p.systems.includes('muscular')) need = 'muscular';
  } else if (!p.systems.includes(state.mode)) need = p.system;
  if (need) {
    state.mode = need;
    app.setMode(need, { fly: false });
    ui.sidebar.setActive(need);
  }
  app.selectPart(id); // dispatches 'select' → onSelected
}

function onSelected(id) {
  state.part = id;
  appEl.classList.add('panel-open');
  ui.details.hideSystem();
  ui.details.show(PARTS[id]);
  ui.sidebar.setActivePart(id);
  ui.labels.clear();
  ui.tooltip.hide();
  hideHint();
  renderCrumbs();
  updateViewShift();
  writeHash();
}

function onDeselected(detail) {
  state.part = null;
  appEl.classList.remove('panel-open');
  ui.sidebar.setActivePart(null);
  if (detail.keepPanel) return;
  ui.details.hide();
  if (state.mode !== 'overview') {
    ui.details.showSystem(state.mode);
    ui.labels.set(ui.labels.enabled ? labelIds() : []);
  }
  renderCrumbs();
  updateViewShift();
  writeHash();
}

function closePart() {
  if (!state.part) return;
  app.clearSelection(); // → onDeselected
}

function stepPart(dir) {
  if (!state.part) return;
  const list = state.mode !== 'overview' ? PARTS_BY_SYSTEM[state.mode] : PARTS_BY_SYSTEM[PARTS[state.part].system];
  const i = list.indexOf(state.part);
  const next = list[(i + dir + list.length) % list.length];
  goPart(next);
}

function resetView() {
  if (state.part) closePart();
  else app.frameMode();
}

function labelIds() {
  if (state.mode === 'overview' || state.part) return [];
  return PARTS_BY_SYSTEM[state.mode];
}

function toggleExplode(v) {
  if (v && state.part) closePart();
  app.setExploded(v);
  ui.toolbar.set('explode', v);
}

function renderCrumbs() {
  const c = $('#crumbs');
  const parts = [];
  const overview = `<button data-go="system:overview">সম্পূর্ণ দেহ</button>`;
  if (state.mode === 'overview' && !state.part) parts.push(`<span class="cur">সম্পূর্ণ দেহ</span>`);
  else parts.push(overview);
  if (state.mode !== 'overview') {
    const s = SYSTEM_BY_ID[state.mode];
    parts.push('<span class="sep">›</span>');
    parts.push(state.part ? `<button data-go="system:${s.id}">${e(s.name)}</button>` : `<span class="cur">${e(s.name)}</span>`);
  }
  if (state.part) {
    parts.push('<span class="sep">›</span>');
    parts.push(`<span class="cur">${e(PARTS[state.part].name)}</span>`);
  }
  c.innerHTML = parts.join('');
}

// keep the model centred in the free screen area between panels
function updateViewShift(animate = true) {
  if (!app) return;
  const gap = 16;
  if (isMobile()) {
    let bottom = 0;
    if (state.part) bottom = $('#details').offsetHeight;
    else if (state.mode !== 'overview') bottom = $('#systemCard').offsetHeight + 74;
    app.frameInsets = { x: 0, y: bottom };
    app.setViewShift(0, bottom * 0.5, animate ? 0.9 : 0.01);
    return;
  }
  const L = $('#sidebar').offsetWidth + gap * 2;
  let R = 0;
  if (state.part) R = $('#details').offsetWidth + gap * 2;
  else if (state.mode !== 'overview') R = ($('#systemCard').offsetWidth + gap * 2) * 0.55;
  app.frameInsets = { x: L + R, y: 0 };
  app.setViewShift((R - L) / 2, 0, animate ? 0.9 : 0.01);
}

// ---------------------------------------------------------------- hint, drawer, fullscreen
let hintTimer = null;
function showHint() {
  const h = $('#hint');
  gsap.to(h, { opacity: 1, y: 0, duration: 0.6, delay: reducedMotion ? 0 : 2.4 });
  clearTimeout(hintTimer);
  hintTimer = setTimeout(hideHint, 12000);
}
function hideHint() {
  gsap.to('#hint', { opacity: 0, duration: 0.4, overwrite: true });
}
function openDrawer() {
  appEl.classList.add('drawer-open');
}
function closeDrawer() {
  appEl.classList.remove('drawer-open');
}
function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.();
}

// ---------------------------------------------------------------- keyboard
function onKey(ev) {
  const typing = ev.target.matches?.('input, textarea');
  if (ev.key === 'Escape') {
    if (ui.modal.open) return ui.modal.hide();
    if (appEl.classList.contains('drawer-open')) return closeDrawer();
    if (ui.quiz.active) return ui.quiz.stop();
    if (state.part) return closePart();
    if (state.mode !== 'overview') return goSystem('overview');
    return;
  }
  if (typing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.key === '/') {
    ev.preventDefault();
    ui.search.focus();
  } else if (ev.key === 'ArrowRight' && state.part) stepPart(1);
  else if (ev.key === 'ArrowLeft' && state.part) stepPart(-1);
  else if (ev.key === 'r' || ev.key === 'R') resetView();
  else if (ev.key === 's' || ev.key === 'S') ui.toolbar.btns.skin.click();
  else if (ev.key === 'l' || ev.key === 'L') ui.toolbar.btns.labels.click();
  else if (ev.key === 'e' || ev.key === 'E') ui.toolbar.btns.explode.click();
  else if (ev.key === 'f' || ev.key === 'F') toggleFullscreen();
}

// ---------------------------------------------------------------- deep links (#/system/x, #/part/y)
let writingHash = false;
function writeHash() {
  const h = state.part ? `#/part/${state.part}` : state.mode !== 'overview' ? `#/system/${state.mode}` : '';
  if ((location.hash || '') === h) return;
  writingHash = true;
  history.replaceState(null, '', h || location.pathname + location.search);
  writingHash = false;
}
function routeFromHash() {
  if (writingHash || !app?.ready || !ui.sidebar) return;
  const m = (location.hash || '').match(/^#\/(system|part)\/([\w-]+)/);
  if (!m) return;
  if (m[1] === 'system' && SYSTEM_BY_ID[m[2]] && state.mode !== m[2]) goSystem(m[2]);
  if (m[1] === 'part' && PARTS[m[2]] && state.part !== m[2]) goPart(m[2]);
}

boot();
