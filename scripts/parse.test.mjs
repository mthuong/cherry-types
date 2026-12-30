import test from 'node:test';
import assert from 'node:assert/strict';
import { parseName, parseNote, parsePrice, parseRanking, findVariety } from './parse.mjs';

test('đọc đủ các phần trong tên ảnh', () => {
  const c = parseName('Nz 1885 - Sonnet - 5kg - 2300 - Sz 26.jpg');
  assert.deepEqual(c, { id: 'nz-1885-sonnet-5kg-2300-sz-26', country: 'New Zealand', brand: '1885',
    variety: 'Sonnet', weightKg: 5, price: 2300, size: '26', year: null, pricePerKg: 460 });
});
test('thiếu khối lượng thì không tính giá mỗi ký', () => {
  const c = parseName('Nz 1885 - Sonnet - 2300 - Sz 26.jpg');
  assert.equal(c.weightKg, null);
  assert.equal(c.pricePerKg, null);
  assert.equal(c.price, 2300);
});
test('nhận nước viết có dấu, gram và khoảng size', () => {
  const c = parseName('Úc Reid Fruits - Lapins - 500g - 350k - Size 28-30.png');
  assert.equal(c.country, 'Úc');
  assert.equal(c.brand, 'Reid Fruits');
  assert.equal(c.pricePerKg, 700);
  assert.equal(c.size, '28-30');
});
test('tên giống có gạch nối không bị cắt, size cuối không cần Sz', () => {
  const c = parseName('Mỹ Stemilt - Early-Robin - 2kg - 900 - 28.jpg');
  assert.equal(c.variety, 'Early-Robin');
  assert.equal(c.size, '28');
});
test('năm ở cuối tên không bị nhầm thành giá', () => {
  const c = parseName('Nz 1885 - Sonnet - 5kg - 2300 - Sz 26 - 2027.jpg');
  assert.equal(c.price, 2300);
  assert.equal(c.year, '2027');
});
test('các cách viết giá', () => {
  assert.deepEqual(['2300', '2.300', '2300k', '2,3tr', '2.300.000', 'Sonnet'].map(parsePrice), [2300, 2300, 2300, 2300, 2300, null]);
});
test('ghi chú: bỏ dòng trống, nối dòng tiếp', () => {
  assert.deepEqual(parseNote('Cảm nhận:\nGiòn, ngọt\nmua lại được\nLô: 5331\nMua lại:'), { note: 'Giòn, ngọt mua lại được', batch: '5331' });
});
test('tên giống viết sai vẫn khớp', () => {
  assert.equal(findVariety('celesta', [{ name: 'Celeste', aliases: ['Celesta'] }]).name, 'Celeste');
});
test('xếp hạng theo thứ tự dòng, bỏ số và dòng chú thích', () => {
  assert.deepEqual(parseRanking('# ghi chú\n1. Celeste\n\n3) Sonnet\n- Lapins\n'), ['Celeste', 'Sonnet', 'Lapins']);
});
