// বাংলা সংখ্যা ও লেখা সহায়ক
const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBn(value) {
  return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[+d]);
}

// Normalise text for search: lowercase latin, strip spaces/punctuation, unify common Bengali variants
export function normalize(s) {
  return String(s)
    .toLowerCase()
    .replace(/[\s\-–—_()"'.,:;!?]/g, '')
    .replace(/ী/g, 'ি')
    .replace(/ূ/g, 'ু')
    .replace(/ৎ/g, 'ত')
    .replace(/ড়/g, 'র')
    .replace(/ঢ়/g, 'র')
    .replace(/য়/g, 'য')
    .replace(/ণ/g, 'ন')
    .replace(/[শষ]/g, 'স');
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
