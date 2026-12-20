// Fails when a translation key exists in one language file but not the other.
import { readFileSync } from 'node:fs';

const dir = new URL('../src/web/i18n/', import.meta.url);
const languages = ['tr', 'en'];
const keys = Object.fromEntries(
  languages.map((l) => [l, new Set(Object.keys(JSON.parse(readFileSync(new URL(`${l}.json`, dir), 'utf8'))))]),
);

let missing = 0;
for (const a of languages) {
  for (const b of languages) {
    if (a === b) continue;
    for (const key of keys[a]) {
      if (!keys[b].has(key)) {
        console.error(`${b}.json eksik anahtar: ${key}`);
        missing++;
      }
    }
  }
}
for (const l of languages) {
  for (const [key, value] of Object.entries(JSON.parse(readFileSync(new URL(`${l}.json`, dir), 'utf8')))) {
    if (typeof value !== 'string' || !value.trim()) {
      console.error(`${l}.json bos deger: ${key}`);
      missing++;
    }
  }
}
if (missing) process.exit(1);
console.log(`Ceviri anahtarlari tamam (${keys.tr.size} anahtar)`);
