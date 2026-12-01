// Line icons (24×24, stroke = currentColor)
const s = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;

export const ICONS = {
  body: s('<circle cx="12" cy="4.5" r="2.2"/><path d="M8 21l1.2-7.5L7 9.5c1.6-1.4 3.2-2 5-2s3.4.6 5 2l-2.2 4L16 21M9.2 13.5h5.6"/>'),
  bone: s('<path d="M8.5 15.5l7-7"/><path d="M6.2 17.8a2.2 2.2 0 1 1-1.6-3.7 2.2 2.2 0 1 1 3.9-1.2L8.5 15.5M17.8 6.2a2.2 2.2 0 1 1 1.6 3.7 2.2 2.2 0 1 1-3.9 1.2L15.5 8.5"/>'),
  muscle: s('<path d="M5 18c2-1 3-3.5 3.2-6 .2-3 2-6 5.3-6.5 2.4-.4 4.3.9 4.6 2.6.3 1.6-.8 2.9-2.4 3"/><path d="M8.5 13.5c2.3.6 5 .4 7.7-1.6 1.8 1.2 2.8 3.2 2.3 5.5C18 19.6 15.8 21 13 21H6"/>'),
  brain: s('<path d="M9 4.5a3 3 0 0 0-3 3 3 3 0 0 0-2 5.2A3 3 0 0 0 6.5 18a2.8 2.8 0 0 0 5.5.7V5.6A2.6 2.6 0 0 0 9 4.5z"/><path d="M15 4.5a3 3 0 0 1 3 3 3 3 0 0 1 2 5.2 3 3 0 0 1-2.5 5.3 2.8 2.8 0 0 1-5.5.7"/><path d="M8.5 10.5c1 0 1.8.6 2 1.5M15.5 10.5c-1 0-1.8.6-2 1.5"/>'),
  heart: s('<path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.6 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/><path d="M5.5 12.5h3l1.5-2.5 2 5 1.5-2.5h5"/>'),
  lungs: s('<path d="M12 3.5v8M12 11.5c-1 0-2-.8-2.8-1.8M12 11.5c1 0 2-.8 2.8-1.8"/><path d="M9 7.5C6.5 7.5 4 11 4 15.5c0 2.6.8 4 2.6 4 1.6 0 3.4-1 3.4-3v-7"/><path d="M15 7.5c2.5 0 5 3.5 5 8 0 2.6-.8 4-2.6 4-1.6 0-3.4-1-3.4-3v-7"/>'),
  stomach: s('<path d="M9.5 3v3.5c0 1.5 1 2.5 2.5 2.5 3.5 0 6.5 2 6.5 5.8 0 3.6-3 6.2-7 6.2-3.2 0-5.5-1.8-5.5-4.3 0-1.8 1.3-2.7 2.8-2.7 1.4 0 2.2.9 3.2.9"/><path d="M5.5 17.2c-.8.9-1.2 2-1 3.3"/>'),
  kidney: s('<path d="M9.5 4c-3 0-5 3.2-5 8s2 8 5 8c2 0 3-1.3 3-3 0-1.4-1-2.2-1-3.5V11c0-1.3 1-2 1-3.5C12.5 5.4 11.5 4 9.5 4z"/><path d="M12.5 12h3.5c1.4 0 2.5 1.2 2.5 2.6V21"/>'),
  gland: s('<path d="M12 7c-1.2-2-3.2-3-5-2.4C4.5 5.4 4 8.4 5.5 11c1.2 2.1 3.8 3.2 6.5 3 2.7.2 5.3-.9 6.5-3 1.5-2.6 1-5.6-1.5-6.4-1.8-.6-3.8.4-5 2.4z"/><path d="M12 14v6M9.5 20h5"/>'),
  eye: s('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="1" fill="currentColor"/>'),
  quiz: s('<path d="M9.2 9.2a2.9 2.9 0 1 1 3.9 2.7c-.7.3-1.1 1-1.1 1.7v.9"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/><rect x="3.5" y="3.5" width="17" height="17" rx="5"/>'),
  help: s('<circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4v.6"/><circle cx="12" cy="16.6" r=".6" fill="currentColor"/>'),
  info: s('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".6" fill="currentColor"/>'),
  search: s('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
  reset: s('<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/>'),
  rotate: s('<path d="M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9"/><path d="M18.5 3.5v3.7h-3.7M5.5 20.5v-3.7h3.7"/>'),
  skin: s('<circle cx="12" cy="4.5" r="2.2"/><path d="M8 21l1.2-7.5L7 9.5c1.6-1.4 3.2-2 5-2s3.4.6 5 2l-2.2 4L16 21"/><path d="M3 12h1.5M19.5 12H21M4.5 6.5l1 1M19.5 6.5l-1 1" opacity=".7"/>'),
  labels: s('<path d="M4 6.5h9l3 3-3 3H4z"/><path d="M8 15.5h9l3 3-3 3H8" opacity=".55"/>'),
  explode: s('<rect x="9" y="9" width="6" height="6" rx="1.5"/><path d="M5 5l2.5 2.5M19 5l-2.5 2.5M5 19l2.5-2.5M19 19l-2.5-2.5M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>'),
  fullscreen: s('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  close: s('<path d="M6 6l12 12M18 6L6 18"/>'),
  chevron: s('<path d="M9 6l6 6-6 6"/>'),
  prev: s('<path d="M15 6l-6 6 6 6"/>'),
  next: s('<path d="M9 6l6 6-6 6"/>'),
  menu: s('<path d="M4 7h16M4 12h16M4 17h10"/>'),
  pin: s('<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  spark: s('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>'),
  list: s('<path d="M8 6.5h12M8 12h12M8 17.5h12"/><circle cx="4.2" cy="6.5" r=".8" fill="currentColor"/><circle cx="4.2" cy="12" r=".8" fill="currentColor"/><circle cx="4.2" cy="17.5" r=".8" fill="currentColor"/>'),
  shield: s('<path d="M12 3l7 3v5.5c0 4.5-3 8-7 9.5-4-1.5-7-5-7-9.5V6z"/><path d="M9 12l2 2 4-4"/>'),
  alert: s('<path d="M12 4l9 16H3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>'),
  mouse: s('<rect x="6.5" y="3" width="11" height="18" rx="5.5"/><path d="M12 7v3"/>'),
  hand: s('<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v7.5c0 4-2.5 7-6 7-2.6 0-4.1-1.3-5.6-3.5L3.6 14a1.5 1.5 0 0 1 2.4-1.8L8 14"/>'),
  zoom: s('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2M11 8.5v5M8.5 11h5"/>'),
  click: s('<path d="M9 3.5v3M4.5 5.5l2 2M3 10h3M12 10l8 3-3.3 1.5L15 18l-2-1.5L11 19z"/>'),
};

export function icon(name) {
  return ICONS[name] || '';
}

// fill <span data-icon="..."> placeholders
export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    if (!el.innerHTML.trim()) el.innerHTML = icon(el.dataset.icon);
  });
}
