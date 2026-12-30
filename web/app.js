const REPO = 'https://github.com/mthuong/cherry-types';
const PRICE_SPLIT = 400; // nghìn đồng mỗi ký: dưới mức này là giấy vàng, từ mức này là giấy xanh
const MAX_PICK = 4;

const screen = document.getElementById('screen');
const bar = document.getElementById('bar');
const live = document.getElementById('live');
const css = getComputedStyle(document.documentElement);
const token = (name) => css.getPropertyValue(name).trim();
const px = (name) => parseFloat(token(name));

let cherries = [];
let filter = 'all';
const picked = new Set(JSON.parse(sessionStorage.getItem('picked') ?? '[]'));
const scrolls = new Map();

/* ---------- tiện ích ---------- */
const SVG = 'http://www.w3.org/2000/svg';
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return el;
}
const ICONS = {
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5 20 20',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5 10 17.5 19.5 7',
  back: 'M14.5 5 7.5 12l7 7',
  close: 'M6 6l12 12M18 6 6 18',
  compare: 'M4 7h15M4 12h9M4 17h12',
  camera: 'M4 8h4l1.5-2.5h5L16 8h4v11H4zM12 10.2a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
};
function icon(name) {
  const svg = document.createElementNS(SVG, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: 22, height: 22, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  const p = document.createElementNS(SVG, 'path');
  p.setAttribute('d', ICONS[name]);
  svg.append(p);
  return svg;
}
const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
const vn = (n, digits = 2) => n.toLocaleString('vi-VN', { maximumFractionDigits: digits });
const money = (k) => (k >= 1000 ? `${vn(k / 1000)} triệu` : `${vn(k)}k`);
const perKg = (c) => (c.pricePerKg ? `${vn(c.pricePerKg)}k` : null);
const sizeOf = (c) => parseInt(c.size, 10) || 0;
const sizeText = (c) => c.size?.replace('-', '\u2060–\u2060'); // không ngắt dòng giữa 28–30
const byRank = (a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || sizeOf(b) - sizeOf(a) || (b.pricePerKg ?? 0) - (a.pricePerKg ?? 0);
const brandOf = (c) => c.brandFull ?? c.brand;
const list = (...parts) => parts.filter(Boolean).join(', ').replace(/^./, (x) => x.toUpperCase());
const photoUrl = (c) => `photos/${encodeURIComponent(c.photo)}`;

/* Cỡ trái quyết định giọng chữ: trái càng to, chữ càng to và tròn */
const voice = (c) => { const s = sizeOf(c); return s >= 30 ? 1 : s >= 28 ? 2 : s >= 26 ? 3 : 4; };
/* Giá mỗi ký quyết định màu giấy và phía đứng */
const paper = (c) => (!c.pricePerKg ? 'pink' : c.pricePerKg < PRICE_SPLIT ? 'butter' : 'sky');
const quote = (c) => c.quote ?? c.about?.quote ?? list(c.variety, c.size && `size\u00a0${sizeText(c)}`);

/* ---------- cắt giấy ---------- */
let gradientId = 0;
function roundedPath(points) {
  return points.map(([x, y, r], i) => {
    const [ax, ay] = points.at(i - 1);
    const [bx, by] = points[(i + 1) % points.length];
    const la = Math.hypot(ax - x, ay - y), lb = Math.hypot(bx - x, by - y);
    const d = Math.min(r, la / 2, lb / 2);
    const from = [x + ((ax - x) / la) * d, y + ((ay - y) / la) * d];
    const to = [x + ((bx - x) / lb) * d, y + ((by - y) / lb) * d];
    return `${i ? 'L' : 'M'}${from.map((n) => n.toFixed(2))} Q${x} ${y} ${to.map((n) => n.toFixed(2))}`;
  }).join(' ') + 'Z';
}
function cut(el) {
  const { offsetWidth: w, offsetHeight: height } = el;
  if (!w || !height) return;
  const { variant, side, tail, color } = el.dataset;
  const tailH = px(tail), bottom = height - tailH;
  const [a, b, c, d, e, f, g, i] = token(`--drift-${variant}`).split(/\s+/).map(Number);
  const r = px('--r-bubble'), rt = px('--r-tail');
  const br = [w - e, bottom - f], bl = [g, bottom - i];
  const edge = (x) => bl[1] + ((br[1] - bl[1]) * (x - bl[0])) / (br[0] - bl[0]);
  const at = (n) => (side === 'right' ? w - n : n);
  const near = at(px('--tail-near')), far = at(px('--tail-far')), tip = at(px('--tail-tip'));
  const tailPoints = [[far, edge(far), rt], [tip, height, rt], [near, edge(near), rt]];
  if (side === 'right') tailPoints.reverse();
  const path = roundedPath([[a, b, r], [w - c, d, r], [...br, r], ...tailPoints, [...bl, r]]);
  const flat = el.classList.contains('full');
  const id = `p${++gradientId}`;
  el.querySelector(':scope > svg')?.remove();
  el.insertAdjacentHTML('afterbegin', `<svg aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".5" y2=".5"><stop stop-color="var(--${color}${flat ? '' : '-lit'})"/><stop offset="1" stop-color="var(--${color})"/></linearGradient></defs><path d="${path}" fill="url(#${id})"/></svg>`);
}
const resizer = new ResizeObserver((entries) => entries.forEach((e) => cut(e.target)));
function bubble(c, { kind = 'small', color = paper(c), side = 'left', variant = 'a', href = `#/thung/${c.id}` } = {}) {
  const cls = kind === 'small' ? `voice-${voice(c)}` : kind;
  const el = h(href ? 'a' : 'h1', {
    class: `bubble ${cls} ${color === 'tomato' ? 'tomato' : ''} ${kind === 'full' && quote(c).length > 42 ? 'long' : ''}`,
    href, 'data-color': color, 'data-side': side, 'data-variant': variant,
    'data-tail': kind === 'small' ? '--tail' : `--tail-${kind}`,
  }, quote(c));
  resizer.observe(el);
  return el;
}

/* ---------- chọn để so sánh ---------- */
function toggle(id) {
  if (picked.has(id)) picked.delete(id);
  else if (picked.size < MAX_PICK) picked.add(id);
  sessionStorage.setItem('picked', JSON.stringify([...picked]));
  live.textContent = `Đã chọn ${picked.size} trên tối đa ${MAX_PICK} thùng.`;
}
const compareHref = () => `#/so-sanh/${[...picked].join(',')}`;
const disc = (name, label, props) => h(props.href ? 'a' : 'button', { class: 'disc', 'aria-label': label, title: label, type: props.href ? null : 'button', ...props }, icon(name));
const setBar = (...kids) => bar.replaceChildren(...kids.filter(Boolean));
const group = (...kids) => h('div', { class: 'group' }, kids);

/* ---------- màn hình ---------- */
function home() {
  const [hero, ...rest] = cherries;
  const kinds = new Set(cherries.map((c) => c.variety)).size;
  setBar(
    group(disc('search', 'Tìm trong sổ', { href: '#/so/tim' }), disc('camera', 'Thêm ảnh thùng mới trên GitHub', { href: `${REPO}/upload/main/photos`, target: '_blank', rel: 'noopener' })),
    h('a', { class: 'pill', href: '#/so' }, 'Xem cả sổ'),
  );
  return h('div', { class: 'home' },
    h('h1', { class: 'title' }, cherries.length ? `Mình đã thử ${kinds} giống cherry` : 'Sổ cherry còn trống'),
    h('p', { class: 'subtitle' }, !cherries.length ? 'Thêm ảnh đầu tiên để bắt đầu.' : hero.rank ? `Ngon nhất đến giờ là ${hero.variety}.` : 'Chưa xếp hạng giống nào.'),
    hero && bubble(hero, { kind: 'hero', color: 'tomato' }),
    hero && h('p', { class: 'by hero-by' }, list(hero.rank && `hạng ${hero.rank}`, brandOf(hero))),
    rest.length > 0 && h('div', { class: 'pair' }, rest.slice(0, 2).map((c, i) => h('div', {},
      bubble(c, { side: i ? 'right' : 'left', variant: i ? 'c' : 'b' }),
      h('p', { class: 'by' }, list(c.rank && `hạng ${c.rank}`, brandOf(c)))))),
  );
}

const FILTERS = [
  ['all', 'Tất cả', () => true],
  ['low', `Dưới ${PRICE_SPLIT}k`, (c) => c.pricePerKg && c.pricePerKg < PRICE_SPLIT],
  ['high', `Từ ${PRICE_SPLIT}k`, (c) => c.pricePerKg >= PRICE_SPLIT],
  ['big', 'Size 26 trở lên', (c) => sizeOf(c) >= 26],
];
const haystack = (c) => fold([c.variety, c.about?.aliases?.join(' '), c.country, c.country === 'New Zealand' ? 'nz niu di lan' : '', c.brand, c.brandFull, c.exporter, c.grower, c.batch && `lo ${c.batch}`,
  c.size && `size ${c.size} sz${c.size} sz ${c.size}`, c.weightKg && `${c.weightKg}kg`, c.price, c.price && money(c.price), c.pricePerKg && `${c.pricePerKg}k`,
  c.about?.season, c.about?.taste, c.note].filter(Boolean).join(' '));
let term = '';

function book(focusSearch) {
  const results = h('div', { class: 'results' });
  const input = h('input', { type: 'search', placeholder: 'Giống, nhãn, nước, size, giá', 'aria-label': 'Tìm trong sổ', autocomplete: 'off', enterkeyhint: 'search',
    oninput: () => { term = input.value; clear.hidden = !term; draw(true); } });
  input.value = term;
  const clear = h('button', { type: 'button', 'aria-label': 'Xoá chữ đang tìm', hidden: !term, onclick: () => { input.value = term = ''; clear.hidden = true; draw(true); input.focus(); } }, icon('close'));

  function draw(announce) {
    const words = fold(term).split(/\s+/).filter(Boolean);
    const pass = FILTERS.find(([k]) => k === filter)[2];
    const found = cherries.filter((c) => pass(c) && words.every((w) => haystack(c).includes(w)));
    const groups = new Map();
    for (const c of found) {
      const key = c.rank ? `Hạng ${c.rank}` : 'Chưa xếp hạng';
      groups.set(key, [...(groups.get(key) ?? []), c]);
    }
    let n = 0;
    results.replaceChildren(...[...groups].flatMap(([rank, items]) => [
      h('h2', { class: 'period' }, rank),
      h('ul', {}, items.map((c) => entry(c, 'abc'[n++ % 3]))),
    ]));
    if (!found.length) results.append(h('div', { class: 'empty' },
      h('h2', { class: 'section' }, 'Không có thùng nào khớp'),
      h('p', { class: 'body' }, 'Thử tên giống ngắn hơn, hoặc bỏ bớt bộ lọc giá và size.'),
      h('button', { class: 'pill', type: 'button', onclick: () => { term = input.value = ''; clear.hidden = true; filter = 'all'; syncFilter(); draw(true); } }, 'Xem lại tất cả')));
    if (announce) live.textContent = `${found.length} thùng khớp.`;
    drawBar();
  }
  function entry(c, variant) {
    const side = paper(c) === 'sky' ? 'right' : 'left';
    const on = picked.has(c.id), full = !on && picked.size >= MAX_PICK;
    const label = full ? `Đã đủ ${MAX_PICK} thùng` : on ? `Bỏ ${c.variety} khỏi so sánh` : `Thêm ${c.variety} vào so sánh`;
    const pick = disc(on ? 'check' : 'plus', label, { 'aria-pressed': String(on), disabled: full, 'data-pick': c.id, onclick: () => { toggle(c.id); draw(); results.querySelector(`[data-pick="${c.id}"]`)?.focus(); } });
    pick.classList.add('pick');
    return h('li', { class: `entry ${side}` },
      h('div', {}, bubble(c, { side, variant }), h('p', { class: 'by' }, h('span', {}, list(brandOf(c), c.size && `size ${sizeText(c)}`)), h('br'), list(c.country, perKg(c) ? `${perKg(c)} một ký${c.year ? ` năm ${c.year}` : ''}` : 'chưa đủ giá'))),
      pick);
  }
  function drawBar() {
    setBar(
      group(disc('back', 'Về trang đầu', { href: '#/' }), picked.size > 0 && disc('close', 'Bỏ chọn tất cả', { onclick: () => { picked.clear(); sessionStorage.removeItem('picked'); live.textContent = 'Đã bỏ chọn tất cả.'; draw(); } })),
      picked.size >= 2 ? h('a', { class: 'pill', href: compareHref() }, `So sánh ${picked.size} thùng`)
        : h('span', { class: 'pill quiet' }, picked.size ? 'Chọn thêm 1 thùng' : `Chọn 2–${MAX_PICK} thùng để so sánh`),
    );
  }
  const filters = h('div', { class: 'filter', role: 'group', 'aria-label': 'Lọc' }, FILTERS.map(([key, label]) =>
    h('button', { type: 'button', 'data-key': key, onclick: () => { filter = key; syncFilter(); draw(true); } }, label)));
  const syncFilter = () => filters.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.key === filter)));
  syncFilter();
  draw();
  if (focusSearch) requestAnimationFrame(() => input.focus());

  return h('div', {},
    h('h1', { class: 'nav-title' }, 'Cả sổ'),
    h('div', { class: 'search', role: 'search' }, icon('search'), input, clear),
    filters,
    h('ul', { class: 'legend', 'aria-label': 'Màu giấy theo giá mỗi ký' }, legend('butter', `Dưới ${PRICE_SPLIT}k một ký`), legend('sky', `Từ ${PRICE_SPLIT}k một ký`)),
    h('p', { class: 'hint' }, 'Trái càng to thì chữ càng to và tròn.'),
    results);
}
const swatch = (color) => h('span', { class: 'swatch', style: `background:var(--${color})` });
const legend = (color, text) => h('li', {}, swatch(color), text);

