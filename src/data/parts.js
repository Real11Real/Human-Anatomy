import { PARTS_A } from './parts-a.js';
import { PARTS_B } from './parts-b.js';
import { SYSTEMS } from './systems.js';

// সব অংশের তথ্য, id অনুযায়ী
export const PARTS = { ...PARTS_A, ...PARTS_B };
for (const [id, p] of Object.entries(PARTS)) {
  p.id = id;
  if (!p.systems) p.systems = [p.system];
}

// প্রতিটি তন্ত্রের অংশের তালিকা (মেনুর ক্রম অনুযায়ী)
export const PARTS_BY_SYSTEM = Object.fromEntries(
  SYSTEMS.map((s) => [s.id, Object.values(PARTS).filter((p) => p.systems.includes(s.id)).map((p) => p.id)]),
);
