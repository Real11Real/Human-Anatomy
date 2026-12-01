// মাউসের পাশে অংশের নাম
import { gsap } from 'gsap';
import { escapeHtml as e } from '../utils/bn.js';

export function createTooltip(el) {
  let shown = false;
  let cur = null;
  return {
    show(name, sub, color, x, y) {
      if (cur !== name) {
        el.innerHTML = `<b>${e(name)}</b><span><i></i>${e(sub)} · ক্লিক করে আলাদা করুন</span>`;
        el.style.setProperty('--c', color);
        cur = name;
      }
      gsap.set(el, { x, y });
      if (!shown) {
        shown = true;
        gsap.to(el, { opacity: 1, duration: 0.18, overwrite: 'auto' });
      }
    },
    move(x, y) {
      if (shown) gsap.set(el, { x, y });
    },
    hide() {
      if (!shown) return;
      shown = false;
      cur = null;
      gsap.to(el, { opacity: 0, duration: 0.15, overwrite: 'auto' });
    },
  };
}