const facts = (rows) => h('dl', { class: 'facts' }, rows.filter(([, v]) => v).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));

function detail(id) {
  const c = cherries.find((x) => x.id === id);
  if (!c) return missing();
  const a = c.about;
  const drawBar = () => setBar(
    group(disc('back', 'Về cả sổ', { href: '#/so' }), picked.has(id) && disc('close', 'Bỏ khỏi so sánh', { onclick: () => { toggle(id); drawBar(); } })),
    !picked.has(id) && picked.size < MAX_PICK ? h('button', { class: 'pill', type: 'button', onclick: () => { toggle(id); drawBar(); bar.querySelector('.pill')?.focus(); } }, 'Thêm vào so sánh')
      : picked.size >= 2 ? h('a', { class: 'pill', href: compareHref() }, `So sánh ${picked.size} thùng`)
        : h('a', { class: 'pill', href: '#/so' }, 'Chọn thùng thứ hai'),
  );
  drawBar();
  const noteUrl = c.noteFile ? `${REPO}/edit/main/photos/${encodeURIComponent(c.noteFile)}`
    : `${REPO}/new/main/photos?filename=${encodeURIComponent(c.photo.replace(/\.[^.]+$/, '.md'))}&value=${encodeURIComponent('Nhãn hàng: \nVườn trồng: \nNhìn thùng: \nCảm nhận: \n')}`;
  return h('article', { class: 'detail' },
    bubble(c, { kind: 'full', color: 'tomato', href: null }),
    h('h2', { class: 'section' }, c.variety),
    h('p', { class: 'where' }, list(brandOf(c), c.country)),
    c.rank && h('p', { class: 'where' }, `Hạng ${c.rank} theo cảm nhận cá nhân`),
    a && h('p', { class: 'body lead' }, a.summary),
    h('a', { class: 'photo', href: photoUrl(c), target: '_blank', rel: 'noopener' }, h('img', { src: photoUrl(c), alt: `Thùng cherry ${c.variety} của ${brandOf(c)}, chụp cùng nhãn. Mở ảnh gốc.` })),
    c.look && h('h2', { class: 'section' }, 'Nhìn thùng này'),
    c.look && h('p', { class: 'body' }, c.look),
    h('h2', { class: 'section' }, 'Cảm nhận khi ăn'),
    h('p', { class: 'body' }, c.note ?? 'Chưa ghi.'),
    c.again && h('p', { class: 'body' }, `Mua lại: ${c.again}`),
    h('a', { class: 'text-link', href: noteUrl, target: '_blank', rel: 'noopener' }, c.note ? 'Sửa cảm nhận' : 'Ghi cảm nhận'),
    h('h2', { class: 'section' }, 'Trên nhãn'),
    facts([['Năm mua', c.year], ['Giá thùng', c.price && money(c.price)], ['Mỗi ký', perKg(c)], ['Khối lượng', c.weightKg && `${vn(c.weightKg)} kg`], ['Size', sizeText(c)], ['Nơi trồng', c.country], ['Vườn', c.grower], ['Xuất khẩu', c.exporter], ['Phân loại', c.grade], ['Lô', c.batch], ['Ngày mua', c.date]]),
    a && h('h2', { class: 'section' }, `Về giống ${a.name}`),
    a && facts([['Vị', a.taste], ['Độ chắc', a.firmness], ['Vỏ', a.skin], ['Thịt', a.flesh], ['Mùa', a.season], ['Nứt do mưa', a.cracking], ['Gốc', a.origin]]),
    a?.sources?.length > 0 && h('p', { class: 'sources' }, 'Nguồn: ', a.sources.flatMap((s, i) => [i ? '; ' : '', h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.title)])),
  );
}

