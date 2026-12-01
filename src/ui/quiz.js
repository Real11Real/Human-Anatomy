// কুইজ: নাম দেখে ৩ডি মডেলে সঠিক অংশটি খুঁজে ক্লিক করুন
import { gsap } from 'gsap';
import { toBn, escapeHtml as e } from '../utils/bn.js';
import { icon } from './icons.js';

const POOL = ['skull', 'spine', 'ribcage', 'shoulder-girdle', 'humerus', 'forearm-bones', 'hand-bones', 'pelvis', 'femur', 'patella', 'leg-bones', 'foot-bones', 'heart', 'lungs', 'trachea', 'larynx', 'stomach', 'liver', 'gallbladder', 'small-intestine', 'large-intestine', 'kidneys', 'bladder', 'thyroid', 'diaphragm', 'aorta', 'sciatic', 'arm-nerves'];
const QUESTIONS = 10;

export function createQuiz({ el, app, parts, onStart, onEnd, reducedMotion }) {
  let active = false;
  let queue = [];
  let idx = 0;
  let score = 0;
  let tries = 0;
  let lock = false;

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function start() {
    active = true;
    queue = shuffle(POOL.filter((id) => app.parts.has(id))).slice(0, QUESTIONS);
    idx = 0;
    score = 0;
    onStart();
    app.setQuizMode(true);
    el.classList.add('show');
    gsap.fromTo(el, { y: -20, opacity: 0 }, { y: 0, opacity: 1, duration: reducedMotion ? 0.01 : 0.6, ease: 'expo.out', clearProps: 'transform' });
    ask();
  }

  function ask() {
    tries = 0;
    lock = false;
    const id = queue[idx];
    el.innerHTML = `
      <div class="q-head"><span class="i">${icon('quiz')}</span>প্রশ্ন ${toBn(idx + 1)} / ${toBn(queue.length)}<span class="q-score">স্কোর: ${toBn(score)}</span></div>
      <div class="q-progress"><div style="width:${(idx / queue.length) * 100}%"></div></div>
      <p class="q-ask">৩ডি মডেলে নিচের অংশটি খুঁজে ক্লিক করুন:</p>
      <div class="q-target">${e(parts[id].name)}</div>
      <p class="q-feedback" id="qFeedback">ইঙ্গিত: মডেল ঘুরিয়ে দেখতে পারেন।</p>
      <div class="q-actions"><button class="btn" data-q="skip">এড়িয়ে যান</button><button class="btn" data-q="stop">কুইজ বন্ধ করুন</button></div>`;
    gsap.from(el.querySelector('.q-target'), { y: 10, opacity: 0, duration: 0.4 });
  }

  function feedback(text, cls) {
    const f = el.querySelector('#qFeedback');
    if (!f) return;
    f.className = 'q-feedback ' + (cls || '');
    f.textContent = text;
    gsap.fromTo(f, { x: cls === 'no' ? -8 : 0, opacity: 0.4 }, { x: 0, opacity: 1, duration: 0.4, ease: cls === 'no' ? 'elastic.out(1, 0.3)' : 'power2.out' });
  }

  function next() {
    idx++;
    if (idx >= queue.length) return finish();
    ask();
  }

  function onPick(id) {
    if (!active || lock) return;
    const target = queue[idx];
    if (!id) {
      feedback('কোনো অংশে ক্লিক পড়েনি — আবার চেষ্টা করুন।', 'no');
      return;
    }
    if (id === target) {
      lock = true;
      const pts = tries === 0 ? 1 : 0.5;
      score += pts;
      app.flashPart(id, '#38f0a0');
      feedback(tries === 0 ? 'একদম সঠিক! 🎉' : 'সঠিক! (দ্বিতীয় চেষ্টায়)', 'ok');
      setTimeout(next, 1300);
    } else {
      tries++;
      app.flashPart(id, '#ff5d73');
      if (tries >= 2) {
        lock = true;
        app.flashPart(target, '#5ee7ff');
        feedback(`এটি ${parts[id].name}। সঠিক উত্তর জ্বলজ্বল করছে।`, 'no');
        setTimeout(next, 2000);
      } else {
        feedback(`এটি ${parts[id].name} — আবার চেষ্টা করুন।`, 'no');
      }
    }
  }

  function finish() {
    const pct = Math.round((score / queue.length) * 100);
    const msg = pct >= 80 ? 'অসাধারণ! আপনি মানবদেহ ভালোই চেনেন।' : pct >= 50 ? 'ভালো হয়েছে! আরেকটু অনুশীলন করুন।' : 'চলুন আবার চেষ্টা করি — অংশগুলো ঘুরে দেখে নিন।';
    el.innerHTML = `
      <div class="q-result">
        <div class="q-head" style="justify-content:center"><span class="i">${icon('quiz')}</span>কুইজ শেষ</div>
        <div class="big">${toBn(score)} / ${toBn(queue.length)}</div>
        <p class="q-ask" style="margin:6px 0 14px">${msg}</p>
        <div class="q-actions" style="justify-content:center"><button class="btn primary" data-q="again">আবার খেলুন</button><button class="btn" data-q="stop">বন্ধ করুন</button></div>
      </div>`;
    gsap.from(el.querySelector('.big'), { scale: 0.5, opacity: 0, duration: 0.7, ease: 'back.out(2)' });
  }

  function skip() {
    if (lock) return;
    lock = true;
    app.flashPart(queue[idx], '#5ee7ff');
    feedback(`উত্তর: ${parts[queue[idx]].name} (জ্বলজ্বল করছে)`, '');
    setTimeout(next, 1600);
  }

  function stop() {
    if (!active) return;
    active = false;
    app.setQuizMode(false);
    gsap.to(el, { opacity: 0, duration: reducedMotion ? 0.01 : 0.35, onComplete: () => el.classList.remove('show') });
    onEnd();
  }

  el.addEventListener('click', (ev) => {
    const a = ev.target.closest('[data-q]')?.dataset.q;
    if (a === 'skip') skip();
    else if (a === 'stop') stop();
    else if (a === 'again') {
      active = false;
      start();
    }
  });
  app.addEventListener('pick', (ev) => onPick(ev.detail.id));
  return {
    start,
    stop,
    get active() {
      return active;
    },
  };
}
