// ৩ডি মডেলের ওপর ভাসমান লেবেল (তন্ত্র দেখার সময়)
import { gsap } from 'gsap';
import { escapeHtml as e } from '../utils/bn.js';

export function createLabels({ layer, app, parts, systems, onPick }) {
  const sysById = Object.fromEntries(systems.map((s) => [s.id, s]));
  let items = [];
  let enabled = true;
  const pos = {};

  function set(ids) {
    for (const it of items) it.el.remove();
    items = [];
    if (!enabled) return;
    for (const id of ids) {
      const p = parts[id];
      if (!p) continue;
      const el = document.createElement('button');
      el.className = 'lbl';
      el.type = 'button';
      el.style.setProperty('--c', sysById[p.system].color);
      el.innerHTML = `<i></i>${e(p.name)}`;
      el.addEventListener('click', () => onPick(id));
      el.addEventListener('pointerenter', () => app.highlightPart(id, true));
      el.addEventListener('pointerleave', () => app.highlightPart(id, false));
      layer.appendChild(el);
      items.push({ id, el, w: 0, h: 0 });
    }
    gsap.fromTo(items.map((i) => i.el), { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.5, stagger: 0.03, delay: 0.6, ease: 'back.out(2)' });
  }

  function clear() {
    set([]);
  }

  function update() {
    if (!items.length) return;
    const vis = [];
    for (const it of items) {
      const r = app.projectPart(it.id, pos);
      if (!r || !r.visible) {
        it.el.style.visibility = 'hidden';
        continue;
      }
      if (!it.w) {
        it.w = it.el.offsetWidth;
        it.h = it.el.offsetHeight;
      }
      vis.push({ it, x: r.x - 6, y: r.y - it.h / 2 });
    }
    vis.sort((a, b) => a.y - b.y);
    const placed = [];
    for (const v of vis) {
      let { x, y } = v;
      const { w, h } = v.it;
      for (let k = 0; k < 12; k++) {
        let pushed = false;
        for (const q of placed) {
          if (x < q.x + q.w && x + w > q.x && y < q.y + q.h + 2 && y + h + 2 > q.y) {
            y = q.y + q.h + 3;
            pushed = true;
          }
        }
        if (!pushed) break;
      }
      placed.push({ x, y, w, h });
      v.it.el.style.visibility = '';
      v.it.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }

  return {
    set,
    clear,
    update,
    setEnabled(v, ids) {
      enabled = v;
      set(v ? ids : []);
    },
    get enabled() {
      return enabled;
    },
  };
}
