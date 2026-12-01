// বাম পাশের মেনু: সম্পূর্ণ দেহ + দেহতন্ত্রসমূহ, প্রতিটির নিচে অংশের তালিকা (অ্যাকর্ডিয়ন)
import { gsap } from 'gsap';
import { icon } from './icons.js';
import { toBn, escapeHtml } from '../utils/bn.js';

export function createSidebar({ nav, systems, partsBySystem, parts, onSystem, onPart, onPartHover, reducedMotion }) {
  const items = [{ id: 'overview', name: 'সম্পূর্ণ দেহ', icon: 'body', color: '#5ee7ff', count: Object.keys(parts).length }, ...systems.map((s) => ({ ...s, count: partsBySystem[s.id].length }))];
  const indicator = document.createElement('div');
  indicator.className = 'nav-indicator';
  nav.appendChild(indicator);
  const els = new Map();
  for (const it of items) {
    const wrap = document.createElement('div');
    wrap.className = 'nav-item';
    wrap.dataset.id = it.id;
    wrap.style.setProperty('--c', it.color);
    const list = it.id === 'overview' ? '' : partsBySystem[it.id]
      .map((pid) => `<li><button class="part-link" data-part="${pid}" style="--c:${it.color}"><span class="dot"></span>${escapeHtml(parts[pid].name)}</button></li>`)
      .join('');
    wrap.innerHTML = `
      <button class="nav-btn" aria-expanded="false" data-system="${it.id}">
        <span class="sys-ico">${icon(it.icon)}</span>
        <span class="label">${escapeHtml(it.name)}</span>
        <span class="count">${toBn(it.count)}</span>
        ${it.id === 'overview' ? '' : `<span class="chev">${icon('chevron')}</span>`}
      </button>
      ${it.id === 'overview' ? '' : `<ul class="part-list" role="list">${list}</ul>`}`;
    nav.appendChild(wrap);
    els.set(it.id, wrap);
  }

  nav.addEventListener('click', (e) => {
    const pl = e.target.closest('.part-link');
    if (pl) {
      onPart(pl.dataset.part);
      return;
    }
    const nb = e.target.closest('.nav-btn');
    if (nb) onSystem(nb.dataset.system);
  });
  nav.addEventListener('pointerover', (e) => {
    const pl = e.target.closest('.part-link');
    if (pl) onPartHover(pl.dataset.part, true);
  });
  nav.addEventListener('pointerout', (e) => {
    const pl = e.target.closest('.part-link');
    if (pl) onPartHover(pl.dataset.part, false);
  });

  let active = null;
  const D = reducedMotion ? 0.01 : 0.45;

  function moveIndicator(id) {
    const el = els.get(id);
    if (!el) return;
    const color = items.find((i) => i.id === id).color;
    nav.style.setProperty('--sys', color);
    gsap.to(indicator, { y: el.offsetTop, opacity: 1, duration: D, ease: 'power3.out' });
  }

  function setActive(id) {
    if (active === id) return;
    const prev = active;
    active = id;
    for (const [sid, el] of els) {
      const on = sid === id;
      el.classList.toggle('active', on);
      const list = el.querySelector('.part-list');
      const btn = el.querySelector('.nav-btn');
      btn.setAttribute('aria-expanded', String(on && !!list));
      if (!list) continue;
      if (on) {
        el.classList.add('open');
        gsap.to(list, { height: 'auto', duration: D, ease: 'power3.out', onUpdate: () => sid === active && moveIndicator(id) });
        gsap.fromTo(list.querySelectorAll('li'), { x: -12, opacity: 0 }, { x: 0, opacity: 1, duration: D, stagger: 0.025, ease: 'power2.out' });
      } else if (sid === prev || el.classList.contains('open')) {
        el.classList.remove('open');
        gsap.to(list, { height: 0, duration: D * 0.8, ease: 'power3.inOut', onUpdate: () => moveIndicator(active) });
      }
    }
    moveIndicator(id);
    // keep active item visible
    const el = els.get(id);
    if (el) setTimeout(() => el.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' }), 50);
  }

  function setActivePart(pid) {
    nav.querySelectorAll('.part-link.active').forEach((b) => b.classList.remove('active'));
    if (!pid) return;
    const sel = active && active !== 'overview' ? `.nav-item[data-id="${active}"] .part-link[data-part="${pid}"]` : `.part-link[data-part="${pid}"]`;
    const b = nav.querySelector(sel);
    if (b) {
      b.classList.add('active');
      b.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  }

  function hoverPart(pid, on) {
    nav.querySelectorAll(`.part-link[data-part="${pid}"]`).forEach((b) => b.classList.toggle('hover', on));
  }

  window.addEventListener('resize', () => active && moveIndicator(active));
  return { setActive, setActivePart, hoverPart, items, el: nav };
}