function compare(ids) {
  const items = [...new Set(ids)].map((id) => cherries.find((c) => c.id === id)).filter(Boolean).slice(0, MAX_PICK).sort(byRank);
  setBar(group(disc('back', 'Về cả sổ', { href: '#/so' })), h('a', { class: 'pill', href: '#/so' }, items.length < 2 ? 'Chọn thùng' : 'Đổi lựa chọn'));
  if (items.length < 2) return h('div', {}, h('h1', { class: 'title' }, 'Cần ít nhất 2 thùng để so sánh'), h('p', { class: 'subtitle' }, 'Mở cả sổ rồi bấm dấu cộng cạnh mỗi thùng.'));

  const name = (c) => (items.filter((o) => o.variety === c.variety).length > 1 ? `${c.variety} ${c.brand}` : c.variety);
  const years = [...new Set(items.map((c) => c.year ?? ''))];
  const unpriced = items.filter((c) => !c.pricePerKg);
  const priced = items.filter((c) => c.pricePerKg).sort((a, b) => b.pricePerKg - a.pricePerKg);
  const [top, low] = [priced[0], priced.at(-1)];
  const gap = priced.length > 1 ? top.pricePerKg - low.pricePerKg : 0;
  const [best, second] = items;
  const ranked = second.rank && best.rank !== second.rank;
  const headline = !ranked ? 'Chưa đủ thứ hạng để so' : items.length > 2 ? `${name(best)} ngon nhất trong ${items.length} thùng` : `${name(best)} ngon hơn ${name(second)}`;
  const priceLine = priced.length < 2 ? 'Chưa đủ giá để so' : gap ? `${name(top)} đắt hơn ${name(low)} ${vn(gap)}k mỗi ký` : 'Các thùng này cùng giá mỗi ký';
  const max = Math.ceil((top?.pricePerKg ?? 100) / 100) * 100;
  const step = Math.ceil(max / 500) * 100;
  const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
  const rows = [
    ['Hạng', (c) => c.rank ?? 'Chưa xếp'], ['Cảm nhận khi ăn', (c) => c.note ?? 'Chưa ghi'],
    ['Vị của giống', (c) => c.about?.taste], ['Độ chắc', (c) => c.about?.firmness], ['Màu vỏ', (c) => c.about?.skin], ['Mùa', (c) => c.about?.season], ['Nứt do mưa', (c) => c.about?.cracking],
    ['Nước', (c) => c.country], ['Nhãn hàng', brandOf], ['Vườn trồng', (c) => c.grower],
  ];
  const lastRows = [
    ['Năm mua', (c) => c.year], ['Mỗi ký', perKg], ['Giá thùng', (c) => c.price && money(c.price)], ['Khối lượng', (c) => c.weightKg && `${vn(c.weightKg)} kg`], ['Size', sizeText],
  ];
  const table = (rows) => h('table', { class: `cols-${items.length}` },
    h('thead', {}, h('tr', {}, items.map((c) => h('th', { scope: 'col' }, swatch(paper(c)), h('a', { href: `#/thung/${c.id}` }, name(c)))))),
    h('tbody', {}, rows.filter(([, get]) => items.some(get)).flatMap(([label, get]) => [
      h('tr', {}, h('th', { colspan: items.length, scope: 'rowgroup' }, label)),
      h('tr', {}, items.map((c) => h('td', {}, String(get(c) || 'Chưa rõ')))),
    ])));
  return h('div', { class: 'compare' },
    h('h1', { class: 'title' }, headline),
    h('p', { class: 'subtitle' }, ranked ? 'Theo cảm nhận cá nhân.' : 'Mới có thông tin trên nhãn và về giống.'),
    table(rows),
    h('h2', { class: 'section' }, years.length === 1 && years[0] ? `Giá tham khảo năm ${years[0]}` : 'Giá tham khảo theo năm mua'),
    h('p', { class: 'subtitle' }, `${priceLine}.`),
    priced.length > 0 && h('div', { class: 'chart' },
      h('div', { class: 'plot', 'aria-hidden': 'true' }, ticks.map((t) => h('i', { class: 'line', style: `left:${(t / max) * 100}%` })), ticks.map((t, i) => h('span', { class: 'tick', style: `left:${(t / max) * 100}%` }, i ? vn(t) : '0k'))),
      h('ul', { 'aria-label': 'Giá mỗi ký' }, priced.map((c) => h('li', {},
        h('div', { class: 'strip', style: `width:${(c.pricePerKg / max) * 100}%` }, h('span', { style: `background:var(--${paper(c)})` }, name(c))),
        h('span', { class: 'value' }, perKg(c)))))),
    unpriced.length > 0 && h('p', { class: 'hint' }, `Chưa đủ giá để vẽ: ${unpriced.map(name).join(', ')}.`),
    h('ul', { class: 'legend' }, legend('butter', `Dưới ${PRICE_SPLIT}k một ký`), legend('sky', `Từ ${PRICE_SPLIT}k một ký`)),
    table(lastRows),
  );
}
function missing() {
  setBar(h('a', { class: 'pill', href: '#/so' }, 'Xem cả sổ'));
  return h('div', {}, h('h1', { class: 'title' }, 'Không tìm thấy thùng này'), h('p', { class: 'subtitle' }, 'Có thể ảnh đã được đổi tên.'));
}

