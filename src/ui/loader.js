// লোডিং স্ক্রিন: অগ্রগতি, ইসিজি অ্যানিমেশন ও "জানেন কি?" তথ্য
import { gsap } from 'gsap';
import { toBn } from '../utils/bn.js';

const FACTS = [
  'প্রাপ্তবয়স্ক মানুষের দেহে <b>২০৬টি</b> হাড় আছে।',
  'হৃৎপিণ্ড দিনে প্রায় <b>১ লক্ষ</b> বার স্পন্দিত হয়।',
  'ক্ষুদ্রান্ত্র প্রায় <b>৬–৭ মিটার</b> লম্বা।',
  'মস্তিষ্কে প্রায় <b>৮৬০০ কোটি</b> নিউরন আছে।',
  'ত্বক দেহের <b>সবচেয়ে বড়</b> অঙ্গ।',
  'দেহের সবচেয়ে ছোট হাড় <b>স্টেপিস</b>—কানের ভেতরে থাকে।',
];

export function createLoader({ root, fill, pct, text, fact }) {
  let shown = 0;
  let i = Math.floor(Math.random() * FACTS.length);
  const setFact = () => {
    fact.innerHTML = `<b>জানেন কি?</b> ${FACTS[i % FACTS.length]}`;
    gsap.fromTo(fact, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.5 });
    i++;
  };
  setFact();
  const factTimer = setInterval(setFact, 3600);
  const ecg = root.querySelector('#ecgPath');
  let ecgTl = null;
  if (ecg) {
    const len = ecg.getTotalLength();
    gsap.set(ecg, { strokeDasharray: len, strokeDashoffset: len });
    ecgTl = gsap.to(ecg, { strokeDashoffset: -len, duration: 2.2, ease: 'none', repeat: -1 });
  }
  const counter = { v: 0 };
  return {
    progress(p) {
      const v = Math.max(shown, Math.min(1, p));
      shown = v;
      gsap.to(counter, {
        v: v * 100,
        duration: 0.3,
        overwrite: true,
        onUpdate: () => {
          fill.style.width = counter.v.toFixed(1) + '%';
          pct.textContent = toBn(Math.round(counter.v)) + '%';
        },
      });
      if (v > 0.86) text.textContent = 'দেহের অংশগুলো সাজানো হচ্ছে…';
    },
    done() {
      clearInterval(factTimer);
      return new Promise((resolve) => {
        gsap.timeline({ onComplete: () => { ecgTl?.kill(); root.remove(); resolve(); } })
          .to(root.querySelector('.loader-inner'), { scale: 0.96, opacity: 0, duration: 0.5, ease: 'power2.in' }, 0.25)
          .to(root, { opacity: 0, duration: 0.7, ease: 'power2.inOut' }, 0.45);
      });
    },
    error(msg) {
      clearInterval(factTimer);
      root.classList.add('error');
      text.textContent = msg;
      pct.textContent = '';
    },
  };
}
