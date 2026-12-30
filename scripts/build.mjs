// Gom ảnh + ghi chú + dữ liệu giống thành thư mục _site để đăng lên GitHub Pages.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { findVariety, parseName, parseNote } from './parse.mjs';

const root = new URL('../', import.meta.url);
const at = (p) => new URL(p, root);
const varieties = JSON.parse(await readFile(at('data/varieties.json'), 'utf8'));
const files = await readdir(at('photos/'));
const cherries = [];

for (const file of files.sort()) {
  const ext = extname(file).toLowerCase();
  if (ext === '.md' || file.startsWith('.')) continue;
  if (!['.jpg', '.jpeg', '.png', '.webp', '.avif'].includes(ext)) {
    console.warn(`::warning::Bỏ qua "${file}": trình duyệt không hiện được định dạng ${ext}. Hãy đổi sang JPG.`);
    continue;
  }
  const c = parseName(file);
  const noteFile = files.find((f) => f.normalize('NFC') === file.normalize('NFC').replace(/\.[^.]+$/, '.md'));
  const missing = ['country', 'variety', 'weightKg', 'price', 'size'].filter((k) => !c[k]);
  if (missing.length) console.warn(`::warning::"${file}" thiếu: ${missing.join(', ')}`);
  const about = c.variety && findVariety(c.variety, varieties);
  cherries.push({
    ...c,
    variety: about?.name ?? c.variety ?? c.brand,
    photo: file,
    noteFile: noteFile ?? null,
    ...(noteFile ? parseNote(await readFile(at(`photos/${encodeURIComponent(noteFile)}`), 'utf8')) : {}),
    about: about ?? null,
  });
}

await rm(at('_site/'), { recursive: true, force: true });
await mkdir(at('_site/'));
await cp(at('web/'), at('_site/'), { recursive: true });
await cp(at('photos/'), at('_site/photos/'), { recursive: true });
await writeFile(at('_site/cherries.json'), JSON.stringify(cherries, null, 2));
console.log(`Đã dựng _site với ${cherries.length} thùng cherry.`);