/* ---------- điều hướng ---------- */
let current = null;
function route() {
  if (current !== null) scrolls.set(current, scrollY);
  const first = current === null;
  current = location.hash || '#/';
  const [, page = '', arg = ''] = decodeURIComponent(current).split('/');
  resizer.disconnect();
  const view = page === 'so' ? book(arg === 'tim') : page === 'thung' ? detail(arg) : page === 'so-sanh' ? compare(arg.split(',')) : home();
  screen.replaceChildren(view);
  view.querySelectorAll('.bubble').forEach((b) => resizer.observe(b));
  screen.classList.toggle('detail', page === 'thung' && view.matches('.detail'));
  const heading = view.querySelector('h1')?.textContent;
  document.title = page ? `${heading}, Sổ cherry` : 'Sổ cherry';
  scrollTo(0, page === 'so' ? scrolls.get(current) ?? 0 : 0);
  if (!first && arg !== 'tim') screen.focus({ preventScroll: true });
}
try {
  const res = await fetch('cherries.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(res.status);
  cherries = (await res.json()).sort(byRank);
  for (const id of picked) if (!cherries.some((c) => c.id === id)) picked.delete(id);
  addEventListener('hashchange', route);
  route();
} catch (err) {
  console.error(err);
  screen.replaceChildren(h('h1', { class: 'title' }, 'Chưa tải được sổ cherry'), h('p', { class: 'subtitle' }, 'Kiểm tra mạng rồi tải lại trang.'));
}
