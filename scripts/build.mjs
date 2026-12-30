// Gom ảnh + ghi chú + dữ liệu giống thành thư mục _site để đăng lên GitHub Pages.
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { findVariety, fold, parseName, parseNote, parseRanking } from './parse.mjs';

const root = new URL('../', import.meta.url);
const at = (p) => new URL(p, root);
const varieties = JSON.parse(await readFile(at('data/varieties.json'), 'utf8'));
const ranking = parseRanking(await readFile(at('data/xep-hang.md'), 'utf8')).map((n) => fold(findVariety(n, varieties)?.name ?? n));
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
  const variety = about?.name ?? c.variety ?? c.brand;
  cherries.push({
    ...c,
    variety,
    rank: ranking.indexOf(fold(variety)) + 1 || null,
    photo: file,
    noteFile: noteFile ?? null,
    ...(noteFile ? parseNote(await readFile(at(`photos/${encodeURIComponent(noteFile)}`), 'utf8')) : {}),
    about: about ?? null,
  });
}

for (const name of ranking) if (!cherries.some((c) => fold(c.variety) === name)) console.warn(`::warning::Xếp hạng có "${name}" nhưng chưa có thùng nào của giống này.`);

await rm(at('_site/'), { recursive: true, force: true });
await mkdir(at('_site/'));
await cp(at('web/'), at('_site/'), { recursive: true });
await cp(at('photos/'), at('_site/photos/'), { recursive: true });
await writeFile(at('_site/cherries.json'), JSON.stringify(cherries, null, 2));

// GitHub Pages cho trình duyệt giữ file 10 phút. Gắn mã nội dung vào tên file để reload là thấy bản mới.
const stamp = async (file, names) => {
  let text = await readFile(at(`_site/${file}`), 'utf8');
  for (const name of names) {
    const hash = createHash('sha256').update(await readFile(at(`_site/${name}`))).digest('hex').slice(0, 8);
    if (!text.includes(name)) throw new Error(`${file} không còn dùng ${name}`);
    text = text.replace(name, `${name}?v=${hash}`);
  }
  await writeFile(at(`_site/${file}`), text);
};
await stamp('app.js', ['cherries.json']);
await stamp('index.html', ['theme.css', 'app.css', 'app.js']);
console.log(`Đã dựng _site với ${cherries.length} thùng cherry.`);
