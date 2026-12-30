// Đọc "<Nước> Nhãn hàng - Variety - Weight - Price - Size" từ tên ảnh.
const COUNTRIES = [
  [['nz', 'newzealand'], 'New Zealand'],
  [['uc', 'au', 'aus', 'australia', 'tasmania'], 'Úc'],
  [['my', 'us', 'usa'], 'Mỹ'],
  [['canada', 'ca', 'can'], 'Canada'],
  [['chile', 'chi', 'cl'], 'Chile'],
  [['argentina', 'arg'], 'Argentina'],
  [['tho', 'turkey', 'tr'], 'Thổ Nhĩ Kỳ'],
  [['tq', 'cn', 'china'], 'Trung Quốc'],
  [['nhat', 'jp', 'japan'], 'Nhật'],
];

export const fold = (s) =>
  String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

export const slug = (s) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const number = (s) => parseFloat(s.replace(',', '.'));

export function parsePrice(raw) {
  const s = fold(raw).replace(/\s|vnd|d$/g, '');
  const m = s.match(/^([\d.,]+)(k|tr)?$/);
  if (!m) return null;
  if (m[2] === 'tr') return Math.round(number(m[1]) * 1000);
  const n = Number(m[1].replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  return n >= 100000 ? Math.round(n / 1000) : n; // đơn vị: nghìn đồng
}

export function parseName(filename) {
  const base = filename.normalize('NFC').replace(/\.[^.]+$/, '');
  const [head = '', ...rest] = base.split(/\s+-\s+/).map((p) => p.trim());
  const [first, ...brandWords] = head.split(/\s+/);
  const known = COUNTRIES.find(([codes]) => codes.includes(fold(first)));
  const out = {
    id: slug(base),
    country: known ? known[1] : null,
    brand: known ? brandWords.join(' ') : head,
    variety: null, weightKg: null, price: null, size: null, year: null,
  };
  for (const part of rest) {
    const f = fold(part);
    const weight = f.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|gr)$/);
    const size = f.match(/^(?:sz|size)\.?\s*(\d+(?:\s*-\s*\d+)?)/);
    if (weight) out.weightKg = weight[2] === 'kg' ? number(weight[1]) : number(weight[1]) / 1000;
    else if (size) out.size = size[1].replace(/\s/g, '');
    else if (parsePrice(part) !== null) {
      const n = parsePrice(part);
      if (out.price !== null && n < 50) out.size = String(n);
      else if (out.price !== null && n >= 2000 && n < 2100) out.year = String(n);
      else out.price = n;
    } else if (!out.variety) out.variety = part;
  }
  out.pricePerKg = out.price && out.weightKg ? Math.round(out.price / out.weightKg) : null;
  return out;
}

const NOTE_KEYS = {
  'nhan hang': 'brandFull', 'nha xuat khau': 'exporter', 'vuon trong': 'grower',
  'phan loai': 'grade', 'lo': 'batch', 'nhin thung': 'look', 'cam nhan': 'note',
  'cau noi': 'quote', 'mua lai': 'again', 'ngay mua': 'date', 'nam': 'year',
};

export function parseNote(text) {
  const out = {};
  let key = null;
  for (const line of text.normalize('NFC').split(/\r?\n/)) {
    const m = line.match(/^([^:]{2,20}):\s*(.*)$/);
    const found = m && NOTE_KEYS[fold(m[1])];
    if (found) { key = found; out[key] = m[2].trim(); }
    else if (key && line.trim()) out[key] = `${out[key]} ${line.trim()}`.trim();
  }
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v));
}

// Mỗi dòng một giống, dòng trên ngon hơn. Số đầu dòng chỉ để dễ đọc, hạng tính theo thứ tự.
export const parseRanking = (text) =>
  text.normalize('NFC').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
    .map((l) => l.replace(/^(\d+[.)]|[-*])\s*/, '').trim()).filter(Boolean);

export function findVariety(name, varieties) {
  const f = fold(name);
  return varieties.find((v) => [v.name, ...(v.aliases ?? [])].some((n) => fold(n) === f)) ?? null;
}
