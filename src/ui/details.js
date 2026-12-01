// ডান পাশের বিস্তারিত প্যানেল (অংশ) এবং তন্ত্র-পরিচিতি কার্ড
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { icon } from './icons.js';
import { escapeHtml as e } from '../utils/bn.js';

gsap.registerPlugin(SplitText);

const touch = () => window.matchMedia('(pointer: coarse)').matches;

const TABS = [
  ['intro', 'পরিচিতি'],
  ['func', 'কাজ'],
  ['facts', 'তথ্য'],
  ['health', 'স্বাস্থ্য'],
];

export function createDetails({ panel, card, systems, parts, onClose, onNav, onRelated, isMobile, reducedMotion }) {
  let current = null;
  let open = false;
  let cardOpen = false;
  const D = reducedMotion ? 0.01 : 1;
  const sysById = Object.fromEntries(systems.map((s) => [s.id, s]));

  function render(part) {
    const sys = sysById[part.system];
    const c = sys.color;
    panel.style.setProperty('--c', c);
    const stats = part.stats.map(([k, v]) => `<div class="stat"><span>${e(k)}</span><b>${e(v)}</b></div>`).join('');
    const li = (arr) => arr.map((t) => `<li>${e(t)}</li>`).join('');
    const rel = (part.related || [])
      .filter((r) => parts[r])
      .map((r) => {
        const rp = parts[r];
        return `<button class="rel-chip" data-rel="${r}" style="--c:${sysById[rp.system].color}"><span class="dot"></span>${e(rp.name)}</button>`;
      })
      .join('');
    const otherSystems = (part.systems || []).filter((s) => s !== part.system).map((s) => `<span class="chip" style="--c:${sysById[s].color}"><span class="dot"></span>${e(sysById[s].name)}</span>`).join('');
    panel.innerHTML = `
      <div class="d-top">
        <div class="d-row">
          <span class="chip"><span class="dot"></span>${e(sys.name)}</span>${otherSystems}
          <div class="d-nav">
            <button class="round-btn" data-act="prev" aria-label="আগের অংশ" title="আগের অংশ (←)">${icon('prev')}</button>
            <button class="round-btn" data-act="next" aria-label="পরের অংশ" title="পরের অংশ (→)">${icon('next')}</button>
            <button class="round-btn" data-act="close" aria-label="বন্ধ করুন" title="বন্ধ করুন (Esc)">${icon('close')}</button>
          </div>
        </div>
        <h2 class="d-title" id="dTitle">${e(part.name)}</h2>
        <p class="d-en">${e(part.en)}</p>
      </div>
      <div class="d-body">
        <div class="stats">${stats}</div>
        <div class="tabs" role="tablist">
          <div class="tab-ind"></div>
          ${TABS.map(([id, label], i) => `<button class="tab${i === 0 ? ' active' : ''}" role="tab" data-tab="${id}" aria-selected="${i === 0}">${label}</button>`).join('')}
        </div>
        <div class="tab-pane active" data-pane="intro">
          <p>${e(part.summary)}</p>
          <h4><span class="i">${icon('pin')}</span>অবস্থান</h4>
          <div class="loc"><span class="i">${icon('body')}</span><span>${e(part.location)}</span></div>
          ${rel ? `<h4><span class="i">${icon('list')}</span>সম্পর্কিত অংশ</h4><div class="related">${rel}</div>` : ''}
        </div>
        <div class="tab-pane" data-pane="func">
          <h4><span class="i">${icon('spark')}</span>প্রধান কাজ</h4>
          <ul class="blist">${li(part.functions)}</ul>
        </div>
        <div class="tab-pane" data-pane="facts">
          <h4><span class="i">${icon('spark')}</span>জানেন কি?</h4>
          ${part.facts.map((f, i) => `<div class="fact"><b>মজার তথ্য ${['১', '২', '৩', '৪'][i]}</b>${e(f)}</div>`).join('')}
        </div>
        <div class="tab-pane" data-pane="health">
          <h4><span class="i">${icon('alert')}</span>সাধারণ রোগ ও সমস্যা</h4>
          <ul class="blist warn">${li(part.diseases)}</ul>
          <h4><span class="i">${icon('shield')}</span>সুস্থ রাখার উপায়</h4>
          <ul class="blist ok">${li(part.tips)}</ul>
          <p class="disclaimer"><span class="i">${icon('info')}</span><span>এই তথ্য শুধু শিক্ষামূলক; রোগ নির্ণয় বা চিকিৎসার জন্য অবশ্যই চিকিৎসকের পরামর্শ নিন।</span></p>
        </div>
      </div>
      <div class="d-hint"><span class="i">${icon('rotate')}</span>${touch() ? 'আঙুল দিয়ে টেনে অংশটি ঘুরিয়ে দেখুন · দুই আঙুলে জুম করুন' : 'মাউস টেনে অংশটি ঘুরিয়ে দেখুন · স্ক্রল করে জুম করুন'}</div>`;
    placeTabIndicator(panel.querySelector('.tab.active'), false);
  }

  function placeTabIndicator(tab, animate = true) {
    const ind = panel.querySelector('.tab-ind');
    if (!ind || !tab) return;
    const props = { x: tab.offsetLeft - 4, width: tab.offsetWidth };
    if (animate) gsap.to(ind, { ...props, duration: reducedMotion ? 0.01 : 0.4, ease: 'power3.out' });
    else gsap.set(ind, props);
  }

  panel.addEventListener('click', (ev) => {
    const act = ev.target.closest('[data-act]')?.dataset.act;
    if (act === 'close') return onClose();
    if (act === 'prev') return onNav(-1);
    if (act === 'next') return onNav(1);
    const rel = ev.target.closest('[data-rel]');
    if (rel) return onRelated(rel.dataset.rel);
    const tab = ev.target.closest('.tab');
    if (tab) selectTab(tab.dataset.tab);
  });

  function selectTab(id) {
    const tabs = panel.querySelectorAll('.tab');
    tabs.forEach((t) => {
      const on = t.dataset.tab === id;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', String(on));
      if (on) placeTabIndicator(t);
    });
    panel.querySelectorAll('.tab-pane').forEach((p) => {
      const on = p.dataset.pane === id;
      p.classList.toggle('active', on);
      if (on) gsap.fromTo(p.children, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: reducedMotion ? 0.01 : 0.45, stagger: 0.05, ease: 'power2.out' });
    });
  }

  function show(part) {
    const was = open;
    current = part.id;
    open = true;
    panel.setAttribute('aria-hidden', 'false');
    const mobile = isMobile();
    const build = () => {
      render(part);
      const title = panel.querySelector('#dTitle');
      const split = new SplitText(title, { type: 'words', wordsClass: 'word' });
      const tl = gsap.timeline();
      tl.from(split.words, { y: 22, opacity: 0, duration: 0.6 * D, stagger: 0.06, ease: 'back.out(1.6)' }, 0.05)
        .from(panel.querySelectorAll('.d-en, .chip'), { y: 8, opacity: 0, duration: 0.4 * D, stagger: 0.05 }, 0.1)
        .from(panel.querySelectorAll('.stat'), { y: 16, opacity: 0, scale: 0.94, duration: 0.5 * D, stagger: 0.07, ease: 'power3.out' }, 0.18)
        .from(panel.querySelectorAll('.tabs, .tab-pane.active > *'), { y: 14, opacity: 0, duration: 0.5 * D, stagger: 0.05, ease: 'power2.out' }, 0.28);
    };
    if (!was) {
      build();
      gsap.set(panel, { visibility: 'visible' });
      gsap.fromTo(
        panel,
        mobile ? { x: 0, y: 0, xPercent: 0, yPercent: 105 } : { x: 0, y: 0, xPercent: 110, yPercent: 0 },
        { x: 0, y: 0, xPercent: 0, yPercent: 0, duration: 0.9 * D, ease: 'expo.out', overwrite: true },
      );
    } else {
      const body = panel.querySelector('.d-body');
      gsap.to([panel.querySelector('.d-top'), body], {
        opacity: 0,
        x: -16,
        duration: 0.18 * D,
        onComplete: () => {
          build();
          gsap.fromTo([panel.querySelector('.d-top'), panel.querySelector('.d-body')], { opacity: 0, x: 16 }, { opacity: 1, x: 0, duration: 0.35 * D, ease: 'power2.out' });
        },
      });
    }
  }

  function hide() {
    if (!open) return;
    open = false;
    current = null;
    panel.setAttribute('aria-hidden', 'true');
    const mobile = isMobile();
    gsap.to(panel, { x: 0, y: 0, ...(mobile ? { xPercent: 0, yPercent: 105 } : { xPercent: 110, yPercent: 0 }), duration: 0.6 * D, ease: 'power3.in', overwrite: true, onComplete: () => gsap.set(panel, { visibility: 'hidden' }) });
  }

  function showSystem(sysId) {
    const s = sysById[sysId];
    if (!s) return hideSystem();
    card.style.setProperty('--c', s.color);
    card.innerHTML = `
      <div class="sc-head">
        <span class="sc-ico">${icon(s.icon)}</span>
        <div><h3>${e(s.name)}</h3><p class="en">${e(s.en)}</p></div>
        <button class="round-btn sc-close" aria-label="কার্ড বন্ধ করুন" data-act="sc-close">${icon('close')}</button>
      </div>
      <p class="sum">${e(s.summary)}</p>
      <div class="mini-stats">${s.stats.map(([k, v]) => `<div class="mini-stat"><b>${e(v)}</b><span>${e(k)}</span></div>`).join('')}</div>
      <p class="sc-tip"><span class="i">${icon('click')}</span>মডেলের কোনো অংশে বা বাম পাশের তালিকায় ক্লিক করুন</p>`;
    cardOpen = true;
    gsap.set(card, { visibility: 'visible' });
    gsap.fromTo(card, { opacity: 0, x: 30 }, { opacity: 1, x: 0, duration: 0.7 * D, ease: 'expo.out', overwrite: true });
    gsap.from(card.querySelectorAll('.mini-stat'), { y: 10, opacity: 0, stagger: 0.07, duration: 0.5 * D, delay: 0.15 * D });
  }

  function hideSystem() {
    if (!cardOpen) return;
    cardOpen = false;
    gsap.to(card, { opacity: 0, x: 30, duration: 0.35 * D, overwrite: true, onComplete: () => gsap.set(card, { visibility: 'hidden' }) });
  }
  card.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-act="sc-close"]')) hideSystem();
  });

  return {
    show,
    hide,
    showSystem,
    hideSystem,
    get open() {
      return open;
    },
    get cardOpen() {
      return cardOpen;
    },
    get current() {
      return current;
    },
  };
}
