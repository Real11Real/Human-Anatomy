// অংশ ও তন্ত্র খোঁজা (বাংলা ও ইংরেজি নাম, বিকল্প নাম)
import { normalize, escapeHtml as e } from '../utils/bn.js';

export function createSearch({ input, list, parts, systems, onPick, onSystem }) {
  const sysById = Object.fromEntries(systems.map((s) => [s.id, s]));
  const index = [];
  for (const p of Object.values(parts)) {
    const keys = [p.name, p.en, ...(p.aliases || [])].map(normalize);
    index.push({ type: 'part', id: p.id, name: p.name, sub: sysById[p.system].name, color: sysById[p.system].color, keys });
  }
  for (const s of systems) index.push({ type: 'system', id: s.id, name: s.name, sub: 'দেহতন্ত্র', color: s.color, keys: [s.name, s.en].map(normalize) });

  let results = [];
  let sel = 0;

  function score(item, q) {
    let best = 0;
    for (const k of item.keys) {
      if (k === q) best = Math.max(best, 100);
      else if (k.startsWith(q)) best = Math.max(best, 80 - k.length * 0.1);
      else if (k.includes(q)) best = Math.max(best, 50 - k.indexOf(q));
    }
    return best;
  }

  function run() {
    const q = normalize(input.value.trim());
    if (!q) {
      results = [];
      list.classList.remove('show');
      list.innerHTML = '';
      return;
    }
    results = index.map((it) => ({ it, s: score(it, q) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).slice(0, 8).map((r) => r.it);
    sel = 0;
    if (!results.length) {
      list.innerHTML = '<li class="empty">কিছু পাওয়া যায়নি — অন্য নামে চেষ্টা করুন</li>';
    } else {
      list.innerHTML = results
        .map((r, i) => `<li role="option"><button class="${i === 0 ? 'sel' : ''}" data-i="${i}" style="--c:${r.color}"><span class="dot"></span>${e(r.name)}<small>${e(r.sub)}</small></button></li>`)
        .join('');
    }
    list.classList.add('show');
  }

  function choose(i) {
    const r = results[i];
    if (!r) return;
    input.value = '';
    run();
    input.blur();
    if (r.type === 'part') onPick(r.id);
    else onSystem(r.id);
  }

  input.addEventListener('input', run);
  input.addEventListener('focus', run);
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (!results.length) return;
      sel = (sel + (ev.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      list.querySelectorAll('button').forEach((b, i) => b.classList.toggle('sel', i === sel));
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      choose(sel);
    } else if (ev.key === 'Escape') {
      input.value = '';
      run();
      input.blur();
    }
  });
  list.addEventListener('pointerdown', (ev) => {
    const b = ev.target.closest('button[data-i]');
    if (b) {
      ev.preventDefault();
      choose(+b.dataset.i);
    }
  });
  input.addEventListener('blur', () => setTimeout(() => list.classList.remove('show'), 120));
  return { focus: () => input.focus() };
}
