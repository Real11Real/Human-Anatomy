// নিচের টুলবার: দৃশ্য নিয়ন্ত্রণ
import { icon } from './icons.js';

export function createToolbar(root, defs) {
  const btns = {};
  root.innerHTML = '';
  for (const d of defs) {
    if (d === '|') {
      const sep = document.createElement('span');
      sep.className = 'tool-sep';
      root.appendChild(sep);
      continue;
    }
    const b = document.createElement('button');
    b.className = 'tool';
    b.type = 'button';
    b.title = d.title;
    b.setAttribute('aria-label', d.title);
    if (d.toggle) b.setAttribute('aria-pressed', String(!!d.value));
    b.innerHTML = `<span class="i">${icon(d.icon)}</span><span class="t">${d.label}</span>`;
    b.addEventListener('click', () => {
      if (d.toggle) {
        const v = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', String(v));
        d.onToggle(v);
      } else d.onClick();
    });
    root.appendChild(b);
    btns[d.id] = b;
  }
  return {
    set(id, v) {
      btns[id]?.setAttribute('aria-pressed', String(!!v));
    },
    get(id) {
      return btns[id]?.getAttribute('aria-pressed') === 'true';
    },
    btns,
  };
}
