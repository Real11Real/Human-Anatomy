// সাহায্য ও পরিচিতি ডায়ালগ
import { gsap } from 'gsap';
import { icon } from './icons.js';

const HELP = () => `
  <h2>কীভাবে ব্যবহার করবেন</h2>
  <p class="lead">মানবদেহের ৩ডি মডেল ঘুরিয়ে, কাছে টেনে এবং যেকোনো অংশে ক্লিক করে বিস্তারিত জানুন।</p>
  <div class="help-grid">
    <div class="help-item"><span class="i">${icon('click')}</span><div><b>অংশে ক্লিক</b><span>যেকোনো অঙ্গে ক্লিক করলে সেটি দেহ থেকে আলাদা হয়ে সামনে চলে আসবে এবং ডান পাশে তথ্য দেখাবে।</span></div></div>
    <div class="help-item"><span class="i">${icon('mouse')}</span><div><b>ঘোরানো</b><span>মাউসের বাম বাটন চেপে টানুন (মোবাইলে এক আঙুলে টানুন)।</span></div></div>
    <div class="help-item"><span class="i">${icon('zoom')}</span><div><b>জুম</b><span>মাউস হুইল স্ক্রল করুন (মোবাইলে দুই আঙুলে চিমটি দিন)।</span></div></div>
    <div class="help-item"><span class="i">${icon('hand')}</span><div><b>সরানো</b><span>ডান বাটন বা Shift চেপে টানুন (মোবাইলে দুই আঙুলে টানুন)।</span></div></div>
    <div class="help-item"><span class="i">${icon('list')}</span><div><b>দেহতন্ত্র মেনু</b><span>বাম পাশের মেনু থেকে একটি তন্ত্র বেছে নিন—শুধু সেই তন্ত্রের অংশগুলো দেখাবে।</span></div></div>
    <div class="help-item"><span class="i">${icon('explode')}</span><div><b>বিচ্ছিন্ন দৃশ্য</b><span>টুলবারের বোতামে সব অংশ একসাথে আলাদা হয়ে ছড়িয়ে যাবে।</span></div></div>
  </div>
  <div class="keys">
    <div><kbd>Esc</kbd> ফিরে যান / বন্ধ করুন</div>
    <div><kbd>/</kbd> অঙ্গ খুঁজুন</div>
    <div><kbd>←</kbd><kbd>→</kbd> একই তন্ত্রের আগের/পরের অংশ</div>
    <div><kbd>R</kbd> দৃশ্য রিসেট · <kbd>S</kbd> ত্বক · <kbd>L</kbd> লেবেল · <kbd>E</kbd> বিচ্ছিন্ন দৃশ্য · <kbd>F</kbd> পূর্ণপর্দা</div>
  </div>`;

const ABOUT = () => `
  <h2>মানবদেহ ৩ডি সম্পর্কে</h2>
  <p class="lead">বাংলা ভাষায় মানবদেহের গঠন শেখার জন্য একটি ইন্টারঅ্যাক্টিভ ৩ডি ওয়েবসাইট।</p>
  <p>এখানে ৯টি দেহতন্ত্রের ৬৩টি অংশ—হাড়, পেশি, স্নায়ু, রক্তনালি এবং বিভিন্ন অঙ্গ—ত্রিমাত্রিকভাবে দেখানো হয়েছে। প্রতিটি অংশের পরিচিতি, কাজ, মজার তথ্য এবং স্বাস্থ্য-পরামর্শ বাংলায় লেখা।</p>
  <p>৩ডি মডেলটি সম্পূর্ণভাবে প্রোগ্রামের মাধ্যমে (প্রসিডিউরাল জ্যামিতি) তৈরি—তাই এটি সরলীকৃত শিক্ষামূলক উপস্থাপনা, হুবহু চিকিৎসা-মানের মডেল নয়।</p>
  <div class="tech"><span>Three.js</span><span>WebGL</span><span>GSAP</span><span>GLSL শেডার</span><span>Vite</span></div>
  <p class="note">⚠️ এই ওয়েবসাইটের তথ্য শুধু শিক্ষার উদ্দেশ্যে। কোনো শারীরিক সমস্যায় অবশ্যই নিবন্ধিত চিকিৎসকের পরামর্শ নিন।</p>`;

export function createModal({ root, card, reducedMotion }) {
  let open = false;
  let lastFocus = null;
  function show(kind) {
    lastFocus = document.activeElement;
    card.innerHTML = `<button class="round-btn modal-close" aria-label="বন্ধ করুন">${icon('close')}</button>` + (kind === 'about' ? ABOUT() : HELP());
    root.setAttribute('aria-hidden', 'false');
    open = true;
    gsap.set(root, { visibility: 'visible' });
    gsap.to(root, { opacity: 1, duration: reducedMotion ? 0.01 : 0.3 });
    gsap.fromTo(card, { y: 24, scale: 0.97, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: reducedMotion ? 0.01 : 0.5, ease: 'expo.out' });
    gsap.from(card.querySelectorAll('.help-item, .keys > div, .tech span'), { y: 10, opacity: 0, stagger: 0.04, duration: 0.4, delay: 0.1 });
    card.querySelector('.modal-close').focus();
  }
  function hide() {
    if (!open) return;
    open = false;
    root.setAttribute('aria-hidden', 'true');
    gsap.to(root, { opacity: 0, duration: reducedMotion ? 0.01 : 0.25, onComplete: () => gsap.set(root, { visibility: 'hidden' }) });
    lastFocus?.focus?.();
  }
  root.addEventListener('click', (ev) => {
    if (ev.target === root || ev.target.closest('.modal-close')) hide();
  });
  return {
    show,
    hide,
    get open() {
      return open;
    },
  };
}
